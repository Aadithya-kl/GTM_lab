"use client";

import { useEffect, useMemo, useState } from "react";
import type { Ll84Building } from "@/lib/ll97";
import { buildingView, econFromBuilding } from "@/lib/ll97";
import type { EconInputs } from "@/lib/economics";
import { useWorkbench } from "@/lib/store";
import { usd } from "@/lib/format";
import { Card, NumberField, Stat } from "@/components/ui";
import type { SeasonalSavings } from "@/lib/seasonal-savings";

type Prospect = Pick<Ll84Building, "id" | "name" | "address" | "borough" | "zip" | "type" | "yearBuilt" | "gfa" | "owner">;
type ModelResponse = { building: Ll84Building; result: SeasonalSavings; fetched: string; savingsPct: { low: number; base: number; high: number } };
type SavingsKey = "savingsLow" | "savingsBase" | "savingsHigh" | "glassSavingsLow" | "glassSavingsBase" | "glassSavingsHigh";
type Assumptions = Pick<EconInputs, SavingsKey | "savingsBasis" | "confidencePct">;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const formatEnergy = (value: number) => Math.round(value).toLocaleString() + " MMBtu";

async function requestModel(propertyId: string, assumptions: Assumptions) {
  const response = await fetch("/api/savings", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      propertyId,
      savingsLowPct: assumptions.savingsLow,
      savingsBasePct: assumptions.savingsBase,
      savingsHighPct: assumptions.savingsHigh,
      savingsBasis: assumptions.savingsBasis,
      glassSavingsLow: assumptions.glassSavingsLow,
      glassSavingsBase: assumptions.glassSavingsBase,
      glassSavingsHigh: assumptions.glassSavingsHigh,
      confidencePct: assumptions.confidencePct,
    }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? "Could not calculate this building.");
  return payload as ModelResponse;
}

export default function SavingsCalculator({ prospects }: { prospects: Prospect[] }) {
  const { state, update } = useWorkbench();
  const [propertyId, setPropertyId] = useState(prospects[0]?.id ?? "");
  const [userSelectedProperty, setUserSelectedProperty] = useState(false);
  const [model, setModel] = useState<ModelResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sourceId = state.econSource?.propertyId;
  const openedFromProspect = !userSelectedProperty && Boolean(sourceId && prospects.some((item) => item.id === sourceId));
  const activePropertyId = openedFromProspect ? sourceId as string : propertyId;
  const selected = useMemo(() => prospects.find((item) => item.id === activePropertyId), [prospects, activePropertyId]);

  const recalculate = async (id = activePropertyId) => {
    if (!id) return;
    try {
      setModel(await requestModel(id, state.econ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not calculate this building.");
      setModel(null);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!activePropertyId) return;
    let current = true;
    requestModel(activePropertyId, state.econ).then((payload) => {
      if (current) {
        setModel(payload);
        setBusy(false);
      }
    }).catch((cause: unknown) => {
      if (current) {
        setError(cause instanceof Error ? cause.message : "Could not calculate this building.");
        setBusy(false);
      }
    });
    return () => { current = false; };
  // Initial load and prospect selection trigger fetch; changing assumptions uses the button.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePropertyId]);

  const setEcon = (key: SavingsKey | "confidencePct", value: number) =>
    update((current) => ({ ...current, econ: { ...current.econ, [key]: value } }));

  const loadIntoEconomics = () => {
    if (!model) return;
    const view = buildingView(model.building);
    const imported = econFromBuilding(model.building, view);
    update((current) => ({
      ...current,
      econ: { ...current.econ, ...imported },
      econSource: {
        name: model.building.name,
        bbl: model.building.bbl,
        propertyId: model.building.id,
        reportYear: 2024,
        address: model.building.address,
        owner: model.building.owner,
        type: model.building.type,
        inputs: imported,
      },
    }));
  };

  const result = model?.result;
  const confidence = state.econ.confidencePct;
  const lowPercentile = Math.round((100 - confidence) / 2);
  const highPercentile = 100 - lowPercentile;
  const maxMonthly = Math.max(1, ...(result?.months.map((month) => month.savedBill.base.upper) ?? []));

  return (
    <div className="space-y-5">
      <Card>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_1fr]">
          <label className="block">
            <span className="text-xs text-muted">NYC prospect · LL84 property ID</span>
            <select className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" value={activePropertyId} onChange={(event) => { setUserSelectedProperty(true); setModel(null); setBusy(true); setError(""); setPropertyId(event.target.value); }}>
              {prospects.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.address}, {item.borough}</option>)}
            </select>
            {selected && <span className="mt-1 block text-xs text-muted">{selected.type} · {selected.gfa.toLocaleString()} ft² · built {selected.yearBuilt} · {selected.owner || "Owner not matched"}</span>}
          </label>
          <div className="grid grid-cols-2 gap-3">
            {state.econ.savingsBasis === "glass" ? (
              <>
                <NumberField label="Savings low" value={state.econ.glassSavingsLow} suffix="$/ft²/yr" min={0} onChange={(value) => setEcon("glassSavingsLow", value)} hint="Per ft² of glass" />
                <NumberField label="Savings base" value={state.econ.glassSavingsBase} suffix="$/ft²/yr" min={0} onChange={(value) => setEcon("glassSavingsBase", value)} hint="Per ft² of glass" />
                <NumberField label="Savings high" value={state.econ.glassSavingsHigh} suffix="$/ft²/yr" min={0} onChange={(value) => setEcon("glassSavingsHigh", value)} hint="Per ft² of glass" />
              </>
            ) : (
              <>
                <NumberField label="Savings low" value={state.econ.savingsLow} suffix="%" min={0} max={100} onChange={(value) => setEcon("savingsLow", value)} />
                <NumberField label="Savings base" value={state.econ.savingsBase} suffix="%" min={0} max={100} onChange={(value) => setEcon("savingsBase", value)} />
                <NumberField label="Savings high" value={state.econ.savingsHigh} suffix="%" min={0} max={100} onChange={(value) => setEcon("savingsHigh", value)} />
              </>
            )}
            <NumberField label="Modeled range" value={confidence} suffix="%" min={1} max={99} onChange={(value) => setEcon("confidencePct", value)} hint="Central share of historical price/profile scenarios" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg disabled:opacity-50" disabled={busy || !activePropertyId} onClick={() => { setBusy(true); setError(""); void recalculate(activePropertyId); }}>{busy ? "Recalculating…" : "Recalculate savings"}</button>
          <button className="rounded-md border border-line px-4 py-2 text-sm font-medium disabled:opacity-50" disabled={!model || busy} onClick={loadIntoEconomics}>Load building into Economics</button>
          {openedFromProspect && <span className="text-xs text-muted">Opened from your last selected prospect.</span>}
          {error && <span className="text-sm text-red-400" role="alert">{error}</span>}
        </div>
        {state.econ.savingsBasis === "glass" && model?.savingsPct && (
          <p className="mt-2 text-xs text-muted">On this building&apos;s glass and energy bill that is {model.savingsPct.low}% / {model.savingsPct.base}% / {model.savingsPct.high}% of the bill.</p>
        )}
      </Card>

      {!model && !error && <Card><p className="text-sm text-muted">{busy ? "Pairing this building’s monthly LL84 profile with historical NY energy prices…" : "Loading the building’s monthly savings model…"}</p></Card>}
      {result && model && <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Annual bill · historical prices" value={usd(result.annualBaselineBill.median)} note={usd(result.annualBaselineBill.lower) + "–" + usd(result.annualBaselineBill.upper) + " · " + confidence + "% range"} />
          <Stat label="Annual savings · base case" value={usd(result.annualSavedBill.base.median)} note={usd(result.annualSavedBill.base.lower) + "–" + usd(result.annualSavedBill.base.upper) + " · " + state.econ.savingsBase + "% assumed savings"} />
          <Stat label="Annual energy saved · base case" value={formatEnergy(result.annualSavedEnergyMmbtu)} note="Converted across electricity, gas, steam and oil" />
          <Stat label="Historical scenarios" value={result.scenarioCount.toLocaleString()} note={result.profileYears.length + " usage years × " + result.priceYears.length + " price years"} />
        </div>

        <Card>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h2 className="font-semibold">Monthly savings profile</h2><p className="mt-1 text-xs text-muted">Bars show median base-case savings; the shaded range spans P{lowPercentile} to P{highPercentile} across seasonal profiles and historical monthly rates.</p></div>
            <span className="text-xs text-muted">USD per month · {result.priceYears[0]}–{result.priceYears[result.priceYears.length - 1]}</span>
          </div>
          <div className="mt-5 grid grid-cols-6 gap-3 md:grid-cols-12">
            {result.months.map((month) => {
              const median = (month.savedBill.base.median / maxMonthly) * 100;
              const upper = (month.savedBill.base.upper / maxMonthly) * 100;
              const lower = (month.savedBill.base.lower / maxMonthly) * 100;
              return <div key={month.month} className="min-w-0">
                <div className="flex h-32 items-end rounded bg-panel-2 px-1 pb-1" title={MONTHS[month.month] + ": " + usd(month.savedBill.base.median) + " median"}>
                  <div className="relative w-full rounded-t bg-accent/25" style={{ height: Math.max(5, upper) + "%" }}>
                    <div className="absolute bottom-0 left-0 right-0 rounded-t bg-accent" style={{ height: Math.min(100, (median / Math.max(upper, 1)) * 100) + "%" }} />
                    <div className="absolute left-0 right-0 border-t border-ink/70" style={{ bottom: Math.max(0, Math.min(100, ((median - lower) / Math.max(upper - lower, 1)) * 100)) + "%" }} />
                  </div>
                </div>
                <p className="mt-1 text-center text-[11px] text-muted">{MONTHS[month.month]}</p>
                <p className="text-center text-[10px] tabular-nums">{usd(month.savedBill.base.median)}</p>
              </div>;
            })}
          </div>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[700px] text-right text-xs tabular-nums">
              <thead className="text-muted"><tr><th className="py-2 text-left font-medium">Month</th><th className="py-2 font-medium">Electricity use</th><th className="py-2 font-medium">Gas use</th><th className="py-2 font-medium">Baseline bill P50</th><th className="py-2 font-medium">Savings P{lowPercentile}</th><th className="py-2 font-medium">Savings P50</th><th className="py-2 font-medium">Savings P{highPercentile}</th></tr></thead>
              <tbody>{result.months.map((month) => <tr key={month.month} className="border-t border-line"><th className="py-2 text-left font-medium">{MONTHS[month.month]}</th><td>{Math.round(month.electricityKwh).toLocaleString()} kWh</td><td>{Math.round(month.naturalGasMmbtu).toLocaleString()} MMBtu</td><td>{usd(month.baselineBill.median)}</td><td>{usd(month.savedBill.base.lower)}</td><td>{usd(month.savedBill.base.median)}</td><td>{usd(month.savedBill.base.upper)}</td></tr>)}</tbody>
            </table>
          </div>
        </Card>

        <Card>
          <h2 className="font-semibold">How the estimate is normalized</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">Annual metered fuel totals are distributed across months using this building’s complete LL84 monthly profiles from {result.profileYears.join(", ") || "no complete profile years"}. Each profile is repriced month by month using NY commercial electricity rates (¢/kWh) and New York commercial gas rates ($/MCF, converted at 1.037 MMBtu/MCF) from {result.priceYears[0]}–{result.priceYears[result.priceYears.length - 1]}. Each scenario pairs one observed usage year with one historical price year; the interval is the central {confidence}% of those modeled cases. Steam and fuel oil use fixed screening rates of $35/MMBtu and $25/MMBtu. If a fuel has no usable monthly history, its annual use is spread evenly by month. Snapshot fetched {model.fetched}. This is a screening estimate; confirm tariffs, bills, meters, and project performance before underwriting.</p>
          <p className="mt-2 text-xs text-muted"><a className="underline decoration-line underline-offset-2" href="https://data.cityofnewyork.us/Environment/Local-Law-84-Monthly-Data-Calendar-Year-/fvp3-gcb2" target="_blank" rel="noreferrer">NYC Open Data monthly LL84</a> · <a className="underline decoration-line underline-offset-2" href="https://www.eia.gov/dnav/ng/hist/n3020ny3m.htm" target="_blank" rel="noreferrer">EIA NY natural gas prices</a> · <a className="underline decoration-line underline-offset-2" href="https://api.eia.gov/v2/electricity/retail-sales/data/" target="_blank" rel="noreferrer">EIA electricity price series</a></p>
        </Card>
      </>}
    </div>
  );
}
