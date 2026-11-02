import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ECON,
  applySavingsBasis,
  savedSavingsBasis,
  savingsPctFromGlass,
  savingsPerGlassSqft,
  annualPayment,
  dealCost,
  intervals,
  monteCarlo,
  percentile,
  laterLimitApplies,
  leveredView,
  limitInYear,
  modelChecks,
  penalty,
  pickTier,
  scenario,
  scenarios,
  thresholds,
  tornado,
  type EconInputs,
  type PricingInputs,
} from "../src/lib/economics.ts";
import { usd, years } from "../src/lib/format.ts";
import { TIERS_DEFAULT } from "../src/data/tiers.ts";
import { PROGRAMS } from "../src/data/incentives.ts";

const COST = 2_500_000;
const close = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
// Math tests pin whole-building savings rather than the glass-based default.
const econ = (patch: Partial<EconInputs> = {}): EconInputs => ({
  ...DEFAULT_ECON,
  savingsBasis: "building",
  savingsLow: 15,
  savingsBase: 20,
  savingsHigh: 30,
  ...patch,
});
// Flat case: no escalation, degradation or penalty, owner captures everything.
const flat = (patch: Partial<EconInputs> = {}) =>
  econ({ energyEscalationPct: 0, savingsDegradationPct: 0, penaltyRate: 0, ownerEnergyCapturePct: 100, ...patch });
const pricing = (patch: Partial<PricingInputs> = {}): PricingInputs => ({
  tiers: TIERS_DEFAULT.map((t) => ({ ...t })),
  tierBasis: "sqft",
  useTierPricing: true,
  programs: Object.fromEntries(PROGRAMS.map((p) => [p.id, { ...p }])),
  ...patch,
});

describe("penalty and limits", () => {
  test("penalty is excess emissions times rate, never negative", () => {
    assert.equal(penalty(4000, 3400, 268), 600 * 268);
    assert.equal(penalty(3000, 3400, 268), 0);
  });

  test("stricter limit applies from its start year only", () => {
    const i = econ();
    assert.equal(limitInYear(i, 3), i.emissionsLimit);
    assert.equal(limitInYear(i, 4), i.emissionsLimitLater);
    assert.equal(limitInYear(econ({ laterLimitYear: 0 }), 10), i.emissionsLimit);
  });

  test("laterLimitApplies respects the analysis period", () => {
    assert.equal(laterLimitApplies(econ()), true);
    assert.equal(laterLimitApplies(econ({ laterLimitYear: 0 })), false);
    assert.equal(laterLimitApplies(econ({ laterLimitYear: 30, analysisYears: 25 })), false);
  });

  test("default case: no relief under current limit, $214,400 under stricter", () => {
    const r = scenario(econ(), 20, COST);
    assert.equal(r.penaltyAvoided, 0);
    // (4000 − 2265)·268 − (3200 − 2265)·268 = 800·268
    close(r.laterPenaltyAvoided, 214_400);
    // Year 4 includes three years of 0.5% savings degradation.
    const s4 = 0.2 * Math.pow(0.995, 3);
    close(r.years[3].penaltyAvoided, (4000 - 2265) * 268 - (4000 * (1 - s4) - 2265) * 268);
    assert.equal(r.years[2].penaltyAvoided, 0);
  });
});

describe("scenario arithmetic", () => {
  test("year-one energy savings = spend × savings %", () => {
    close(scenario(econ(), 20, COST).energySavings, 480_000);
  });

  test("owner share + remainder = whole-building savings at any capture", () => {
    for (const c of [0, 25, 50, 100]) {
      const r = scenario(econ({ ownerEnergyCapturePct: c }), 20, COST);
      for (const y of r.years) {
        close(y.ownerEnergySavings, y.energySavings * (c / 100));
        close(y.wholeBenefit, y.energySavings + y.penaltyAvoided);
        assert.ok(y.ownerBenefit <= y.wholeBenefit + 1e-6);
      }
    }
  });

  test("at 100% capture owner metrics equal whole-building metrics", () => {
    const r = scenario(econ({ ownerEnergyCapturePct: 100 }), 20, COST);
    close(r.npv, r.wholeBuildingNpv);
    close(r.paybackYears, r.wholeBuildingPaybackYears);
  });

  test("flat case payback = cost ÷ annual savings", () => {
    const r = scenario(flat(), 20, COST);
    close(r.paybackYears, COST / 480_000);
  });

  test("payback matches the year cumulative cash flow turns positive", () => {
    const r = scenario(econ({ ownerEnergyCapturePct: 60 }), 20, COST);
    const firstPositive = r.years.find((y) => y.ownerCumulative >= 0)!;
    assert.equal(Math.ceil(r.paybackYears), firstPositive.year);
  });

  test("no payback within horizon is Infinity", () => {
    assert.equal(scenario(econ({ ownerEnergyCapturePct: 0, penaltyRate: 0 }), 20, COST).paybackYears, Infinity);
  });

  test("NPV at 0% discount = lifetime benefit − cost", () => {
    const r = scenario(econ({ discountRatePct: 0, ownerEnergyCapturePct: 70 }), 20, COST);
    close(r.npv, r.lifetimeOwnerBenefit - COST);
  });

  test("flat-case NPV matches annuity formula", () => {
    const r = scenario(flat({ discountRatePct: 7, analysisYears: 25 }), 20, COST);
    const annuity = (1 - Math.pow(1.07, -25)) / 0.07;
    close(r.npv, 480_000 * annuity - COST);
  });

  test("NPV + first cost is independent of first cost", () => {
    const a = scenario(econ({ ownerEnergyCapturePct: 50 }), 20, 1_000_000);
    const b = scenario(econ({ ownerEnergyCapturePct: 50 }), 20, 3_000_000);
    close(a.npv + 1_000_000, b.npv + 3_000_000);
  });

  test("IRR makes NPV zero", () => {
    const i = econ({ ownerEnergyCapturePct: 100 });
    const r = scenario(i, 20, COST);
    assert.ok(isFinite(r.irr));
    close(scenario({ ...i, discountRatePct: r.irr }, 20, COST).npv, 0, 1e-4);
  });

  test("IRR is NaN when the project never earns back its cost", () => {
    assert.ok(Number.isNaN(scenario(econ({ ownerEnergyCapturePct: 0, penaltyRate: 0 }), 20, COST).irr));
  });

  test("SIR = PV benefits ÷ first cost", () => {
    const r = scenario(econ({ ownerEnergyCapturePct: 100 }), 20, COST);
    close(r.sir, (r.npv + COST) / COST);
  });

  test("escalation and degradation compound from year 2", () => {
    const r = scenario(econ({ energyEscalationPct: 3, savingsDegradationPct: 1, penaltyRate: 0 }), 20, COST);
    close(r.years[0].energySavings, 480_000);
    close(r.years[1].energySavings, 2_400_000 * 0.2 * 0.99 * 1.03);
  });

  test("windows due: replacement credited, negative first cost pays back immediately", () => {
    const r = scenario(econ({ windowsDueForReplacement: true }), 20, COST);
    close(r.incrementalCost, COST - 60_000 * 170);
    assert.equal(r.paybackYears, 0);
    assert.equal(r.sir, Infinity);
  });

  test("monotonic: more savings, more capture, lower cost, lower discount → higher NPV", () => {
    const i = econ({ ownerEnergyCapturePct: 50 });
    const npv = (x: EconInputs, s = 20, c = COST) => scenario(x, s, c).npv;
    assert.ok(npv(i, 25) > npv(i, 20));
    assert.ok(npv({ ...i, ownerEnergyCapturePct: 60 }) > npv(i));
    assert.ok(npv(i, 20, COST * 0.9) > npv(i));
    assert.ok(npv({ ...i, discountRatePct: 5 }) > npv(i));
  });

  test("scenarios: half case is half the base savings %", () => {
    const s = scenarios(econ(), COST);
    assert.equal(s.half.savingsPct, 10);
    assert.equal(s.low.savingsPct, 15);
    assert.equal(s.high.savingsPct, 30);
  });
});

describe("thresholds and tornado", () => {
  const i = econ({ ownerEnergyCapturePct: 50 });

  test("NPV is zero at each break-even point", () => {
    const t = thresholds(i, COST);
    close(scenario(i, 20, t.maxNetCost).npv, 0, 1e-6);
    close(scenario(i, t.minSavingsPct, COST).npv, 0, 1e-3);
    close(scenario({ ...i, ownerEnergyCapturePct: t.minCapturePct }, 20, COST).npv, 0, 1e-3);
  });

  test("unreachable thresholds are NaN", () => {
    const t = thresholds(econ({ energySpend: 10_000, penaltyRate: 0 }), COST);
    assert.ok(Number.isNaN(t.minSavingsPct));
    assert.ok(Number.isNaN(t.minCapturePct));
  });

  test("tornado rows are sorted by swing and include the base savings case", () => {
    const rows = tornado(i, COST);
    assert.equal(rows.length, 7);
    const swings = rows.map((r) => Math.abs(r.highNpv - r.lowNpv));
    assert.deepEqual(swings, [...swings].sort((a, b) => b - a));
    const sav = rows.find((r) => r.label === "Energy savings")!;
    close(sav.lowNpv, scenario(i, i.savingsLow, COST).npv);
  });
});

describe("financing", () => {
  test("annual payment: zero rate and standard amortization", () => {
    close(annualPayment(100_000, 0, 10), 10_000);
    close(annualPayment(100_000, 5, 10), 12_950.4575, 1e-6);
    assert.equal(annualPayment(0, 5, 10), 0);
  });

  test("financing off: levered = unlevered", () => {
    const r = scenario(econ({ ownerEnergyCapturePct: 80 }), 20, COST);
    const lev = leveredView(r, { on: false, pctFinanced: 100, rate: 7, termYears: 20 }, 7);
    close(lev.npv, r.npv);
    assert.equal(lev.payment, 0);
  });

  test("100% financed at the discount rate over the horizon leaves NPV unchanged", () => {
    const i = econ({ ownerEnergyCapturePct: 80, discountRatePct: 7, analysisYears: 20 });
    const r = scenario(i, 20, COST);
    const lev = leveredView(r, { on: true, pctFinanced: 100, rate: 7, termYears: 20 }, 7);
    close(lev.npv, r.npv, 1e-6);
    close(lev.year0, 0);
  });

  test("payments stop after the loan term", () => {
    const r = scenario(econ({ ownerEnergyCapturePct: 100 }), 20, COST);
    const lev = leveredView(r, { on: true, pctFinanced: 100, rate: 7, termYears: 10 }, 7);
    close(lev.flows[9], r.years[9].ownerBenefit - lev.payment);
    close(lev.flows[10], r.years[10].ownerBenefit);
  });

  test("replacement credit reduces cash upfront", () => {
    const r = scenario(econ({ windowsDueForReplacement: true }), 20, COST);
    const lev = leveredView(r, { on: true, pctFinanced: 50, rate: 7, termYears: 20 }, 7);
    close(lev.year0, COST * 0.5 - 60_000 * 170);
  });
});

describe("owner / operator split", () => {
  test("no operator share: owner cost and whole-building cost match the net cost", () => {
    const r = scenario(econ({ ownerEnergyCapturePct: 40 }), 20, COST);
    assert.equal(r.operatorCost, 0);
    close(r.incrementalCost, COST);
    close(r.totalIncrementalCost, COST);
  });

  test("operator NPV = PV of its savings share less its cost share", () => {
    const i = flat({ ownerEnergyCapturePct: 30, operatorCostSharePct: 25, discountRatePct: 0, analysisYears: 10 });
    const r = scenario(i, 20, COST);
    close(r.operatorCost, COST * 0.25);
    close(r.incrementalCost, COST * 0.75);
    close(r.operatorNpv, 10 * DEFAULT_ECON.energySpend * 0.2 * 0.7 - COST * 0.25);
    close(r.npv + r.operatorNpv, r.wholeBuildingNpv);
  });

  test("pvEnergySavings is the discounted sum of whole-building energy savings", () => {
    const r = scenario(econ(), 20, COST);
    const pv = r.years.reduce((a, y) => a + y.energySavings / Math.pow(1.07, y.year), 0);
    close(r.pvEnergySavings, pv);
  });

  test("owner break-even cost holds with an operator share", () => {
    const i = econ({ ownerEnergyCapturePct: 50, operatorCostSharePct: 30 });
    const th = thresholds(i, COST);
    close(scenario(i, i.savingsBase, th.maxNetCost).npv, 0, 1e-6);
    assert.equal(thresholds({ ...i, operatorCostSharePct: 100 }, COST).maxNetCost, Infinity);
  });

  test("financing covers the owner's share only", () => {
    const r = scenario(econ({ ownerEnergyCapturePct: 50, operatorCostSharePct: 40 }), 20, COST);
    const lev = leveredView(r, { on: true, pctFinanced: 100, rate: 7, termYears: 20 }, 7);
    close(lev.financed, COST * 0.6);
    close(lev.year0, 0);
  });

  test("warns when the operator funds cost but loses money", () => {
    const i = econ({ ownerEnergyCapturePct: 100, operatorCostSharePct: 50 });
    const checks = modelChecks(i, scenario(i, 20, COST), 0, COST);
    assert.ok(checks.some((c) => c.text.includes("operator")));
  });
});

describe("deal cost", () => {
  test("tier picked by glass area; last tier is open-ended", () => {
    assert.equal(pickTier(TIERS_DEFAULT, "sqft", 5_000).id, "pilot");
    assert.equal(pickTier(TIERS_DEFAULT, "sqft", 5_001).id, "facade");
    assert.equal(pickTier(TIERS_DEFAULT, "sqft", 10_000_000).id, TIERS_DEFAULT[TIERS_DEFAULT.length - 1].id);
  });

  test("gross = area × tier price + mobilization; incentives off by default", () => {
    const d = dealCost(econ(), pricing());
    const tier = TIERS_DEFAULT.find((t) => t.id === "building")!;
    assert.equal(d.grossCost, 60_000 * tier.pricePerSqft + tier.mobilization);
    assert.equal(d.incentiveTotal, 0);
    assert.equal(d.netCost, d.grossCost);
  });

  test("program caps apply and net cost never goes negative", () => {
    const p = pricing();
    p.programs["utility-custom"] = { ...p.programs["utility-custom"], on: true }; // $4/ft² capped at $250k
    assert.equal(dealCost(econ(), p).incentiveTotal, 240_000);
    assert.equal(dealCost(econ({ glassSqft: 100_000 }), p).incentiveTotal, 250_000);
    assert.equal(dealCost(econ({ incentives: 1e9 }), p).netCost, 0);
  });

  test("custom price ignores tier mobilization", () => {
    const d = dealCost(econ({ productCostPerSqft: 55 }), pricing({ useTierPricing: false }));
    assert.equal(d.grossCost, 60_000 * 55);
  });
});

describe("model checks", () => {
  const texts = (i: EconInputs) => modelChecks(i, scenario(i, i.savingsBase, COST), 0, COST);

  test("warns when owner gets nothing", () => {
    const c = texts(econ({ ownerEnergyCapturePct: 0, emissionsLimitLater: 5000, emissionsLimit: 5000 }));
    assert.ok(c.some((x) => x.level === "warn" && x.text.includes("no cash benefit")));
  });

  test("stricter limit outside horizon does not count as penalty exposure", () => {
    const c = texts(econ({ ownerEnergyCapturePct: 0, emissionsLimit: 5000, laterLimitYear: 40 }));
    assert.ok(c.some((x) => x.text.includes("no cash benefit")));
  });

  test("flags out-of-order scenarios and implausible savings per ft²", () => {
    assert.ok(texts(econ({ savingsLow: 25 })).some((x) => x.text.includes("out of order")));
    assert.ok(texts(econ({ glassSqft: 10_000 })).some((x) => x.text.includes("per glass ft²")));
  });
});

describe("formatting", () => {
  test("usd picks the unit after rounding", () => {
    assert.equal(usd(999), "$999");
    assert.equal(usd(999.6), "$1k");
    assert.equal(usd(999_600), "$1.00M");
    assert.equal(usd(2_500_000), "$2.50M");
    assert.equal(usd(999_996_000), "$1.00B");
    assert.equal(usd(15_230_600_000), "$15.23B");
    assert.equal(usd(-1_500), "-$2k");
    assert.equal(usd(-0.3), "$0");
    assert.equal(usd(Infinity), "—");
  });

  test("years", () => {
    assert.equal(years(4.44), "4.4 yrs");
    assert.equal(years(Infinity), "never");
  });
});

describe("randomized invariants", () => {
  // Deterministic LCG so failures reproduce.
  let seed = 42;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
  const between = (a: number, b: number) => a + rand() * (b - a);

  test("500 random cases: finite outputs, owner ≤ whole, cumulative ties out", () => {
    for (let k = 0; k < 500; k++) {
      const i = econ({
        glassSqft: Math.round(between(0, 200_000)),
        energySpend: between(0, 10_000_000),
        emissions: between(0, 10_000),
        emissionsLimit: between(0, 10_000),
        emissionsLimitLater: between(0, 10_000),
        laterLimitYear: Math.round(between(0, 40)),
        penaltyRate: between(0, 500),
        ownerEnergyCapturePct: between(0, 100),
        analysisYears: Math.round(between(1, 40)),
        energyEscalationPct: between(-2, 8),
        savingsDegradationPct: between(0, 5),
        discountRatePct: between(0, 15),
        windowsDueForReplacement: rand() < 0.3,
        operatorCostSharePct: rand() < 0.5 ? 0 : between(0, 100),
      });
      const s = between(0, 60);
      const cost = between(0, 10_000_000);
      const r = scenario(i, s, cost);
      for (const v of [r.npv, r.wholeBuildingNpv, r.operatorNpv, r.pvEnergySavings, r.ownerBenefit, r.annualBenefit, r.lifetimeOwnerBenefit, r.incrementalCost])
        assert.ok(Number.isFinite(v), `non-finite output for case ${k}`);
      assert.ok(r.paybackYears >= 0 && r.paybackYears <= i.analysisYears + 1e-9 || r.paybackYears === Infinity);
      close(r.npv + r.operatorNpv, r.wholeBuildingNpv, 1e-6);
      if (i.operatorCostSharePct === 0) assert.ok(r.npv <= r.wholeBuildingNpv + 1e-6);
      assert.equal(r.years.length, i.analysisYears);
      const last = r.years[r.years.length - 1];
      close(last.ownerCumulative, r.lifetimeOwnerBenefit - r.incrementalCost, 1e-6);
      close(last.ownerDiscountedCumulative, r.npv, 1e-6);
      for (const y of r.years) assert.ok(y.penaltyAvoided >= -1e-9);
    }
  });
});

describe("confidence intervals", () => {
  test("seeded draws are repeatable", () => {
    const i = econ({ ownerEnergyCapturePct: 50 });
    assert.deepEqual(monteCarlo(i, COST, 200, 7), monteCarlo(i, COST, 200, 7));
  });

  test("no spread collapses every draw onto the base case", () => {
    const i = econ({ savingsLow: 20, savingsBase: 20, savingsHigh: 20, costUncertaintyPct: 0, escalationSpreadPct: 0, ownerEnergyCapturePct: 50 });
    const base = scenario(i, 20, COST);
    for (const d of monteCarlo(i, COST, 50)) close(d.npv, base.npv);
  });

  test("simulated savings P10/P50/P90 match the low/base/high inputs", () => {
    const i = econ({ savingsLow: 12, savingsBase: 20, savingsHigh: 32 });
    const iv = intervals(monteCarlo(i, COST, 20_000, 3), 80).savingsPct;
    assert.ok(Math.abs(iv.lo - 12) < 0.5, `P10 ${iv.lo}`);
    assert.ok(Math.abs(iv.mid - 20) < 0.5, `P50 ${iv.mid}`);
    assert.ok(Math.abs(iv.hi - 32) < 0.5, `P90 ${iv.hi}`);
  });

  test("wider confidence gives a wider NPV range", () => {
    const draws = monteCarlo(econ({ ownerEnergyCapturePct: 50 }), COST, 2000);
    const a = intervals(draws, 80).npv;
    const b = intervals(draws, 95).npv;
    assert.ok(b.lo <= a.lo && b.hi >= a.hi);
  });

  test("percentile interpolates and keeps Infinity", () => {
    close(percentile([0, 10], 0.25), 2.5);
    assert.equal(percentile([1, Infinity], 1), Infinity);
  });
});

describe("savings sized from the glass", () => {
  test("$ per ft² of glass becomes a share of the energy bill", () => {
    assert.equal(savingsPctFromGlass(3.5, 60_000, 2_400_000), 8.8);
    assert.equal(savingsPctFromGlass(3.5, 60_000, 0), 0);
    assert.equal(savingsPctFromGlass(1_000, 60_000, 1_000), 100);
    close(savingsPerGlassSqft(20, 60_000, 2_400_000), 8);
  });

  test("the default model is glass-based, and its % fields follow the glass and the bill", () => {
    assert.equal(DEFAULT_ECON.savingsBasis, "glass");
    assert.deepEqual([DEFAULT_ECON.savingsLow, DEFAULT_ECON.savingsBase, DEFAULT_ECON.savingsHigh], [5, 8.8, 13.8]);
    assert.equal(applySavingsBasis({ ...DEFAULT_ECON, glassSqft: 120_000 }).savingsBase, 17.5);
    assert.equal(applySavingsBasis(DEFAULT_ECON), DEFAULT_ECON);
    const typed: EconInputs = { ...DEFAULT_ECON, savingsBasis: "building", savingsBase: 30 };
    assert.equal(applySavingsBasis(typed), typed);
  });

  test("older saves keep their own % unless they still hold the old defaults", () => {
    assert.equal(savedSavingsBasis({ savingsLow: 15, savingsBase: 20, savingsHigh: 30 }), "glass");
    assert.equal(savedSavingsBasis({}), "glass");
    assert.equal(savedSavingsBasis({ savingsLow: 10, savingsBase: 25, savingsHigh: 30 }), "building");
    assert.equal(savedSavingsBasis({ savingsBasis: "building", savingsLow: 15, savingsBase: 20, savingsHigh: 30 }), "building");
  });
});
