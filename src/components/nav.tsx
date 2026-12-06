"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "@/brand";
import { FLOW, nextPage, stageOf } from "@/data/flow";
import { useWorkbench } from "@/lib/store";

export function AiIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-label="AI" role="img" className={`inline-block h-3.5 w-3.5 shrink-0 ${className}`} fill="currentColor">
      <path d="M8 1.5l1.2 3.3 3.3 1.2-3.3 1.2L8 10.5 6.8 7.2 3.5 6l3.3-1.2L8 1.5z" />
      <path d="M12.5 9.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z" opacity=".7" />
    </svg>
  );
}

// Marks a page that uses AI. onAccent: the badge sits on an accent fill.
export function AiBadge({ onAccent = false }: { onAccent?: boolean }) {
  return (
    <span
      title="Uses AI"
      className={`inline-flex shrink-0 items-center rounded border px-1 text-[9px] font-semibold leading-[14px] tracking-wide ${onAccent ? "border-accent-ink/40 text-accent-ink" : "border-accent/40 text-accent"}`}
    >
      AI
    </span>
  );
}

type Theme = "limestone" | "oxide";
const THEME_KEY = `${BRAND.id}-theme`;
const THEMES: { id: Theme; label: string; swatch: string }[] = [
  { id: "limestone", label: "Light", swatch: "bg-[#f4f0e8] border-[#62665f]" },
  { id: "oxide", label: "Dark", swatch: "bg-[#171918] border-[#b0a99d]" },
];

// Light or dark theme; with no saved choice the page follows the system setting.
function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => {
    const saved = document.documentElement.dataset.theme;
    const system = window.matchMedia("(prefers-color-scheme: dark)").matches ? "oxide" : "limestone";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the theme the pre-paint script applied
    setTheme(saved === "oxide" || saved === "limestone" ? saved : system);
  }, []);
  const choose = (t: Theme) => {
    setTheme(t);
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {}
  };
  return (
    <div className="flex rounded-full border border-line bg-bg p-0.5" role="radiogroup" aria-label="Theme">
      {THEMES.map((t) => (
        <button
          key={t.id}
          role="radio"
          aria-checked={theme === t.id}
          onClick={() => choose(t.id)}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${theme === t.id ? "bg-panel-2 font-medium text-ink" : "text-muted hover:text-ink"}`}
        >
          <span aria-hidden className={`h-3 w-3 rounded-full border ${t.swatch}`} />
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Nav() {
  const path = usePathname();
  const { reset } = useWorkbench();
  const tabs = useRef<HTMLDivElement>(null);
  // On phones the page tabs scroll sideways; keep the current one in view.
  useEffect(() => {
    tabs.current?.querySelector<HTMLElement>("[aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [path]);
  const current = stageOf(path);
  const next = nextPage(path);
  return (
    <>
      <header className="no-print border-b border-line bg-panel">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="text-xl font-semibold tracking-tight">
            {BRAND.company} <span className="text-accent">GTM Lab</span>
          </Link>
          <div className="flex items-center gap-4">
            <ThemeSwitch />
            <button
              onClick={() => {
                if (window.confirm("Reset all scores, answers, and edits to defaults?")) reset();
              }}
              className="hidden text-xs text-muted hover:text-red sm:block"
            >
              Reset
            </button>
          </div>
        </div>
      </header>

      <nav className="no-print sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur lg:hidden">
        <ol className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2" aria-label="Workflow">
          {FLOW.map((s, i) => {
            const active = current?.id === s.id;
            const done = current ? s.n < current.n : false;
            return (
              <li key={s.id} className="flex shrink-0 items-center">
                {i > 0 && <span aria-hidden className={`mx-1 h-px w-3 sm:w-6 ${done || active ? "bg-accent" : "bg-line"}`} />}
                <Link
                  href={s.pages[0].href}
                  title={s.question}
                  aria-current={active ? "step" : undefined}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ${active ? "bg-accent font-semibold text-accent-ink" : "text-muted hover:bg-panel-2 hover:text-ink"}`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                      active ? "bg-accent-ink/20" : done ? "bg-accent/15 text-accent" : "border border-line"
                    }`}
                  >
                    {s.n}
                  </span>
                  {s.label}
                  {s.pages.length > 1 && <span className={`text-[11px] ${active ? "opacity-80" : "opacity-60"}`}>· {s.pages.length}</span>}
                </Link>
              </li>
            );
          })}
        </ol>

        {current && (
          <div className="border-t border-line bg-panel">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
              <p className="min-w-0 text-sm">
                <span className="font-semibold">Step {current.n}: {current.label}</span>
                <span className="hidden text-muted md:inline"> · {current.question}</span>
              </p>
              <div ref={tabs} className="flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-bg p-1" role="tablist" aria-label={`${current.label} pages`}>
                {current.pages.map((p) => {
                  const on = path === p.href;
                  return (
                    <Link
                      key={p.href}
                      href={p.href}
                      role="tab"
                      aria-selected={on}
                      aria-current={on ? "page" : undefined}
                      className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ${on ? "bg-accent text-accent-ink shadow-sm" : "text-muted hover:bg-panel-2 hover:text-ink"}`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {p.label}
                        {p.ai && <AiBadge onAccent={on} />}
                      </span>
                    </Link>
                  );
                })}
              </div>
              {next && (
                <Link href={next.href} className="ml-auto shrink-0 rounded-md border border-accent/40 px-3 py-1.5 text-sm font-medium text-accent hover:bg-accent/10">
                  Next: {next.label} →
                </Link>
              )}
            </div>
          </div>
        )}
      </nav>
    </>
  );
}

const SIDEBAR_KEY = `${BRAND.id}-sidebar-open-v1`;

// Left sidebar on wide screens: every step, collapsible, with its pages underneath.
export function Sidebar() {
  const path = usePathname();
  const current = stageOf(path);
  const [openStages, setOpenStages] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SIDEBAR_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from storage
      if (raw) setOpenStages(JSON.parse(raw));
    } catch {}
  }, []);
  const next = nextPage(path);
  // The current step is always open; others follow what the user chose.
  const isOpen = (id: string) => current?.id === id || (openStages[id] ?? false);
  const toggle = (id: string) => {
    const nextState = { ...openStages, [id]: !isOpen(id) };
    setOpenStages(nextState);
    try {
      localStorage.setItem(SIDEBAR_KEY, JSON.stringify(nextState));
    } catch {}
  };
  const setAll = (v: boolean) => {
    const nextState = Object.fromEntries(FLOW.map((st) => [st.id, v]));
    setOpenStages(nextState);
    try {
      localStorage.setItem(SIDEBAR_KEY, JSON.stringify(nextState));
    } catch {}
  };
  return (
    <aside className="no-print hidden w-56 shrink-0 border-r border-line lg:block">
      <nav className="sticky top-0 max-h-screen overflow-y-auto px-3 py-6" aria-label="Workflow">
        <div className="mb-4 px-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">GTM workspace</p>
          <p className="mt-1 text-xs leading-snug text-muted">Your path from market opportunity to a GTM decision.</p>
        </div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-y-1">
          <span className="flex gap-1">
          <Link
            href="/"
            aria-current={path === "/" ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm ${path === "/" ? "bg-panel-2 font-semibold text-ink" : "text-muted hover:bg-panel-2 hover:text-ink"}`}
          >
            Overview
          </Link>
          {BRAND.demo && (
            <Link
              href="/about"
              aria-current={path === "/about" ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm ${path === "/about" ? "bg-panel-2 font-semibold text-ink" : "text-muted hover:bg-panel-2 hover:text-ink"}`}
            >
              About
            </Link>
          )}
          </span>
          <span className="flex gap-1 text-[11px] text-muted">
            <button onClick={() => setAll(true)} className="rounded px-1 hover:text-ink" title="Expand all steps">Expand</button>
            <button onClick={() => setAll(false)} className="rounded px-1 hover:text-ink" title="Collapse all but the current step">Collapse</button>
          </span>
        </div>
        <ol className="space-y-1">
          {FLOW.map((st) => {
            const active = current?.id === st.id;
            const done = current ? st.n < current.n : false;
            const open = isOpen(st.id);
            return (
              <li key={st.id}>
                <button
                  onClick={() => toggle(st.id)}
                  aria-expanded={open}
                  title={st.question}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-panel-2"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                      active ? "bg-accent text-accent-ink" : done ? "bg-accent/15 text-accent" : "border border-line text-muted"
                    }`}
                  >
                    {st.n}
                  </span>
                  <span className="flex-1 text-sm font-semibold text-ink">{st.label}</span>
                  <span aria-hidden className={`text-[10px] text-muted transition-transform ${open ? "rotate-90" : ""}`}>▶</span>
                </button>
                {open && <p className="mb-1.5 ml-10 pr-2 text-xs leading-snug text-muted">{st.question}</p>}
                {open && (
                  <ul className="mb-2 ml-5 mt-0.5 space-y-0.5 border-l border-line pl-2">
                    {st.pages.map((pg) => {
                      const on = path === pg.href;
                      return (
                        <li key={pg.href}>
                          <Link
                            href={pg.href}
                            aria-current={on ? "page" : undefined}
                            className={`-ml-[9px] flex items-center gap-1.5 border-l-2 py-1 pl-3 pr-2 text-sm ${on ? "border-accent bg-accent/10 font-medium text-ink" : "border-transparent text-muted hover:border-line hover:text-ink"}`}
                          >
                            {pg.label}
                            {pg.ai && <AiBadge />}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
        {next && (
          <Link href={next.href} className="mt-6 flex items-center gap-1.5 rounded-md border border-accent/40 px-3 py-2 text-sm font-medium text-accent hover:bg-accent/10">
            Next: {next.label}
            {next.ai && <AiBadge />} →
          </Link>
        )}
      </nav>
    </aside>
  );
}
