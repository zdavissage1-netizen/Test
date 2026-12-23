import type { ModelProvider } from "./types";

export type RemoteProvider = Exclude<ModelProvider, "local">;

export interface ProviderConfig {
  id: RemoteProvider;
  label: string;
  prefix: string;
  defaultBaseUrl: string;
  baseUrlEnv: string;
  keyEnv: string;
  header: string;
  host: string;
}

export const PROVIDERS: Record<RemoteProvider, ProviderConfig> = {
  unorouter: {
    id: "unorouter",
    label: "UnoRouter",
    prefix: "",
    defaultBaseUrl: "https://api.unorouter.com/v1",
    baseUrlEnv: "UNOROUTER_BASE_URL",
    keyEnv: "UNOROUTER_API_KEY",
    header: "x-unorouter-key",
    host: "api.unorouter.com",
  },
  literouter: {
    id: "literouter",
    label: "LiteRouter",
    prefix: "literouter/",
    defaultBaseUrl: "https://api.literouter.com/v1",
    baseUrlEnv: "LITEROUTER_BASE_URL",
    keyEnv: "LITEROUTER_API_KEY",
    header: "x-literouter-key",
    host: "api.literouter.com",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    prefix: "openrouter/",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    baseUrlEnv: "OPENROUTER_BASE_URL",
    keyEnv: "OPENROUTER_API_KEY",
    header: "x-openrouter-key",
    host: "openrouter.ai",
  },
  nvidia: {
    id: "nvidia",
    label: "NVIDIA",
    prefix: "nvidia/",
    defaultBaseUrl: "https://integrate.api.nvidia.com/v1",
    baseUrlEnv: "NVIDIA_BASE_URL",
    keyEnv: "NVIDIA_API_KEY",
    header: "x-nvidia-key",
    host: "integrate.api.nvidia.com",
  },
};

export const REMOTE_PROVIDERS: RemoteProvider[] = ["unorouter", "literouter", "openrouter", "nvidia"];

const PREFIXED: RemoteProvider[] = ["literouter", "openrouter", "nvidia"];

export function providerFromModelId(id: string): ModelProvider {
  if (id === "aurora-demo") return "local";
  return PREFIXED.find((p) => id.startsWith(PROVIDERS[p].prefix)) ?? "unorouter";
}

/**
 * NVIDIA's hosted API is free for developers but its IDs carry no `:free` tag,
 * so we add one for display and strip it again before calling upstream.
 */
export function toPublicModelId(provider: RemoteProvider, rawId: string): string {
  const base = `${PROVIDERS[provider].prefix}${rawId}`;
  if (provider === "nvidia" && !rawId.endsWith(":free")) return `${base}:free`;
  return base;
}

export function toUpstreamModelId(id: string): string {
  const provider = providerFromModelId(id);
  if (provider === "local") return id;
  const stripped = id.slice(PROVIDERS[provider].prefix.length);
  return provider === "nvidia" ? stripped.replace(/:free$/, "") : stripped;
}

export function providerBaseUrl(provider: RemoteProvider): string {
  const config = PROVIDERS[provider];
  return (process.env[config.baseUrlEnv] || config.defaultBaseUrl).replace(/\/$/, "");
}

export function providerHeaders(provider: RemoteProvider): Record<string, string> {
  if (provider !== "openrouter") return {};
  return { "X-Title": "Aurora", "HTTP-Referer": process.env.APP_URL || "https://aurora.local" };
}
