import type { Program } from "@/data/incentives";
import type { DealTier } from "@/data/tiers";

// "glass" sizes savings from the glass area ($ per ft² of glass a year) and
// derives the % fields from it; "building" takes the % of the bill as entered.
export type SavingsBasis = "glass" | "building";

export type EconInputs = {
  glassSqft: number;
  buildingSqft: number;
  energySpend: number;
  savingsBasis: SavingsBasis;
  glassSavingsLow: number;
  glassSavingsBase: number;
  glassSavingsHigh: number;
  // Share of the whole-building energy bill saved; derived when the basis is glass.
  savingsLow: number;
  savingsBase: number;
  savingsHigh: number;
  ownerEnergyCapturePct: number;
  operatorCostSharePct: number;
  emissions: number;
  emissionsLimit: number;
  emissionsLimitLater: number;
  laterLimitYear: number;
  penaltyRate: number;
  productCostPerSqft: number;
  replaceCostPerSqft: number;
  windowsDueForReplacement: boolean;
  incentives: number;
  capRate: number;
  analysisYears: number;
  energyEscalationPct: number;
  savingsDegradationPct: number;
  discountRatePct: number;
  // Uncertainty: savings low/base/high are read as P10/P50/P90; cost and
  // escalation spreads are the ± range that covers 80% of outcomes.
  costUncertaintyPct: number;
  escalationSpreadPct: number;
  confidencePct: number;
};

export type NumericEconKey = { [K in keyof EconInputs]: EconInputs[K] extends number ? K : never }[keyof EconInputs];

// Illustrative scenario defaults only. They are not a calibrated customer case,
// verified tariff/emissions profile, or a real price book.
export const DEFAULT_ECON: EconInputs = applySavingsBasis({
  glassSqft: 60_000,
  buildingSqft: 500_000,
  energySpend: 2_400_000,
  // Screening estimate from a measured whole-window gain (about U-1.2 → U-0.23
  // in GSA's insert test) over NYC heating degree days at the app's fuel
  // prices; see the brand's model variances. Replace with measured results.
  savingsBasis: "glass",
  glassSavingsLow: 2,
  glassSavingsBase: 3.5,
  glassSavingsHigh: 5.5,
  // Set from the glass values above.
  savingsLow: 0,
  savingsBase: 0,
  savingsHigh: 0,
  // Conservative default: energy savings benefit the owner only when the
  // owner pays the utility bill or can recover the savings contractually.
  ownerEnergyCapturePct: 0,
  // Share of the net retrofit cost the operator funds (e.g. a green-lease
  // pass-through). The replacement credit always stays with the owner.
  operatorCostSharePct: 0,
  emissions: 4_000,
  // Roughly LL97 office intensities on 500k ft²: 2024–29 ≈ 0.00846 t/ft²,
  // 2030–34 ≈ 0.00453 t/ft². Replace with the building's actual limits.
  emissionsLimit: 4_230,
  emissionsLimitLater: 2_265,
  laterLimitYear: 4,
  penaltyRate: 268,
  productCostPerSqft: 26,
  replaceCostPerSqft: 170,
  windowsDueForReplacement: false,
  incentives: 0,
  capRate: 6,
  analysisYears: 25,
  energyEscalationPct: 2.5,
  savingsDegradationPct: 0.5,
  discountRatePct: 7,
  costUncertaintyPct: 15,
  escalationSpreadPct: 1.5,
  confidencePct: 80,
});

// Share of the energy bill that $ per ft² of glass a year comes to, to 0.1%.
export function savingsPctFromGlass(perGlassSqft: number, glassSqft: number, energySpend: number) {
  if (!(energySpend > 0) || !(glassSqft > 0) || !(perGlassSqft > 0)) return 0;
  // Multiply before dividing so halves like 8.75% round up reliably.
  return Math.min(100, Math.round((perGlassSqft * glassSqft * 1000) / energySpend) / 10);
}

// $ per ft² of glass a year that a share of the energy bill comes to.
export function savingsPerGlassSqft(pct: number, glassSqft: number, energySpend: number) {
  return glassSqft > 0 ? (energySpend * pct) / 100 / glassSqft : 0;
}

// Saves from before the glass basis keep their own % unless they still hold the
// old 15/20/30 defaults, which move to the glass basis.
export function savedSavingsBasis(saved: Partial<EconInputs>): SavingsBasis {
  if (saved.savingsBasis) return saved.savingsBasis;
  const pcts = [saved.savingsLow, saved.savingsBase, saved.savingsHigh];
  const untouched = pcts.every((x) => x === undefined) || (pcts[0] === 15 && pcts[1] === 20 && pcts[2] === 30);
  return untouched ? "glass" : "building";
}

// With the glass basis, the % fields follow the glass area and energy bill.
// Returns the same object when nothing changes.
export function applySavingsBasis(i: EconInputs): EconInputs {
  if (i.savingsBasis !== "glass") return i;
  const pct = (perGlass: number) => savingsPctFromGlass(perGlass, i.glassSqft, i.energySpend);
  const [savingsLow, savingsBase, savingsHigh] = [pct(i.glassSavingsLow), pct(i.glassSavingsBase), pct(i.glassSavingsHigh)];
  if (savingsLow === i.savingsLow && savingsBase === i.savingsBase && savingsHigh === i.savingsHigh) return i;
  return { ...i, savingsLow, savingsBase, savingsHigh };
}

export type Financing = { on: boolean; pctFinanced: number; rate: number; termYears: number };

export const DEFAULT_FINANCING: Financing = { on: false, pctFinanced: 100, rate: 7.5, termYears: 20 };

export type TierBasis = "sqft" | "cost";

export type PricingInputs = {
  tiers: DealTier[];
  tierBasis: TierBasis;
  useTierPricing: boolean;
  programs: Record<string, Program>;
};

export function pickTier(tiers: DealTier[], basis: TierBasis, glassSqft: number) {
  // The last tier is open-ended, so its thresholds are never checked.
  for (let t = 0; t < tiers.length - 1; t++) {
    const tier = tiers[t];
    if (basis === "sqft" && glassSqft <= tier.maxSqft) return tier;
    if (basis === "cost" && glassSqft * tier.pricePerSqft + tier.mobilization <= tier.maxCost) return tier;
  }
  return tiers[tiers.length - 1];
}

export function programAmount(p: Program, i: EconInputs, grossCost: number) {
  if (!p.on) return 0;
  let amount = 0;
  if (p.kind === "perGlassSqft") amount = p.value * i.glassSqft;
  else if (p.kind === "pctCost") amount = (p.value / 100) * grossCost;
  else if (p.kind === "fixed") amount = p.value;
  return p.cap > 0 ? Math.min(amount, p.cap) : amount;
}

export function dealCost(i: EconInputs, pricing: PricingInputs) {
  const tier = pickTier(pricing.tiers, pricing.tierBasis, i.glassSqft);
  const pricePerSqft = pricing.useTierPricing ? tier.pricePerSqft : i.productCostPerSqft;
  const mobilization = pricing.useTierPricing ? tier.mobilization : 0;
  const grossCost = i.glassSqft * pricePerSqft + mobilization;
  const lines = Object.values(pricing.programs).map((p) => ({ program: p, amount: programAmount(p, i, grossCost) }));
  const incentiveTotal = lines.reduce((a, l) => a + l.amount, 0) + i.incentives;
  const netCost = Math.max(0, grossCost - incentiveTotal);
  return { tier, pricePerSqft, mobilization, grossCost, lines, incentiveTotal, netCost };
}

export type YearRow = {
  year: number;
  emissionsLimit: number;
  energySavings: number;
  ownerEnergySavings: number;
  operatorEnergySavings: number;
  penaltyBefore: number;
  penaltyAfter: number;
  penaltyAvoided: number;
  ownerBenefit: number;
  wholeBenefit: number;
  ownerCumulative: number;
  ownerDiscountedCumulative: number;
};

export type EconResult = {
  savingsPct: number;
  // Year-one values (current emissions limit, no escalation yet).
  energySavings: number;
  penaltyBefore: number;
  penaltyAfter: number;
  penaltyAvoided: number;
  ownerEnergySavings: number;
  ownerBenefit: number;
  annualBenefit: number;
  // Under the stricter limit at year-one prices, so it compares to year one.
  laterPenaltyAvoided: number;
  laterOwnerBenefit: number;
  projectCost: number;
  replacementCost: number;
  capexAvoided: number;
  operatorCost: number;
  // Owner's first cost: net retrofit cost less the operator's share, less
  // replacement capex when the windows would otherwise be replaced now.
  // Negative means the retrofit is cheaper.
  incrementalCost: number;
  // Whole-building first cost: owner plus operator.
  totalIncrementalCost: number;
  paybackYears: number;
  wholeBuildingPaybackYears: number;
  operatorPaybackYears: number;
  npv: number;
  wholeBuildingNpv: number;
  operatorNpv: number;
  // Present value of whole-building energy OPEX savings over the analysis period.
  pvEnergySavings: number;
  irr: number;
  sir: number;
  lifetimeOwnerBenefit: number;
  assetValue: number;
  years: YearRow[];
};

export function penalty(emissions: number, limit: number, rate: number) {
  return Math.max(0, emissions - limit) * rate;
}

function penaltyRelief(i: EconInputs, s: number, limit: number) {
  const before = penalty(i.emissions, limit, i.penaltyRate);
  // Assumes emissions fall in proportion to whole-building energy savings.
  const after = penalty(i.emissions * (1 - s), limit, i.penaltyRate);
  return { before, after, avoided: before - after };
}

export function limitInYear(i: EconInputs, year: number) {
  return i.laterLimitYear > 0 && year >= i.laterLimitYear ? i.emissionsLimitLater : i.emissionsLimit;
}

// Years until cumulative cash flow covers the first cost, interpolated within
// the crossing year. Infinity if it never pays back inside the analysis period.
function paybackFrom(cost: number, flows: number[]) {
  if (cost <= 0) return 0;
  let cum = 0;
  for (let t = 0; t < flows.length; t++) {
    if (flows[t] > 0 && cum + flows[t] >= cost) return t + (cost - cum) / flows[t];
    cum += flows[t];
  }
  return Infinity;
}

function npvAt(rate: number, cost: number, flows: number[]) {
  return flows.reduce((a, f, t) => a + f / Math.pow(1 + rate, t + 1), -cost);
}

function irrOf(cost: number, flows: number[]) {
  if (cost <= 0 || npvAt(0, cost, flows) <= 0) return Number.NaN;
  let lo = 0;
  let hi = 10;
  for (let k = 0; k < 100; k++) {
    const mid = (lo + hi) / 2;
    if (npvAt(mid, cost, flows) > 0) lo = mid;
    else hi = mid;
  }
  return lo * 100;
}

export function scenario(i: EconInputs, savingsPct: number, projectCost: number): EconResult {
  const s = savingsPct / 100;
  const capture = i.ownerEnergyCapturePct / 100;
  const d = i.discountRatePct / 100;
  const n = Math.max(1, Math.round(i.analysisYears));
  const replacementCost = i.glassSqft * i.replaceCostPerSqft;
  const replacementCredit = i.windowsDueForReplacement ? replacementCost : 0;
  const operatorCost = projectCost * (i.operatorCostSharePct / 100);
  const totalIncrementalCost = projectCost - replacementCredit;
  const incrementalCost = totalIncrementalCost - operatorCost;

  const years: YearRow[] = [];
  let ownerCumulative = -incrementalCost;
  let ownerDiscountedCumulative = -incrementalCost;
  for (let year = 1; year <= n; year++) {
    const sYear = s * Math.pow(1 - i.savingsDegradationPct / 100, year - 1);
    const energySavings = i.energySpend * sYear * Math.pow(1 + i.energyEscalationPct / 100, year - 1);
    const ownerEnergySavings = energySavings * capture;
    const limit = limitInYear(i, year);
    const p = penaltyRelief(i, sYear, limit);
    const ownerBenefit = ownerEnergySavings + p.avoided;
    ownerCumulative += ownerBenefit;
    ownerDiscountedCumulative += ownerBenefit / Math.pow(1 + d, year);
    years.push({
      year,
      emissionsLimit: limit,
      energySavings,
      ownerEnergySavings,
      operatorEnergySavings: energySavings - ownerEnergySavings,
      penaltyBefore: p.before,
      penaltyAfter: p.after,
      penaltyAvoided: p.avoided,
      ownerBenefit,
      wholeBenefit: energySavings + p.avoided,
      ownerCumulative,
      ownerDiscountedCumulative,
    });
  }

  const ownerFlows = years.map((y) => y.ownerBenefit);
  const wholeFlows = years.map((y) => y.wholeBenefit);
  const operatorFlows = years.map((y) => y.operatorEnergySavings);
  const pvOwner = npvAt(d, 0, ownerFlows);
  const y1 = years[0];
  const later = penaltyRelief(i, s, i.emissionsLimitLater);

  return {
    savingsPct,
    energySavings: y1.energySavings,
    penaltyBefore: y1.penaltyBefore,
    penaltyAfter: y1.penaltyAfter,
    penaltyAvoided: y1.penaltyAvoided,
    ownerEnergySavings: y1.ownerEnergySavings,
    ownerBenefit: y1.ownerBenefit,
    annualBenefit: y1.wholeBenefit,
    laterPenaltyAvoided: later.avoided,
    laterOwnerBenefit: y1.ownerEnergySavings + later.avoided,
    projectCost,
    replacementCost,
    capexAvoided: replacementCost - projectCost,
    operatorCost,
    incrementalCost,
    totalIncrementalCost,
    paybackYears: paybackFrom(incrementalCost, ownerFlows),
    wholeBuildingPaybackYears: paybackFrom(totalIncrementalCost, wholeFlows),
    operatorPaybackYears: paybackFrom(operatorCost, operatorFlows),
    npv: pvOwner - incrementalCost,
    wholeBuildingNpv: npvAt(d, totalIncrementalCost, wholeFlows),
    operatorNpv: npvAt(d, operatorCost, operatorFlows),
    pvEnergySavings: npvAt(d, 0, years.map((y) => y.energySavings)),
    irr: irrOf(incrementalCost, ownerFlows),
    sir: incrementalCost > 0 ? pvOwner / incrementalCost : Infinity,
    lifetimeOwnerBenefit: ownerFlows.reduce((a, f) => a + f, 0),
    // Capitalize only utility savings the owner captures. Do not treat penalty
    // avoidance as stabilized NOI without a building-specific underwriting case.
    assetValue: i.capRate > 0 ? y1.ownerEnergySavings / (i.capRate / 100) : 0,
    years,
  };
}

// z-score of the 90th percentile: P10/P90 sit this many SDs from the median.
const Z90 = 1.2815515655446004;

// Seeded so the intervals do not jitter between renders.
function normalSampler(seed: number) {
  let state = seed >>> 0;
  const uniform = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state + 0.5) / 2 ** 32;
  };
  return () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
}

// Linear-interpolated percentile of an ascending array; p in [0, 1].
export function percentile(sorted: number[], p: number) {
  if (sorted.length === 0) return Number.NaN;
  const x = p * (sorted.length - 1);
  const lo = Math.floor(x);
  const hi = Math.ceil(x);
  if (!isFinite(sorted[hi])) return sorted[hi];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (x - lo);
}

export type Draw = {
  savingsPct: number;
  netCost: number;
  escalationPct: number;
  energySavings: number;
  pvEnergySavings: number;
  paybackYears: number;
  npv: number;
  operatorNpv: number;
  wholeBuildingNpv: number;
};

// Monte Carlo over the three biggest unknowns. Savings follow a split normal
// through P10/P50/P90 = low/base/high; net cost and energy escalation follow
// normals whose P10–P90 span is ± the stated spread. Draws are independent.
export function monteCarlo(i: EconInputs, projectCost: number, n = 2000, seed = 1): Draw[] {
  const z = normalSampler(seed);
  const sdLow = Math.max(0, i.savingsBase - i.savingsLow) / Z90;
  const sdHigh = Math.max(0, i.savingsHigh - i.savingsBase) / Z90;
  const sdCost = (projectCost * i.costUncertaintyPct) / 100 / Z90;
  const sdEsc = i.escalationSpreadPct / Z90;
  const draws: Draw[] = [];
  for (let k = 0; k < n; k++) {
    const zs = z();
    const savingsPct = Math.min(100, Math.max(0, i.savingsBase + zs * (zs < 0 ? sdLow : sdHigh)));
    const netCost = Math.max(0, projectCost + z() * sdCost);
    const escalationPct = i.energyEscalationPct + z() * sdEsc;
    const res = scenario({ ...i, energyEscalationPct: escalationPct }, savingsPct, netCost);
    draws.push({
      savingsPct,
      netCost,
      escalationPct,
      energySavings: res.energySavings,
      pvEnergySavings: res.pvEnergySavings,
      paybackYears: res.paybackYears,
      npv: res.npv,
      operatorNpv: res.operatorNpv,
      wholeBuildingNpv: res.wholeBuildingNpv,
    });
  }
  return draws;
}

export type Interval = { lo: number; mid: number; hi: number };

// Central interval at the given confidence for every numeric draw field.
export function intervals(draws: Draw[], confidencePct: number) {
  const tail = (1 - Math.min(99, Math.max(1, confidencePct)) / 100) / 2;
  const keys = Object.keys(draws[0] ?? {}) as (keyof Draw)[];
  return Object.fromEntries(
    keys.map((k) => {
      const sorted = draws.map((d) => d[k]).sort((a, b) => a - b);
      return [k, { lo: percentile(sorted, tail), mid: percentile(sorted, 0.5), hi: percentile(sorted, 1 - tail) }];
    }),
  ) as Record<keyof Draw, Interval>;
}

export function scenarios(i: EconInputs, projectCost: number) {
  return {
    low: scenario(i, i.savingsLow, projectCost),
    base: scenario(i, i.savingsBase, projectCost),
    high: scenario(i, i.savingsHigh, projectCost),
    half: scenario(i, i.savingsBase / 2, projectCost),
  };
}

// Whether the stricter limit takes effect inside the analysis period.
export function laterLimitApplies(i: EconInputs) {
  return i.laterLimitYear > 0 && i.laterLimitYear <= Math.max(1, Math.round(i.analysisYears));
}

// Smallest x in [lo, hi] where f(x) >= 0, for f increasing in x. NaN if f(hi) < 0.
function solveIncreasing(f: (x: number) => number, lo: number, hi: number) {
  if (f(lo) >= 0) return lo;
  if (f(hi) < 0) return Number.NaN;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (f(mid) >= 0) hi = mid;
    else lo = mid;
  }
  return hi;
}

export type Thresholds = {
  // Owner NPV is linear in net cost (slope = owner's cost share), so the owner
  // breaks even at this net cost. Infinity when the operator funds it all.
  maxNetCost: number;
  minSavingsPct: number;
  minCapturePct: number;
};

export function thresholds(i: EconInputs, projectCost: number): Thresholds {
  const base = scenario(i, i.savingsBase, projectCost);
  return {
    maxNetCost: i.operatorCostSharePct >= 100 ? Infinity : projectCost + base.npv / (1 - i.operatorCostSharePct / 100),
    minSavingsPct: solveIncreasing((s) => scenario(i, s, projectCost).npv, 0, 100),
    minCapturePct: solveIncreasing((c) => scenario({ ...i, ownerEnergyCapturePct: c }, i.savingsBase, projectCost).npv, 0, 100),
  };
}

export type TornadoRow = { label: string; lowLabel: string; highLabel: string; lowNpv: number; highNpv: number };

// One-at-a-time swings in base-case owner NPV, largest swing first.
export function tornado(i: EconInputs, projectCost: number): TornadoRow[] {
  const npv = (x: EconInputs, savings = x.savingsBase, cost = projectCost) => scenario(x, savings, cost).npv;
  const d = i.discountRatePct;
  const rows: TornadoRow[] = [
    { label: "Energy savings", lowLabel: `${i.savingsLow}%`, highLabel: `${i.savingsHigh}%`, lowNpv: npv(i, i.savingsLow), highNpv: npv(i, i.savingsHigh) },
    { label: "Net installed cost", lowLabel: "+20%", highLabel: "−20%", lowNpv: npv(i, i.savingsBase, projectCost * 1.2), highNpv: npv(i, i.savingsBase, projectCost * 0.8) },
    { label: "Owner utility capture", lowLabel: "0%", highLabel: "100%", lowNpv: npv({ ...i, ownerEnergyCapturePct: 0 }), highNpv: npv({ ...i, ownerEnergyCapturePct: 100 }) },
    { label: "Discount rate", lowLabel: `${d + 2}%`, highLabel: `${Math.max(0, d - 2)}%`, lowNpv: npv({ ...i, discountRatePct: d + 2 }), highNpv: npv({ ...i, discountRatePct: Math.max(0, d - 2) }) },
    { label: "Energy price escalation", lowLabel: "0%/yr", highLabel: "5%/yr", lowNpv: npv({ ...i, energyEscalationPct: 0 }), highNpv: npv({ ...i, energyEscalationPct: 5 }) },
    { label: "Penalty relief", lowLabel: "none", highLabel: `$${i.penaltyRate}/t`, lowNpv: npv({ ...i, penaltyRate: 0 }), highNpv: npv(i) },
    { label: "Analysis period", lowLabel: "15 yrs", highLabel: "30 yrs", lowNpv: npv({ ...i, analysisYears: 15 }), highNpv: npv({ ...i, analysisYears: 30 }) },
  ];
  return rows.sort((a, b) => Math.abs(b.highNpv - b.lowNpv) - Math.abs(a.highNpv - a.lowNpv));
}

export type ModelCheck = { level: "warn" | "info"; text: string };

// Flags input combinations that make the headline misleading or incomplete.
export function modelChecks(i: EconInputs, r: EconResult, incentiveTotal: number, grossCost: number): ModelCheck[] {
  const checks: ModelCheck[] = [];
  const noPenaltyEver = i.emissions <= i.emissionsLimit && (!laterLimitApplies(i) || i.emissions <= i.emissionsLimitLater);
  if (i.ownerEnergyCapturePct === 0 && noPenaltyEver)
    checks.push({
      level: "warn",
      text: "The owner captures 0% of utility savings and the building is under every emissions limit, so the owner sees no cash benefit. Whole-building figures show what the occupants save. Set owner capture to match who pays utilities or what a green lease recovers.",
    });
  else if (i.ownerEnergyCapturePct === 0)
    checks.push({ level: "info", text: "Owner benefit is penalty relief only because owner capture is 0%. Raise it if the owner pays base-building utilities or can recover savings." });
  if (noPenaltyEver && i.emissions > 0) checks.push({ level: "info", text: "Emissions are below both limits, so modeled penalty relief is $0." });
  else if (r.penaltyAvoided === 0 && r.laterPenaltyAvoided > 0 && laterLimitApplies(i))
    checks.push({ level: "info", text: `No penalty relief until project year ${i.laterLimitYear}, when the stricter limit applies.` });
  if (i.savingsLow > i.savingsBase || i.savingsBase > i.savingsHigh)
    checks.push({ level: "warn", text: "Savings scenarios are out of order (expect low ≤ base ≤ high)." });
  if (grossCost > 0 && incentiveTotal >= grossCost) checks.push({ level: "warn", text: "Incentives cover the full gross cost; confirm stacking rules and caps." });
  if (i.glassSqft > 0 && r.energySavings / i.glassSqft > 10)
    checks.push({
      level: "warn",
      text: `Modeled savings are $${(r.energySavings / i.glassSqft).toFixed(2)} per glass ft² per year, high for a glazing-only retrofit. Check the savings % against measured projects.`,
    });
  if (i.operatorCostSharePct > 0 && r.operatorNpv < 0)
    checks.push({
      level: "warn",
      text: `The operator funds ${i.operatorCostSharePct}% of the cost but its NPV is −$${Math.round(-r.operatorNpv).toLocaleString()}, so it is unlikely to accept that pass-through. Lower the share or raise the operator's savings share.`,
    });
  if (i.windowsDueForReplacement)
    checks.push({ level: "info", text: "Windows are assumed due for replacement, so replacement capex is credited against the retrofit's cost. Energy gains from a conventional replacement are not netted out." });
  return checks;
}

export function annualPayment(principal: number, ratePct: number, years: number) {
  if (principal <= 0 || years <= 0) return 0;
  const r = ratePct / 100;
  if (r === 0) return principal / years;
  return (principal * r) / (1 - Math.pow(1 + r, -years));
}

export function financingView(netCost: number, f: Financing, annualBenefit: number) {
  const financed = f.on ? netCost * (f.pctFinanced / 100) : 0;
  const upfront = netCost - financed;
  const payment = annualPayment(financed, f.rate, f.termYears);
  return { financed, upfront, payment, netCashFlow: annualBenefit - payment };
}

// Owner cash after debt service across the analysis period. Only the owner's
// share of the net cost is financed. Year 0 is cash upfront less any
// replacement credit; payments run for the loan term.
export function leveredView(r: EconResult, f: Financing, discountRatePct: number) {
  const ownerCost = r.projectCost - r.operatorCost;
  const fin = financingView(ownerCost, f, r.ownerBenefit);
  const credit = ownerCost - r.incrementalCost;
  const year0 = fin.upfront - credit;
  const flows = r.years.map((y) => y.ownerBenefit - (y.year <= f.termYears ? fin.payment : 0));
  let cumulative = -year0;
  const cumulativeByYear = flows.map((x) => (cumulative += x));
  return {
    ...fin,
    year0,
    flows,
    cumulativeByYear,
    npv: npvAt(discountRatePct / 100, year0, flows),
    negativeYears: flows.filter((x) => x < 0).length,
    worstYear: Math.min(0, ...flows),
  };
}
