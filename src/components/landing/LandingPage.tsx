"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/lib/router";
import Logo from "@/components/ui/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ArrowUpRightIcon,
  BrainIcon,
  CheckIcon,
  CodeIcon,
  DownloadIcon,
  GlobeIcon,
  KeyIcon,
  LockIcon,
  MenuIcon,
  PaperclipIcon,
  XIcon,
  ZapIcon,
} from "@/components/ui/icons";
import { MODEL_OPTIONS } from "@/lib/chat";
import { useModels } from "@/hooks/useModels";
import type { ModelInfo } from "@/lib/types";
import styles from "./LandingPage.module.css";

const BENTO_FEATURES = [
  {
    icon: ZapIcon,
    index: "01",
    wide: true,
    title: "Real-time NDJSON streaming",
    text: "Tokens render frame-by-frame with separate reasoning deltas, rate-limit retry backoff, and a stop button that genuinely aborts the upstream request.",
    meta: "Streaming · Abortable · Retry backoff",
  },
  {
    icon: KeyIcon,
    index: "02",
    wide: false,
    title: "Multi-provider API vault",
    text: "Connect UnoRouter, LiteRouter, OpenRouter, and NVIDIA in one clean drawer with live key checks.",
    meta: "4 providers",
  },
  {
    icon: CodeIcon,
    index: "03",
    wide: false,
    title: "Syntax-highlighted Markdown",
    text: "GFM tables, task lists, nested quotes, and copy-ready code blocks with line numbers and wrapping.",
    meta: "8+ languages",
  },
  {
    icon: BrainIcon,
    index: "04",
    wide: false,
    title: "Visible reasoning traces",
    text: "Collapsible chain-of-thought blocks kept cleanly apart from the final answer, with duration timing.",
    meta: "Collapsible",
  },
  {
    icon: GlobeIcon,
    index: "05",
    wide: false,
    title: "Protected web fetch",
    text: "Server-side page reading extracts clean text from public URLs while blocking private network hosts.",
    meta: "SSRF-guarded",
  },
  {
    icon: PaperclipIcon,
    index: "06",
    wide: true,
    title: "Local attachments & portable exports",
    text: "Drop source files, paste long logs straight into excerpts, inspect images on vision-capable models, and export any conversation as clean Markdown or structured JSON in one click.",
    meta: "Markdown · JSON · Local-first",
  },
];

const PROVIDERS_SHOWCASE = [
  { code: "UR", name: "UnoRouter", host: "api.unorouter.com", note: "Free & frontier models" },
  { code: "LR", name: "LiteRouter", host: "api.literouter.com", note: "Prefixed literouter/" },
  { code: "OR", name: "OpenRouter", host: "openrouter.ai", note: "Prefixed openrouter/" },
  { code: "NV", name: "NVIDIA NIM", host: "build.nvidia.com", note: "Prefixed nvidia/" },
];

const STEPS = [
  {
    number: "01",
    title: "Open straight into chat",
    text: "No sign-up wall, no database to provision. Explore instantly using the built-in streaming demo.",
  },
  {
    number: "02",
    title: "Add keys when ready",
    text: "Open Details → API Keys to plug in any provider key. Every connection is verified against live catalogs.",
  },
  {
    number: "03",
    title: "Think, verify, export",
    text: "Switch models mid-thread, inspect reasoning traces, copy clean code, or export the entire thread.",
  },
];

export default function LandingPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const { models } = useModels();

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
      setScrolled(window.scrollY > 18);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const displayModels = useMemo<ModelInfo[]>(() => {
    const filtered = models.filter((m) => m.id !== "aurora-demo");
    return filtered.length ? filtered : MODEL_OPTIONS;
  }, [models]);

  const modelCards = useMemo(() => displayModels.slice(0, 6), [displayModels]);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className={styles["lp"]} ref={rootRef}>
      <div className={styles["lp-progress"]} aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div className={styles["lp-ambient"]} aria-hidden="true">
        <span className={styles["lp-grid"]} />
        <span className={`${styles["lp-wash"]} ${styles["lp-wash-a"]}`} />
        <span className={`${styles["lp-wash"]} ${styles["lp-wash-b"]}`} />
      </div>

      <header className={`${styles["lp-nav"]}${scrolled ? ` ${styles["is-scrolled"]}` : ""}`}>
        <div className={styles["lp-nav-inner"]}>
          <Logo size={30} withWordmark={true} />
          <nav className={styles["lp-links"]} aria-label="Primary">
            <a href="#features">Features</a>
            <a href="#providers">Providers</a>
            <a href="#models">Models</a>
            <a href="#privacy">Privacy</a>
          </nav>
          <div className={styles["lp-nav-actions"]}>
            <ThemeToggle />
            <Link className={`btn primary ${styles["lp-nav-cta"]}`} href="/new">
              Open workspace
              <ArrowUpRightIcon size={15} />
            </Link>
            <button
              type="button"
              className={`icon-btn ${styles["lp-menu-btn"]}`}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <div className={styles["lp-mobile-menu"]}>
            <a href="#features" onClick={closeMenu}>Features</a>
            <a href="#providers" onClick={closeMenu}>Providers</a>
            <a href="#models" onClick={closeMenu}>Models</a>
            <a href="#privacy" onClick={closeMenu}>Privacy</a>
            <Link href="/new" onClick={closeMenu} className="btn primary">
              Open workspace
              <ArrowUpRightIcon size={15} />
            </Link>
          </div>
        ) : null}
      </header>

      <main className={styles["lp-main"]}>
        <section className={styles["lp-hero"]}>
          <div className="lp-hero-copy">
            <p className={styles["lp-kicker"]}>
              Local-first <span aria-hidden="true">·</span> Multi-provider <span aria-hidden="true">·</span> Streaming workspace
            </p>
            <h1 className={styles["lp-h1"]}>
              A calmer place to <span className="gradient-text">think with AI.</span>
            </h1>
            <p className={styles["lp-lede"]}>
              Aurora brings UnoRouter, LiteRouter, OpenRouter, and NVIDIA into one fast,
              distraction-free chat workspace with visible reasoning, clean Markdown, and
              private browser history.
            </p>
            <div className={styles["lp-hero-actions"]}>
              <Link className="btn primary large" href="/new">
                Open workspace
                <ArrowUpRightIcon size={16} />
              </Link>
              <a className="btn ghost large" href="#features">
                Explore features
                <ArrowDownIcon size={15} />
              </a>
            </div>
            <p className={styles["lp-reassure"]}>
              <CheckIcon size={14} />
              No account required. Demo mode works immediately; bring your own keys anytime.
            </p>
          </div>

          <div className="lp-hero-preview" aria-label="Workspace interface preview">
            <div className={styles["lp-window"]}>
              <div className={styles["lp-window-bar"]}>
                <span className={styles["lp-window-dots"]} aria-hidden="true">
                  <i /><i /><i />
                </span>
                <span className={styles["lp-window-title"]}>Vector search primer</span>
                <span className={styles["lp-window-model"]}>{displayModels[0]?.name ?? "GPT OSS 120B"}</span>
              </div>

              <div className={styles["lp-window-body"]}>
                <div className={styles["lp-bubble-user"]}>
                  Explain vector databases with a compact curl example.
                </div>

                <div className={styles["lp-trace"]}>
                  <BrainIcon size={13} />
                  <span>Thought for 1.2s</span>
                  <span className={styles["lp-trace-sep"]} aria-hidden="true">·</span>
                  <span className={styles["lp-trace-note"]}>2 reasoning steps</span>
                </div>

                <div className={styles["lp-bubble-ai"]}>
                  <p>
                    A vector database indexes dense embeddings so queries match by semantic
                    similarity rather than exact keywords.
                  </p>
                  <div className={styles["lp-code"]}>
                    <div className={styles["lp-code-head"]}>
                      <span>bash</span>
                      <span>Copy</span>
                    </div>
                    <pre>
                      <code>
                        <span className="tok-comment"># stream a completion via Aurora proxy</span>
                        {"\n"}
                        <span className="tok-function">curl</span> -N -X POST <span className="tok-string">$AURORA/api/chat</span> \{"\n"}
                        {"  "}-H <span className="tok-string">&quot;Content-Type: application/json&quot;</span> \{"\n"}
                        {"  "}-d <span className="tok-string">&#39;{`{"model":"gpt-oss-120b:free","messages":[...]}`}&#39;</span>
                      </code>
                    </pre>
                  </div>
                </div>
              </div>

              <div className={styles["lp-window-composer"]}>
                <span className={styles["lp-window-placeholder"]}>Ask anything or drop a file…</span>
                <span className={styles["lp-window-send"]} aria-hidden="true">
                  <ArrowUpIcon size={14} strokeWidth={2.3} />
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className={styles["lp-metrics"]} aria-label="Workspace overview">
          <div className={styles["lp-metric"]}>
            <strong>4</strong>
            <span>supported providers</span>
          </div>
          <div className={styles["lp-metric"]}>
            <strong>{displayModels.length}</strong>
            <span>{displayModels.length === 1 ? "model ready in catalog" : "models ready in catalog"}</span>
          </div>
          <div className={styles["lp-metric"]}>
            <strong>100%</strong>
            <span>client-side history</span>
          </div>
          <div className={styles["lp-metric"]}>
            <strong>0</strong>
            <span>accounts required</span>
          </div>
        </section>

        <section className={styles["lp-section"]} id="features">
          <div className={styles["lp-section-head"]}>
            <p className={styles["lp-kicker"]}>Built for clarity</p>
            <h2>Everything a serious chat workspace needs, cleanly layered.</h2>
            <p className={styles["lp-section-sub"]}>
              The reading surface stays serene while API keys, exports, attachments, and
              diagnostics live neatly in the Details drawer.
            </p>
          </div>
          <div className={styles["lp-bento"]}>
            {BENTO_FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <article
                  key={f.title}
                  className={`${styles["lp-bento-card"]}${f.wide ? ` ${styles["is-wide"]}` : ""}`}
                >
                  <div className={styles["lp-bento-top"]}>
                    <span className={styles["lp-bento-index"]}>{f.index}</span>
                    <span className={styles["lp-bento-icon"]}><Icon size={17} /></span>
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                  <span className={styles["lp-bento-meta"]}>{f.meta}</span>
                </article>
              );
            })}
          </div>
        </section>

        <section className={styles["lp-section"]} id="providers">
          <div className={styles["lp-section-head"]}>
            <p className={styles["lp-kicker"]}>Bring your own keys</p>
            <h2>Four providers, one unified picker.</h2>
            <p className={styles["lp-section-sub"]}>
              Keys stay inside your browser storage and are proxied only through your app
              server to fetch catalogs and stream completions.
            </p>
          </div>
          <div className={styles["lp-provider-grid"]}>
            {PROVIDERS_SHOWCASE.map((p) => (
              <div className={styles["lp-provider-card"]} key={p.code}>
                <span className={styles["lp-provider-mark"]}>{p.code}</span>
                <div className={styles["lp-provider-copy"]}>
                  <h3>{p.name}</h3>
                  <span className={styles["lp-provider-host"]}>{p.host}</span>
                  <p>{p.note}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={styles["lp-section"]} id="how">
          <div className={styles["lp-steps"]}>
            {STEPS.map((step) => (
              <article className={styles["lp-step"]} key={step.number}>
                <span className={styles["lp-step-num"]}>{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={`${styles["lp-section"]} ${styles["lp-models"]}`} id="models">
          <div className={styles["lp-models-copy"]}>
            <p className={styles["lp-kicker"]}>Model catalog</p>
            <h2>Switch models mid-conversation without losing context.</h2>
            <p className={styles["lp-section-sub"]}>
              Search, filter by free, vision, or reasoning capabilities, copy exact model IDs,
              and route seamlessly across providers.
            </p>
            <ul className={styles["lp-check-list"]}>
              <li><CheckIcon size={15} />Keyboard-first searchable picker</li>
              <li><CheckIcon size={15} />Automatic capability badges for reasoning and vision</li>
              <li><CheckIcon size={15} />Live status verification inside the Details drawer</li>
            </ul>
            <Link className="btn primary large" href="/new">
              Try the model picker
              <ArrowUpRightIcon size={16} />
            </Link>
          </div>
          <div className={styles["lp-model-list"]}>
            {modelCards.map((model) => (
              <div className={`${styles["lp-model-row"]}${model.recommended ? ` ${styles["is-rec"]}` : ""}`} key={model.id}>
                <div className={styles["lp-model-info"]}>
                  <strong>{model.name}</strong>
                  <span className={styles["lp-model-id"]}>{model.id}</span>
                </div>
                <div className={styles["lp-model-meta"]}>
                  {model.context ? <span>{Math.round(model.context / 1000)}k ctx</span> : null}
                  <span className={styles["lp-trace-sep"]} aria-hidden="true">·</span>
                  <span>{model.free ? "Free" : "Standard"}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={styles["lp-section"]} id="privacy">
          <div className={styles["lp-privacy"]}>
            <div className={styles["lp-privacy-copy"]}>
              <p className={styles["lp-kicker"]}>Privacy architecture</p>
              <h2>Your conversations live on this device.</h2>
              <p className={styles["lp-section-sub"]}>
                There is no user account, no cloud chat database, and no tracking analytics.
                Optional API keys are stored in your browser&apos;s local storage and forwarded
                through the server proxy solely to complete your requests.
              </p>
              <div className={styles["lp-privacy-actions"]}>
                <Link className="btn" href="/privacy">Privacy policy</Link>
                <Link className="btn ghost" href="/terms">Terms of use</Link>
              </div>
            </div>
            <div className={styles["lp-privacy-facts"]}>
              <div className={styles["lp-fact"]}>
                <LockIcon size={16} />
                <div>
                  <strong>Conversation history</strong>
                  <span>Stored exclusively in localStorage</span>
                </div>
              </div>
              <div className={styles["lp-fact"]}>
                <KeyIcon size={16} />
                <div>
                  <strong>Provider API keys</strong>
                  <span>Browser vault or server env vars</span>
                </div>
              </div>
              <div className={styles["lp-fact"]}>
                <DownloadIcon size={16} />
                <div>
                  <strong>Full ownership</strong>
                  <span>Export threads as Markdown or JSON</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles["lp-cta-band"]}>
          <h2>Start with a question. Leave with clarity.</h2>
          <p>Open a fresh conversation immediately — no setup required.</p>
          <Link className="btn primary large" href="/new">
            Open workspace
            <ArrowUpRightIcon size={16} />
          </Link>
        </section>
      </main>

      <footer className={styles["lp-footer"]}>
        <div className={styles["lp-footer-inner"]}>
          <div className={styles["lp-footer-grid"]}>
            <div className={styles["lp-footer-brand"]}>
              <Logo size={30} withWordmark={true} />
              <p className={styles["lp-footer-tagline"]}>
                A calmer, local-first streaming chat workspace with visible reasoning,
                clean Markdown, and multi-provider routing.
              </p>
              <Link className={styles["lp-footer-cta"]} href="/new">
                Open workspace
                <ArrowUpRightIcon size={14} />
              </Link>
            </div>

            <div className={styles["lp-footer-col"]}>
              <h3>Product</h3>
              <ul>
                <li><a href="#features">Features</a></li>
                <li><a href="#providers">Providers</a></li>
                <li><a href="#models">Model catalog</a></li>
                <li><Link href="/new">Chat workspace</Link></li>
              </ul>
            </div>

            <div className={styles["lp-footer-col"]}>
              <h3>Providers</h3>
              <ul>
                <li>
                  <a href="https://unorouter.com" target="_blank" rel="noopener noreferrer">
                    UnoRouter <ArrowUpRightIcon size={12} />
                  </a>
                </li>
                <li>
                  <a href="https://literouter.com" target="_blank" rel="noopener noreferrer">
                    LiteRouter <ArrowUpRightIcon size={12} />
                  </a>
                </li>
                <li>
                  <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer">
                    OpenRouter <ArrowUpRightIcon size={12} />
                  </a>
                </li>
                <li>
                  <a href="https://build.nvidia.com/explore/discover" target="_blank" rel="noopener noreferrer">
                    NVIDIA NIM <ArrowUpRightIcon size={12} />
                  </a>
                </li>
              </ul>
            </div>

            <div className={styles["lp-footer-col"]}>
              <h3>Privacy &amp; Legal</h3>
              <ul>
                <li><a href="#privacy">Privacy architecture</a></li>
                <li><Link href="/privacy">Privacy policy</Link></li>
                <li><Link href="/terms">Terms of service</Link></li>
              </ul>
            </div>
          </div>

          <div className={styles["lp-footer-bottom"]}>
            <p className={styles["lp-footer-copy"]}>
              © {new Date().getFullYear()} Aurora · Local-first AI workspace
            </p>
            <div className={styles["lp-footer-meta"]}>
              <span>No account required · Client-side history · BYOK proxy</span>
              <button
                type="button"
                className={styles["lp-footer-top"]}
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                aria-label="Back to top"
              >
                Back to top
                <ArrowUpIcon size={13} />
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
