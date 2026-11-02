"use client";

import { BRAND } from "@/brand";
import type { DealTier } from "@/data/tiers";
import { dealCost, scenario, type TierBasis } from "@/lib/economics";
import { pricingOf, useWorkbench } from "@/lib/store";
import { usd, years } from "@/lib/format";
import { Card, NumberField, PageHeader } from "@/components/ui";
import { kickerFor } from "@/data/flow";

const TARGET_REVENUE = 100_000_000;

function Cell({ value, onChange, prefix }: { value: number; onChange: (n: number) => void; prefix?: string }) {
  return (
    <span className="flex items-center rounded border border-line bg-bg px-1.5 focus-within:border-accent">
      {prefix && <span className="text-xs text-muted">{prefix}</span>}
      <input
        type="number"
        min={0}
        className="w-full min-w-0 bg-transparent py-1 text-right tabular-nums outline-none"
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
      />
    </span>
  );
}

export default function TiersPage() {
  const { state, update } = useWorkbench();
  const i = state.econ;
  const pricing = pricingOf(state);
  const current = dealCost(i, pricing).tier;

  const setTier = (id: string, patch: Partial<DealTier>) =>
    update((s) => ({ ...s, tiers: s.tiers.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  const setBasis = (b: TierBasis) => update((s) => ({ ...s, tierBasis: b }));

  // Example deal per tier: the economics building scaled to the tier's typical glass area.
  const rows = state.tiers.map((t) => {
    const k = i.glassSqft > 0 ? t.typicalSqft / i.glassSqft : 0;
    const scaled = {
      ...i,
      glassSqft: t.typicalSqft,
      buildingSqft: i.buildingSqft * k,
      energySpend: i.energySpend * k,
      emissions: i.emissions * k,
      emissionsLimit: i.emissionsLimit * k,
      emissionsLimitLater: i.emissionsLimitLater * k,
    };
    const gross = t.typicalSqft * t.pricePerSqft + t.mobilization;
    const deal = dealCost(scaled, { ...pricing, useTierPricing: true, tiers: [t] });
    const econ = scenario(scaled, i.savingsBase, deal.netCost);
    const revenue = gross * t.dealsPerYear;
    const sqft = t.typicalSqft * t.dealsPerYear;
    return { t, gross, deal, econ, revenue, sqft };
  });

  const totalRevenue = rows.reduce((a, r) => a + r.revenue, 0);
  const totalSqft = rows.reduce((a, r) => a + r.sqft, 0);
  const totalDeals = rows.reduce((a, r) => a + r.t.dealsPerYear, 0);
  const utilization = state.capacitySqft > 0 ? totalSqft / state.capacitySqft : 0;
  const multiple = totalRevenue > 0 ? TARGET_REVENUE / totalRevenue : 0;

  return (
    <>
      <PageHeader kicker={kickerFor("/tiers")} title="Default prices by deal size, and what the mix adds up to">
        Set the default price for each deal size, by glass area or total contract value. Each size gets its own volume price, mobilization fee, sales cycle, and signer. All prices, typical deal sizes, deal counts, and capacity are placeholders.
      </PageHeader>

      <div className="no-print mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">Tier by</span>
        {(["sqft", "cost"] as const).map((b) => (
          <button
            key={b}
            onClick={() => setBasis(b)}
            className={`rounded-full border px-3 py-1 ${state.tierBasis === b ? "border-accent bg-accent text-accent-ink" : "border-line text-muted hover:text-ink"}`}
          >
            {b === "sqft" ? "Glass ft² installed" : "Total contract value"}
          </button>
        ))}
        <span className="ml-auto text-muted">
          Economics building ({i.glassSqft.toLocaleString()} ft²) falls in <span className="font-medium text-accent">{current.name}</span>
        </span>
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th className="p-3 font-medium">Tier</th>
              <th className="p-3 font-medium">{state.tierBasis === "sqft" ? "Up to (glass ft²)" : "Up to (contract $)"}</th>
              <th className="p-3 font-medium">Price / ft²</th>
              <th className="p-3 font-medium">Mobilization</th>
              <th className="p-3 font-medium">Typical ft²</th>
              <th className="p-3 font-medium">Typical deal</th>
              <th className="p-3 font-medium">Incentives</th>
              <th className="p-3 font-medium">Net $/ft²</th>
              <th className="p-3 font-medium">Payback</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ t, gross, deal, econ }, idx) => {
              const last = idx === rows.length - 1;
              return (
                <tr key={t.id} className={`border-b border-line align-top last:border-0 ${t.id === current.id ? "bg-accent/10" : ""}`}>
                  <td className="p-3">
                    <p className="font-medium">{t.name}</p>
                    <p className="text-xs text-muted">{t.cycle}</p>
                    <p className="text-xs text-muted">{t.signer}</p>
                  </td>
                  <td className="w-36 p-3">
                    {last ? (
                      <span className="text-muted">and up</span>
                    ) : state.tierBasis === "sqft" ? (
                      <Cell value={t.maxSqft} onChange={(v) => setTier(t.id, { maxSqft: v })} />
                    ) : (
                      <Cell prefix="$" value={t.maxCost} onChange={(v) => setTier(t.id, { maxCost: v })} />
                    )}
                  </td>
                  <td className="w-24 p-3"><Cell prefix="$" value={t.pricePerSqft} onChange={(v) => setTier(t.id, { pricePerSqft: v })} /></td>
                  <td className="w-28 p-3"><Cell prefix="$" value={t.mobilization} onChange={(v) => setTier(t.id, { mobilization: v })} /></td>
                  <td className="w-28 p-3"><Cell value={t.typicalSqft} onChange={(v) => setTier(t.id, { typicalSqft: v })} /></td>
                  <td className="p-3 tabular-nums">{usd(gross)}</td>
                  <td className="p-3 tabular-nums text-green">−{usd(deal.incentiveTotal)}</td>
                  <td className="p-3 tabular-nums">${t.typicalSqft > 0 ? (deal.netCost / t.typicalSqft).toFixed(0) : "—"}</td>
                  <td className="p-3 tabular-nums">{years(econ.paybackYears)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <p className="mt-2 text-xs text-muted">
        Example deals scale the Economics building (energy, emissions, floor area) to each tier&apos;s typical glass area and apply the current incentive stack at base savings ({i.savingsBase}%). Mobilization weighs heavily on small jobs, so pilots look worst on payback. That&apos;s the case for pricing pilots as paid proof with pre-agreed expansion terms.
      </p>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">Gross contract value mix & capacity</h2>
        <p className="mt-1 text-sm text-muted">Enter deals per year for each deal size. Illustrative gross contract value, not recognized {BRAND.company} revenue or margin; it excludes channel share, delivery timing, backlog and win rate.</p>

        <Card className="mt-5 p-0">
          <div className="grid items-end gap-4 border-b border-line p-5 sm:grid-cols-[220px_1fr]">
            <NumberField label="Annual make + install capacity" suffix="ft²" assumption min={0} value={state.capacitySqft} onChange={(v) => update((s) => ({ ...s, capacitySqft: v }))} />
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs text-muted">Capacity used by this mix</p>
                <p className={`text-2xl font-semibold tabular-nums ${utilization > 1 ? "text-red" : ""}`}>{Math.round(utilization * 100)}%</p>
              </div>
              <div className="mt-1.5 h-2.5 rounded-full bg-panel-2">
                <div className={`h-2.5 rounded-full ${utilization > 1 ? "bg-red" : "bg-accent"}`} style={{ width: `${Math.min(utilization, 1) * 100}%` }} />
              </div>
              <p className={`mt-1 text-xs ${utilization > 1 ? "text-red" : "text-muted"}`}>
                {Math.round(totalSqft / 1000)}k of {Math.round(state.capacitySqft / 1000)}k ft²/yr{utilization > 1 ? ` · pipeline exceeds what ${BRAND.company} can make and install` : ""}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm tabular-nums">
              <thead className="text-left text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="px-4 py-2.5 font-medium">Deal size</th>
                  <th className="w-[110px] px-4 py-2.5 text-right font-medium">Deals / yr</th>
                  <th className="px-4 py-2.5 text-right font-medium">Glass per deal</th>
                  <th className="px-4 py-2.5 text-right font-medium">Value per deal</th>
                  <th className="px-4 py-2.5 text-right font-medium">Glass / yr</th>
                  <th className="px-4 py-2.5 text-right font-medium">Capacity</th>
                  <th className="px-4 py-2.5 text-right font-medium">Gross contract value / yr</th>
                  <th className="w-[160px] px-4 py-2.5 font-medium">Share of value</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ t, gross, revenue, sqft }) => {
                  const share = totalRevenue > 0 ? revenue / totalRevenue : 0;
                  return (
                    <tr key={t.id} className={`border-b border-line/70 ${t.dealsPerYear === 0 ? "text-muted" : ""}`}>
                      <td className="px-4 py-2 font-medium">
                        {t.name}
                        {current.id === t.id && <span className="ml-2 rounded-full bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">Economics deal</span>}
                      </td>
                      <td className="px-4 py-2"><Cell value={t.dealsPerYear} onChange={(v) => setTier(t.id, { dealsPerYear: v })} /></td>
                      <td className="px-4 py-2 text-right">{t.typicalSqft.toLocaleString()} ft²</td>
                      <td className="px-4 py-2 text-right">{usd(gross)}</td>
                      <td className="px-4 py-2 text-right">{Math.round(sqft / 1000).toLocaleString()}k ft²</td>
                      <td className="px-4 py-2 text-right">{state.capacitySqft > 0 ? `${Math.round((sqft / state.capacitySqft) * 100)}%` : "—"}</td>
                      <td className="px-4 py-2 text-right font-medium">{usd(revenue)}</td>
                      <td className="px-4 py-2">
                        <span className="flex items-center gap-2">
                          <span className="h-2 flex-1 rounded-full bg-panel-2"><span className="block h-2 rounded-full bg-accent" style={{ width: `${share * 100}%` }} /></span>
                          <span className="w-9 text-right text-xs text-muted">{Math.round(share * 100)}%</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-4 py-2.5 text-right">{totalDeals}</td>
                  <td className="px-4 py-2.5 text-right text-xs font-normal text-muted">{totalDeals > 0 ? `avg ${Math.round(totalSqft / totalDeals).toLocaleString()} ft²` : "—"}</td>
                  <td className="px-4 py-2.5 text-right text-xs font-normal text-muted">{totalDeals > 0 ? `avg ${usd(totalRevenue / totalDeals)}` : "—"}</td>
                  <td className="px-4 py-2.5 text-right">{Math.round(totalSqft / 1000).toLocaleString()}k ft²</td>
                  <td className={`px-4 py-2.5 text-right ${utilization > 1 ? "text-red" : ""}`}>{Math.round(utilization * 100)}%</td>
                  <td className="px-4 py-2.5 text-right">{usd(totalRevenue)}</td>
                  <td className="px-4 py-2.5 text-xs font-normal text-muted">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="grid gap-4 border-t border-line p-5 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted">Annual gross contract value</p>
              <p className="text-2xl font-semibold tabular-nums">{usd(totalRevenue)}</p>
              <p className="text-xs text-muted">{totalDeals} assumed deals · {Math.round(totalSqft / 1000)}k ft² of glass</p>
            </div>
            <div>
              <p className="text-xs text-muted">To reach {usd(TARGET_REVENUE)}/yr at this mix</p>
              <p className="text-2xl font-semibold tabular-nums">{multiple > 0 ? `${multiple.toFixed(1)}× deals` : "—"}</p>
              <p className="text-xs text-muted">{multiple > 0 ? `≈ ${Math.round(totalDeals * multiple)} deals and ${((totalSqft * multiple) / 1e6).toFixed(1)}M ft²/yr of capacity` : "Enter deal counts to size the gap"}</p>
            </div>
          </div>
        </Card>
      </section>
    </>
  );
}
