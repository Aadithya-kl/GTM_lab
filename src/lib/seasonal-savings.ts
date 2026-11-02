import type { Ll84Building } from "@/lib/ll97";

export type MonthlyUsageRecord = {
  propertyId: string;
  year: number;
  month: number;
  electricityKbtU: number | null;
  naturalGasKbtU: number | null;
  districtSteamKbtU: number | null;
  fuelOil1KbtU: number | null;
  fuelOil2KbtU: number | null;
  fuelOil4KbtU: number | null;
  fuelOil56KbtU: number | null;
};

export type MonthlyPrices = {
  years: number[];
  byYear: Record<number, (number | null)[]>;
};

export type SeasonalPrices = {
  electricity: MonthlyPrices;
  naturalGas: MonthlyPrices;
};

export type Interval = { lower: number; median: number; upper: number };
export type SavingsCase = "low" | "base" | "high";

export type SeasonalMonth = {
  month: number;
  electricityKwh: number;
  naturalGasMmbtu: number;
  steamMmbtu: number;
  fuelOilMmbtu: number;
  baselineBill: Interval;
  savedEnergyMmbtu: number;
  savedBill: Record<SavingsCase, Interval>;
};

export type SeasonalSavings = {
  months: SeasonalMonth[];
  profileYears: number[];
  priceYears: number[];
  scenarioCount: number;
  dataQuality: "building-history" | "flat-profile-fallback";
  annualUsage: {
    electricityKwh: number;
    naturalGasMmbtu: number;
    steamMmbtu: number;
    fuelOilMmbtu: number;
  };
  annualBaselineBill: Interval;
  annualSavedEnergyMmbtu: number;
  annualSavedBill: Record<SavingsCase, Interval>;
};

const MONTH_COUNT = 12;
const MMBTU_PER_MCF = 1.037;
const MMBTU_PER_KWH = 0.003412142;
const quantile = (values: number[], p: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const position = Math.max(0, Math.min(1, p)) * (sorted.length - 1);
  const lo = Math.floor(position);
  const hi = Math.ceil(position);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (position - lo);
};

function interval(values: number[], confidencePct: number): Interval {
  const tail = (100 - confidencePct) / 200;
  return {
    lower: quantile(values, tail),
    median: quantile(values, 0.5),
    upper: quantile(values, 1 - tail),
  };
}

function annualFuelUse(building: Ll84Building) {
  return {
    electricityKwh: Math.max(0, building.electricityKwh),
    naturalGasMmbtu: Math.max(0, building.gasKbtu / 1000),
    steamMmbtu: Math.max(0, building.steamKbtu / 1000),
    fuelOilMmbtu: Math.max(0, (building.oil2Kbtu + building.oil4Kbtu + building.oil56Kbtu) / 1000),
  };
}

function monthProfiles(propertyRows: MonthlyUsageRecord[], annualUsage: SeasonalSavings["annualUsage"]) {
  const byYear = new Map<number, MonthlyUsageRecord[]>();
  for (const row of propertyRows) {
    const list = byYear.get(row.year) ?? [];
    list.push(row);
    byYear.set(row.year, list);
  }

  const fullYears = [...byYear.entries()]
    .filter(([, rows]) => new Set(rows.map((row) => row.month)).size === MONTH_COUNT)
    .sort(([a], [b]) => a - b);
  const carriers = [
    { key: "electricityKwh" as const, field: "electricityKbtU" as const },
    { key: "naturalGasMmbtu" as const, field: "naturalGasKbtU" as const },
    { key: "steamMmbtu" as const, field: "districtSteamKbtU" as const },
    { key: "fuelOilMmbtu" as const, field: null },
  ];

  const profiles = fullYears.map(([year, rows]) => {
    const months = Array.from({ length: MONTH_COUNT }, (_, month) => rows.find((row) => row.month === month)!);
    const shares: Record<keyof SeasonalSavings["annualUsage"], number[]> = {
      electricityKwh: Array(MONTH_COUNT).fill(0),
      naturalGasMmbtu: Array(MONTH_COUNT).fill(0),
      steamMmbtu: Array(MONTH_COUNT).fill(0),
      fuelOilMmbtu: Array(MONTH_COUNT).fill(0),
    };
    const fallback: (keyof SeasonalSavings["annualUsage"])[] = [];
    for (const carrier of carriers) {
      const values = months.map((row) => {
        if (carrier.field) return Math.max(0, row[carrier.field] ?? 0);
        return Math.max(0, (row.fuelOil2KbtU ?? 0) + (row.fuelOil4KbtU ?? 0) + (row.fuelOil56KbtU ?? 0));
      });
      const total = values.reduce((sum, value) => sum + value, 0);
      if (total > 0) shares[carrier.key] = values.map((value) => value / total);
      else if (annualUsage[carrier.key] > 0) {
        shares[carrier.key] = Array(MONTH_COUNT).fill(1 / MONTH_COUNT);
        fallback.push(carrier.key);
      }
    }
    return { year, shares, fallback };
  });

  if (profiles.length === 0) {
    const flat = Object.fromEntries(
      Object.keys(annualUsage).map((key) => [key, Array(MONTH_COUNT).fill(1 / MONTH_COUNT)]),
    ) as Record<keyof SeasonalSavings["annualUsage"], number[]>;
    return { profiles: [{ year: 0, shares: flat, fallback: Object.keys(flat) as (keyof SeasonalSavings["annualUsage"])[] }], dataQuality: "flat-profile-fallback" as const };
  }

  return {
    profiles,
    dataQuality: profiles.some((profile) => profile.fallback.length > 0) ? "flat-profile-fallback" as const : "building-history" as const,
  };
}

export function calculateSeasonalSavings(args: {
  building: Ll84Building;
  propertyId: string;
  records: MonthlyUsageRecord[];
  prices: SeasonalPrices;
  savingsLowPct: number;
  savingsBasePct: number;
  savingsHighPct: number;
  confidencePct: number;
  steamPricePerMmbtu: number;
  fuelOilPricePerMmbtu: number;
}): SeasonalSavings {
  const annualUsage = annualFuelUse(args.building);
  const propertyRows = args.records.filter((row) => row.propertyId === args.propertyId);
  const { profiles, dataQuality } = monthProfiles(propertyRows, annualUsage);
  const priceYears = args.prices.electricity.years.filter((year) => args.prices.naturalGas.byYear[year]);
  const cases = {
    low: Math.max(0, args.savingsLowPct) / 100,
    base: Math.max(0, args.savingsBasePct) / 100,
    high: Math.max(0, args.savingsHighPct) / 100,
  };
  const monthRows: SeasonalMonth[] = Array.from({ length: MONTH_COUNT }, (_, month) => ({
    month,
    electricityKwh: 0,
    naturalGasMmbtu: 0,
    steamMmbtu: 0,
    fuelOilMmbtu: 0,
    baselineBill: { lower: 0, median: 0, upper: 0 },
    savedEnergyMmbtu: 0,
    savedBill: {
      low: { lower: 0, median: 0, upper: 0 },
      base: { lower: 0, median: 0, upper: 0 },
      high: { lower: 0, median: 0, upper: 0 },
    },
  }));
  const annualBaselineScenarios: number[] = [];
  const annualSavedScenarios: Record<SavingsCase, number[]> = { low: [], base: [], high: [] };
  const monthlyBills: number[][] = Array.from({ length: MONTH_COUNT }, () => []);
  const monthlySavings: Record<SavingsCase, number[][]> = {
    low: Array.from({ length: MONTH_COUNT }, () => []),
    base: Array.from({ length: MONTH_COUNT }, () => []),
    high: Array.from({ length: MONTH_COUNT }, () => []),
  };

  for (const profile of profiles) {
    for (const priceYear of priceYears) {
      let annualBill = 0;
      const annualSavings: Record<SavingsCase, number> = { low: 0, base: 0, high: 0 };
      for (let month = 0; month < MONTH_COUNT; month++) {
        const electricityRate = args.prices.electricity.byYear[priceYear]?.[month];
        const gasRate = args.prices.naturalGas.byYear[priceYear]?.[month];
        if (electricityRate == null || gasRate == null) continue;
        const use = {
          electricityKwh: annualUsage.electricityKwh * profile.shares.electricityKwh[month],
          naturalGasMmbtu: annualUsage.naturalGasMmbtu * profile.shares.naturalGasMmbtu[month],
          steamMmbtu: annualUsage.steamMmbtu * profile.shares.steamMmbtu[month],
          fuelOilMmbtu: annualUsage.fuelOilMmbtu * profile.shares.fuelOilMmbtu[month],
        };
        const bill =
          use.electricityKwh * (electricityRate / 100) +
          use.naturalGasMmbtu * (gasRate / MMBTU_PER_MCF) +
          use.steamMmbtu * args.steamPricePerMmbtu +
          use.fuelOilMmbtu * args.fuelOilPricePerMmbtu;
        annualBill += bill;
        monthlyBills[month].push(bill);
        for (const key of Object.keys(cases) as SavingsCase[]) {
          const saved = bill * cases[key];
          annualSavings[key] += saved;
          monthlySavings[key][month].push(saved);
        }
        monthRows[month].electricityKwh += use.electricityKwh / (profiles.length * priceYears.length);
        monthRows[month].naturalGasMmbtu += use.naturalGasMmbtu / (profiles.length * priceYears.length);
        monthRows[month].steamMmbtu += use.steamMmbtu / (profiles.length * priceYears.length);
        monthRows[month].fuelOilMmbtu += use.fuelOilMmbtu / (profiles.length * priceYears.length);
      }
      annualBaselineScenarios.push(annualBill);
      for (const key of Object.keys(cases) as SavingsCase[]) annualSavedScenarios[key].push(annualSavings[key]);
    }
  }

  for (const month of monthRows) {
    month.baselineBill = interval(monthlyBills[month.month], args.confidencePct);
    month.savedBill = {
      low: interval(monthlySavings.low[month.month], args.confidencePct),
      base: interval(monthlySavings.base[month.month], args.confidencePct),
      high: interval(monthlySavings.high[month.month], args.confidencePct),
    };
    month.savedEnergyMmbtu =
      (month.electricityKwh * MMBTU_PER_KWH +
        month.naturalGasMmbtu + month.steamMmbtu + month.fuelOilMmbtu) * cases.base;
  }

  return {
    months: monthRows,
    profileYears: profiles.map((profile) => profile.year).filter((year) => year > 0),
    priceYears,
    scenarioCount: profiles.length * priceYears.length,
    dataQuality,
    annualUsage,
    annualBaselineBill: interval(annualBaselineScenarios, args.confidencePct),
    annualSavedEnergyMmbtu:
      (annualUsage.electricityKwh * MMBTU_PER_KWH +
        annualUsage.naturalGasMmbtu + annualUsage.steamMmbtu + annualUsage.fuelOilMmbtu) * cases.base,
    annualSavedBill: {
      low: interval(annualSavedScenarios.low, args.confidencePct),
      base: interval(annualSavedScenarios.base, args.confidencePct),
      high: interval(annualSavedScenarios.high, args.confidencePct),
    },
  };
}
