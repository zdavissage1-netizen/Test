"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ModelInfo } from "@/lib/types";
import { friendlyModelName, providerLabel } from "@/lib/chat";
import {
  BrainIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  EyeIcon,
  SearchIcon,
  XIcon,
} from "@/components/ui/icons";
import { copyText } from "@/lib/utils";
import { DEFAULT_MODELS_PAGE_SIZE, pageOfIndex, paginateItems } from "@/lib/pagination";
import styles from "./ModelPicker.module.css";

interface ModelPickerProps {
  models: ModelInfo[];
  value: string;
  onChange: (id: string) => void;
  mode: "live" | "demo";
  align?: "left" | "right";
  placement?: "top" | "bottom";
}

type Filter = "all" | "free" | "vision" | "reasoning";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "free", label: "Free" },
  { id: "vision", label: "Vision" },
  { id: "reasoning", label: "Reasoning" },
];

function formatContext(n?: number): string {
  if (!n || !Number.isFinite(n)) return "";
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `${Number(m.toFixed(m % 1 === 0 ? 0 : 1))}M`;
  }
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

function formatPrice(v?: number): string {
  if (v == null || !Number.isFinite(v)) return "";
  if (v === 0) return "Free";
  if (v < 0.01) return `$${v.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}`;
  return `$${v.toFixed(2)}`;
}

function isFree(model: ModelInfo) {
  return Boolean(model.free || model.inputPrice === 0);
}

function useIsMobile(breakpoint = 640): boolean {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const update = () => setMobile(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, [breakpoint]);
  return mobile;
}

function vendorInitial(vendor: string) {
  return (vendor || "?").trim().charAt(0).toUpperCase();
}

function vendorHue(vendor: string) {
  let h = 0;
  for (const c of vendor) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export default function ModelPicker({
  models,
  value,
  onChange,
  mode,
  align = "right",
  placement = "top",
}: ModelPickerProps) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const mobile = useIsMobile();
  const listId = useId();

  useEffect(() => setMounted(true), []);

  const close = (restoreFocus = true) => {
    if (!open) return;
    setClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
      if (restoreFocus) triggerRef.current?.focus();
    }, 160);
  };

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (mobile) return;
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close(false);
    };
    document.addEventListener("mousedown", onPointer);
    const prevOverflow = document.body.style.overflow;
    if (mobile) document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => {
      if (!mobile) inputRef.current?.focus();
    }, 30);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mobile]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setFilter("all");
      setPage(0);
      setCopiedId(null);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models.filter((model) => {
      if (filter === "free" && !isFree(model)) return false;
      if (filter === "vision" && !model.vision) return false;
      if (filter === "reasoning" && !model.reasoning) return false;
      if (!q) return true;
      return (
        model.name.toLowerCase().includes(q) ||
        model.id.toLowerCase().includes(q) ||
        model.vendor.toLowerCase().includes(q)
      );
    });
  }, [models, query, filter]);

  const flatAll = useMemo(() => {
    const map = new Map<string, ModelInfo[]>();
    for (const model of filtered) {
      const key = providerLabel(model.provider);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(model);
    }
    return Array.from(map.values()).flat();
  }, [filtered]);

  const totalProviderCount = useMemo(() => {
    const seen = new Set<string>();
    for (const model of filtered) seen.add(providerLabel(model.provider));
    return seen.size;
  }, [filtered]);

  const paged = useMemo(
    () => paginateItems(flatAll, page, DEFAULT_MODELS_PAGE_SIZE),
    [flatAll, page],
  );

  const groups = useMemo(() => {
    const map = new Map<string, ModelInfo[]>();
    for (const model of paged.items) {
      const key = providerLabel(model.provider);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(model);
    }
    return Array.from(map.entries());
  }, [paged.items]);

  const flat = paged.items;

  const prevOpenRef = useRef(false);
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      const idx = flatAll.findIndex((m) => m.id === value);
      if (idx >= 0) {
        const targetPage = pageOfIndex(idx, DEFAULT_MODELS_PAGE_SIZE);
        setPage(targetPage);
        setCursor(idx % DEFAULT_MODELS_PAGE_SIZE);
      } else {
        setPage(0);
        setCursor(0);
      }
    }
    prevOpenRef.current = open;
  }, [open, flatAll, value]);

  useEffect(() => {
    if (!open) return;
    setCursor((c) => Math.min(c, Math.max(0, flat.length - 1)));
  }, [open, flat.length]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [cursor, open]);

  const goToPage = (nextPage: number) => {
    const clamped = Math.min(paged.totalPages - 1, Math.max(0, nextPage));
    setPage(clamped);
    setCursor(0);
    if (listRef.current) listRef.current.scrollTop = 0;
  };

  const selected = models.find((model) => model.id === value);
  const label = selected?.name ?? friendlyModelName(value, models);

  const choose = (id: string) => {
    onChange(id);
    close();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!flat.length) return;
      setCursor((c) => Math.min(flat.length - 1, c + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!flat.length) return;
      setCursor((c) => Math.max(0, c - 1));
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      const target = flat[cursor];
      if (target) {
        event.preventDefault();
        choose(target.id);
      }
    }
  };

  const copyId = async (id: string, e: React.SyntheticEvent) => {
    e.stopPropagation();
    if (await copyText(id)) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1400);
    }
  };

  let runningIndex = -1;

  const panel = (
    <div
      className={`${styles["mp-layer"]}${mobile ? ` ${styles["is-mobile"]}` : ` ${styles["is-desktop"]}`} ${styles[`align-${align}`]} ${styles[`place-${placement}`]}${closing ? ` ${styles["is-closing"]}` : ""}`}
      onKeyDown={onKeyDown}
    >
      {mobile ? (
        <button type="button" className={styles["mp-backdrop"]} aria-label="Close model picker" onClick={() => close(true)} />
      ) : null}
      <div className={styles["mp-panel"]} role="dialog" aria-modal={mobile} aria-label="Choose a model">
        {mobile ? <span className={styles["mp-handle"]} aria-hidden="true" /> : null}
        <div className={styles["mp-head"]}>
          <div className={styles["mp-search"]}>
            <SearchIcon size={15} />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(0);
                setCursor(0);
                if (listRef.current) listRef.current.scrollTop = 0;
              }}
              placeholder="Search models"
              aria-label="Search models"
              aria-controls={listId}
              aria-activedescendant={flat[cursor] ? `${listId}-${cursor}` : undefined}
            />
            {query ? (
              <button
                type="button"
                className={styles["mp-clear"]}
                onClick={() => {
                  setQuery("");
                  setPage(0);
                  setCursor(0);
                  if (listRef.current) listRef.current.scrollTop = 0;
                }}
                aria-label="Clear search"
              >
                <XIcon size={13} />
              </button>
            ) : null}
          </div>
          {mobile ? (
            <button type="button" className={styles["mp-close"]} onClick={() => close(true)} aria-label="Close">
              <XIcon size={16} />
            </button>
          ) : null}
        </div>

        <div className={styles["mp-filters"]} role="tablist" aria-label="Filter models">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`${styles["mp-chip"]}${filter === f.id ? ` ${styles["is-on"]}` : ""}`}
              onClick={() => {
                setFilter(f.id);
                setPage(0);
                setCursor(0);
                if (listRef.current) listRef.current.scrollTop = 0;
              }}
            >
              {f.label}
            </button>
          ))}
          <span className={styles["mp-count"]}>{filtered.length}</span>
        </div>

        <div className={styles["mp-list"]} id={listId} role="listbox" aria-label="Models" ref={listRef}>
          {flat.length === 0 ? <p className={styles["mp-empty"]}>No models match your search.</p> : null}
          {groups.map(([group, list]) => (
            <div className={styles["mp-group"]} key={group} role="group" aria-label={group}>
              {totalProviderCount > 1 ? <div className={styles["mp-group-label"]}>{group}</div> : null}
              {list.map((model) => {
                runningIndex += 1;
                const index = runningIndex;
                const active = model.id === value;
                const ctx = formatContext(model.context);
                const price = isFree(model) ? "Free" : formatPrice(model.inputPrice);
                const hue = vendorHue(model.vendor);
                return (
                  <div
                    key={model.id}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={active}
                    tabIndex={-1}
                    className={`${styles["mp-row"]}${active ? ` ${styles["is-active"]}` : ""}${cursor === index ? ` ${styles["is-cursor"]}` : ""}${model.available === false ? ` ${styles["is-off"]}` : ""}`}
                    onMouseMove={() => cursor !== index && setCursor(index)}
                    onClick={() => choose(model.id)}
                  >
                    <span
                      className={styles["mp-avatar"]}
                      style={{ "--hue": hue } as React.CSSProperties}
                      aria-hidden="true"
                    >
                      {vendorInitial(model.vendor)}
                    </span>
                    <span className={styles["mp-row-main"]}>
                      <span className={styles["mp-row-name"]}>
                        <span className={styles["mp-row-title"]}>{model.name}</span>
                        {model.recommended ? <span className={`${styles["mp-tag"]} ${styles["is-rec"]}`}>Pick</span> : null}
                      </span>
                      <span className={styles["mp-row-meta"]}>
                        <span>{model.vendor}</span>
                        {ctx ? <span>{ctx} ctx</span> : null}
                        {price ? <span className={isFree(model) ? styles["is-free"] : ""}>{price === "Free" ? "Free" : `${price}/M`}</span> : null}
                      </span>
                    </span>
                    <span className={styles["mp-row-side"]}>
                      {model.vision ? (
                        <span className={styles["mp-cap"]} title="Image input">
                          <EyeIcon size={13} />
                          <span className="sr-only">Vision</span>
                        </span>
                      ) : null}
                      {model.reasoning ? (
                        <span className={styles["mp-cap"]} title="Reasoning">
                          <BrainIcon size={13} />
                          <span className="sr-only">Reasoning</span>
                        </span>
                      ) : null}
                      <button
                        type="button"
                        className={styles["mp-copy"]}
                        tabIndex={-1}
                        onClick={(e) => void copyId(model.id, e)}
                        aria-label={`Copy model id ${model.id}`}
                        title={model.id}
                      >
                        {copiedId === model.id ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                      </button>
                      <span className={styles["mp-check"]} aria-hidden="true">
                        {active ? <CheckIcon size={15} /> : null}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {paged.totalPages > 1 ? (
          <nav className={styles["mp-pager"]} aria-label="Model pages">
            <button
              type="button"
              className={styles["mp-page-btn"]}
              onClick={() => goToPage(paged.page - 1)}
              disabled={!paged.hasPrev}
              aria-label="Previous 100 models"
            >
              <ChevronLeftIcon size={13} />
              <span>Prev</span>
            </button>
            <span className={styles["mp-page-info"]}>
              {paged.startIndex}–{paged.endIndex} of {paged.totalItems}
              <span className={styles["mp-page-sep"]} aria-hidden="true">·</span>
              {paged.page + 1}/{paged.totalPages}
            </span>
            <button
              type="button"
              className={styles["mp-page-btn"]}
              onClick={() => goToPage(paged.page + 1)}
              disabled={!paged.hasNext}
              aria-label="Next 100 models"
            >
              <span>Next</span>
              <ChevronRightIcon size={13} />
            </button>
          </nav>
        ) : null}

        <div className={styles["mp-foot"]}>
          <span className={`${styles["mp-dot"]} ${styles[`mode-${mode}`]}`} aria-hidden="true" />
          {mode === "live" ? "Live routing" : "Demo mode"}
          {!mobile ? (
            <span className={styles["mp-keys"]}>
              <kbd>↑</kbd>
              <kbd>↓</kbd> navigate <kbd>↵</kbd> select
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <div className={styles["mp"]} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`${styles["mp-trigger"]}${open ? ` ${styles["is-open"]}` : ""}`}
        onClick={() => (open ? close() : setOpen(true))}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={selected?.id ?? "Choose a model"}
      >
        <span className={styles["mp-trigger-name"]}>{label}</span>
        <ChevronDownIcon size={14} className={styles["mp-chevron"]} />
      </button>
      {mounted && open ? (mobile ? createPortal(panel, document.body) : panel) : null}
    </div>
  );
}
