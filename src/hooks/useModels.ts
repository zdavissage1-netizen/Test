"use client";

import { useCallback, useEffect, useState } from "react";
import type { ModelInfo } from "@/lib/types";
import { FALLBACK_MODEL } from "@/lib/chat";
import type { RemoteProvider } from "@/lib/providers";

export interface ProviderHealth {
  ok: boolean;
  source: "client" | "server" | "none";
  modelCount: number;
  fallback: boolean;
  error?: string;
}

export type ProviderStatusMap = Record<RemoteProvider, ProviderHealth>;

export const EMPTY_PROVIDER_STATUS: ProviderStatusMap = {
  unorouter: { ok: false, source: "none", modelCount: 0, fallback: false },
  literouter: { ok: false, source: "none", modelCount: 0, fallback: false },
  openrouter: { ok: false, source: "none", modelCount: 0, fallback: false },
  nvidia: { ok: false, source: "none", modelCount: 0, fallback: false },
};

export interface ModelsResponse {
  models: ModelInfo[];
  mode: "live" | "demo";
  defaultModel?: string;
  providerStatus: ProviderStatusMap;
}

const FALLBACK: ModelsResponse = {
  models: [FALLBACK_MODEL],
  mode: "demo",
  defaultModel: FALLBACK_MODEL.id,
  providerStatus: EMPTY_PROVIDER_STATUS,
};

export function useModels(apiKey = "", literouterKey = "", openrouterKey = "", nvidiaKey = "") {
  const [data, setData] = useState<ModelsResponse>(FALLBACK);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);

  const refresh = useCallback(() => {
    setTick((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let timeoutId: number | undefined;

    const debounceId = window.setTimeout(() => {
      timeoutId = window.setTimeout(() => controller.abort(), 9000);
      setLoading(true);
      setError(null);

      const load = async () => {
        try {
          const headers: Record<string, string> = {};
          if (apiKey.trim()) headers["x-unorouter-key"] = apiKey.trim();
          if (literouterKey.trim()) headers["x-literouter-key"] = literouterKey.trim();
          if (openrouterKey.trim()) headers["x-openrouter-key"] = openrouterKey.trim();
          if (nvidiaKey.trim()) headers["x-nvidia-key"] = nvidiaKey.trim();

          const res = await fetch("/api/models", {
            signal: controller.signal,
            cache: "no-store",
            headers,
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = (await res.json()) as Partial<ModelsResponse>;
          if (controller.signal.aborted) return;

          if (Array.isArray(json.models) && json.models.length) {
            setData({
              models: json.models,
              mode: json.mode === "live" ? "live" : "demo",
              defaultModel: json.defaultModel ?? json.models[0].id,
              providerStatus: json.providerStatus
                ? { ...EMPTY_PROVIDER_STATUS, ...json.providerStatus }
                : EMPTY_PROVIDER_STATUS,
            });
          } else {
            setData(FALLBACK);
          }
          setLastCheckedAt(Date.now());
        } catch (err) {
          if (controller.signal.aborted) return;
          setError(err instanceof Error ? err.message : "Failed to load models");
          setData(FALLBACK);
        } finally {
          if (timeoutId) window.clearTimeout(timeoutId);
          if (!controller.signal.aborted) setLoading(false);
        }
      };

      void load();
    }, tick === 0 ? 0 : 250);

    return () => {
      window.clearTimeout(debounceId);
      if (timeoutId) window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [apiKey, literouterKey, openrouterKey, nvidiaKey, tick]);

  return { ...data, loading, error, refresh, lastCheckedAt };
}
