"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "@/lib/router";
import type { LegalDocument } from "@/lib/legal";
import Logo from "@/components/ui/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  BrainIcon,
  CheckIcon,
  ClockIcon,
  DatabaseIcon,
  FileIcon,
  GlobeIcon,
  KeyIcon,
  LockIcon,
  MailIcon,
  RefreshIcon,
  ScaleIcon,
  ServerIcon,
  ShieldIcon,
  SparklesIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/ui/icons";
import styles from "./LegalPage.module.css";

const ICONS: Record<string, React.ReactNode> = {
  check: <CheckIcon size={18} />,
  sparkles: <SparklesIcon size={18} />,
  database: <DatabaseIcon size={18} />,
  shield: <ShieldIcon size={18} />,
  brain: <BrainIcon size={18} />,
  file: <FileIcon size={18} />,
  globe: <GlobeIcon size={18} />,
  scale: <ScaleIcon size={18} />,
  refresh: <RefreshIcon size={18} />,
  alert: <AlertIcon size={18} />,
  lock: <LockIcon size={18} />,
  trash: <TrashIcon size={18} />,
  mail: <MailIcon size={18} />,
  server: <ServerIcon size={18} />,
  clock: <ClockIcon size={18} />,
  key: <KeyIcon size={18} />,
  users: <UsersIcon size={18} />,
};

function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={index}>{part.slice(2, -2)}</strong>;
        }
        return <React.Fragment key={index}>{part}</React.Fragment>;
      })}
    </>
  );
}

export default function LegalPage({ document: legal }: { document: LegalDocument }) {
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(legal.sections[0]?.id ?? "");
  const [showTop, setShowTop] = useState(false);
  const ticking = useRef(false);

  useEffect(() => {
    const onScroll = () => {
      if (ticking.current) return;
      ticking.current = true;
      window.requestAnimationFrame(() => {
        ticking.current = false;
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
        setShowTop(window.scrollY > 640);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const revealTargets = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (reduceMotion) {
      revealTargets.forEach((el) => el.classList.add("is-visible"));
    } else {
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.06 },
      );
      revealTargets.forEach((el) => revealObserver.observe(el));
      return () => revealObserver.disconnect();
    }
    return undefined;
  }, []);

  useEffect(() => {
    const headings = Array.from(
      document.querySelectorAll<HTMLElement>(".legal-section[id]"),
    );
    if (!headings.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActive(visible[0].target.id);
      },
      { rootMargin: "-18% 0px -68% 0px", threshold: 0 },
    );
    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  }, [legal.kind]);

  const other = legal.kind === "terms" ? { href: "/privacy", label: "Privacy Policy" } : { href: "/terms", label: "Terms of Service" };

  return (
    <div className={`${styles["legal"]} ${styles[`legal-${legal.kind}`]}`}>
      <div className={styles["legal-progress"]} style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      <div className={styles["legal-bg"]} aria-hidden="true">
        <span className={`${styles["legal-glow"]} ${styles["glow-one"]}`} />
        <span className={`${styles["legal-glow"]} ${styles["glow-two"]}`} />
        <span className={`${styles["legal-glow"]} ${styles["glow-three"]}`} />
        <span className={styles["legal-grid"]} />
        <span className={styles["legal-grain"]} />
      </div>

      <header className={styles["legal-topbar"]}>
        <Logo size={30} />
        <div className={styles["legal-topbar-actions"]}>
          <Link className={styles["legal-back"]} href="/new">
            <ArrowLeftIcon size={15} /> Back to workspace
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className={styles["legal-main"]}>
        <section className={styles["legal-hero"]}>
          <div className={styles["legal-hero-copy"]}>
            <p className={styles["legal-kicker"]}>
              <span className={styles["legal-kicker-dot"]} />
              {legal.kicker}
            </p>
            <h1 className={styles["legal-title"]}>
              {legal.title.split(" ").map((word, index) => (
                <span key={index} className={index === legal.title.split(" ").length - 1 ? "gradient-text" : undefined}>
                  {word}{" "}
                </span>
              ))}
            </h1>
            <p className={styles["legal-intro"]}>{legal.intro}</p>
            <div className={styles["legal-hero-actions"]}>
              <Link className="btn primary large" href="/new">
                Open Aurora <ArrowUpRightIcon size={16} />
              </Link>
              <Link className="btn ghost large" href={other.href}>
                {other.label}
              </Link>
            </div>
            <dl className={styles["legal-summary"]}>
              {legal.summary.map((item) => (
                <div key={item.label} className={styles["legal-summary-item"]}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className={styles["legal-hero-art"]} aria-hidden="true">
            <span className={`${styles["legal-art-ring"]} ${styles["ring-one"]}`} />
            <span className={`${styles["legal-art-ring"]} ${styles["ring-two"]}`} />
            <span className={`${styles["legal-art-ring"]} ${styles["ring-three"]}`} />
            <span className={styles["legal-art-core"]}>
              {legal.kind === "terms" ? <ScaleIcon size={34} /> : <ShieldIcon size={34} />}
            </span>
            <span className={`${styles["legal-art-star"]} ${styles["star-one"]}`} />
            <span className={`${styles["legal-art-star"]} ${styles["star-two"]}`} />
            <span className={`${styles["legal-art-star"]} ${styles["star-three"]}`} />
            <span className={styles["legal-art-label"]}>
              {legal.kind === "terms" ? "Fair use" : "Local-first"}
            </span>
          </div>
        </section>

        <nav className={styles["legal-toc-mobile"]} aria-label="Sections">
          {legal.sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className={active === section.id ? styles["is-active"] : undefined}
            >
              {section.title}
            </a>
          ))}
        </nav>

        <div className={styles["legal-layout"]}>
          <article className={styles["legal-content"]}>
            {legal.sections.map((section, index) => (
              <section id={section.id} className={styles["legal-section"]} key={section.id} data-reveal>
                <div className={styles["legal-section-head"]}>
                  <span className={styles["legal-section-number"]}>{String(index + 1).padStart(2, "0")}</span>
                  <span className={styles["legal-section-icon"]}>{ICONS[section.icon] ?? <SparklesIcon size={18} />}</span>
                  <h2>{section.title}</h2>
                </div>
                <div className={styles["legal-section-body"]}>
                  {section.paragraphs.map((paragraph, paragraphIndex) => (
                    <p key={paragraphIndex}>
                      <RichText text={paragraph} />
                    </p>
                  ))}
                  {section.bullets?.length ? (
                    <ul className={styles["legal-bullets"]}>
                      {section.bullets.map((bullet) => (
                        <li key={bullet}>
                          <span className={styles["legal-bullet-dot"]} />
                          <span><RichText text={bullet} /></span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {section.note ? (
                    <div className={styles["legal-note"]}>
                      <ShieldIcon size={16} />
                      <p><RichText text={section.note} /></p>
                    </div>
                  ) : null}
                </div>
              </section>
            ))}

            <section className={styles["legal-cta"]} data-reveal>
              <div className={styles["legal-cta-orb"]} aria-hidden="true" />
              <div>
                <p className={styles["legal-kicker"]}>
                  <span className={styles["legal-kicker-dot"]} />
                  You are in control
                </p>
                <h2>Ready to get back to the conversation?</h2>
                <p>
                  History stays on this device. Export anything worth keeping, and delete what you no
                  longer need.
                </p>
              </div>
              <div className={styles["legal-cta-actions"]}>
                <Link className="btn primary" href="/new">
                  Open workspace
                </Link>
                <Link className="btn ghost" href={other.href}>
                  {other.label}
                </Link>
              </div>
            </section>
          </article>

          <aside className={styles["legal-toc"]} aria-label="On this page">
            <div className={styles["legal-toc-card"]}>
              <p className={styles["legal-toc-title"]}>On this page</p>
              <ol>
                {legal.sections.map((section, index) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`} className={active === section.id ? styles["is-active"] : undefined}>
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
              <div className={styles["legal-toc-meta"]}>
                <ClockIcon size={13} />
                {legal.updated}
              </div>
            </div>
          </aside>
        </div>
      </main>

      <footer className={styles["legal-footer"]}>
        <Logo size={24} withWordmark={false} />
        <p>© {new Date().getFullYear()} Aurora. Built for calm, local-first conversations.</p>
        <div className={styles["legal-footer-links"]}>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/new">Workspace</Link>
        </div>
      </footer>

      <button
        type="button"
        className={`${styles["legal-top"]}${showTop ? ` ${styles["is-visible"]}` : ""}`}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Back to top"
      >
        <ArrowUpRightIcon size={16} />
      </button>
    </div>
  );
}
