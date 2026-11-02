// Aggregate every NYC LL84 filing by use type for market sizing (TAM/SAM).
// Source: NYC Open Data, LL84 benchmarking (5zyy-y8am).
// Usage: node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fetch-market.mjs [reportYear]
import { writeFileSync } from "node:fs";
import { LL97_FACTORS, LL97_LIMITS } from "../src/lib/ll97.ts";

const DATASET = "https://data.cityofnewyork.us/resource/5zyy-y8am.json";
const YEAR = process.argv[2] ?? "2024";
const TYPES = Object.keys(LL97_LIMITS);

const COLUMNS = {
  property_id: "id",
  nyc_borough_block_and_lot: "bbl",
  property_gfa_self_reported: "gfa",
  year_built: "yearBuilt",
  electricity_use_grid_purchase_1: "electricityKwh",
  natural_gas_use_kbtu: "gasKbtu",
  district_steam_use_kbtu: "steamKbtu",
  fuel_oil_2_use_kbtu: "oil2Kbtu",
  fuel_oil_4_use_kbtu: "oil4Kbtu",
  fuel_oil_5_6_use_kbtu: "oil56Kbtu",
};

const num = (v) => {
  const n = Number(v);
  return v != null && v !== "Not Available" && Number.isFinite(n) ? n : 0;
};

const byType = {};
for (const type of TYPES) {
  const params = new URLSearchParams({
    $select: Object.keys(COLUMNS).join(","),
    $where: `report_year='${YEAR}' AND largest_property_use_type='${type.replace(/'/g, "''")}'`,
    $limit: "50000",
  });
  const res = await fetch(`${DATASET}?${params}`);
  if (!res.ok) throw new Error(`${type}: HTTP ${res.status}`);
  const seen = new Set();
  const agg = { buildings: 0, gfa: 0, pre1985Buildings: 0, pre1985Gfa: 0, pre1985Over2030Buildings: 0, pre1985Over2030Gfa: 0, over2030Buildings: 0, over2030Gfa: 0 };
  for (const r of await res.json()) {
    // Skip duplicates and multi-lot campus rollups that double-count members.
    if (seen.has(r.property_id) || !/^\d{10}$/.test(r.nyc_borough_block_and_lot ?? "")) continue;
    seen.add(r.property_id);
    const gfa = num(r.property_gfa_self_reported);
    if (gfa <= 0) continue;
    const year = num(r.year_built);
    const emissions = Object.entries(COLUMNS)
      .filter(([, k]) => k in LL97_FACTORS)
      .reduce((a, [src, k]) => a + num(r[src]) * LL97_FACTORS[k], 0);
    const over = emissions > gfa * LL97_LIMITS[type].y2030;
    const old = year > 1800 && year <= 1985;
    agg.buildings += 1;
    agg.gfa += gfa;
    if (over) {
      agg.over2030Buildings += 1;
      agg.over2030Gfa += gfa;
    }
    if (old) {
      agg.pre1985Buildings += 1;
      agg.pre1985Gfa += gfa;
      if (over) {
        agg.pre1985Over2030Buildings += 1;
        agg.pre1985Over2030Gfa += gfa;
      }
    }
  }
  for (const k of Object.keys(agg)) agg[k] = Math.round(agg[k]);
  byType[type] = agg;
  console.log(`${type}: ${agg.buildings} buildings, ${(agg.gfa / 1e6).toFixed(1)}M ft²`);
}

writeFileSync(
  new URL("../src/data/nyc-market.json", import.meta.url),
  JSON.stringify({ source: "NYC Open Data · LL84 benchmarking (5zyy-y8am)", reportYear: Number(YEAR), fetched: new Date().toISOString().slice(0, 10), byType }, null, 2),
);
console.log("wrote src/data/nyc-market.json");
