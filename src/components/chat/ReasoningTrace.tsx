"use client";

import React, { useEffect, useRef, useState } from "react";
import { BrainIcon, ChevronDownIcon } from "@/components/ui/icons";
import styles from "./MessageList.module.css";

interface ReasoningTraceProps {
  reasoning: string;
  streaming: boolean;
  contentStarted: boolean;
  durationMs?: number;
}

export default function ReasoningTrace({
  reasoning,
  streaming,
  contentStarted,
  durationMs,
}: ReasoningTraceProps) {
  const [open, setOpen] = useState(true);
  const [manual, setManual] = useState(false);
  const autoCollapsed = useRef(false);

  useEffect(() => {
    if (streaming && contentStarted && !autoCollapsed.current && !manual) {
      autoCollapsed.current = true;
      setOpen(false);
    }
  }, [streaming, contentStarted, manual]);

  useEffect(() => {
    if (streaming && !contentStarted) setOpen(true);
  }, [streaming, contentStarted]);

  if (!reasoning.trim()) return null;

  const toggle = () => {
    setManual(true);
    setOpen((prev) => !prev);
  };

  const seconds = durationMs && durationMs > 0 ? Math.max(1, Math.round(durationMs / 1000)) : null;
  const label = streaming && !contentStarted ? "Thinking" : "Reasoning trace";
  const meta = streaming
    ? contentStarted
      ? "streaming"
      : "reading the prompt"
    : seconds
      ? `${seconds}s`
      : `${reasoning.length.toLocaleString("en-US")} chars`;

  return (
    <section className={`${styles["reasoning"]}${open ? ` ${styles["is-open"]}` : ""}${streaming && !contentStarted ? ` ${styles["is-thinking"]}` : ""}`}>
      <button
        type="button"
        className={styles["reasoning-head"]}
        onClick={toggle}
        aria-expanded={open}
      >
        <span className={styles["reasoning-icon"]}>
          <BrainIcon size={16} />
        </span>
        <span className={styles["reasoning-title"]}>
          {label}
          {streaming && !contentStarted ? (
            <span className={styles["thinking-dots"]} aria-hidden="true">
              <i /><i /><i />
            </span>
          ) : null}
        </span>
        <span className={styles["reasoning-meta"]}>{meta}</span>
        <ChevronDownIcon size={14} className={styles["reasoning-chevron"]} />
      </button>
      <div className={styles["reasoning-body-wrap"]} aria-hidden={!open}>
        <div className={styles["reasoning-body"]}>
          {reasoning}
          {streaming && !contentStarted ? <span className={styles["reasoning-caret"]} aria-hidden="true" /> : null}
        </div>
      </div>
    </section>
  );
}
