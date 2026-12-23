"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "@/lib/router";
import type { Conversation, ModelInfo, ViewPreferences } from "@/lib/types";
import type { RemoteProvider } from "@/lib/providers";
import type { ProviderStatusMap } from "@/hooks/useModels";
import {
  conversationToMarkdown,
  conversationToJSON,
  downloadConversationJSON,
  downloadConversationMarkdown,
} from "@/lib/export";
import {
  friendlyModelName,
  getConversationStats,
  MAX_CONTEXT_CHARS,
  contextPercent,
  modelProvider,
  providerLabel,
} from "@/lib/chat";
import { copyText, formatBytes, formatDate, formatTime, relativeTime } from "@/lib/utils";
import {
  AlertIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  DatabaseIcon,
  DownloadIcon,
  ExternalIcon,
  EyeIcon,
  EyeOffIcon,
  FileIcon,
  KeyIcon,
  LockIcon,
  RefreshIcon,
  ScaleIcon,
  ShieldIcon,
  SlidersIcon,
  SparklesIcon,
  TrashIcon,
  XIcon,
} from "@/components/ui/icons";
import { AttachmentChips } from "./AttachmentChips";
import Modal from "@/components/ui/Modal";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { useToast } from "@/components/ui/Toast";
import styles from "./InfoPanel.module.css";

type InfoTab = "overview" | "keys" | "settings";

interface ProviderMeta {
  id: RemoteProvider;
  label: string;
  code: string;
  host: string;
  prefixNote: string;
  docsUrl: string;
  placeholder: string;
}

const PROVIDER_META: ProviderMeta[] = [
  {
    id: "unorouter",
    label: "UnoRouter",
    code: "UR",
    host: "api.unorouter.com",
    prefixNote: "Default unprefixed model IDs",
    docsUrl: "https://unorouter.com",
    placeholder: "sk-uno-...",
  },
  {
    id: "literouter",
    label: "LiteRouter",
    code: "LR",
    host: "api.literouter.com",
    prefixNote: "Models appear as literouter/…",
    docsUrl: "https://literouter.com",
    placeholder: "sk-lite-...",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    code: "OR",
    host: "openrouter.ai",
    prefixNote: "Models appear as openrouter/…",
    docsUrl: "https://openrouter.ai/keys",
    placeholder: "sk-or-v1-...",
  },
  {
    id: "nvidia",
    label: "NVIDIA NIM",
    code: "NV",
    host: "build.nvidia.com",
    prefixNote: "Models appear as nvidia/…:free",
    docsUrl: "https://build.nvidia.com/explore/discover",
    placeholder: "nvapi-...",
  },
];

interface InfoPanelProps {
  conversation: Conversation | null;
  models: ModelInfo[];
  model?: string;
  mode: "live" | "demo";
  modelsLoading?: boolean;
  providerStatus?: ProviderStatusMap;
  onRefreshModels?: () => void;
  prefs: ViewPreferences;
  onPrefsChange: (patch: Partial<ViewPreferences>) => void;
  shareUrl: string;
  storageBytes: number;
  attachmentBytes: number;
  conversationCount: number;
  onClose: () => void;
  onClearAll: () => void;
  onDeleteConversation: () => void;
  apiKey?: string;
  onApiKeyChange?: (value: string) => void;
  literouterKey?: string;
  onLiterouterKeyChange?: (value: string) => void;
  openrouterKey?: string;
  onOpenrouterKeyChange?: (value: string) => void;
  nvidiaKey?: string;
  onNvidiaKeyChange?: (value: string) => void;
  onClearAllKeys?: () => void;
}

function maskKey(key: string): string {
  const clean = key.trim();
  if (!clean) return "";
  if (clean.length <= 10) return `${clean.slice(0, 2)}${"•".repeat(Math.max(4, clean.length - 4))}${clean.slice(-2)}`;
  return `${clean.slice(0, 6)}••••${clean.slice(-4)}`;
}

function cleanPastedKey(raw: string): string {
  return raw.trim().replace(/^['"]|['"]$/g, "").replace(/\s+/g, "");
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className={styles["info-stat"]}>
      <span className={styles["info-stat-value"]}>{value}</span>
      <span className={styles["info-stat-label"]}>{label}</span>
      {hint ? <span className={styles["info-stat-hint"]}>{hint}</span> : null}
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className={styles["pref-row"]}>
      <span className={styles["pref-copy"]}>
        <span className={styles["pref-label"]}>{label}</span>
        <span className={styles["pref-hint"]}>{hint}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`${styles["switch"]}${checked ? ` ${styles["is-on"]}` : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span className={styles["switch-thumb"]} />
      </button>
    </label>
  );
}

export default function InfoPanel({
  conversation,
  models,
  model,
  mode,
  modelsLoading = false,
  providerStatus,
  onRefreshModels,
  prefs,
  onPrefsChange,
  shareUrl,
  storageBytes,
  attachmentBytes,
  conversationCount,
  onClose,
  onClearAll,
  onDeleteConversation,
  apiKey = "",
  onApiKeyChange,
  literouterKey = "",
  onLiterouterKeyChange,
  openrouterKey = "",
  onOpenrouterKeyChange,
  nvidiaKey = "",
  onNvidiaKeyChange,
  onClearAllKeys,
}: InfoPanelProps) {
  const { notify } = useToast();
  const [tab, setTab] = useState<InfoTab>("overview");
  const [selectedProvider, setSelectedProvider] = useState<RemoteProvider>("openrouter");
  const [draftKey, setDraftKey] = useState("");
  const [showDraftKey, setShowDraftKey] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmClearKeys, setConfirmClearKeys] = useState(false);

  const keyMap: Record<RemoteProvider, string> = useMemo(
    () => ({
      unorouter: apiKey,
      literouter: literouterKey,
      openrouter: openrouterKey,
      nvidia: nvidiaKey,
    }),
    [apiKey, literouterKey, openrouterKey, nvidiaKey],
  );

  const setterMap: Record<RemoteProvider, ((value: string) => void) | undefined> = {
    unorouter: onApiKeyChange,
    literouter: onLiterouterKeyChange,
    openrouter: onOpenrouterKeyChange,
    nvidia: onNvidiaKeyChange,
  };

  useEffect(() => {
    setDraftKey(keyMap[selectedProvider] ?? "");
    setShowDraftKey(false);
  }, [selectedProvider, keyMap]);

  const activeMeta = PROVIDER_META.find((p) => p.id === selectedProvider) ?? PROVIDER_META[0];
  const savedKey = keyMap[selectedProvider] ?? "";
  const cleanedDraft = cleanPastedKey(draftKey);
  const isDirty = cleanedDraft !== savedKey.trim();
  const activeStatus = providerStatus?.[selectedProvider];

  const configuredCount = useMemo(
    () =>
      PROVIDER_META.filter(
        (p) => Boolean(keyMap[p.id]?.trim()) || providerStatus?.[p.id]?.source === "server",
      ).length,
    [keyMap, providerStatus],
  );

  const connectedCount = useMemo(
    () => PROVIDER_META.filter((p) => Boolean(providerStatus?.[p.id]?.ok)).length,
    [providerStatus],
  );

  const stats = useMemo(() => getConversationStats(conversation), [conversation]);
  const attachments = useMemo(
    () => (conversation?.messages ?? []).flatMap((message) => message.attachments ?? []),
    [conversation],
  );
  const context = Math.min(MAX_CONTEXT_CHARS, stats.characters);
  const contextPct = contextPercent(context);
  const storagePct = Math.min(100, Math.round((storageBytes / (5 * 1024 * 1024)) * 100));
  const activeModelId = conversation?.model ?? model;
  const modelLabel = activeModelId ? friendlyModelName(activeModelId, models) : "No model";
  const resolvedProvider = activeModelId
    ? models.find((m) => m.id === activeModelId)?.provider ?? modelProvider(activeModelId)
    : "local";
  const providerName = mode === "live" && resolvedProvider !== "local"
    ? providerLabel(resolvedProvider)
    : "Local demo";
  const title = conversation?.title ?? "No conversation";

  const copy = async (value: string, key: string, message: string) => {
    const ok = await copyText(value);
    if (!ok) {
      notify("Could not access the clipboard.", "error");
      return;
    }
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1700);
    notify(message, "success");
  };

  const handleSaveKey = () => {
    if (cleanedDraft && cleanedDraft.length < 8) {
      notify("That key looks too short. Please paste the full API key.", "error");
      return;
    }
    setterMap[selectedProvider]?.(cleanedDraft);
    notify(
      cleanedDraft
        ? `${activeMeta.label} key saved — verifying models…`
        : `${activeMeta.label} key removed.`,
      cleanedDraft ? "success" : "info",
    );
  };

  const handlePasteKey = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = cleanPastedKey(text);
      if (!cleaned) {
        notify("Clipboard is empty.", "info");
        return;
      }
      setDraftKey(cleaned);
      notify("Key pasted. Click Save to apply.", "info");
    } catch {
      notify("Clipboard permission denied — paste directly into the field.", "error");
    }
  };

  const handleRemoveKey = (id: RemoteProvider) => {
    setterMap[id]?.("");
    const meta = PROVIDER_META.find((p) => p.id === id);
    notify(`${meta?.label ?? id} key removed.`, "info");
  };

  const getProviderStateLabel = (id: RemoteProvider) => {
    const status = providerStatus?.[id];
    const hasLocalKey = Boolean(keyMap[id]?.trim());
    if (modelsLoading && (hasLocalKey || status?.source === "server")) {
      return { text: "Checking…", tone: "busy" as const };
    }
    if (status?.ok) {
      return { text: `Live · ${status.modelCount}`, tone: "ok" as const };
    }
    if (status?.error) {
      return { text: status.fallback ? "Fallback" : "Error", tone: "error" as const };
    }
    if (hasLocalKey) {
      return { text: "Saved", tone: "idle" as const };
    }
    return { text: "Not set", tone: "off" as const };
  };

  const anyClientKey = PROVIDER_META.some((p) => Boolean(keyMap[p.id]?.trim()));

  return (
    <aside className={styles["info-panel"]} aria-label="Conversation information">
      <div className={styles["info-head"]}>
        <div>
          <h2 className={styles["info-title"]}>Details</h2>
          <p className={styles["info-sub"]}>Metadata, API vault, and preferences.</p>
        </div>
        <button type="button" className={`icon-btn ${styles["subtle"]}`} onClick={onClose} aria-label="Close info panel">
          <XIcon size={16} />
        </button>
      </div>

      <div className={styles["info-tabs"]} role="tablist" aria-label="Details sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "overview"}
          className={`${styles["info-tab"]}${tab === "overview" ? ` ${styles["is-active"]}` : ""}`}
          onClick={() => setTab("overview")}
        >
          Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "keys"}
          className={`${styles["info-tab"]}${tab === "keys" ? ` ${styles["is-active"]}` : ""}`}
          onClick={() => setTab("keys")}
        >
          <span>API Keys</span>
          {configuredCount > 0 ? (
            <span className={styles["info-tab-count"]}>{connectedCount > 0 ? connectedCount : configuredCount}</span>
          ) : null}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "settings"}
          className={`${styles["info-tab"]}${tab === "settings" ? ` ${styles["is-active"]}` : ""}`}
          onClick={() => setTab("settings")}
        >
          Settings
        </button>
      </div>

      <div className={styles["info-scroll"]}>
        {tab === "overview" ? (
          <>
            <section className={styles["info-section"]}>
              <div className={styles["info-conv-card"]}>
                <span className={styles["info-conv-icon"]}>
                  <SparklesIcon size={17} />
                </span>
                <div className={styles["info-conv-copy"]}>
                  <h3>{title}</h3>
                  <p>
                    {modelLabel} · {providerName} · updated{" "}
                    {conversation ? relativeTime(conversation.updatedAt) : "—"}
                  </p>
                </div>
              </div>
            </section>

            <section className={styles["info-section"]}>
              <div className={styles["info-section-row"]}>
                <h3 className={styles["info-section-title"]}>
                  <KeyIcon size={14} /> Model Routing
                </h3>
                <button
                  type="button"
                  className={styles["info-link-btn"]}
                  onClick={() => setTab("keys")}
                >
                  Manage keys
                </button>
              </div>
              <div className={styles["vault-summary-card"]}>
                <div className={styles["vault-summary-text"]}>
                  <strong>
                    {mode === "live"
                      ? `${connectedCount || configuredCount} provider${(connectedCount || configuredCount) === 1 ? "" : "s"} active`
                      : "Demo mode active"}
                  </strong>
                  <span>
                    {mode === "live"
                      ? `${models.length} models loaded across your vault.`
                      : "Add a provider key to unlock live streaming models."}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => setTab("keys")}
                >
                  {configuredCount > 0 ? "Edit" : "Add key"}
                </button>
              </div>
            </section>

            <section className={styles["info-section"]}>
              <h3 className={styles["info-section-title"]}>
                <DatabaseIcon size={14} /> Metrics
              </h3>
              <div className={styles["info-stats"]}>
                <Stat
                  label="Messages"
                  value={String(stats.messages)}
                  hint={`${stats.userMessages} you / ${stats.assistantMessages} Aurora`}
                />
                <Stat label="Words" value={stats.words.toLocaleString("en-US")} />
                <Stat label="Est. tokens" value={stats.tokens.toLocaleString("en-US")} />
                <Stat
                  label="Attachments"
                  value={String(stats.attachments)}
                  hint={formatBytes(stats.attachmentBytes)}
                />
              </div>
              <div className={styles["meter"]}>
                <div className={styles["meter-head"]}>
                  <span>Context budget</span>
                  <span>{contextPct}%</span>
                </div>
                <div
                  className={styles["meter-track"]}
                  role="progressbar"
                  aria-valuenow={contextPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span
                    className={`${styles["meter-fill"]}${contextPct > 85 ? ` ${styles["is-hot"]}` : ""}`}
                    style={{ width: contextPct > 0 ? `${Math.max(2, contextPct)}%` : "0%" }}
                  />
                </div>
                <p className={styles["meter-foot"]}>
                  ~{context.toLocaleString("en-US")} of {MAX_CONTEXT_CHARS.toLocaleString("en-US")} chars · oldest turns trimmed first
                </p>
              </div>
            </section>

            <section className={styles["info-section"]}>
              <h3 className={styles["info-section-title"]}>
                <ExternalIcon size={14} /> Share link
              </h3>
              <div className={styles["share-box"]}>
                <code>{shareUrl || "—"}</code>
                <button
                  type="button"
                  className={`icon-btn ${styles["subtle"]}`}
                  onClick={() => void copy(shareUrl, "link", "Conversation link copied.")}
                  aria-label="Copy conversation link"
                  disabled={!shareUrl}
                >
                  {copied === "link" ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                </button>
              </div>
              <p className={styles["info-note"]}>
                <LockIcon size={12} /> Local thread link stored in this browser profile.
              </p>
            </section>

            <section className={styles["info-section"]}>
              <h3 className={styles["info-section-title"]}>
                <DownloadIcon size={14} /> Export
              </h3>
              <div className={styles["export-grid"]}>
                <button
                  type="button"
                  className={styles["export-btn"]}
                  disabled={!conversation}
                  onClick={() => {
                    if (!conversation) return;
                    void copy(conversationToMarkdown(conversation), "thread", "Thread copied as Markdown.");
                  }}
                >
                  <span className={styles["export-icon"]}>{copied === "thread" ? <CheckIcon size={16} /> : <CopyIcon size={16} />}</span>
                  <span>
                    <strong>Copy thread</strong>
                    <small>Markdown</small>
                  </span>
                </button>
                <button
                  type="button"
                  className={styles["export-btn"]}
                  disabled={!conversation}
                  onClick={() => {
                    if (!conversation) return;
                    downloadConversationMarkdown(conversation);
                    notify("Markdown download started.", "success");
                  }}
                >
                  <span className={styles["export-icon"]}><DownloadIcon size={16} /></span>
                  <span>
                    <strong>Download MD</strong>
                    <small>.md file</small>
                  </span>
                </button>
                <button
                  type="button"
                  className={styles["export-btn"]}
                  disabled={!conversation}
                  onClick={() => {
                    if (!conversation) return;
                    downloadConversationJSON(conversation);
                    notify("JSON download started.", "success");
                  }}
                >
                  <span className={styles["export-icon"]}><FileIcon size={16} /></span>
                  <span>
                    <strong>Download JSON</strong>
                    <small>Metadata</small>
                  </span>
                </button>
                <button
                  type="button"
                  className={styles["export-btn"]}
                  disabled={!conversation}
                  onClick={() => {
                    if (!conversation) return;
                    void copy(conversationToJSON(conversation), "json", "Thread copied as JSON.");
                  }}
                >
                  <span className={styles["export-icon"]}>{copied === "json" ? <CheckIcon size={16} /> : <CopyIcon size={16} />}</span>
                  <span>
                    <strong>Copy JSON</strong>
                    <small>Clipboard</small>
                  </span>
                </button>
              </div>
            </section>

            {attachments.length ? (
              <section className={styles["info-section"]}>
                <h3 className={styles["info-section-title"]}>
                  <FileIcon size={14} /> Attachments
                  <span className={styles["info-count"]}>{attachments.length}</span>
                </h3>
                <AttachmentChips attachments={attachments} />
                <p className={styles["info-note"]}>
                  Total {formatBytes(stats.attachmentBytes)}. Excerpts trim first when storage fills.
                </p>
              </section>
            ) : null}

            <section className={styles["info-section"]}>
              <h3 className={styles["info-section-title"]}>
                <ClockIcon size={14} /> Timeline
              </h3>
              <ul className={styles["timeline"]}>
                <li>
                  <span>Created</span>
                  <strong>{conversation ? formatDate(conversation.createdAt) : "—"}</strong>
                </li>
                <li>
                  <span>Last message</span>
                  <strong>
                    {conversation?.messages.length
                      ? formatTime(conversation.messages[conversation.messages.length - 1].createdAt)
                      : "—"}
                  </strong>
                </li>
                <li>
                  <span>Routing</span>
                  <strong>{providerName}</strong>
                </li>
              </ul>
            </section>

            <section className={styles["info-section"]}>
              <h3 className={styles["info-section-title"]}>
                <ScaleIcon size={14} /> Legal
              </h3>
              <div className={styles["legal-links"]}>
                <Link href="/terms">
                  Terms of Service <ExternalIcon size={13} />
                </Link>
                <Link href="/privacy">
                  Privacy Policy <ExternalIcon size={13} />
                </Link>
              </div>
            </section>
          </>
        ) : null}

        {tab === "keys" ? (
          <>
            <section className={styles["info-section"]}>
              <div className={styles["vault-banner"]}>
                <div className={styles["vault-banner-head"]}>
                  <span className={styles["vault-banner-icon"]}>
                    <ShieldIcon size={16} />
                  </span>
                  <div className={styles["vault-banner-copy"]}>
                    <strong>API Key Vault</strong>
                    <span>
                      {connectedCount > 0
                        ? `${connectedCount} of 4 providers live`
                        : configuredCount > 0
                          ? `${configuredCount} configured`
                          : "Local demo · no keys saved"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`icon-btn ${styles["subtle"]}`}
                    onClick={() => {
                      onRefreshModels?.();
                      notify("Refreshing provider catalogs…", "info");
                    }}
                    disabled={modelsLoading}
                    aria-label="Test and refresh providers"
                    title="Test & refresh providers"
                  >
                    <RefreshIcon size={15} className={modelsLoading ? styles["is-spinning"] : ""} />
                  </button>
                </div>
                <p className={styles["vault-banner-note"]}>
                  Keys are stored in this browser&apos;s local storage and forwarded only through
                  your app server to fetch models and stream replies.
                </p>
              </div>
            </section>

            <section className={styles["info-section"]}>
              <div className={styles["info-section-row"]}>
                <h3 className={styles["info-section-title"]}>Select provider</h3>
                <span className={styles["vault-count-label"]}>{configuredCount}/4 set</span>
              </div>
              <div className={styles["vault-grid"]} role="tablist" aria-label="Choose API provider">
                {PROVIDER_META.map((provider) => {
                  const st = getProviderStateLabel(provider.id);
                  const isSelected = selectedProvider === provider.id;
                  return (
                    <button
                      key={provider.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      className={`${styles["vault-tile"]}${isSelected ? ` ${styles["is-selected"]}` : ""} ${styles[`tone-${st.tone}`]}`}
                      onClick={() => setSelectedProvider(provider.id)}
                    >
                      <span className={styles["vault-tile-top"]}>
                        <span className={styles["vault-code"]}>{provider.code}</span>
                        <span className={`${styles["vault-state"]} ${styles[`tone-${st.tone}`]}`}>
                          {st.tone === "ok" ? <CheckIcon size={11} /> : null}
                          {st.tone === "error" ? <AlertIcon size={11} /> : null}
                          {st.text}
                        </span>
                      </span>
                      <span className={styles["vault-tile-name"]}>{provider.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className={styles["info-section"]}>
              <div className={styles["vault-editor"]}>
                <div className={styles["vault-editor-head"]}>
                  <div>
                    <h3>{activeMeta.label}</h3>
                    <span className={styles["vault-editor-host"]}>{activeMeta.host}</span>
                  </div>
                  <a
                    className={styles["vault-get-link"]}
                    href={activeMeta.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Get key <ArrowUpRightIcon size={12} />
                  </a>
                </div>

                {savedKey ? (
                  <div className={styles["vault-saved-row"]}>
                    <span className={styles["vault-saved-label"]}>Saved key</span>
                    <code>{maskKey(savedKey)}</code>
                  </div>
                ) : activeStatus?.source === "server" ? (
                  <div className={`${styles["vault-saved-row"]} ${styles["is-server"]}`}>
                    <span className={styles["vault-saved-label"]}>Server env key active</span>
                    <span>Override below</span>
                  </div>
                ) : null}

                <label className={styles["vault-field-label"]} htmlFor={`vault-input-${activeMeta.id}`}>
                  API key
                </label>
                <div className={styles["vault-input-wrap"]}>
                  <input
                    id={`vault-input-${activeMeta.id}`}
                    className={styles["vault-input"]}
                    type={showDraftKey ? "text" : "password"}
                    value={draftKey}
                    onChange={(e) => setDraftKey(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (isDirty) handleSaveKey();
                      }
                    }}
                    placeholder={activeMeta.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    className={`icon-btn ${styles["subtle"]}`}
                    onClick={() => setShowDraftKey((prev) => !prev)}
                    aria-label={showDraftKey ? "Hide API key" : "Show API key"}
                    title={showDraftKey ? "Hide" : "Show"}
                  >
                    {showDraftKey ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
                  </button>
                  <button
                    type="button"
                    className={`icon-btn ${styles["subtle"]}`}
                    onClick={() => void handlePasteKey()}
                    aria-label="Paste key from clipboard"
                    title="Paste"
                  >
                    <CopyIcon size={14} />
                  </button>
                </div>

                <div className={styles["vault-actions"]}>
                  <button
                    type="button"
                    className={`btn primary small ${styles["vault-save-btn"]}`}
                    onClick={handleSaveKey}
                    disabled={!isDirty}
                  >
                    {!cleanedDraft && savedKey ? (
                      "Remove key"
                    ) : (
                      <>
                        <CheckIcon size={13} />
                        Save &amp; verify
                      </>
                    )}
                  </button>
                  {savedKey ? (
                    <button
                      type="button"
                      className="btn ghost small"
                      onClick={() => handleRemoveKey(activeMeta.id)}
                    >
                      Clear
                    </button>
                  ) : null}
                </div>

                {activeStatus?.ok ? (
                  <p className={`${styles["vault-feedback"]} ${styles["is-ok"]}`}>
                    <CheckIcon size={13} /> Connected · {activeStatus.modelCount} live models available
                  </p>
                ) : activeStatus?.error ? (
                  <p className={`${styles["vault-feedback"]} ${styles["is-error"]}`}>
                    <AlertIcon size={13} /> {activeStatus.error}
                    {activeStatus.fallback ? " — showing curated fallback list." : ""}
                  </p>
                ) : (
                  <p className={styles["vault-hint"]}>{activeMeta.prefixNote}. Press Enter or click Save to verify.</p>
                )}
              </div>
            </section>

            {anyClientKey ? (
              <section className={styles["info-section"]}>
                <div className={styles["info-section-row"]}>
                  <h3 className={styles["info-section-title"]}>Saved in browser</h3>
                  <button
                    type="button"
                    className={`${styles["info-link-btn"]} ${styles["is-danger"]}`}
                    onClick={() => setConfirmClearKeys(true)}
                  >
                    Clear all
                  </button>
                </div>
                <div className={styles["vault-saved-list"]}>
                  {PROVIDER_META.filter((p) => Boolean(keyMap[p.id]?.trim())).map((p) => (
                    <div className={styles["vault-saved-item"]} key={p.id}>
                      <div className={styles["vault-saved-item-info"]}>
                        <strong>{p.label}</strong>
                        <code>{maskKey(keyMap[p.id])}</code>
                      </div>
                      <button
                        type="button"
                        className={`icon-btn ${styles["subtle"]}`}
                        onClick={() => handleRemoveKey(p.id)}
                        aria-label={`Remove ${p.label} key`}
                        title="Remove"
                      >
                        <TrashIcon size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        ) : null}

        {tab === "settings" ? (
          <>
            <section className={styles["info-section"]}>
              <h3 className={styles["info-section-title"]}>
                <SlidersIcon size={14} /> Display
              </h3>
              <div className={styles["pref-list"]}>
                <Toggle
                  label="Line numbers"
                  hint="Show a gutter inside code blocks"
                  checked={prefs.lineNumbers}
                  onChange={(next) => onPrefsChange({ lineNumbers: next })}
                />
                <Toggle
                  label="Wrap code"
                  hint="Wrap long lines instead of scrolling"
                  checked={prefs.wrapCode}
                  onChange={(next) => onPrefsChange({ wrapCode: next })}
                />
                <Toggle
                  label="Timestamps"
                  hint="Show local time beside messages"
                  checked={prefs.showTimestamps}
                  onChange={(next) => onPrefsChange({ showTimestamps: next })}
                />
              </div>
              <div className={styles["theme-row"]}>
                <span>
                  <strong>Theme</strong>
                  <small>Synced across the workspace</small>
                </span>
                <ThemeToggle />
              </div>
            </section>

            <section className={styles["info-section"]}>
              <h3 className={styles["info-section-title"]}>
                <DatabaseIcon size={14} /> Storage
              </h3>
              <div className={styles["meter"]}>
                <div className={styles["meter-head"]}>
                  <span>
                    {conversationCount} {conversationCount === 1 ? "conversation" : "conversations"}
                  </span>
                  <span>{formatBytes(storageBytes)}</span>
                </div>
                <div
                  className={styles["meter-track"]}
                  role="progressbar"
                  aria-valuenow={storagePct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span
                    className={`${styles["meter-fill"]}${storagePct > 85 ? ` ${styles["is-hot"]}` : ""}`}
                    style={{ width: storagePct > 0 ? `${Math.max(2, storagePct)}%` : "0%" }}
                  />
                </div>
                <p className={styles["meter-foot"]}>
                  Attachments use {formatBytes(attachmentBytes)} · saved in browser localStorage.
                </p>
              </div>
            </section>

            <section className={`${styles["info-section"]} ${styles["danger-zone"]}`}>
              <h3 className={styles["info-section-title"]}>
                <TrashIcon size={14} /> Danger zone
              </h3>
              <button
                type="button"
                className={styles["danger-btn"]}
                disabled={!conversation}
                onClick={() => setConfirmDelete(true)}
              >
                Delete this conversation
              </button>
              <button type="button" className={`${styles["danger-btn"]} ${styles["subtle"]}`} onClick={() => setConfirmClear(true)}>
                Clear all conversations
              </button>
            </section>
          </>
        ) : null}
      </div>

      <Modal
        open={confirmDelete}
        title="Delete this conversation?"
        description="This removes the thread from this browser. Export a copy first if you need it."
        tone="danger"
        size="sm"
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <button type="button" className="btn ghost" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                setConfirmDelete(false);
                onDeleteConversation();
              }}
            >
              Delete thread
            </button>
          </>
        }
      />

      <Modal
        open={confirmClear}
        title="Clear all conversations?"
        description="Every conversation and attachment in this browser will be removed. This cannot be undone."
        tone="danger"
        size="sm"
        onClose={() => setConfirmClear(false)}
        footer={
          <>
            <button type="button" className="btn ghost" onClick={() => setConfirmClear(false)}>
              Keep conversations
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                setConfirmClear(false);
                onClearAll();
              }}
            >
              Clear everything
            </button>
          </>
        }
      />

      <Modal
        open={confirmClearKeys}
        title="Clear all saved API keys?"
        description="All provider keys saved in this browser will be removed. Aurora will fall back to demo mode unless server keys are set."
        tone="danger"
        size="sm"
        onClose={() => setConfirmClearKeys(false)}
        footer={
          <>
            <button type="button" className="btn ghost" onClick={() => setConfirmClearKeys(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                setConfirmClearKeys(false);
                if (onClearAllKeys) {
                  onClearAllKeys();
                } else {
                  PROVIDER_META.forEach((p) => setterMap[p.id]?.(""));
                }
                notify("All saved API keys cleared.", "info");
              }}
            >
              Clear keys
            </button>
          </>
        }
      />
    </aside>
  );
}
