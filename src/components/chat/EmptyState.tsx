"use client";

import React from "react";
import {
  BrainIcon,
  DownloadIcon,
  FileIcon,
  GlobeIcon,
  ImageIcon,
  LockIcon,
  SparklesIcon,
  TableIcon,
  ZapIcon,
} from "@/components/ui/icons";
import styles from "./EmptyState.module.css";

interface EmptyStateProps {
  onPrompt: (prompt: string) => void;
  modelName: string;
  provider: string;
  mode: "live" | "demo";
}

const SUGGESTIONS = [
  {
    icon: <SparklesIcon size={18} />,
    title: "Markdown playground",
    body: "See headings, tables, task lists, quotes, and links in one answer.",
    prompt: "Show me the full Markdown playground and explain what the renderer supports.",
  },
  {
    icon: <ZapIcon size={18} />,
    title: "Every language",
    body: "TypeScript, JSON, Bash, Python, SQL, HTML, CSS, YAML — all highlighted.",
    prompt: "Show syntax highlighting for every language the workspace supports.",
  },
  {
    icon: <FileIcon size={18} />,
    title: "Attachments",
    body: "Drag files, paste long text, and see how limits are enforced.",
    prompt: "Explain the attachment limits and how drag, drop, and paste work.",
  },
  {
    icon: <DownloadIcon size={18} />,
    title: "Export a thread",
    body: "Copy messages or download the whole conversation as Markdown or JSON.",
    prompt: "Design a conversation export flow with Markdown and JSON downloads.",
  },
];

const CHIPS = [
  { icon: <BrainIcon size={13} />, label: "Reasoning traces" },
  { icon: <TableIcon size={13} />, label: "GFM tables" },
  { icon: <GlobeIcon size={13} />, label: "Stable /c/ links" },
  { icon: <ImageIcon size={13} />, label: "Image context" },
  { icon: <LockIcon size={13} />, label: "Local-first history" },
];

export default function EmptyState({ onPrompt, modelName, provider, mode }: EmptyStateProps) {
  return (
    <div className={styles["empty-state"]}>
      <div className={styles["empty-glow"]} aria-hidden="true" />
      <div className={styles["empty-orb-wrap"]} aria-hidden="true">
        <span className={styles["empty-orb"]} />
        <span className={`${styles["empty-orbit"]} ${styles["orbit-a"]}`} />
        <span className={`${styles["empty-orbit"]} ${styles["orbit-b"]}`} />
        <span className={`${styles["empty-star"]} ${styles["star-a"]}`} />
        <span className={`${styles["empty-star"]} ${styles["star-b"]}`} />
        <span className={`${styles["empty-star"]} ${styles["star-c"]}`} />
      </div>

      <p className={styles["empty-kicker"]}>
        <span className={styles["live-dot"]} />
        {mode === "live" ? `Connected to ${provider}` : "Local demo mode"} · {modelName}
      </p>
      <h1 className={styles["empty-title"]}>
        What should we <span className="gradient-text">explore</span> today?
      </h1>
      <p className={styles["empty-sub"]}>
        Ask anything, attach a file, or start with one of these. Answers stream in as they are written,
        with a separate reasoning trace when the model exposes one.
      </p>

      <div className={styles["suggestion-grid"]}>
        {SUGGESTIONS.map((suggestion, index) => (
          <button
            type="button"
            className={styles["suggestion-card"]}
            key={suggestion.title}
            onClick={() => onPrompt(suggestion.prompt)}
            style={{ animationDelay: `${index * 70}ms` }}
          >
            <span className={styles["suggestion-icon"]}>{suggestion.icon}</span>
            <span className={styles["suggestion-copy"]}>
              <span className={styles["suggestion-title"]}>{suggestion.title}</span>
              <span className={styles["suggestion-body"]}>{suggestion.body}</span>
            </span>
            <span className={styles["suggestion-arrow"]} aria-hidden="true">→</span>
          </button>
        ))}
      </div>

      <div className={styles["empty-chips"]}>
        {CHIPS.map((chip) => (
          <span className={styles["empty-chip"]} key={chip.label}>
            {chip.icon}
            {chip.label}
          </span>
        ))}
      </div>
    </div>
  );
}
