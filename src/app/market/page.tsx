"use client";

import market from "@/data/nyc-market.json";
import { kickerFor, scopeFor } from "@/data/flow";
import { dealCost } from "@/lib/economics";
import Link from "next/link";
import { DEFAULT_MARKET, marketSize, type MarketSettings, type TypeAggregate } from "@/lib/market";
import { icpSamTypes } from "@/lib/scoring";
import { pricingOf, useWorkbench } from "@/lib/store";
import { usd } from "@/lib/format";
import { Card, NumberField, PageHeader } from "@/components/ui";

const BY_TYPE = market.byType as Record<string, TypeAggregate>;
const TYPES = Object.keys(BY_TYPE);
const LABEL: Record<string, string> = {
  "Multifamily Housing": "Multifamily",
  "Hospital (General Medical & Surgical)": "Hospital",
  "College/University": "College / university",
  "Other - Entertainment/Public Assembly": "Event venue",
  "Other - Restaurant/Bar": "Restaurant / bar",
  "Fitness Center/Health Club/Gym": "Fitness",
};
const label = (t: string) => LABEL[t] ?? t;
const ft2 = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1)}M ft²` : `${Math.round(x / 1e3)}k ft²`);
const newId = () => Math.random().toString(36).slice(2, 10);

function Source({ kind }: { kind: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${kind === "manual" ? "bg-warn/15 text-warn" : "bg-panel-2 text-muted"}`}>
      {kind === "manual" ? "Manual" : `Data · LL84 ${market.reportYear}`}
    </span>
  );
}

export default function MarketPage() {
  const { state, update } = useWorkbench();
  const s: MarketSettings = { ...DEFAULT_MARKET, ...state.market };
  const econPrice = dealCost(state.econ, pricingOf(state)).pricePerSqft;
  const price = s.priceMode === "economics" ? econPrice : s.customPrice;
  const icpTypes = icpSamTypes(state);
  const m = marketSize(BY_TYPE, s, price, { icpTypes, capacitySqft: state.capacitySqft });
  const set = (patch: Partial<MarketSettings>) => update((st) => ({ ...st, market: { ...DEFAULT_MARKET, ...st.market, ...patch } }));
  const samTypes = m.followIcp ? icpTypes : s.samTypes.length ? s.samTypes : TYPES;
  // Picking a type by hand stops following the ICP, starting from what's shown.
  const toggleType = (t: string) => {
    const next = samTypes.includes(t) ? samTypes.filter((x) => x !== t) : [...samTypes, t];
    set({ samFollowsIcp: false, samTypes: next.length === TYPES.length ? [] : next });
  };
  const samScope = m.followIcp
    ? icpTypes.length
      ? `types of the top 3 ICP segments (${icpTypes.map(label).join(", ")})`
      : "none of the top 3 ICP segments has NYC benchmarking data"
    : s.samTypes.length > 0 && `${s.samTypes.length} of ${TYPES.length} types`;

  const tiers = [
    { id: "TAM", label: "Total addressable market", value: m.tam, source: m.tamSource, note: `${m.buildings.toLocaleString()} NYC buildings · ${ft2(m.glassSqft)} of glass${s.extra.length ? ` + ${s.extra.length} other market${s.extra.length > 1 ? "s" : ""}` : ""}` },
    {
      id: "SAM",
      label: "Serviceable addressable market",
      value: m.sam,
      source: m.samSource,
      note: `${m.samBuildings.toLocaleString()} buildings · ${ft2(m.samGlassSqft)} of glass · ${[s.samPre1985 && "built ≤1985", s.samOver2030 && "over 2030 LL97 limit", samScope].filter(Boolean).join(", ") || "all buildings"}`,
    },
    {
      id: "SOM",
      label: "Serviceable obtainable market",
      value: m.somAnnual,
      source: "manual",
      note: m.somCapped
        ? `Capped at install capacity, ${ft2(state.capacitySqft)} of glass a year (${s.somSharePct}% of SAM would be ${usd(m.somByShare)}) · ${usd(m.somTotal)} over ${s.somYears} years`
        : `${s.somSharePct}% of SAM per year · ${usd(m.somTotal)} over ${s.somYears} years`,
    },
  ];

  return (
    <>
      <PageHeader kicker={kickerFor("/market")} scope={scopeFor("/market")} title="How big is the market?">
        Sized from every NYC energy benchmarking filing for the ICP building types: floor area × glass share × price per ft². Override any assumption or total with your own numbers, and add markets outside NYC by hand.
      </PageHeader>

      <section className="mb-6 rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <div className="space-y-4">
          {tiers.map((t) => {
            const pct = m.tam > 0 ? Math.max(1.5, (t.value / m.tam) * 100) : 0;
            return (
              <div key={t.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="flex items-center gap-2">
                    <span className="w-10 text-sm font-semibold text-accent">{t.id}</span>
                    <span className="text-sm text-muted">{t.label}</span>
                    <Source kind={t.source} />
                  </p>
                  <p className="text-2xl font-semibold tabular-nums">
                    {usd(t.value)}
                    {t.id === "SOM" && <span className="text-sm font-normal text-muted">/yr</span>}
                  </p>
                </div>
                <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-panel-2">
                  <div className={`h-full rounded-full ${t.id === "TAM" ? "bg-accent/35" : t.id === "SAM" ? "bg-accent/65" : "bg-accent"}`} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted">
                  {t.note}
                  {m.tam > 0 && t.id !== "TAM" && ` · ${((t.value / m.tam) * 100).toFixed(t.value / m.tam < 0.01 ? 2 : 1)}% of TAM`}
                </p>
              </div>
            );
          })}
        </div>
        <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
          At {usd(price)}/ft² of glass ({s.priceMode === "economics" ? "current Economics price" : "custom price"}) and glass at {s.glassPct}% of floor area. Contract value before incentives; one-time retrofit, not recurring revenue.
        </p>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Assumptions</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <NumberField label="Glass as % of floor area" suffix="%" assumption min={1} max={60} value={s.glassPct} onChange={(v) => set({ glassPct: v })} hint="Same estimate as NYC prospects" />
            <div>
              <span className="text-xs text-muted">Price per ft² of glass</span>
              <div className="mt-1 flex rounded-md border border-line bg-bg p-0.5 text-xs">
                {(["economics", "custom"] as const).map((mode) => (
                  <button key={mode} onClick={() => set({ priceMode: mode })} className={`flex-1 rounded px-2 py-1.5 ${s.priceMode === mode ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}>
                    {mode === "economics" ? `Economics ($${econPrice})` : "Custom"}
                  </button>
                ))}
              </div>
              {s.priceMode === "custom" && (
                <div className="mt-2">
                  <NumberField label="Custom price" suffix="$/ft²" assumption min={0} value={s.customPrice} onChange={(v) => set({ customPrice: v })} />
                </div>
              )}
            </div>
          </div>

          <p className="mt-6 text-sm font-semibold">What counts as serviceable (SAM)</p>
          <div className="mt-2 space-y-1.5 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={s.samPre1985} onChange={(e) => set({ samPre1985: e.target.checked })} />
              Built 1985 or earlier (aging glass, serviceable frames)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={s.samOver2030} onChange={(e) => set({ samOver2030: e.target.checked })} />
              Over its 2030 LL97 emissions limit
            </label>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={s.samFollowsIcp} onChange={(e) => set({ samFollowsIcp: e.target.checked })} />
            Follow the top 3 ICP segments
          </label>
          <p className="mt-3 text-xs text-muted">Building types in SAM{m.followIcp && " (pick one to choose by hand)"}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {TYPES.map((t) => {
              const on = samTypes.includes(t);
              return (
                <button key={t} onClick={() => toggleType(t)} aria-pressed={on} className={`rounded-full border px-2.5 py-1 text-xs ${on ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-ink"}`}>
                  {label(t)}
                </button>
              );
            })}
          </div>

          <p className="mt-6 text-sm font-semibold">Obtainable share (SOM)</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <NumberField label="Share of SAM won per year" suffix="%" assumption min={0} max={100} value={s.somSharePct} onChange={(v) => set({ somSharePct: v })} hint="A goal to test, not a forecast" />
            <NumberField label="Years" suffix="yrs" min={1} max={30} value={s.somYears} onChange={(v) => set({ somYears: v })} />
          </div>
          <p className="mt-2 text-xs text-muted">
            SOM can&apos;t exceed install capacity: {ft2(state.capacitySqft)} of glass a year at ${price}/ft² is {usd(m.capacityValue)}.{" "}
            <Link href="/tiers" className="text-accent hover:underline">Edit capacity →</Link>
          </p>
        </Card>

        <Card>
          <h2 className="font-semibold">Your own numbers</h2>
          <p className="mt-1 text-xs text-muted">Type a total to replace the NYC-data figure, e.g. a national TAM from a market report. Clear it to go back to the data.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {(["manualTam", "manualSam"] as const).map((k) => (
              <div key={k}>
                <NumberField
                  label={k === "manualTam" ? "TAM override" : "SAM override"}
                  suffix="$"
                  assumption
                  min={0}
                  value={s[k] ?? Math.round(k === "manualTam" ? m.dataTam : m.dataSam)}
                  onChange={(v) => set({ [k]: v })}
                  hint={s[k] === null ? "Showing the data value" : undefined}
                />
                {s[k] !== null && (
                  <button onClick={() => set({ [k]: null })} className="mt-1 text-xs text-accent hover:underline">Use data ({usd(k === "manualTam" ? m.dataTam : m.dataSam)})</button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-baseline justify-between">
            <p className="text-sm font-semibold">Other markets</p>
            <button onClick={() => set({ extra: [...s.extra, { id: newId(), name: "Boston (BERDO)", tam: 0, sam: 0 }] })} className="text-xs font-medium text-accent hover:underline">+ Add market</button>
          </div>
          <p className="text-xs text-muted">Added to TAM and SAM. Enter your own estimates; there is no data behind these rows.</p>
          {s.extra.length > 0 && (
            <table className="mt-2 w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="pb-1 font-medium">Market</th>
                  <th className="pb-1 text-right font-medium">TAM $</th>
                  <th className="pb-1 text-right font-medium">SAM $</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {s.extra.map((x) => {
                  const setX = (patch: Partial<typeof x>) => set({ extra: s.extra.map((y) => (y.id === x.id ? { ...y, ...patch } : y)) });
                  return (
                    <tr key={x.id} className="border-t border-line">
                      <td className="py-1 pr-2"><input aria-label="Market name" value={x.name} onChange={(e) => setX({ name: e.target.value })} className="w-full rounded border border-line bg-bg px-2 py-1" /></td>
                      <td className="py-1 pr-2"><input aria-label="Market TAM" type="number" min={0} value={x.tam} onChange={(e) => setX({ tam: Math.max(0, Number(e.target.value) || 0) })} className="w-full rounded border border-line bg-bg px-2 py-1 text-right tabular-nums" /></td>
                      <td className="py-1 pr-2"><input aria-label="Market SAM" type="number" min={0} value={x.sam} onChange={(e) => setX({ sam: Math.max(0, Number(e.target.value) || 0) })} className="w-full rounded border border-line bg-bg px-2 py-1 text-right tabular-nums" /></td>
                      <td className="py-1 text-right"><button onClick={() => set({ extra: s.extra.filter((y) => y.id !== x.id) })} aria-label={`Remove ${x.name}`} className="px-1 text-muted hover:text-red">×</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <button onClick={() => set({ ...DEFAULT_MARKET, extra: [] })} className="mt-6 text-xs text-muted hover:text-ink">Reset all market assumptions</button>
        </Card>
      </div>

      <Card className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">NYC by building type</h2>
          <p className="text-xs text-muted">
            {market.source}, report year {market.reportYear}, fetched {market.fetched}
          </p>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm tabular-nums">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th className="py-2 font-medium">Building type</th>
                <th className="py-2 text-right font-medium">Buildings</th>
                <th className="py-2 text-right font-medium">Floor area</th>
                <th className="py-2 text-right font-medium">TAM</th>
                <th className="py-2 text-right font-medium">SAM buildings</th>
                <th className="py-2 text-right font-medium">SAM</th>
              </tr>
            </thead>
            <tbody>
              {[...m.rows].sort((a, b) => b.samValue - a.samValue || b.tamValue - a.tamValue).map((r) => (
                <tr key={r.type} className={`border-b border-line/60 ${r.inSam ? "" : "text-muted"}`}>
                  <td className="py-1.5">{label(r.type)}</td>
                  <td className="py-1.5 text-right">{r.buildings.toLocaleString()}</td>
                  <td className="py-1.5 text-right">{ft2(r.gfa)}</td>
                  <td className="py-1.5 text-right">{usd(r.tamValue)}</td>
                  <td className="py-1.5 text-right">{r.inSam ? r.samBuildings.toLocaleString() : "excluded"}</td>
                  <td className="py-1.5 text-right font-medium">{r.inSam ? usd(r.samValue) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          LL84 covers NYC buildings over 25,000 ft², so smaller buildings are not counted. Over-limit status uses LL97 2024–29 emission factors and one limit per building type. Refresh with <code>node scripts/fetch-market.mjs</code>.
        </p>
      </Card>
    </>
  );
}
