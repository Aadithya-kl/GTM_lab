import type { Tier } from "@/data/evidence";
import { TIERS } from "@/data/evidence";

const TIER_STYLE: Record<Tier, string> = {
  measured: "bg-green/15 text-green border-green/40",
  modeled: "bg-warn/15 text-warn border-warn/40",
  capex: "bg-accent/15 text-accent border-accent/40",
  qualitative: "bg-panel-2 text-muted border-line",
};

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide ${TIER_STYLE[tier]}`}>
      {TIERS[tier].label}
    </span>
  );
}

export function PageHeader({ kicker, title, scope, children }: { kicker: string; title: string; scope?: string; children?: React.ReactNode }) {
  return (
    <header className="mb-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{kicker}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
      {children && <div className="mt-3 max-w-3xl text-muted text-pretty">{children}</div>}
      {scope && (
        <p className="mt-4 max-w-3xl rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-pretty">
          <span className="font-semibold text-accent">Scope · </span>
          {scope}
        </p>
      )}
    </header>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-panel p-5 ${className}`}>{children}</div>;
}

export function Section({
  title,
  open,
  onToggle,
  aside,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-panel">
      <div className="flex items-center gap-3 px-5 py-3.5">
        <button onClick={onToggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className={`no-print inline-block w-3 text-xs text-muted transition-transform ${open ? "rotate-90" : ""}`}>▶</span>
          <h2 className="font-semibold">{title}</h2>
        </button>
        {aside && <div className="shrink-0 text-sm">{aside}</div>}
      </div>
      {open && <div className="border-t border-line px-5 pb-5 pt-4">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-line bg-panel p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  suffix,
  assumption,
  min,
  max,
  hint,
  changedFrom,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  suffix?: string;
  assumption?: boolean;
  min?: number;
  max?: number;
  hint?: string;
  // Applied value when this field has an unapplied edit.
  changedFrom?: number;
}) {
  const changed = changedFrom !== undefined && changedFrom !== value;
  return (
    <label className="block">
      <span className="flex items-center gap-2 text-xs text-muted">
        {label}
        {assumption && <span className="rounded bg-panel-2 px-1.5 text-[10px] uppercase tracking-wide">assumption</span>}
      </span>
      <span className={`mt-1 flex items-center rounded-md border bg-bg focus-within:border-accent ${changed ? "border-warn ring-1 ring-warn/40" : "border-line"}`}>
        <input
          type="number"
          min={min}
          max={max}
          className="w-full bg-transparent px-3 py-2 tabular-nums outline-none"
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            if (!Number.isFinite(parsed)) return;
            onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, parsed)));
          }}
        />
        {suffix && <span className="pr-3 text-xs text-muted">{suffix}</span>}
      </span>
      {changed && <span className="mt-0.5 block text-[11px] text-warn tabular-nums">was {changedFrom.toLocaleString()}</span>}
      {hint && !changed && <span className="mt-0.5 block text-[11px] leading-snug text-muted">{hint}</span>}
    </label>
  );
}
