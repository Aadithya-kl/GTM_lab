"use client";

import { useState } from "react";
import { BRAND } from "@/brand";
import { CASE_STUDIES, DONT_SAY, MODEL_VARIANCES, SAFE_TO_SAY, SAVINGS_DRIVERS, type Tier } from "@/data/evidence";
import { Card, PageHeader, TierBadge } from "@/components/ui";
import { kickerFor } from "@/data/flow";

const FILTERS: { id: Tier | "all"; label: string }[] = [
  { id: "all", label: "All claims" },
  { id: "measured", label: "Field measurements" },
  { id: "modeled", label: "Modeled" },
  { id: "capex", label: "Capex avoidance" },
];

export default function EvidencePage() {
  const [filter, setFilter] = useState<Tier | "all">("all");
  // Illustrative demo case studies are counted apart: they are not evidence.
  const illustrative = CASE_STUDIES.filter((c) => c.illustrative).reduce((n, c) => n + c.claims.length, 0);
  const counts = CASE_STUDIES.filter((c) => !c.illustrative).flatMap((c) => c.claims).reduce<Record<string, number>>((a, c) => {
    a[c.tier] = (a[c.tier] ?? 0) + 1;
    return a;
  }, {});

  return (
    <>
      <PageHeader kicker={kickerFor("/evidence")} title={`What ${BRAND.company} can prove today`}>
        Every claim, tagged by how strong it is: public benchmarks for the category, then the company&apos;s own case studies. Reps should lead with measured and capex claims, and always label modeled numbers as modeled.
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-green/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-green">Safe to say</p>
          <p className="mt-2 text-sm">{SAFE_TO_SAY}</p>
        </Card>
        <Card className="border-red/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-red">Don&apos;t say</p>
          <p className="mt-2 text-sm">&ldquo;{DONT_SAY}&rdquo;</p>
          <p className="mt-3 text-xs text-muted">
            Sourced claims catalogued here: {counts.measured ?? 0} measured, {counts.modeled ?? 0} modeled, {counts.capex ?? 0} capex, {counts.qualitative ?? 0} qualitative{illustrative > 0 && `, plus ${illustrative} illustrative demo claims`}. The cases listed here do not include a published 12-month, weather-normalized whole-building result.
          </p>
        </Card>
      </div>

      <div className="no-print mt-8 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-full border px-3 py-1 text-sm ${filter === f.id ? "border-accent bg-accent text-accent-ink" : "border-line text-muted hover:text-ink"}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {CASE_STUDIES.map((c) => {
          const claims = c.claims.filter((cl) => filter === "all" || cl.tier === filter);
          if (!claims.length) return null;
          return (
            <Card key={c.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{c.name}</h3>
                  <p className="text-xs text-muted">{c.segment} · {c.illustrative ? "illustrative demo data" : `source checked ${c.checkedOn}`}</p>
                  {(c.benchmark || c.illustrative) && (
                    <span className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${c.benchmark ? "bg-green/15 text-green" : "bg-warn/15 text-warn"}`}>
                      {c.benchmark ? "Category benchmark · real public source" : "Illustrative · not a real result"}
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {c.source && (
                    <a href={c.source} target="_blank" rel="noreferrer" className="text-right text-xs text-accent hover:underline">
                      {c.sourceLabel ?? "Primary source"} ↗
                    </a>
                  )}
                  {c.relatedSources?.map((source) => (
                    <a key={source.href} href={source.href} target="_blank" rel="noreferrer" className="text-right text-xs text-accent hover:underline">
                      {source.label} ↗
                    </a>
                  ))}
                </div>
              </div>
              <ul className="mt-4 space-y-2">
                {claims.map((cl) => (
                  <li key={cl.text} className="flex items-start justify-between gap-3 text-sm">
                    <span>{cl.text}</span>
                    <TierBadge tier={cl.tier} />
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted">{c.caveat}</p>
            </Card>
          );
        })}
      </div>

      <Card className="mt-8">
        <h2 className="font-semibold">Why window gains ≠ building savings</h2>
        <p className="mt-1 text-sm text-muted">An 80% cut in heat loss at the window becomes a much smaller whole-building number. How much depends on:</p>
        <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {SAVINGS_DRIVERS.map((d) => (
            <li key={d}>· {d}</li>
          ))}
        </ul>
      </Card>

      <section id="model-variances" className="mt-8 scroll-mt-4">
        <h2 className="font-semibold">Where the model departs from published figures</h2>
        <p className="mt-1 text-sm text-muted">
          The workbench uses its own numbers where {BRAND.company}&apos;s claims or the category benchmarks are modeled, unpublished or don&apos;t fit a building-by-building model. Each note says what would close the gap.
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {MODEL_VARIANCES.map((v) => (
            <Card key={v.id}>
              <h3 className="font-semibold">{v.topic}</h3>
              <dl className="mt-3 space-y-3 text-sm">
                {[
                  ["Published figures", v.published],
                  ["The model uses", v.model],
                  ["Why", v.why],
                  ["What closes the gap", v.closeIt],
                ].map(([label, text]) => (
                  <div key={label}>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
                    <dd className="mt-0.5 text-pretty">{text}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 text-xs">
                {v.sources.map((s) => (
                  <a key={s.href} href={s.href} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                    {s.label} ↗
                  </a>
                ))}
              </p>
            </Card>
          ))}
        </div>
      </section>
    </>
  );
}
