import { FALLBACK_MODEL, LITEROUTER_PREFIX, MODEL_OPTIONS, upstreamModelId } from "@/lib/chat";
import {
  PROVIDERS,
  REMOTE_PROVIDERS,
  providerBaseUrl,
  providerFromModelId,
  providerHeaders,
  toPublicModelId,
  type RemoteProvider,
} from "@/lib/providers";
import type { ModelInfo } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIORITY = [
  "gpt-oss-120b:free",
  "deepseek-v4.1-flash:free",
  "deepseek-v4.1-flash-1017:free",
  "deepseek-v4-flash:free",
  "deepseek-v3.2:free",
  "glm-5.3-flash:free",
  "qwen3-coder-next:free",
  "minimax-m2.7:free",
  "qwen3.8-27b:free",
  "deepseek-v3.1:free",
];

const EXCLUDE =
  /embed|whisper|tts|moderation|rerank|retriever|guard|safety|detector|nvclip|gliner|pii|calibration|decider|reward|starcoder/i;

const VISION_HINT = /\bvl\b|-vl-|vlm|vision|omni|gemma-3|llava|multimodal/i;
const REASONING_HINT = /reason|think|\br1\b|-r1|qwq|nemotron|gpt-oss|minimax|kimi|glm|step-|inkling/i;

interface Cache {
  at: number;
  models: ModelInfo[];
}

const cache: Partial<Record<RemoteProvider, Cache>> = {};
const CACHE_MS = 10 * 60 * 1000;

const CURATED_FALLBACK: ModelInfo[] = [
  ...MODEL_OPTIONS,
  {
    id: "deepseek-v3.2:free",
    name: "DeepSeek V3.2",
    vendor: "DeepSeek · Free",
    description: "Higher-compute reasoning model with a 163k context window.",
    context: 163_840,
    reasoning: true,
    vision: false,
    free: true,
    available: true,
  },
  {
    id: "glm-5.3-flash:free",
    name: "GLM 5.3 Flash",
    vendor: "Z.ai · Free",
    description: "Multimodal flash model with a 1M context window.",
    context: 1_048_576,
    reasoning: true,
    vision: true,
    free: true,
    available: true,
  },
  {
    id: "qwen3-coder-next:free",
    name: "Qwen3 Coder Next",
    vendor: "Qwen · Free",
    description: "Coding-focused model tuned for agentic development.",
    context: 262_144,
    reasoning: false,
    vision: false,
    free: true,
    available: true,
  },
].map((model) => ({ ...model, provider: "unorouter" as const }));

const LITEROUTER_FALLBACK: ModelInfo[] = [
  {
    id: "deepseek-flash-thinking:free",
    name: "DeepSeek Flash Thinking",
    vendor: "DeepSeek · LiteRouter · Free",
    description: "Fast LiteRouter reasoning model with a free tier.",
    reasoning: true,
    free: true,
    available: true,
  },
  {
    id: "deepseek-v3.2:free",
    name: "DeepSeek V3.2",
    vendor: "DeepSeek · LiteRouter · Free",
    description: "Reasoning model with tool-call support on LiteRouter.",
    context: 163_840,
    reasoning: true,
    free: true,
    available: true,
  },
  {
    id: "deepseek-flash:free",
    name: "DeepSeek Flash",
    vendor: "DeepSeek · LiteRouter · Free",
    description: "Low-latency everyday chat model.",
    reasoning: false,
    free: true,
    available: true,
  },
  {
    id: "qwen3-coder-next:free",
    name: "Qwen3 Coder Next",
    vendor: "Qwen · LiteRouter · Free",
    description: "Coding-focused model tuned for agentic development.",
    reasoning: false,
    free: true,
    available: true,
  },
  {
    id: "glm-5.3-flash:free",
    name: "GLM 5.3 Flash",
    vendor: "Z.ai · LiteRouter · Free",
    description: "Multimodal flash model with a large context window.",
    reasoning: true,
    vision: true,
    free: true,
    available: true,
  },
  {
    id: "minimax-m2.7:free",
    name: "MiniMax M2.7",
    vendor: "MiniMax · LiteRouter · Free",
    description: "Reasoning model with tool-call support.",
    reasoning: true,
    free: true,
    available: true,
  },
].map((model) => ({
  ...model,
  id: `${LITEROUTER_PREFIX}${model.id}`,
  provider: "literouter" as const,
}));

function titleize(value: string): string {
  return value
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function prettyOwner(ownedBy: string): string {
  return ownedBy
    .replace(/-ai$/, "")
    .replace(/^z-ai$/i, "Z.ai")
    .replace(/^openai$/i, "OpenAI")
    .replace(/^deepseek$/i, "DeepSeek")
    .replace(/^qwen$/i, "Qwen")
    .replace(/^meta$/i, "Meta")
    .replace(/^mistralai$/i, "Mistral")
    .replace(/^minimax$/i, "MiniMax")
    .replace(/^google$/i, "Google");
}

function displayVendor(
  ownedBy: string | undefined,
  provider: RemoteProvider,
  isFree: boolean,
): string {
  const brand = PROVIDERS[provider].label;
  if (!ownedBy) return isFree ? `${brand} · Free` : brand;
  const pretty = prettyOwner(ownedBy);
  return `${pretty.charAt(0).toUpperCase()}${pretty.slice(1)} · ${brand}${isFree ? " · Free" : ""}`;
}

function toNum(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function modelName(raw: any, rawId: string, provider: RemoteProvider): string {
  const base = rawId.replace(/:free$/, "");
  if (provider === "nvidia") return titleize(base.split("/").pop() || base);
  const name = String(raw.display_name || raw.name || "");
  if (!name) return titleize(base.split("/").pop() || base);
  return provider === "openrouter" ? name.replace(/^[^:]+:\s*/, "").replace(/\s*\(free\)$/i, "") : name;
}

function toModel(raw: any, provider: RemoteProvider): ModelInfo | null {
  const rawId = typeof raw?.id === "string" ? raw.id : "";
  if (!rawId) return null;
  if (raw?.type && raw.type !== "chat") return null;
  if (EXCLUDE.test(rawId)) return null;
  if (raw?.endpoints?.chat_completions && raw.endpoints.chat_completions.status !== "supported") {
    return null;
  }
  const outputModalities = Array.isArray(raw?.architecture?.output_modalities)
    ? raw.architecture.output_modalities.map((m: unknown) => String(m).toLowerCase())
    : [];
  if (outputModalities.length && !outputModalities.includes("text")) return null;
  const capabilities = raw?.capabilities ?? {};
  const pricing = raw?.pricing ?? raw?.endpoint?.pricing ?? {};
  // OpenRouter prices per token; the picker shows price per 1M tokens.
  const priceScale = provider === "openrouter" ? 1_000_000 : 1;
  const scale = (v: number | undefined) => (v == null ? undefined : v * priceScale);
  const inputPrice = scale(toNum(pricing.prompt ?? pricing.input ?? pricing.input_price ?? raw?.input_price));
  const outputPrice = scale(toNum(pricing.completion ?? pricing.output ?? pricing.output_price ?? raw?.output_price));
  if ((inputPrice ?? 0) < 0 || (outputPrice ?? 0) < 0) return null;
  const isFree =
    rawId.endsWith(":free") ||
    provider === "nvidia" ||
    (provider === "openrouter" && inputPrice === 0 && outputPrice === 0);
  const id = toPublicModelId(provider, rawId);
  const modality = String(raw?.architecture?.modality ?? "").toLowerCase();
  const inputModalities = Array.isArray(raw?.architecture?.input_modalities)
    ? raw.architecture.input_modalities.map((m: unknown) => String(m).toLowerCase())
    : [];
  const vision = Boolean(
    capabilities.vision ||
      modality.includes("image") ||
      inputModalities.includes("image") ||
      (provider === "nvidia" && VISION_HINT.test(rawId)),
  );
  const maxOutput = toNum(raw?.max_output_tokens ?? raw?.top_provider?.max_completion_tokens ?? raw?.max_completion_tokens);
  const supported: unknown = raw?.supported_parameters;
  const reasoning = Boolean(
    capabilities.reasoning ??
      (Array.isArray(supported)
        ? supported.includes("reasoning") || supported.includes("include_reasoning")
        : provider === "nvidia"
          ? REASONING_HINT.test(rawId)
          : /reason/i.test(String(raw?.description ?? ""))),
  );
  const owner = raw.owned_by || (provider === "openrouter" ? rawId.split("/")[0] : undefined) || raw.provider || raw.top_provider?.name;
  return {
    id,
    name: modelName(raw, rawId, provider),
    vendor: displayVendor(owner, provider, isFree),
    provider,
    description: typeof raw.description === "string" ? raw.description.slice(0, 320) : undefined,
    context: typeof raw.context_window === "number" ? raw.context_window : toNum(raw?.context_length),
    maxOutput,
    reasoning,
    vision,
    free: isFree || raw?.pricing === "free" || raw?.is_free === true,
    recommended: false,
    available: raw?.available !== false,
    inputPrice,
    outputPrice,
  };
}

function rank(model: ModelInfo): number {
  const index = PRIORITY.indexOf(upstreamModelId(model.id));
  const providerIndex = REMOTE_PROVIDERS.indexOf(model.provider as RemoteProvider);
  const providerBase = Math.max(0, providerIndex) * 500;
  if (index !== -1) return providerBase + index;
  let score = providerBase + 100;
  if (model.recommended) score -= 20;
  if (model.free) score -= 10;
  if (model.reasoning) score -= 5;
  if (model.vision) score -= 3;
  return score;
}

export interface ProviderHealth {
  ok: boolean;
  source: "client" | "server" | "none";
  modelCount: number;
  fallback: boolean;
  error?: string;
}

interface ProviderLoadResult {
  models: ModelInfo[] | null;
  error?: string;
}

function describeHttpError(status: number): string {
  if (status === 401) return "Invalid API key (401)";
  if (status === 403) return "Access denied (403)";
  if (status === 404) return "Endpoint not found (404)";
  if (status === 429) return "Rate limited (429)";
  if (status >= 500) return `Provider error (${status})`;
  return `HTTP ${status}`;
}

async function loadProviderModels(
  provider: RemoteProvider,
  key: string,
  allowCache: boolean,
): Promise<ProviderLoadResult> {
  if (allowCache) {
    const hit = cache[provider];
    if (hit && Date.now() - hit.at < CACHE_MS) return { models: hit.models };
  }
  try {
    const res = await fetch(`${providerBaseUrl(provider)}/models`, {
      headers: { Authorization: `Bearer ${key}`, ...providerHeaders(provider) },
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) {
      return { models: null, error: describeHttpError(res.status) };
    }
    const json = (await res.json()) as any;
    const rawModels: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json?.models) ? json.models : [];
    const seen = new Set<string>();
    const models = rawModels
      .map((raw) => toModel(raw, provider))
      .filter((m): m is ModelInfo => Boolean(m))
      .filter((m) => {
        if (seen.has(m.id)) return false;
        seen.add(m.id);
        return true;
      })
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    if (allowCache) cache[provider] = { at: Date.now(), models };
    return { models };
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      return { models: null, error: "Connection timed out" };
    }
    return { models: null, error: "Could not reach provider" };
  }
}

function demoModel(): ModelInfo {
  return {
    id: "aurora-demo",
    name: "Aurora Demo",
    vendor: "Local · Offline",
    provider: "local",
    description: "Deterministic local stream — no network keys required.",
    context: 96_000,
    reasoning: true,
    vision: false,
    free: true,
    recommended: false,
    available: true,
  };
}

const STATIC_FALLBACK: Partial<Record<RemoteProvider, ModelInfo[]>> = {
  unorouter: CURATED_FALLBACK,
  literouter: LITEROUTER_FALLBACK,
};

function envDefaultModel(provider: RemoteProvider): string | undefined {
  if (provider === "unorouter") return process.env.UNOROUTER_MODEL || FALLBACK_MODEL.id;
  if (provider === "literouter") {
    const raw = process.env.LITEROUTER_MODEL || "deepseek-flash-thinking:free";
    return raw.startsWith(LITEROUTER_PREFIX) ? raw : `${LITEROUTER_PREFIX}${raw}`;
  }
  const raw = process.env[`${provider.toUpperCase()}_MODEL`];
  if (!raw) return undefined;
  return raw.startsWith(PROVIDERS[provider].prefix) ? raw : toPublicModelId(provider, raw);
}

export async function GET(req: Request): Promise<Response> {
  const providerStatus: Record<RemoteProvider, ProviderHealth> = {
    unorouter: { ok: false, source: "none", modelCount: 0, fallback: false },
    literouter: { ok: false, source: "none", modelCount: 0, fallback: false },
    openrouter: { ok: false, source: "none", modelCount: 0, fallback: false },
    nvidia: { ok: false, source: "none", modelCount: 0, fallback: false },
  };

  const keys = REMOTE_PROVIDERS.map((provider) => {
    const provided = req.headers.get(PROVIDERS[provider].header)?.trim().slice(0, 512) || "";
    const serverKey = process.env[PROVIDERS[provider].keyEnv] || "";
    const source: "client" | "server" | "none" = provided ? "client" : serverKey ? "server" : "none";
    return { provider, provided, source, key: provided || serverKey };
  }).filter((entry) => entry.key);

  if (!keys.length) {
    return Response.json({
      models: [FALLBACK_MODEL],
      mode: "demo",
      defaultModel: FALLBACK_MODEL.id,
      providerStatus,
    });
  }

  const loaded = await Promise.all(
    keys.map(({ provider, key, provided }) => loadProviderModels(provider, key, !provided)),
  );

  const liveModels: ModelInfo[] = [];
  keys.forEach(({ provider, source }, i) => {
    const res = loaded[i];
    if (res.models && res.models.length > 0) {
      providerStatus[provider] = {
        ok: true,
        source,
        modelCount: res.models.length,
        fallback: false,
      };
      liveModels.push(...res.models);
    } else {
      const fb = STATIC_FALLBACK[provider] ?? [];
      providerStatus[provider] = {
        ok: false,
        source,
        modelCount: fb.length,
        fallback: fb.length > 0,
        error: res.error ?? "No models returned",
      };
      liveModels.push(...fb);
    }
  });

  if (!liveModels.length) {
    return Response.json({
      models: [FALLBACK_MODEL],
      mode: "demo",
      defaultModel: FALLBACK_MODEL.id,
      providerStatus,
    });
  }

  const primary = keys[0].provider;
  const defaultModel =
    envDefaultModel(primary) ??
    liveModels.find((m) => m.provider === primary && m.free)?.id ??
    liveModels.find((m) => m.provider === primary)?.id ??
    liveModels[0].id;

  const defaultProvider = providerFromModelId(defaultModel) as RemoteProvider;
  const withDefault = liveModels.some((model) => model.id === defaultModel)
    ? liveModels
    : [
        {
          ...FALLBACK_MODEL,
          id: defaultModel,
          name: titleize(upstreamModelId(defaultModel).replace(/:free$/, "").split("/").pop() || defaultModel),
          vendor: `${PROVIDERS[defaultProvider].label}${defaultModel.endsWith(":free") ? " · Free" : ""}`,
          provider: defaultProvider,
          free: defaultModel.endsWith(":free"),
          recommended: false,
        },
        ...liveModels,
      ];

  const finalModels = [demoModel(), ...withDefault].map((model) => ({
    ...model,
    recommended: model.id === defaultModel,
  }));

  return Response.json({ models: finalModels, mode: "live", defaultModel, providerStatus });
}
