"use client";

import React, { useEffect, useRef, useState } from "react";
import type { Attachment, ModelInfo } from "@/lib/types";
import { MAX_MESSAGE_CHARS } from "@/lib/chat";
import { MAX_FILES, pastedTextAttachment, readFiles } from "@/lib/attachments";
import { formatBytes } from "@/lib/utils";
import { AlertIcon, ArrowUpIcon, PaperclipIcon, PlusIcon, StopIcon } from "@/components/ui/icons";
import { AttachmentChips } from "./AttachmentChips";
import ModelPicker from "./ModelPicker";
import { useToast } from "@/components/ui/Toast";
import styles from "./Composer.module.css";

interface ComposerProps {
  onSend: (text: string, attachments: Attachment[]) => void;
  onStop: () => void;
  streaming: boolean;
  ready: boolean;
  visionEnabled: boolean;
  modelName: string;
  mode: "live" | "demo";
  models: ModelInfo[];
  model: string;
  onModelChange: (id: string) => void;
}

export default function Composer({
  onSend,
  onStop,
  streaming,
  ready,
  visionEnabled,
  modelName,
  mode,
  models,
  model,
  onModelChange,
}: ComposerProps) {
  const { notify } = useToast();
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
  }, [text]);

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    setReading(true);
    try {
      const { added, errors } = await readFiles(files, attachments, { visionEnabled });
      if (added.length) setAttachments((prev) => [...prev, ...added]);
      errors.forEach((error) => notify(error, "error"));
    } finally {
      setReading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSend = () => {
    if (streaming || !ready) return;
    const trimmed = text.trim();
    if (!trimmed && !attachments.length) {
      textareaRef.current?.focus();
      return;
    }
    if (trimmed.length > MAX_MESSAGE_CHARS) {
      notify(`Messages are limited to ${MAX_MESSAGE_CHARS.toLocaleString("en-US")} characters.`, "error");
      return;
    }
    onSend(trimmed, attachments);
    setText("");
    setAttachments([]);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.files ?? []);
    if (files.length) {
      event.preventDefault();
      void addFiles(files);
      return;
    }
    const pasted = event.clipboardData.getData("text");
    const selection = text.slice(
      event.currentTarget.selectionStart ?? text.length,
      event.currentTarget.selectionEnd ?? text.length,
    );
    if (pasted.length > 6000 && !selection) {
      event.preventDefault();
      if (attachments.length >= MAX_FILES) {
        notify(`You can attach up to ${MAX_FILES} files.`, "error");
        return;
      }
      setAttachments((prev) => [...prev, pastedTextAttachment(pasted)]);
      notify(`Long paste moved into a text attachment (${pasted.length.toLocaleString("en-US")} chars).`, "info");
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    handleSend();
  };

  const fill = Math.min(100, Math.round((text.length / MAX_MESSAGE_CHARS) * 100));
  const showCounter = text.length > MAX_MESSAGE_CHARS * 0.55;
  const canSend = ready && !streaming && (text.trim().length > 0 || attachments.length > 0);

  return (
    <div
      className={`${styles["cx-wrap"]}${dragging ? ` ${styles["is-dragging"]}` : ""}`}
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        void addFiles(Array.from(event.dataTransfer.files ?? []));
      }}
    >
      <div className={styles["cx"]} onClick={(e) => e.target === e.currentTarget && textareaRef.current?.focus()}>
        {dragging ? (
          <div className={styles["cx-drop"]} aria-hidden="true">
            <PaperclipIcon size={20} />
            <span>Drop files to attach</span>
          </div>
        ) : null}

        {attachments.length ? (
          <div className={styles["cx-attachments"]}>
            <AttachmentChips
              attachments={attachments}
              onRemove={(id) => setAttachments((prev) => prev.filter((a) => a.id !== id))}
            />
            <p className={styles["cx-attachment-summary"]}>
              {attachments.length} / {MAX_FILES} files · {formatBytes(attachments.reduce((sum, a) => sum + a.size, 0))}
            </p>
          </div>
        ) : null}

        <textarea
          ref={textareaRef}
          className={styles["cx-input"]}
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, MAX_MESSAGE_CHARS))}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={streaming ? "Aurora is responding…" : "How can I help you today?"}
          rows={1}
          maxLength={MAX_MESSAGE_CHARS}
          disabled={!ready}
          aria-label="Message Aurora"
        />

        <div className={styles["cx-bar"]}>
          <div className={styles["cx-left"]}>
            <button
              type="button"
              className={styles["cx-icon-btn"]}
              onClick={() => fileInputRef.current?.click()}
              disabled={reading}
              aria-label={reading ? "Reading files" : "Attach files"}
              title="Attach files"
            >
              <PlusIcon size={18} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              onChange={(event) => void addFiles(Array.from(event.target.files ?? []))}
            />
            {!visionEnabled ? (
              <span className={styles["cx-warn"]} title={`${modelName} cannot read images`}>
                <AlertIcon size={12} />
                <span>Text only</span>
              </span>
            ) : null}
          </div>

          <div className={styles["cx-right"]}>
            {showCounter ? (
              <span className={`${styles["cx-count"]}${fill > 95 ? ` ${styles["is-warn"]}` : ""}`}>
                {text.length.toLocaleString("en-US")} / {MAX_MESSAGE_CHARS.toLocaleString("en-US")}
              </span>
            ) : null}
            <ModelPicker models={models} value={model} onChange={onModelChange} mode={mode} align="right" placement="top" />
            {streaming ? (
              <button type="button" className={`${styles["cx-send"]} ${styles["is-stop"]}`} onClick={onStop} aria-label="Stop generating">
                <StopIcon size={15} />
              </button>
            ) : (
              <button
                type="button"
                className={styles["cx-send"]}
                onClick={handleSend}
                disabled={!canSend}
                aria-label="Send message"
              >
                <ArrowUpIcon size={17} strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>
      </div>
      <p className={styles["cx-disclaimer"]}>Aurora can make mistakes. Please double-check responses.</p>
    </div>
  );
}
