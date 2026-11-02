"use client";

import Link from "next/link";
import { BRAND } from "@/brand";
import { useEffect, useState } from "react";
import { KIND_UNIT, type Program } from "@/data/incentives";
import {
  applySavingsBasis,
  dealCost,
  financingView,
  intervals,
  monteCarlo,
  laterLimitApplies,
  leveredView,
  modelChecks,
  programAmount,
  savingsPerGlassSqft,
  scenarios,
  thresholds,
  tornado,
  type EconInputs,
  type EconResult,
  type Financing,
  type NumericEconKey,
  type SavingsBasis,
} from "@/lib/economics";
import { pricingOf, useWorkbench } from "@/lib/store";
import { usd, years } from "@/lib/format";
import { NumberField, PageHeader, Section, Stat, TierBadge } from "@/components/ui";
import { kickerFor } from "@/data/flow";

type Field = { key: NumericEconKey; label: string; suffix?: string; assumption?: boolean; min?: number; max?: number; hint?: string };

type TabId = "building" | "pricing" | "savings" | "split" | "costs" | "lifecycle" | "uncertainty";

const TABS: { id: TabId; title: string; blurb: string; fields: Field[] }[] = [
  {
    id: "building",
    title: "Building",
    blurb: "Size, energy bill and emissions. Load a real NYC building from the NYC prospects list to fill these.",
    fields: [
      { key: "glassSqft", label: "Glass area", suffix: "ft²", assumption: true, min: 0, hint: "Window glass to replace; drives the contract value" },
      { key: "buildingSqft", label: "Floor area", suffix: "ft²", assumption: true, min: 0, hint: "Gross floor area" },
      { key: "energySpend", label: "Annual energy spend", suffix: "$", assumption: true, min: 0, hint: "Whole-building utility bill per year" },
      { key: "emissions", label: "Annual emissions", suffix: "tCO₂e", assumption: true, min: 0, hint: "Using LL97 emission factors" },
      { key: "emissionsLimit", label: "Current limit", suffix: "tCO₂e", assumption: true, min: 0, hint: "e.g. LL97 2024–29" },
      { key: "emissionsLimitLater", label: "Stricter limit", suffix: "tCO₂e", assumption: true, min: 0, hint: "e.g. LL97 2030–34" },
      { key: "laterLimitYear", label: "Stricter limit starts", suffix: "project yr", assumption: true, min: 0, hint: "Year 4 = 2030 for a 2027 install" },
    ],
  },
  {
    id: "pricing",
    title: "Pricing",
    blurb: `What ${BRAND.company} charges. Turn incentive programs on in the Incentive & program stack section below.`,
    fields: [
      { key: "incentives", label: "Other verified incentives", suffix: "$", assumption: true, min: 0, hint: "Grants or rebates not in the program list" },
    ],
  },
  {
    id: "savings",
    title: "Estimated energy savings",
    blurb: "Energy savings per ft² of glass a year, or as a share of the whole-building energy bill. Low and high are the P10 and P90 used for the confidence intervals.",
    fields: [
      { key: "glassSavingsLow", label: "Low (P10)", suffix: "$/ft²/yr", assumption: true, min: 0, hint: "Per ft² of glass; 1 in 10 chance of doing worse" },
      { key: "glassSavingsBase", label: "Base (P50)", suffix: "$/ft²/yr", assumption: true, min: 0, hint: "Per ft² of glass; most likely outcome" },
      { key: "glassSavingsHigh", label: "High (P90)", suffix: "$/ft²/yr", assumption: true, min: 0, hint: "Per ft² of glass; 1 in 10 chance of doing better" },
      { key: "savingsLow", label: "Low (P10)", suffix: "%", assumption: true, min: 0, max: 100, hint: "1 in 10 chance of doing worse" },
      { key: "savingsBase", label: "Base (P50)", suffix: "%", assumption: true, min: 0, max: 100, hint: "Most likely outcome" },
      { key: "savingsHigh", label: "High (P90)", suffix: "%", assumption: true, min: 0, max: 100, hint: "1 in 10 chance of doing better" },
      { key: "savingsDegradationPct", label: "Savings degradation", suffix: "%/yr", assumption: true, min: 0, max: 100, hint: "Yearly loss of savings as seals age" },
    ],
  },
  {
    id: "split",
    title: "Owner & operator",
    blurb: "Who keeps the energy savings and who pays for the glass.",
    fields: [
      { key: "ownerEnergyCapturePct", label: "Utility savings kept by owner", suffix: "%", assumption: true, min: 0, max: 100, hint: "The rest goes to whoever pays the utility bills" },
      { key: "operatorCostSharePct", label: "Operator share of net cost", suffix: "%", assumption: true, min: 0, max: 100, hint: "Green-lease pass-through; 0 = owner pays all" },
    ],
  },
  {
    id: "costs",
    title: "Costs & market",
    blurb: "The alternative the owner would otherwise pay for, and how the market values savings.",
    fields: [
      { key: "replaceCostPerSqft", label: "Full replacement cost", suffix: "$/ft²", assumption: true, min: 0, hint: "Conventional window replacement" },
      { key: "penaltyRate", label: "Penalty rate", suffix: "$/t", assumption: true, min: 0, hint: "LL97 fine per ton over the limit" },
      { key: "capRate", label: "Cap rate", suffix: "%", assumption: true, min: 0, hint: "Turns owner savings into asset value" },
    ],
  },
  {
    id: "lifecycle",
    title: "Lifecycle",
    blurb: "How far ahead the model looks and how it values future money.",
    fields: [
      { key: "analysisYears", label: "Analysis period", suffix: "yrs", assumption: true, min: 1, max: 50, hint: "Years of savings counted" },
      { key: "discountRatePct", label: "Discount rate", suffix: "%", assumption: true, min: 0, hint: "Owner's cost of capital" },
      { key: "energyEscalationPct", label: "Energy price escalation", suffix: "%/yr", assumption: true, hint: "Yearly rise in utility prices" },
    ],
  },
  {
    id: "uncertainty",
    title: "Uncertainty",
    blurb: "How wide the confidence intervals are.",
    fields: [
      { key: "costUncertaintyPct", label: "Net cost range", suffix: "±%", assumption: true, min: 0, max: 100, hint: "P10–P90 spread on installed cost" },
      { key: "escalationSpreadPct", label: "Escalation range", suffix: "± pts", assumption: true, min: 0, hint: "P10–P90 spread on price escalation" },
      { key: "confidencePct", label: "Confidence level", suffix: "%", min: 50, max: 98, hint: "Share of outcomes inside each range" },
    ],
  },
];

const SOURCE_FIELD_LABEL: Partial<Record<NumericEconKey, string>> = {
  glassSqft: "glass area",
  buildingSqft: "floor area",
  energySpend: "energy spend",
  emissions: "emissions",
  emissionsLimit: "current limit",
  emissionsLimitLater: "stricter limit",
  laterLimitYear: "stricter limit year",
  penaltyRate: "penalty rate",
};

// With the glass basis the % fields are derived, so only the $/ft² ones are inputs.
const PCT_SAVINGS_KEYS: NumericEconKey[] = ["savingsLow", "savingsBase", "savingsHigh"];
const GLASS_SAVINGS_KEYS: NumericEconKey[] = ["glassSavingsLow", "glassSavingsBase", "glassSavingsHigh"];
const hiddenSavingsKeys = (basis: SavingsBasis) => (basis === "glass" ? PCT_SAVINGS_KEYS : GLASS_SAVINGS_KEYS);

const SAVINGS_BASES: { basis: SavingsBasis; label: string; note: string }[] = [
  { basis: "glass", label: "Per ft² of glass", note: "Sized from the glass area" },
  { basis: "building", label: "Whole-building %", note: "Share of the energy bill, e.g. from a vendor's building model" },
];

const CAPTURE_PRESETS = [
  { label: "Tenants pay (NNN)", pct: 0 },
  { label: "Base-building only", pct: 50 },
  { label: "Owner pays all", pct: 100 },
];

const SECTION_IDS = [
  "opex",
  "cashflow",
  "sensitivity",
  "summary",
  "breakdown",
  "incentives",
  "financing",
  "penalty",
];
const SECTIONS_KEY = `${BRAND.id}-econ-sections-v1`;
const DEFAULT_OPEN: Record<string, boolean> = {
  opex: true,
  cashflow: false,
  sensitivity: false,
  summary: false,
  breakdown: false,
  incentives: false,
  financing: false,
  penalty: false,
};

function useSections() {
  const [open, setOpen] = useState<Record<string, boolean>>(() => ({ ...DEFAULT_OPEN }));
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SECTIONS_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from storage
      if (raw) setOpen((o) => ({ ...o, ...JSON.parse(raw) }));
    } catch {}
  }, []);
  const save = (next: Record<string, boolean>) => {
    setOpen(next);
    try {
      localStorage.setItem(SECTIONS_KEY, JSON.stringify(next));
    } catch {}
  };
  return {
    isOpen: (id: string) => open[id] ?? true,
    toggle: (id: string) => save({ ...open, [id]: !(open[id] ?? true) }),
    setAll: (v: boolean) => save(Object.fromEntries(SECTION_IDS.map((id) => [id, v]))),
  };
}

function perSqft(amount: number, sqft: number) {
  return sqft > 0 ? `$${(amount / sqft).toFixed(2)}` : "—";
}

function pctOf(part: number, whole: number) {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—";
}

function paybackLabel(res: EconResult, horizon: number) {
  if (res.incrementalCost <= 0) return "immediate";
  return isFinite(res.paybackYears) ? years(res.paybackYears) : `> ${horizon} yrs`;
}

function wholePaybackLabel(res: EconResult, horizon: number) {
  if (res.totalIncrementalCost <= 0) return "immediate";
  return isFinite(res.wholeBuildingPaybackYears) ? years(res.wholeBuildingPaybackYears) : `> ${horizon} yrs`;
}

function operatorPaybackLabel(res: EconResult, horizon: number) {
  if (res.operatorCost <= 0) return "no first cost";
  return isFinite(res.operatorPaybackYears) ? years(res.operatorPaybackYears) : `> ${horizon} yrs`;
}

// Why year-one owner benefit is zero, so a $0 figure is not mistaken for a bug.
function zeroOwnerBenefitReason(res: EconResult, i: EconInputs) {
  if (res.ownerBenefit > 0) return null;
  const parts = [];
  if (i.ownerEnergyCapturePct === 0) parts.push("owner captures 0% of utility savings");
  if (res.penaltyAvoided === 0) parts.push(i.emissions <= i.emissionsLimit ? "emissions are under the year-1 limit" : "no penalty is avoided in year 1");
  return parts.length > 0 ? parts.join(" and ") : null;
}

function irrLabel(res: EconResult) {
  if (res.incrementalCost <= 0) return null;
  return isFinite(res.irr) ? `IRR ${res.irr.toFixed(1)}%` : "IRR < 0%";
}

export default function EconomicsPage() {
  const { state, update } = useWorkbench();
  const sec = useSections();
  const [tab, setTab] = useState<TabId>("building");
  const i = state.econ;
  const appliedInputs = {
    econ: state.econ,
    programs: state.programs,
    financing: state.financing,
    useTierPricing: state.useTierPricing,
  };
  const appliedKey = JSON.stringify(appliedInputs);
  const [draftSession, setDraftSession] = useState<{ baseKey: string; value: typeof appliedInputs } | null>(null);
  const hasCurrentDraft = draftSession?.baseKey === appliedKey;
  const draft = hasCurrentDraft ? draftSession.value : appliedInputs;
  const hasPendingChanges = hasCurrentDraft && JSON.stringify(draft) !== appliedKey;
  const deal = dealCost(i, pricingOf(state));
  const r = scenarios(i, deal.netCost);
  const bridge = scenarios(draft.econ, deal.netCost).base;
  const ownerNetCost = deal.netCost - r.base.operatorCost;
  const fin = financingView(ownerNetCost, state.financing, r.base.ownerBenefit);
  const postRetrofitEnergyOpex = Math.max(0, draft.econ.energySpend - bridge.energySavings);
  const uncapturedEnergySavings = Math.max(0, bridge.energySavings - bridge.ownerEnergySavings);
  const checks = modelChecks(i, r.base, deal.incentiveTotal, deal.grossCost);
  const totalSavings = deal.incentiveTotal + r.base.pvEnergySavings;
  const zeroReason = zeroOwnerBenefitReason(r.base, i);
  const operatorSavingsPct = 100 - i.ownerEnergyCapturePct;
  const stepsUp = Math.abs(r.base.laterOwnerBenefit - r.base.ownerBenefit) > 1 && i.laterLimitYear > 1 && laterLimitApplies(i);
  const th = thresholds(i, deal.netCost);
  const torn = tornado(i, deal.netCost);
  // 2,000 draws × analysis years: a few ms, so it runs on each render.
  const draws = monteCarlo(i, deal.netCost);
  const ci = intervals(draws, i.confidencePct);
  const share = (pred: (d: (typeof draws)[number]) => boolean) => Math.round((draws.filter(pred).length / draws.length) * 100);
  const pOwnerPositive = share((d) => d.npv >= 0);
  const pOperatorPositive = share((d) => d.operatorNpv >= 0);
  const pPaybackInHorizon = share((d) => isFinite(d.paybackYears));
  const ciLabel = `${i.confidencePct}% range`;
  const yrsLabel = (v: number) => (v <= 0 ? "immediate" : isFinite(v) ? years(v) : `> ${i.analysisYears} yrs`);
  const sortedNpv = draws.map((d) => d.npv).sort((a, b) => a - b);
  const histLo = sortedNpv[Math.floor(sortedNpv.length * 0.01)] ?? 0;
  const histHi = sortedNpv[Math.ceil(sortedNpv.length * 0.99) - 1] ?? 0;
  const BINS = 30;
  const binW = (histHi - histLo) / BINS || 1;
  const hist = Array.from({ length: BINS }, (_, b) =>
    sortedNpv.filter((x) => x >= histLo + b * binW && (b === BINS - 1 ? x <= histHi : x < histLo + (b + 1) * binW)).length,
  );
  const histMax = Math.max(...hist, 1);
  const histX = (v: number) => Math.min(100, Math.max(0, ((v - histLo) / (histHi - histLo || 1)) * 100));
  const savingsAxisMax = Math.max(i.savingsHigh, ci.savingsPct.hi, 1) * 1.15;
  const savingsX = (v: number) => Math.min(100, Math.max(0, (v / savingsAxisMax) * 100));
  const lev = leveredView(r.base, state.financing, i.discountRatePct);
  const laterRow = laterLimitApplies(i) ? r.base.years.find((y) => y.year === i.laterLimitYear) : undefined;
  const tornValues = torn.flatMap((t) => [t.lowNpv, t.highNpv]).concat(r.base.npv, 0);
  const tornMin = Math.min(...tornValues);
  const tornMax = Math.max(...tornValues);
  const tornX = (v: number) => (tornMax > tornMin ? ((v - tornMin) / (tornMax - tornMin)) * 100 : 50);
  const verdict =
    r.base.incrementalCost <= 0
      ? `${BRAND.company} costs ${usd(-r.base.incrementalCost)} less than replacing the windows, so the owner is ahead on day one; lifecycle NPV is ${usd(r.base.npv)}.`
      : r.base.npv >= 0
        ? `At base assumptions the owner recovers the ${usd(r.base.incrementalCost)} first cost in ${paybackLabel(r.base, i.analysisYears)} and creates ${usd(r.base.npv)} of value over ${i.analysisYears} years at a ${i.discountRatePct}% discount rate.`
        : r.base.wholeBuildingNpv >= 0 && r.base.ownerEnergySavings < r.base.energySavings
          ? `At base assumptions the owner does not earn back the ${usd(r.base.incrementalCost)} first cost (NPV ${usd(r.base.npv)}), but the whole building does (NPV ${usd(r.base.wholeBuildingNpv)}) and the operator nets ${usd(r.base.operatorNpv)}. The gap is who captures the savings: a green lease that shares cost with the operator, cost recovery, or owner-paid utilities closes it.`
          : `At base assumptions the project does not earn back the ${usd(r.base.incrementalCost)} first cost even counting every occupant's savings (whole-building NPV ${usd(r.base.wholeBuildingNpv)}). Price, savings, or incentives must move; see break-even points.`;
  const lifeLabel = `${i.analysisYears} yrs @ ${i.discountRatePct}%`;
  const rows = [
    { label: `Half of base (${i.savingsBase / 2}%)`, res: r.half, stress: true },
    { label: `P10 · ${i.savingsLow}%`, res: r.low },
    { label: `P50 · ${i.savingsBase}%`, res: r.base },
    { label: `P90 · ${i.savingsHigh}%`, res: r.high },
  ];
  const maxPayback = Math.max(...rows.map((x) => (isFinite(x.res.paybackYears) ? x.res.paybackYears : 0)), 1);

  const changeDraft = (fn: (value: typeof appliedInputs) => typeof appliedInputs) => {
    setDraftSession((current) => ({
      baseKey: appliedKey,
      value: current?.baseKey === appliedKey ? fn(current.value) : fn(appliedInputs),
    }));
  };
  const set = (key: NumericEconKey, v: number) => changeDraft((d) => ({ ...d, econ: applySavingsBasis({ ...d.econ, [key]: v }) }));
  const setBasis = (basis: SavingsBasis) => changeDraft((d) => ({ ...d, econ: applySavingsBasis({ ...d.econ, savingsBasis: basis }) }));
  const setProgram = (id: string, patch: Partial<Program>) =>
    changeDraft((d) => ({ ...d, programs: { ...d.programs, [id]: { ...d.programs[id], ...patch } } }));
  const setFin = (patch: Partial<Financing>) => changeDraft((d) => ({ ...d, financing: { ...d.financing, ...patch } }));
  const draftDeal = dealCost(draft.econ, { ...pricingOf(state), useTierPricing: draft.useTierPricing, programs: draft.programs });
  const preview = scenarios(draft.econ, draftDeal.netCost).base;
  const derivedKeys: (keyof typeof draft.econ)[] = draft.econ.savingsBasis === "glass" ? PCT_SAVINGS_KEYS : [];
  const changedKeys = (Object.keys(draft.econ) as (keyof typeof draft.econ)[]).filter((k) => draft.econ[k] !== state.econ[k] && !derivedKeys.includes(k));
  const tabChanges = (t: (typeof TABS)[number]) =>
    t.fields.filter((f) => changedKeys.includes(f.key)).length +
    (t.id === "pricing" && (draft.useTierPricing !== state.useTierPricing || draft.econ.productCostPerSqft !== state.econ.productCostPerSqft) ? 1 : 0) +
    (t.id === "costs" && draft.econ.windowsDueForReplacement !== state.econ.windowsDueForReplacement ? 1 : 0) +
    (t.id === "savings" && draft.econ.savingsBasis !== state.econ.savingsBasis ? 1 : 0);
  const otherChanges = JSON.stringify(draft.programs) !== JSON.stringify(state.programs) || JSON.stringify(draft.financing) !== JSON.stringify(state.financing);
  const pendingCount = changedKeys.length + (draft.useTierPricing !== state.useTierPricing ? 1 : 0) + (otherChanges ? 1 : 0);
  const discardDraft = () => setDraftSession(null);
  const applyDraft = () => {
    update((s) => ({ ...s, ...draft }));
    setDraftSession(null);
  };

  const glassCost = i.glassSqft * deal.pricePerSqft;
  const activeLines = deal.lines.filter((l) => l.amount > 0);
  const replacement = r.base.replacementCost;
  const barMax = Math.max(replacement, deal.grossCost, 1);

  const src = state.econSource;
  const editedFields = src?.inputs
    ? (Object.entries(src.inputs) as [NumericEconKey, number][]).filter(([k, v]) => i[k] !== v).map(([k]) => SOURCE_FIELD_LABEL[k] ?? k)
    : [];

  return (
    <>
      <PageHeader kicker={kickerFor("/economics")} title="What it costs, what it saves, and who keeps the savings">
        Screening model for one building. It splits cost and savings between the owner and the operator who pays the utilities. Unverified incentives are off by default. Prices and savings are assumptions. <TierBadge tier="modeled" />
      </PageHeader>

      <section className="mb-6 rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <div className={`mb-5 rounded-lg border-l-4 p-4 ${r.base.npv >= 0 ? "border-green bg-green/10" : "border-warn bg-warn/10"}`} role="status">
          <p className={`text-xs font-semibold uppercase tracking-wide ${r.base.npv >= 0 ? "text-green" : "text-warn"}`}>Bottom line</p>
          <p className="mt-1 text-base font-medium text-pretty">{verdict}</p>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Deal summary</p>
            {src ? (
              <>
                <h2 className="mt-1 text-lg font-semibold">{src.name}</h2>
                <p className="text-sm text-muted">
                  {[src.address, src.type, src.owner && `Owner: ${src.owner}`, `BBL ${src.bbl}`].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Building data from NYC LL84 {src.reportYear} benchmarking (sample data): floor area, energy spend, LL97 emissions and limits. Glass area is estimated from floor area.
                  {editedFields.length > 0 && <span className="text-warn"> Edited since loading: {editedFields.join(", ")}.</span>}
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-1 text-lg font-semibold">No specific building data used</h2>
                <p className="text-sm text-muted">All building inputs are illustrative defaults or your own entries; results reflect pricing and savings assumptions only.</p>
              </>
            )}
          </div>
          <Link href="/accounts" className="shrink-0 rounded-md border border-line px-3 py-1.5 text-xs font-medium hover:border-accent hover:text-accent">
            {src ? "Pick another building →" : "Use a real NYC building →"}
          </Link>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Window glass", `${i.glassSqft.toLocaleString()} ft²`, `${perSqft(deal.grossCost, i.glassSqft)}/ft² gross · ${i.buildingSqft.toLocaleString()} ft² floor`],
            ["Total contract value", usd(deal.grossCost), deal.mobilization > 0 ? `incl. ${usd(deal.mobilization)} mobilization` : `$${deal.pricePerSqft}/ft² glass`],
            ["Total incentives", usd(deal.incentiveTotal), deal.incentiveTotal > 0 ? `${pctOf(deal.incentiveTotal, deal.grossCost)} of contract` : "none entered"],
            ["Net project cost", usd(deal.netCost), r.base.operatorCost > 0 ? `owner ${usd(ownerNetCost)} · operator ${usd(r.base.operatorCost)}` : "all owner-funded"],
            ["Energy savings, yr 1", usd(r.base.energySavings), `${i.savingsBase}% of ${usd(i.energySpend)} spend`],
            ["LL97 fine avoided", stepsUp ? `${usd(r.base.penaltyAvoided)} → ${usd(r.base.laterPenaltyAvoided)}` : usd(r.base.penaltyAvoided), stepsUp ? `per yr; stricter limit from yr ${i.laterLimitYear}` : "per yr, year 1"],
          ].map(([label, value, note]) => (
            <div key={label}>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
              <dd className="text-xs text-muted">{note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mb-6 overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/10 via-panel to-panel shadow-sm">
        <div className="border-b border-accent/15 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Base case · {i.savingsBase}% modeled building energy savings</p>
              <h2 className="mt-1 text-lg font-semibold">Base case</h2>
            </div>
            <TierBadge tier="modeled" />
          </div>
        </div>
        <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-5">
          <div className="bg-panel/90 p-5 sm:p-6">
            <p className="text-xs font-medium text-muted">Total cost</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{usd(deal.grossCost)}</p>
            <p className="mt-1 text-xs text-muted">Gross {BRAND.company} contract; {usd(deal.netCost)} net of {usd(deal.incentiveTotal)} incentives</p>
            <p className="mt-1 text-xs text-muted">
              Owner {usd(ownerNetCost)}
              {r.base.operatorCost > 0 && <> · operator {usd(r.base.operatorCost)}</>}
              {i.windowsDueForReplacement && <> · owner nets {usd(r.base.incrementalCost)} after {usd(r.base.replacementCost)} replacement avoided</>}
            </p>
          </div>
          <div className="bg-panel/90 p-5 sm:p-6">
            <p className="text-xs font-medium text-muted">Total savings</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-green">{usd(totalSavings)}</p>
            <p className="mt-1 text-xs text-muted">
              {usd(deal.incentiveTotal)} incentives + {usd(r.base.pvEnergySavings)} energy OPEX savings (PV, {lifeLabel})
            </p>
            <p className="mt-1 text-xs font-medium text-ink">
              {ciLabel}: {usd(ci.pvEnergySavings.lo + deal.incentiveTotal)} – {usd(ci.pvEnergySavings.hi + deal.incentiveTotal)}
            </p>
            <p className="mt-1 text-xs text-muted">
              Year 1: {usd(r.base.energySavings)} energy savings. Penalty relief ({usd(r.base.penaltyAvoided)} yr 1) is separate.
            </p>
          </div>
          <div className="bg-panel/90 p-5 sm:p-6">
            <p className="text-xs font-medium text-muted">Owner payback</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{paybackLabel(r.base, i.analysisYears)}</p>
            <p className="mt-1 text-xs font-medium text-ink">{ciLabel}: {yrsLabel(ci.paybackYears.lo)} (optimistic) to {yrsLabel(ci.paybackYears.hi)} (pessimistic)</p>
            <p className="mt-1 text-xs text-muted">Whole building: {wholePaybackLabel(r.base, i.analysisYears)} · operator: {operatorPaybackLabel(r.base, i.analysisYears)}</p>
            <p className="mt-1 text-xs text-muted">
              Owner benefit yr 1: {usd(r.base.ownerBenefit)}
              {stepsUp && <>, {usd(r.base.laterOwnerBenefit)}/yr from yr {i.laterLimitYear}</>}
              {zeroReason && <span className="block text-warn">$0 because {zeroReason}.</span>}
            </p>
          </div>
          <div className="bg-panel/90 p-5 sm:p-6">
            <p className="text-xs font-medium text-muted">Owner lifecycle NPV</p>
            <p className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${r.base.npv >= 0 ? "text-green" : ""}`}>{usd(r.base.npv)}</p>
            <p className="mt-1 text-xs text-muted">
              {lifeLabel}
              {irrLabel(r.base) && <> · {irrLabel(r.base)}</>}
              {isFinite(r.base.sir) && <> · SIR {r.base.sir.toFixed(2)}</>}
            </p>
            <p className="mt-1 text-xs font-medium text-ink">{ciLabel}: {usd(ci.npv.lo)} – {usd(ci.npv.hi)}</p>
            <p className="mt-1 text-xs text-muted">Whole building: {usd(r.base.wholeBuildingNpv)}</p>
          </div>
          <div className="bg-panel/90 p-5 sm:p-6">
            <p className="text-xs font-medium text-muted">Operator NPV</p>
            <p className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${r.base.operatorNpv >= 0 ? "text-green" : ""}`}>{usd(r.base.operatorNpv)}</p>
            <p className="mt-1 text-xs text-muted">
              {operatorSavingsPct}% of energy savings, {i.operatorCostSharePct}% of net cost · {lifeLabel}
            </p>
            <p className="mt-1 text-xs font-medium text-ink">{ciLabel}: {usd(ci.operatorNpv.lo)} – {usd(ci.operatorNpv.hi)}</p>
            <p className="mt-1 text-xs text-muted">Whoever pays the utility bills (tenants, operator). Owner + operator = whole building.</p>
          </div>
        </div>
        <div className="border-t border-accent/15 px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Owner NPV breaks even at</p>
            <dl className="mt-1 grid max-w-xl grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-sm tabular-nums">
              <dt className="text-muted">Max net {BRAND.company} cost</dt>
              <dd className="text-right font-medium">{!isFinite(th.maxNetCost) ? "any (operator funds it)" : th.maxNetCost > 0 ? `${usd(th.maxNetCost)} · ${perSqft(th.maxNetCost, i.glassSqft)}/ft²` : "none"}</dd>
              <dt className="text-muted">Min energy savings</dt>
              <dd className="text-right font-medium">{isFinite(th.minSavingsPct) ? `${th.minSavingsPct.toFixed(1)}%` : "not reachable"}</dd>
              <dt className="text-muted">Min owner utility capture</dt>
              <dd className="text-right font-medium">{isFinite(th.minCapturePct) ? `${Math.ceil(th.minCapturePct)}%` : "not reachable"}</dd>
            </dl>
          </div>
        </div>
        {checks.length > 0 && (
          <ul className="space-y-1.5 border-t border-accent/15 px-5 py-3 text-xs sm:px-6">
            {checks.map((c) => (
              <li key={c.text} className={c.level === "warn" ? "text-warn" : "text-muted"}>
                <span className="mr-1.5 font-semibold">{c.level === "warn" ? "Check:" : "Note:"}</span>
                {c.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      <form
        className="mb-6 rounded-2xl border border-line bg-panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (hasPendingChanges) applyDraft();
        }}
      >
        <div className={`no-print sticky top-[6.5rem] z-20 lg:top-0 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b px-4 py-3 backdrop-blur sm:px-5 ${hasPendingChanges ? "border-warn/40 bg-warn/10" : "border-line bg-panel/95"}`}>
          <div className="min-w-0">
            <h2 className="font-semibold">Model inputs</h2>
            {hasPendingChanges ? (
              <p className="text-xs" role="status">
                <span className="font-medium text-warn">{pendingCount} unapplied change{pendingCount === 1 ? "" : "s"}.</span>{" "}
                Preview: owner NPV <span className="tabular-nums">{usd(r.base.npv)}</span> → <span className={`font-semibold tabular-nums ${preview.npv >= 0 ? "text-green" : "text-ink"}`}>{usd(preview.npv)}</span>
                {" · "}payback {paybackLabel(r.base, i.analysisYears)} → <span className="font-semibold">{paybackLabel(preview, draft.econ.analysisYears)}</span>
              </p>
            ) : (
              <p className="text-xs text-muted">Edit any field, then press Enter or Update model. Highlighted fields show the value they replace.</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={discardDraft} disabled={!hasPendingChanges} className="rounded-md border border-line px-3 py-1.5 text-xs font-medium text-muted hover:text-ink disabled:opacity-40">
              Discard
            </button>
            <button type="submit" disabled={!hasPendingChanges} className="rounded-md bg-accent px-4 py-1.5 text-xs font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
              Update model
            </button>
          </div>
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2 sm:px-4" role="tablist" aria-label="Input groups">
          {TABS.map((t) => {
            const active = tab === t.id;
            const n = tabChanges(t);
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`-mb-px flex shrink-0 items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2 text-sm ${active ? "border-accent font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}
              >
                {t.title}
                {n > 0 && <span className="rounded-full bg-warn/20 px-1.5 text-[10px] font-semibold text-warn">{n}</span>}
              </button>
            );
          })}
        </div>

        {TABS.filter((t) => t.id === tab).map((t) => (
          <div key={t.id} className="p-4 sm:p-5" role="tabpanel">
            <p className="text-sm text-muted">{t.blurb}</p>

            {t.id === "building" && src && (
              <p className="mt-2 rounded-md bg-accent/5 px-3 py-2 text-xs">
                Loaded from <span className="font-medium">{src.name}</span> (LL84 {src.reportYear}).{" "}
                <Link href="/accounts" className="text-accent hover:underline">Pick another building →</Link>
              </p>
            )}
            {t.id === "building" && src?.cautions && src.cautions.length > 0 && (
              <p className="mt-2 rounded-md bg-warn/10 px-3 py-2 text-xs text-warn">{src.cautions.join(" · ")}</p>
            )}
            {t.id === "building" && !src && (
              <p className="mt-2 rounded-md bg-panel-2 px-3 py-2 text-xs text-muted">
                Using illustrative numbers. <Link href="/accounts" className="text-accent hover:underline">Load a real NYC building →</Link>
              </p>
            )}

            {t.id === "pricing" && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {[
                  { on: true, label: "Default prices", note: `${deal.tier.name}: $${deal.pricePerSqft}/ft² + ${usd(deal.mobilization)} mobilization` },
                  { on: false, label: "Custom price", note: "Enter an installed $/ft²" },
                ].map((o) => (
                  <button
                    key={o.label}
                    type="button"
                    onClick={() => changeDraft((d) => ({ ...d, useTierPricing: o.on }))}
                    className={`rounded-lg border px-3 py-2 text-left text-sm ${draft.useTierPricing === o.on ? "border-accent bg-accent/10" : "border-line hover:border-accent/50"}`}
                  >
                    <span className="block font-medium">{o.label}</span>
                    <span className="block text-xs text-muted">{o.note}</span>
                  </button>
                ))}
                {draft.useTierPricing && <Link href="/tiers" className="text-xs text-accent hover:underline">Edit pricing assumptions →</Link>}
              </div>
            )}

            {t.id === "savings" && (
              <>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {SAVINGS_BASES.map((o) => (
                    <button
                      key={o.basis}
                      type="button"
                      onClick={() => setBasis(o.basis)}
                      className={`rounded-lg border px-3 py-2 text-left text-sm ${draft.econ.savingsBasis === o.basis ? "border-accent bg-accent/10" : "border-line hover:border-accent/50"}`}
                    >
                      <span className="block font-medium">{o.label}</span>
                      <span className="block text-xs text-muted">{o.note}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted">
                  {draft.econ.savingsBasis === "glass"
                    ? `That is ${draft.econ.savingsLow}% / ${draft.econ.savingsBase}% / ${draft.econ.savingsHigh}% of the ${usd(draft.econ.energySpend)} energy bill on ${draft.econ.glassSqft.toLocaleString()} ft² of glass.`
                    : `That is $${[draft.econ.savingsLow, draft.econ.savingsBase, draft.econ.savingsHigh].map((x) => savingsPerGlassSqft(x, draft.econ.glassSqft, draft.econ.energySpend).toFixed(2)).join(" / $")} per ft² of glass a year.`}{" "}
                  Public benchmarks for this kind of retrofit model 11–18% whole-building savings on single-pane glass.{" "}
                  <Link href="/evidence#model-variances" className="text-accent hover:underline">Why the default is lower →</Link>
                </p>
              </>
            )}

            {t.id === "split" && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {CAPTURE_PRESETS.map((p) => (
                  <button
                    key={p.pct}
                    type="button"
                    onClick={() => set("ownerEnergyCapturePct", p.pct)}
                    className={`rounded-full border px-2.5 py-1 text-xs ${draft.econ.ownerEnergyCapturePct === p.pct ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-ink"}`}
                  >
                    {p.label} · {p.pct}%
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
              {t.id === "pricing" && !draft.useTierPricing && (
                <NumberField label="Installed cost" suffix="$/ft²" assumption min={0} value={draft.econ.productCostPerSqft} onChange={(v) => set("productCostPerSqft", v)} changedFrom={i.productCostPerSqft} hint={`${BRAND.product.name}, supplied and installed`} />
              )}
              {t.fields.filter((f) => !hiddenSavingsKeys(draft.econ.savingsBasis).includes(f.key)).map((f) => (
                <NumberField
                  key={f.key}
                  label={f.label}
                  suffix={f.suffix}
                  assumption={f.assumption}
                  min={f.min}
                  max={f.max}
                  hint={f.hint}
                  value={draft.econ[f.key]}
                  changedFrom={i[f.key]}
                  onChange={(v) => set(f.key, v)}
                />
              ))}
            </div>

            {t.id === "costs" && (
              <label className="mt-4 flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={draft.econ.windowsDueForReplacement}
                  onChange={(e) => changeDraft((d) => ({ ...d, econ: { ...d.econ, windowsDueForReplacement: e.target.checked } }))}
                />
                <span>
                  Windows are due for replacement now
                  <span className="block text-xs text-muted">Credits the {usd(r.base.replacementCost)} the owner would otherwise spend on new windows.</span>
                </span>
              </label>
            )}
          </div>
        ))}
      </form>

      <div className="space-y-4">
        <div className="no-print flex justify-end gap-1.5 text-xs">
          <button onClick={() => sec.setAll(true)} className="rounded px-1.5 py-1 text-muted hover:bg-panel hover:text-ink">Expand all</button>
          <button onClick={() => sec.setAll(false)} className="rounded px-1.5 py-1 text-muted hover:bg-panel hover:text-ink">Collapse all</button>
        </div>
          <Section title="Annual energy OPEX bridge" open={sec.isOpen("opex")} onToggle={() => sec.toggle("opex")} aside={<span className="text-xs text-muted">Building-wide · {hasPendingChanges ? "preview" : "base case"}</span>}>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <div>
                <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-end gap-2">
                  <div>
                    <p className="text-xs text-muted">Before</p>
                    <p className="text-xl font-semibold tabular-nums">{usd(draft.econ.energySpend)}</p>
                  </div>
                  <span aria-hidden className="pb-1 text-muted">−</span>
                  <div>
                    <p className="text-xs text-muted">Savings ({draft.econ.savingsBase}%, modeled)</p>
                    <p className="text-xl font-semibold tabular-nums text-green">{usd(bridge.energySavings)}</p>
                  </div>
                  <span aria-hidden className="pb-1 text-muted">=</span>
                  <div>
                    <p className="text-xs text-muted">After</p>
                    <p className="text-xl font-semibold tabular-nums">{usd(postRetrofitEnergyOpex)}</p>
                  </div>
                </div>
                <div role="img" aria-label={`Annual energy OPEX reduced by ${draft.econ.savingsBase}%`} className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-panel-2">
                  <div className="h-full bg-accent" style={{ width: `${Math.max(0, Math.min(100, 100 - draft.econ.savingsBase))}%` }} />
                  <div className="h-full bg-green/60" style={{ width: `${Math.max(0, Math.min(100, draft.econ.savingsBase))}%` }} />
                </div>
                <p className="mt-1.5 text-xs text-muted">Building energy bill per year. LL97 penalty relief is modeled separately and not deducted here.</p>
              </div>

              <div className="rounded-lg border border-line bg-bg p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold">Who keeps the savings</p>
                  <button type="button" onClick={() => { setTab("split"); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-xs text-accent hover:underline">
                    Change split ↑
                  </button>
                </div>
                <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-panel-2" role="img" aria-label={`Owner keeps ${draft.econ.ownerEnergyCapturePct}% of modeled energy savings`}>
                  <div className="h-full bg-accent" style={{ width: `${draft.econ.ownerEnergyCapturePct}%` }} />
                  <div className="h-full bg-muted/40" style={{ width: `${100 - draft.econ.ownerEnergyCapturePct}%` }} />
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-sm tabular-nums">
                  <div>
                    <dt className="flex items-center gap-1.5 text-xs text-muted"><span className="inline-block h-2 w-2 rounded-full bg-accent" />Owner ({draft.econ.ownerEnergyCapturePct}%)</dt>
                    <dd className="font-semibold">{usd(bridge.ownerEnergySavings)}</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1.5 text-xs text-muted"><span className="inline-block h-2 w-2 rounded-full bg-muted/40" />Operator / tenants</dt>
                    <dd className="font-semibold">{usd(uncapturedEnergySavings)}</dd>
                  </div>
                </dl>
                <p className="mt-2 border-t border-line pt-2 text-xs text-muted">
                  {hasPendingChanges ? "Preview: " : ""}owner benefit = {usd(bridge.ownerEnergySavings)} energy + {usd(bridge.penaltyAvoided)} penalty relief = <span className="font-medium text-ink">{usd(bridge.ownerBenefit)}</span>/yr
                  {draft.econ.operatorCostSharePct > 0 && <> · operator pays {draft.econ.operatorCostSharePct}% of net cost</>}
                </p>
              </div>
            </div>
          </Section>

          <Section
            title="Annual owner cash flow"
            open={sec.isOpen("cashflow")}
            onToggle={() => sec.toggle("cashflow")}
            aside={<span className="text-xs text-muted">Base case · {lifeLabel}</span>}
          >
            <p className="text-xs text-muted">
              Year 0 is the owner first cost ({usd(r.base.incrementalCost)}). Energy savings escalate {i.energyEscalationPct}%/yr and degrade {i.savingsDegradationPct}%/yr; penalty relief uses each year&apos;s limit at a constant penalty rate.
            </p>
            <div className="mt-3 max-h-96 overflow-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="sticky top-0 bg-panel text-left text-xs text-muted">
                  <tr>
                    <th className="pb-2 font-medium">Year</th>
                    <th className="pb-2 text-right font-medium">Limit tCO₂e</th>
                    <th className="pb-2 text-right font-medium">Building energy savings</th>
                    <th className="pb-2 text-right font-medium">Owner energy</th>
                    <th className="pb-2 text-right font-medium">Operator energy</th>
                    <th className="pb-2 text-right font-medium">Penalty relief</th>
                    <th className="pb-2 text-right font-medium">Owner benefit</th>
                    <th className="pb-2 text-right font-medium">Cumulative</th>
                    <th className="pb-2 text-right font-medium">Discounted cum.</th>
                    {state.financing.on && <th className="pb-2 text-right font-medium">After debt service</th>}
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {r.base.years.map((y) => (
                    <tr key={y.year} className={`border-t border-line ${y.ownerCumulative >= 0 ? "" : "text-muted"}`}>
                      <td className="py-1.5">{y.year}</td>
                      <td className="py-1.5 text-right">{Math.round(y.emissionsLimit).toLocaleString()}</td>
                      <td className="py-1.5 text-right">{usd(y.energySavings)}</td>
                      <td className="py-1.5 text-right">{usd(y.ownerEnergySavings)}</td>
                      <td className="py-1.5 text-right">{usd(y.operatorEnergySavings)}</td>
                      <td className="py-1.5 text-right">{usd(y.penaltyAvoided)}</td>
                      <td className="py-1.5 text-right font-medium text-ink">{usd(y.ownerBenefit)}</td>
                      <td className="py-1.5 text-right">{usd(y.ownerCumulative)}</td>
                      <td className="py-1.5 text-right">{usd(y.ownerDiscountedCumulative)}</td>
                      {state.financing.on && <td className={`py-1.5 text-right ${lev.flows[y.year - 1] < 0 ? "text-warn" : ""}`}>{usd(lev.flows[y.year - 1])}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted">Lifetime owner benefit (undiscounted): {usd(r.base.lifetimeOwnerBenefit)}.</p>
          </Section>

          <Section
            title="Confidence intervals"
            open={sec.isOpen("sensitivity")}
            onToggle={() => sec.toggle("sensitivity")}
            aside={<span className={`tabular-nums ${pOwnerPositive >= 50 ? "text-green" : "text-warn"}`}>Owner NPV ≥ 0 in {pOwnerPositive}% of runs</span>}
          >
            <p className="text-xs text-muted">
              {draws.length.toLocaleString()} simulated outcomes. Savings are drawn through your Low / Base / High as P10 / P50 / P90; net cost varies ±{i.costUncertaintyPct}% and energy price escalation ±{i.escalationSpreadPct} pts (P10–P90). Ranges cover the middle {i.confidencePct}% of outcomes. Change the spreads under Uncertainty.
            </p>

            <div className="mt-4 rounded-lg border border-line bg-bg p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold">Savings scenarios</p>
                <p className="text-xs text-muted">
                  Simulated {ciLabel}: <span className="font-medium tabular-nums text-ink">{ci.savingsPct.lo.toFixed(1)}% – {ci.savingsPct.hi.toFixed(1)}%</span>
                </p>
              </div>
              <div
                className="relative mt-6 h-3 rounded-full bg-panel-2"
                role="img"
                aria-label={`Savings ${ciLabel} ${ci.savingsPct.lo.toFixed(1)}% to ${ci.savingsPct.hi.toFixed(1)}%; P10 ${i.savingsLow}%, P50 ${i.savingsBase}%, P90 ${i.savingsHigh}%`}
              >
                <div className="absolute inset-y-0 rounded-full bg-accent/30" style={{ left: `${savingsX(ci.savingsPct.lo)}%`, width: `${savingsX(ci.savingsPct.hi) - savingsX(ci.savingsPct.lo)}%` }} />
                {[
                  { v: i.savingsLow, label: `P10 ${i.savingsLow}%` },
                  { v: i.savingsBase, label: `P50 ${i.savingsBase}%` },
                  { v: i.savingsHigh, label: `P90 ${i.savingsHigh}%` },
                ].map((m) => (
                  <div key={m.label} className="absolute inset-y-[-4px] w-0.5 bg-accent" style={{ left: `${savingsX(m.v)}%` }}>
                    <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] tabular-nums text-muted">{m.label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted">
                <span>0%</span>
                <span>{savingsAxisMax.toFixed(0)}% building energy savings</span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th className="pb-2 font-medium">Metric</th>
                    <th className="pb-2 text-right font-medium">Pessimistic</th>
                    <th className="pb-2 text-right font-medium">Median</th>
                    <th className="pb-2 text-right font-medium">Optimistic</th>
                    <th className="pb-2 text-right font-medium">Base case</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {[
                    { label: "Energy savings, yr 1", iv: ci.energySavings, base: r.base.energySavings, fmt: usd },
                    {
                      label: "Total savings (incentives + PV energy)",
                      iv: { lo: ci.pvEnergySavings.lo + deal.incentiveTotal, mid: ci.pvEnergySavings.mid + deal.incentiveTotal, hi: ci.pvEnergySavings.hi + deal.incentiveTotal },
                      base: totalSavings,
                      fmt: usd,
                    },
                    { label: "Owner payback", iv: ci.paybackYears, base: r.base.paybackYears, fmt: yrsLabel, lowerIsBetter: true },
                    { label: "Owner lifecycle NPV", iv: ci.npv, base: r.base.npv, fmt: usd },
                    { label: "Operator NPV", iv: ci.operatorNpv, base: r.base.operatorNpv, fmt: usd },
                    { label: "Whole-building NPV", iv: ci.wholeBuildingNpv, base: r.base.wholeBuildingNpv, fmt: usd },
                  ].map((row) => (
                    <tr key={row.label} className="border-t border-line">
                      <td className="py-2">{row.label}</td>
                      <td className="py-2 text-right">{row.fmt("lowerIsBetter" in row ? row.iv.hi : row.iv.lo)}</td>
                      <td className="py-2 text-right font-medium">{row.fmt(row.iv.mid)}</td>
                      <td className="py-2 text-right">{row.fmt("lowerIsBetter" in row ? row.iv.lo : row.iv.hi)}</td>
                      <td className="py-2 text-right text-muted">{row.fmt(row.base)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-xs text-muted">Pessimistic and optimistic bound the middle {i.confidencePct}% of outcomes: less savings, higher cost and slower energy-price growth on one side, the reverse on the other. For payback, pessimistic is the slower case.</p>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <Stat label="Chance owner NPV ≥ 0" value={`${pOwnerPositive}%`} note={`Over ${lifeLabel}`} />
              <Stat label="Chance operator NPV ≥ 0" value={`${pOperatorPositive}%`} note={`${100 - i.ownerEnergyCapturePct}% of savings, ${i.operatorCostSharePct}% of cost`} />
              <Stat label="Chance owner pays back" value={`${pPaybackInHorizon}%`} note={`Within ${i.analysisYears} yrs`} />
            </div>

            <div className="mt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold">Owner NPV distribution</p>
                <p className="text-xs text-muted">Shaded = {ciLabel} · dashed line = $0</p>
              </div>
              <div className="relative mt-3 h-28" role="img" aria-label={`Owner NPV ${ciLabel} ${usd(ci.npv.lo)} to ${usd(ci.npv.hi)}, median ${usd(ci.npv.mid)}`}>
                <div className="absolute inset-y-0 bg-accent/10" style={{ left: `${histX(ci.npv.lo)}%`, width: `${histX(ci.npv.hi) - histX(ci.npv.lo)}%` }} />
                <div className="absolute inset-0 flex items-end gap-px">
                  {hist.map((c, b) => (
                    <div key={b} className={`flex-1 rounded-t-sm ${histLo + (b + 0.5) * binW >= 0 ? "bg-green/70" : "bg-warn/70"}`} style={{ height: `${(c / histMax) * 100}%` }} />
                  ))}
                </div>
                {histLo < 0 && histHi > 0 && <div className="absolute inset-y-0 w-px border-l border-dashed border-ink" style={{ left: `${histX(0)}%` }} />}
              </div>
              <div className="mt-1 flex justify-between text-xs tabular-nums text-muted">
                <span>{usd(histLo)}</span>
                <span>median {usd(ci.npv.mid)}</span>
                <span>{usd(histHi)}</span>
              </div>
            </div>

            <div className="mt-6 border-t border-line pt-4">
              <p className="text-sm font-semibold">Payback by savings scenario</p>
              <p className="mt-0.5 text-xs text-muted">Each row holds every other input at base. &ldquo;Half of base&rdquo; is a stress case below P10. An empty bar means no payback within the analysis period.</p>
              <div className="mt-3 space-y-3">
                {rows.map((row) => (
                  <div key={row.label} className="grid grid-cols-1 items-center gap-2 text-sm sm:grid-cols-[minmax(110px,140px)_minmax(80px,1fr)_minmax(145px,auto)] sm:gap-3">
                    <span className={row.stress ? "font-medium text-warn" : ""}>{row.label}</span>
                    <div className="h-3 rounded-full bg-panel-2">
                      <div
                        className={`h-3 rounded-full ${row.stress ? "bg-warn" : "bg-accent"}`}
                        style={{ width: `${isFinite(row.res.paybackYears) ? (row.res.paybackYears / maxPayback) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-right tabular-nums sm:w-56">
                      {paybackLabel(row.res, i.analysisYears)} · NPV {usd(row.res.npv)}
                      <span className="block text-xs text-muted">{usd(row.res.ownerBenefit)}/yr owner benefit, year 1</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-6 border-t border-line pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold">What moves owner NPV most</p>
                <p className="text-xs text-muted">One input at a time · base NPV {usd(r.base.npv)}</p>
              </div>
              <div className="mt-3 space-y-2">
                {torn.map((t) => {
                  const lo = Math.min(t.lowNpv, t.highNpv);
                  const hi = Math.max(t.lowNpv, t.highNpv);
                  return (
                    <div key={t.label} className="grid grid-cols-1 items-center gap-1 text-sm sm:grid-cols-[minmax(150px,180px)_minmax(0,1fr)] sm:gap-3">
                      <span>{t.label}</span>
                      <div>
                        <div className="relative h-4 rounded bg-panel-2" role="img" aria-label={`${t.label}: NPV ${usd(t.lowNpv)} at ${t.lowLabel} to ${usd(t.highNpv)} at ${t.highLabel}`}>
                          <div className="absolute inset-y-0 bg-accent/60" style={{ left: `${tornX(lo)}%`, width: `${Math.max(0.5, tornX(hi) - tornX(lo))}%` }} />
                          <div className="absolute inset-y-[-2px] w-px bg-ink" style={{ left: `${tornX(r.base.npv)}%` }} />
                          {tornMin < 0 && tornMax > 0 && <div className="absolute inset-y-0 w-px border-l border-dashed border-muted" style={{ left: `${tornX(0)}%` }} />}
                        </div>
                        <div className="mt-0.5 flex justify-between text-xs tabular-nums text-muted">
                          <span>{t.lowLabel}: {usd(t.lowNpv)}</span>
                          <span>{t.highLabel}: {usd(t.highNpv)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted">Solid line = base NPV; dashed line = NPV of zero. Bars are sorted by swing size.</p>
            </div>
          </Section>

          <Section title="Capital and value context" open={sec.isOpen("summary")} onToggle={() => sec.toggle("summary")}>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Stat
                label={i.windowsDueForReplacement ? "Capex avoided vs replacement" : "Cost gap vs replacement"}
                value={usd(r.base.capexAvoided)}
                note={i.windowsDueForReplacement ? `Credited in first cost; ${usd(replacement)} assumed replacement` : `Not credited because windows are not due; replacement would cost ${usd(replacement)}`}
              />
              <Stat label="Whole-building benefit / year" value={usd(r.base.annualBenefit)} note={`${usd(r.base.energySavings)} energy OPEX savings + ${usd(r.base.penaltyAvoided)} modeled penalty relief`} />
              <Stat label={`Utility-savings value @ ${i.capRate}% cap`} value={usd(r.base.assetValue)} note="Capitalizes owner-captured utility savings only" />
            </div>
          </Section>

          <Section
            title="Pricing breakdown"
            open={sec.isOpen("breakdown")}
            onToggle={() => sec.toggle("breakdown")}
            aside={<span className="tabular-nums">Net <span className="font-semibold">{usd(deal.netCost)}</span></span>}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th className="pb-2 font-medium">Line</th>
                    <th className="pb-2 text-right font-medium">Amount</th>
                    <th className="pb-2 text-right font-medium">Per glass ft²</th>
                    <th className="pb-2 text-right font-medium">% of gross</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  <tr className="border-t border-line">
                    <td className="py-2">
                      Glass supply & install
                      <span className="block text-xs text-muted">{i.glassSqft.toLocaleString()} ft² × ${deal.pricePerSqft}/ft²{state.useTierPricing ? ` (${deal.tier.name} tier)` : ""}</span>
                    </td>
                    <td className="py-2 text-right">{usd(glassCost)}</td>
                    <td className="py-2 text-right">{perSqft(glassCost, i.glassSqft)}</td>
                    <td className="py-2 text-right text-muted">{pctOf(glassCost, deal.grossCost)}</td>
                  </tr>
                  {deal.mobilization > 0 && (
                    <tr className="border-t border-line">
                      <td className="py-2">Mobilization / site setup</td>
                      <td className="py-2 text-right">{usd(deal.mobilization)}</td>
                      <td className="py-2 text-right">{perSqft(deal.mobilization, i.glassSqft)}</td>
                      <td className="py-2 text-right text-muted">{pctOf(deal.mobilization, deal.grossCost)}</td>
                    </tr>
                  )}
                  <tr className="border-t-2 border-line font-semibold">
                    <td className="py-2">Gross contract value</td>
                    <td className="py-2 text-right">{usd(deal.grossCost)}</td>
                    <td className="py-2 text-right">{perSqft(deal.grossCost, i.glassSqft)}</td>
                    <td className="py-2 text-right text-muted">100%</td>
                  </tr>
                  {activeLines.map(({ program: p, amount }) => {
                    const capped = p.cap > 0 && programAmount({ ...p, cap: 0 }, i, deal.grossCost) > p.cap;
                    return (
                      <tr key={p.id} className="border-t border-line text-green">
                        <td className="py-2">
                          {p.name}
                          <span className="block text-xs text-muted">
                            {p.category} · {p.value} {KIND_UNIT[p.kind]}
                            {capped && <span className="ml-1 rounded bg-warn/15 px-1 text-warn">capped at {usd(p.cap)}</span>}
                          </span>
                        </td>
                        <td className="py-2 text-right">−{usd(amount)}</td>
                        <td className="py-2 text-right">−{perSqft(amount, i.glassSqft)}</td>
                        <td className="py-2 text-right">−{pctOf(amount, deal.grossCost)}</td>
                      </tr>
                    );
                  })}
                  {i.incentives > 0 && (
                    <tr className="border-t border-line text-green">
                      <td className="py-2">Other incentives</td>
                      <td className="py-2 text-right">−{usd(i.incentives)}</td>
                      <td className="py-2 text-right">−{perSqft(i.incentives, i.glassSqft)}</td>
                      <td className="py-2 text-right">−{pctOf(i.incentives, deal.grossCost)}</td>
                    </tr>
                  )}
                  <tr className="border-t-2 border-line font-semibold">
                    <td className="py-2">Net project cost</td>
                    <td className="py-2 text-right">{usd(deal.netCost)}</td>
                    <td className="py-2 text-right">{perSqft(deal.netCost, i.glassSqft)}</td>
                    <td className="py-2 text-right text-muted">{pctOf(deal.netCost, deal.grossCost)}</td>
                  </tr>
                  {r.base.operatorCost > 0 && (
                    <>
                      <tr className="border-t border-line text-muted">
                        <td className="py-2">Operator share ({i.operatorCostSharePct}%)</td>
                        <td className="py-2 text-right">−{usd(r.base.operatorCost)}</td>
                        <td className="py-2 text-right">−{perSqft(r.base.operatorCost, i.glassSqft)}</td>
                        <td className="py-2" />
                      </tr>
                      <tr className="border-t-2 border-line font-semibold">
                        <td className="py-2">Net owner cost</td>
                        <td className="py-2 text-right">{usd(ownerNetCost)}</td>
                        <td className="py-2 text-right">{perSqft(ownerNetCost, i.glassSqft)}</td>
                        <td className="py-2" />
                      </tr>
                    </>
                  )}
                  {state.financing.on && (
                    <>
                      <tr className="border-t border-line text-muted">
                        <td className="py-2">Financed ({state.financing.pctFinanced}% C-PACE / loan)</td>
                        <td className="py-2 text-right">−{usd(fin.financed)}</td>
                        <td className="py-2 text-right">−{perSqft(fin.financed, i.glassSqft)}</td>
                        <td className="py-2" />
                      </tr>
                      <tr className="border-t-2 border-line font-semibold">
                        <td className="py-2">Owner cash upfront</td>
                        <td className="py-2 text-right">{usd(fin.upfront)}</td>
                        <td className="py-2 text-right">{perSqft(fin.upfront, i.glassSqft)}</td>
                        <td className="py-2" />
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-6 space-y-2 text-sm">
              <p className="text-xs font-medium text-muted">Against full window replacement</p>
              <div className="grid grid-cols-[110px_1fr_70px] items-center gap-3">
                <span>{BRAND.company}</span>
                <div className="flex h-4 overflow-hidden rounded-full bg-panel-2">
                  <div className="h-4 bg-accent" style={{ width: `${(deal.netCost / barMax) * 100}%` }} title="Net owner cost" />
                  <div className="h-4 bg-green/50" style={{ width: `${(Math.min(deal.incentiveTotal, deal.grossCost) / barMax) * 100}%` }} title="Covered by incentives" />
                </div>
                <span className="text-right tabular-nums">{usd(deal.grossCost)}</span>
              </div>
              <div className="grid grid-cols-[110px_1fr_70px] items-center gap-3">
                <span>Full replacement</span>
                <div className="h-4 rounded-full bg-panel-2">
                  <div className="h-4 rounded-full bg-muted/60" style={{ width: `${(replacement / barMax) * 100}%` }} />
                </div>
                <span className="text-right tabular-nums">{usd(replacement)}</span>
              </div>
              <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-muted">
                <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-accent" />Net owner cost</span>
                <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-green/50" />Covered by incentives</span>
                <span>
                  Net cost is <span className="font-medium text-ink">{pctOf(deal.netCost, replacement)}</span> of full replacement ({perSqft(deal.netCost, i.glassSqft)} vs ${i.replaceCostPerSqft}/ft²)
                </span>
              </p>
            </div>
          </Section>

          <Section
            title="Incentive & program stack"
            open={sec.isOpen("incentives")}
            onToggle={() => sec.toggle("incentives")}
            aside={
              <span className="tabular-nums">
                <span className="font-semibold">{usd(deal.incentiveTotal)}</span>
                <span className="text-muted"> · {pctOf(deal.incentiveTotal, deal.grossCost)}</span>
              </span>
            }
          >
            <p className="text-xs text-muted">Turn on only programs with confirmed project eligibility. Values are scenario inputs, not awards. Caps apply per program (0 = no cap); enter 179D only as a tax-advisor-verified net benefit.</p>
            <div className="mt-4 space-y-3">
              {deal.lines.map(({ program: p, amount }) => {
                const edit = draft.programs[p.id];
                return (
                <div key={p.id} className={`rounded-lg border p-3 ${edit.on ? "border-accent/50" : "border-line opacity-80"}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <label className="flex min-w-0 items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={edit.on} onChange={(e) => setProgram(p.id, { on: e.target.checked })} />
                      <span>
                        <span className="text-sm font-medium">{p.name}</span>
                        <span className="ml-2 rounded bg-panel-2 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted">{p.category}</span>
                        <span className="block text-xs text-muted">{p.examples}</span>
                      </span>
                    </label>
                    <span className="font-semibold tabular-nums">{usd(amount)}</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-sm">
                    <NumberField label="Value" suffix={KIND_UNIT[p.kind]} min={0} value={edit.value} onChange={(v) => setProgram(p.id, { value: v })} />
                    <NumberField label="Cap" suffix="$" min={0} value={edit.cap} onChange={(v) => setProgram(p.id, { cap: v })} />
                  </div>
                  <p className="mt-2 text-xs text-muted">{p.note}{p.source && <> <a href={p.source} target="_blank" rel="noreferrer" className="text-accent hover:underline">Official guidance ↗</a></>}</p>
                </div>
                );
              })}
            </div>
          </Section>

          <Section
            title="Financing (C-PACE / green loan)"
            open={sec.isOpen("financing")}
            onToggle={() => sec.toggle("financing")}
            aside={
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={draft.financing.on} onChange={(e) => setFin({ on: e.target.checked })} />
                Finance it
              </label>
            }
          >
            <p className="text-xs text-muted">C-PACE repays through a property-tax assessment over long terms. The question for the owner: is annual benefit bigger than the annual payment from day one?</p>
            {draft.financing.on ? (
              <>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <NumberField label="Financed" suffix="%" min={0} max={100} value={draft.financing.pctFinanced} onChange={(v) => setFin({ pctFinanced: v })} />
                  <NumberField label="Rate" suffix="%" assumption min={0} value={draft.financing.rate} onChange={(v) => setFin({ rate: v })} />
                  <NumberField label="Term" suffix="yrs" min={1} value={draft.financing.termYears} onChange={(v) => setFin({ termYears: v })} />
                </div>
                {hasPendingChanges && <p className="mt-3 text-xs text-warn">Results below use applied inputs. Click Update model to apply edits.</p>}
                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Stat
                    label="Owner cash upfront"
                    value={usd(lev.year0)}
                    note={lev.year0 !== fin.upfront ? `${usd(fin.upfront)} equity less ${usd(fin.upfront - lev.year0)} replacement credit` : undefined}
                  />
                  <Stat label="Annual payment" value={usd(fin.payment)} note={`${state.financing.termYears} yrs at ${state.financing.rate}%`} />
                  <Stat
                    label="Net cash flow, year 1"
                    value={usd(lev.flows[0] ?? 0)}
                    note={lev.negativeYears === 0 ? "Positive every year" : `Negative in ${lev.negativeYears} of ${lev.flows.length} yrs; worst ${usd(lev.worstYear)}`}
                  />
                  <Stat label="Levered owner NPV" value={usd(lev.npv)} note={`${lifeLabel}; unlevered ${usd(r.base.npv)}`} />
                </div>
                <p className="mt-2 text-xs text-muted">
                  At half the base savings, year 1: {usd(financingView(ownerNetCost, state.financing, r.half.ownerBenefit).netCashFlow)} net to owner. Year-by-year levered cash flow is in the annual cash-flow table.
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted">Tick &ldquo;Finance it&rdquo; to model a C-PACE or green loan.</p>
            )}
          </Section>

          <Section title="Penalty exposure (illustrative LL97 / Article 320)" open={sec.isOpen("penalty")} onToggle={() => sec.toggle("penalty")}>
            <div className="grid gap-3 text-sm sm:grid-cols-4">
              <div><p className="text-xs text-muted">Penalty before → after, current limit</p><p className="text-lg font-semibold tabular-nums">{usd(r.base.penaltyBefore)} → {usd(r.base.penaltyAfter)}</p></div>
              {laterRow ? (
                <>
                  <div><p className="text-xs text-muted">Before → after, from year {i.laterLimitYear}</p><p className="text-lg font-semibold tabular-nums">{usd(laterRow.penaltyBefore)} → {usd(laterRow.penaltyAfter)}</p></div>
                  <div><p className="text-xs text-muted">Relief per year, current → stricter</p><p className="text-lg font-semibold tabular-nums">{usd(r.base.penaltyAvoided)} → {usd(laterRow.penaltyAvoided)}</p></div>
                </>
              ) : (
                <div className="sm:col-span-2"><p className="text-xs text-muted">Stricter limit</p><p className="text-sm text-muted">Not applied within the {i.analysisYears}-year analysis period.</p></div>
              )}
              <div><p className="text-xs text-muted">Penalty relief, first 10 years</p><p className="text-lg font-semibold tabular-nums">{usd(r.base.years.slice(0, 10).reduce((a, y) => a + y.penaltyAvoided, 0))}</p></div>
            </div>
            <p className="mt-3 text-xs text-muted">
              Simplifications: emissions fall in proportion to energy savings; penalty = (emissions − limit) × rate. The penalty rate stays constant, grid emissions factors do not change, and alternate compliance (e.g. RECs, offsets, deductions) is excluded. Limits after the stricter period (LL97 2035+) are not modeled.
              {" "}<a href="https://www.nyc.gov/site/buildings/codes/greenhouse-gas-emissions-reductions-violations.page" target="_blank" rel="noreferrer" className="text-accent hover:underline">NYC penalty guidance ↗</a>
            </p>
          </Section>
      </div>
    </>
  );
}
