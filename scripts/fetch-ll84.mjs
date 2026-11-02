// Snapshot a sample of NYC LL84 benchmarking data for the target-account list.
// Source: NYC Open Data, "NYC Building Energy and Water Data Disclosure for
// Local Law 84 (2022-Present)", dataset 5zyy-y8am.
// Usage: node scripts/fetch-ll84.mjs [reportYear]
import { writeFileSync } from "node:fs";
import { AFFLUENT_ZIPS } from "../src/data/affluent-zips.ts";

const DATASET = "https://data.cityofnewyork.us/resource/5zyy-y8am.json";
const YEAR = process.argv[2] ?? "2024";

// Largest use type → buildings kept (largest LL97 2030 exposure first). Every
// qualifying building of the ICP's types is kept; multifamily and K-12 rank low
// on the ICP and run to thousands of filings, so only their largest exposures are.
const QUOTA = {
  Office: Infinity,
  "Multifamily Housing": 400,
  Hotel: Infinity,
  "Hospital (General Medical & Surgical)": Infinity,
  "College/University": Infinity,
  "K-12 School": 150,
  // Premium venues serving wealthy clientele.
  Museum: Infinity,
  "Performing Arts": Infinity,
  "Other - Entertainment/Public Assembly": Infinity,
  Restaurant: Infinity,
  "Other - Restaurant/Bar": Infinity,
  "Retail Store": Infinity,
  "Fitness Center/Health Club/Gym": Infinity,
};
const MIN_GFA = 100_000;
// Venues are smaller; LL84 covers buildings from 25k ft².
const VENUE_MIN_GFA = 25_000;
const VENUES = new Set(["Museum", "Performing Arts", "Other - Entertainment/Public Assembly", "Restaurant", "Other - Restaurant/Bar", "Retail Store", "Fitness Center/Health Club/Gym"]);
// Filings do not say "luxury", so these uses are kept only in affluent ZIPs.
const AFFLUENT_ONLY = new Set(["Restaurant", "Other - Restaurant/Bar", "Retail Store", "Fitness Center/Health Club/Gym"]);
const MAX_YEAR_BUILT = 1985;

const COLUMNS = {
  property_id: "id",
  property_name: "name",
  address_1: "address",
  borough: "borough",
  postal_code: "zip",
  nyc_borough_block_and_lot: "bbl",
  largest_property_use_type: "type",
  year_built: "yearBuilt",
  property_gfa_self_reported: "gfa",
  energy_star_score: "energyStar",
  site_eui_kbtu_ft: "siteEui",
  electricity_use_grid_purchase_1: "electricityKwh",
  natural_gas_use_kbtu: "gasKbtu",
  district_steam_use_kbtu: "steamKbtu",
  fuel_oil_2_use_kbtu: "oil2Kbtu",
  fuel_oil_4_use_kbtu: "oil4Kbtu",
  fuel_oil_5_6_use_kbtu: "oil56Kbtu",
  // The filing's geocode; replaced below by the MapPLUTO lot centroid when the lot matches.
  latitude: "lat",
  longitude: "lng",
};
const TEXT = new Set(["id", "name", "address", "borough", "zip", "bbl", "type"]);

// Same factors and limits the app uses (src/lib/ll97.ts), only to pick the sample.
const KG = { electricityKwh: 0.000288962, gasKbtu: 0.00005311, steamKbtu: 0.00004493, oil2Kbtu: 0.00007421, oil4Kbtu: 0.00007529, oil56Kbtu: 0.00007529 };
const LIMIT_2030 = { Office: 0.00453, "Multifamily Housing": 0.00407, Hotel: 0.00526, "Hospital (General Medical & Surgical)": 0.01193, "College/University": 0.00453, "K-12 School": 0.00344, Museum: 0.0042, "Performing Arts": 0.0042, "Other - Entertainment/Public Assembly": 0.0042, Restaurant: 0.0042, "Other - Restaurant/Bar": 0.0042, "Retail Store": 0.00403, "Fitness Center/Health Club/Gym": 0.0042 };

async function fetchType(type) {
  const params = new URLSearchParams({
    $select: Object.keys(COLUMNS).join(","),
    $where: `report_year='${YEAR}' AND largest_property_use_type='${type.replace(/'/g, "''")}'`,
    $limit: "50000",
  });
  const res = await fetch(`${DATASET}?${params}`);
  if (!res.ok) throw new Error(`${type}: HTTP ${res.status}`);
  return res.json();
}

function clean(row) {
  const out = {};
  for (const [src, key] of Object.entries(COLUMNS)) {
    const v = row[src];
    if (TEXT.has(key)) out[key] = v && v !== "Not Available" ? v.trim().replace(/&amp;/g, "&") : "";
    else {
      const n = Number(v);
      out[key] = v != null && v !== "Not Available" && Number.isFinite(n) ? n : 0;
    }
  }
  return out;
}

const emissions = (b) => Object.entries(KG).reduce((a, [k, f]) => a + b[k] * f, 0);

const buildings = [];
for (const [type, quota] of Object.entries(QUOTA)) {
  const seen = new Set();
  const rows = (await fetchType(type))
    .map(clean)
    // Multi-lot campus rollups double-count their member buildings, so skip them.
    .filter((b) => b.gfa >= (VENUES.has(type) ? VENUE_MIN_GFA : MIN_GFA) && (!AFFLUENT_ONLY.has(type) || AFFLUENT_ZIPS.has(b.zip)) && b.yearBuilt > 1800 && b.yearBuilt <= MAX_YEAR_BUILT && /^\d{10}$/.test(b.bbl) && !seen.has(b.id) && seen.add(b.id))
    .map((b) => ({ b, excess: emissions(b) - b.gfa * LIMIT_2030[type] }))
    .sort((x, y) => y.excess - x.excess)
    .slice(0, quota)
    .map((x) => x.b);
  console.log(`${type}: ${rows.length}`);
  buildings.push(...rows);
}

// Owner of record, floors, last major alteration and lot centroid from MapPLUTO (64uk-42ks).
const PLUTO = "https://data.cityofnewyork.us/resource/64uk-42ks.json";
const pluto = new Map();
for (let i = 0; i < buildings.length; i += 50) {
  const bbls = [...new Set(buildings.slice(i, i + 50).map((b) => b.bbl))];
  const params = new URLSearchParams({ $select: "bbl,ownername,numfloors,yearalter1,yearalter2,latitude,longitude", $where: `bbl in(${bbls.join(",")})` });
  const res = await fetch(`${PLUTO}?${params}`);
  if (!res.ok) throw new Error(`PLUTO: HTTP ${res.status}`);
  for (const r of await res.json()) pluto.set(String(Math.round(Number(r.bbl))), r);
}
for (const b of buildings) {
  const r = pluto.get(b.bbl);
  b.owner = r?.ownername?.trim() ?? "";
  b.floors = Math.round(Number(r?.numfloors) || 0);
  b.lastAltered = Math.max(Number(r?.yearalter1) || 0, Number(r?.yearalter2) || 0);
  if (Number(r?.latitude) && Number(r?.longitude)) {
    b.lat = Number(r.latitude);
    b.lng = Number(r.longitude);
  }
  b.lat = Math.round(b.lat * 1e5) / 1e5;
  b.lng = Math.round(b.lng * 1e5) / 1e5;
}
console.log(`owners found: ${buildings.filter((b) => b.owner).length}`);

// Landmark / historic district from MapPLUTO.
for (let i = 0; i < buildings.length; i += 50) {
  const bbls = [...new Set(buildings.slice(i, i + 50).map((b) => b.bbl))];
  const params = new URLSearchParams({ $select: "bbl,landmark,histdist", $where: `bbl in(${bbls.join(",")})` });
  const res = await fetch(`${PLUTO}?${params}`);
  if (!res.ok) throw new Error(`PLUTO landmark: HTTP ${res.status}`);
  for (const r of await res.json()) {
    const b = buildings.filter((x) => x.bbl === String(Math.round(Number(r.bbl))));
    for (const x of b) x.landmark = [r.landmark, r.histdist].filter(Boolean).join(" · ");
  }
}
for (const b of buildings) b.landmark ??= "";

// Latest LL11 façade inspection (FISP) per lot: status, wall type, the
// façade inspector's firm and the owner's managing agent.
const FISP = "https://data.cityofnewyork.us/resource/xubg-57si.json";
const BORO = ["", "Manhattan", "Bronx", "Brooklyn", "Queens", "Staten Island"];
const lotKey = (boro, block, lot) => `${boro}|${Number(block)}|${Number(lot)}`;
const fisp = new Map();
for (let i = 0; i < buildings.length; i += 25) {
  const lots = buildings.slice(i, i + 25).map((b) => ({ boro: BORO[Number(b.bbl[0])], block: String(Number(b.bbl.slice(1, 6))), lot: String(Number(b.bbl.slice(6))) }));
  const where = lots.map((l) => `(borough='${l.boro}' AND block='${l.block}' AND lot='${l.lot}')`).join(" OR ");
  const params = new URLSearchParams({
    $select: "borough,block,lot,cycle,filing_date,current_status,exterior_wall_type_s_,exterior_wall_material_s_,qewi_bus_name,owner_bus_name",
    $where: where,
    $limit: "5000",
  });
  const res = await fetch(`${FISP}?${params}`);
  if (!res.ok) throw new Error(`FISP: HTTP ${res.status}`);
  for (const r of await res.json()) {
    const key = lotKey(r.borough, r.block, r.lot);
    const prev = fisp.get(key);
    const rank = (x) => `${String(x.cycle ?? "").padStart(2, "0")}${x.filing_date ?? ""}`;
    if (!prev) fisp.set(key, { latest: r, wall: r });
    else {
      if (rank(r) > rank(prev.latest)) prev.latest = r;
      // Auto-generated filings carry no wall details; keep the newest that does.
      if (r.exterior_wall_type_s_ && (!prev.wall.exterior_wall_type_s_ || rank(r) > rank(prev.wall))) prev.wall = r;
    }
  }
}
for (const b of buildings) {
  const f = fisp.get(lotKey(BORO[Number(b.bbl[0])], b.bbl.slice(1, 6), b.bbl.slice(6)));
  b.facadeStatus = f?.latest.current_status ?? "";
  b.facadeWall = [f?.wall.exterior_wall_type_s_, f?.wall.exterior_wall_material_s_].filter(Boolean).join(" · ");
  const decode = (x) => (x ?? "").trim().replace(/&amp;/g, "&");
  b.facadeConsultant = decode(f?.wall.qewi_bus_name);
  b.managingAgent = decode(f?.latest.owner_bus_name ?? f?.wall.owner_bus_name);
}
console.log(`façade filings found: ${buildings.filter((b) => b.facadeStatus).length}`);

writeFileSync(
  new URL("../src/data/nyc-ll84-sample.json", import.meta.url),
  JSON.stringify({ source: "NYC Open Data · LL84 benchmarking (5zyy-y8am)", reportYear: Number(YEAR), fetched: new Date().toISOString().slice(0, 10), buildings }, null, 0),
);
console.log(`wrote ${buildings.length} buildings`);
