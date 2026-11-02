import history from "@/data/nyc-savings-history.json";
import sample from "@/data/nyc-ll84-sample.json";
import { DEFAULT_ECON, savingsPctFromGlass } from "@/lib/economics";
import { ENERGY_PRICES, buildingView, type Ll84Building } from "@/lib/ll97";
import { calculateSeasonalSavings, type MonthlyUsageRecord, type SeasonalPrices } from "@/lib/seasonal-savings";

const buildings = sample.buildings as Ll84Building[];
const snapshot = history as {
  fetched: string;
  usage: { records: MonthlyUsageRecord[] };
  prices: SeasonalPrices;
};

export async function POST(request: Request) {
  let body: {
    propertyId?: string;
    savingsLowPct?: number;
    savingsBasePct?: number;
    savingsHighPct?: number;
    // With savingsBasis "glass", $ per ft² of glass a year replace the % fields.
    savingsBasis?: "glass" | "building";
    glassSavingsLow?: number;
    glassSavingsBase?: number;
    glassSavingsHigh?: number;
    confidencePct?: number;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const building = buildings.find((item) => item.id === body.propertyId);
  if (!building) return Response.json({ error: "Choose a building from the NYC prospects list." }, { status: 404 });
  if (!snapshot.usage.records.some((r) => r.propertyId === building.id)) {
    return Response.json({ error: "No monthly energy history for this building yet." }, { status: 404 });
  }
  const bounded = (value: number | undefined, fallback: number, max = 100) =>
    Number.isFinite(value) ? Math.min(max, Math.max(0, value as number)) : fallback;

  // Glass-based savings come to a different share of each building's bill.
  const view = buildingView(building);
  const fromGlass = (perGlass: number | undefined, fallback: number) =>
    savingsPctFromGlass(bounded(perGlass, fallback, 1_000), view.glassSqft, view.energySpend);
  const savingsPct =
    body.savingsBasis === "glass"
      ? {
          low: fromGlass(body.glassSavingsLow, DEFAULT_ECON.glassSavingsLow),
          base: fromGlass(body.glassSavingsBase, DEFAULT_ECON.glassSavingsBase),
          high: fromGlass(body.glassSavingsHigh, DEFAULT_ECON.glassSavingsHigh),
        }
      : { low: bounded(body.savingsLowPct, 15), base: bounded(body.savingsBasePct, 20), high: bounded(body.savingsHighPct, 30) };

  const result = calculateSeasonalSavings({
    building,
    propertyId: building.id,
    records: snapshot.usage.records,
    prices: snapshot.prices,
    savingsLowPct: savingsPct.low,
    savingsBasePct: savingsPct.base,
    savingsHighPct: savingsPct.high,
    confidencePct: Math.max(1, bounded(body.confidencePct, 80, 99)),
    steamPricePerMmbtu: 35,
    fuelOilPricePerMmbtu: ENERGY_PRICES.oilPerMmbtu,
  });

  return Response.json({ building, result, fetched: snapshot.fetched, savingsPct });
}
