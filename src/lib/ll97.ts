import { campusOf } from "../data/campuses.ts";
import type { EconInputs } from "@/lib/economics";

export type Ll84Building = {
  id: string;
  name: string;
  address: string;
  borough: string;
  zip: string;
  bbl: string;
  type: string;
  yearBuilt: number;
  gfa: number;
  energyStar: number;
  siteEui: number;
  electricityKwh: number;
  gasKbtu: number;
  steamKbtu: number;
  oil2Kbtu: number;
  oil4Kbtu: number;
  oil56Kbtu: number;
  // Tax-lot centroid from MapPLUTO, else the LL84 filing's geocode; 0 when neither.
  lat: number;
  lng: number;
  // From MapPLUTO; empty or 0 when not matched.
  owner: string;
  floors: number;
  lastAltered: number;
  landmark: string;
  // Latest LL11 façade inspection (FISP); empty when no filing matched.
  facadeStatus: string;
  facadeWall: string;
  facadeConsultant: string;
  managingAgent: string;
};

type Fuel = "electricityKwh" | "gasKbtu" | "steamKbtu" | "oil2Kbtu" | "oil4Kbtu" | "oil56Kbtu";

// LL97 2024–2029 emissions coefficients, tCO₂e per kWh or kBtu (NYC Admin
// Code §28-320.3.1.1). The 2030 grid factor is set later by rule, so the
// 2030 view reuses these and likely overstates electricity emissions.
export const LL97_FACTORS: Record<Fuel, number> = {
  electricityKwh: 0.000288962,
  gasKbtu: 0.00005311,
  steamKbtu: 0.00004493,
  oil2Kbtu: 0.00007421,
  oil4Kbtu: 0.00007529,
  oil56Kbtu: 0.00007529,
};

// Limits in tCO₂e/ft² by the LL97 occupancy group closest to the LL84 largest
// use. Real limits blend every use in the building; treat these as screening.
export const LL97_LIMITS: Record<string, { group: string; y2024: number; y2030: number }> = {
  Office: { group: "B", y2024: 0.00846, y2030: 0.00453 },
  "College/University": { group: "B", y2024: 0.00846, y2030: 0.00453 },
  "Multifamily Housing": { group: "R-2", y2024: 0.00675, y2030: 0.00407 },
  Hotel: { group: "R-1", y2024: 0.00987, y2030: 0.00526 },
  "Hospital (General Medical & Surgical)": { group: "I-2", y2024: 0.02381, y2030: 0.01193 },
  "K-12 School": { group: "E", y2024: 0.00758, y2030: 0.00344 },
  "Museum": { group: "A", y2024: 0.01074, y2030: 0.0042 },
  "Performing Arts": { group: "A", y2024: 0.01074, y2030: 0.0042 },
  "Other - Entertainment/Public Assembly": { group: "A", y2024: 0.01074, y2030: 0.0042 },
  "Restaurant": { group: "A", y2024: 0.01074, y2030: 0.0042 },
  "Other - Restaurant/Bar": { group: "A", y2024: 0.01074, y2030: 0.0042 },
  "Fitness Center/Health Club/Gym": { group: "A", y2024: 0.01074, y2030: 0.0042 },
  "Retail Store": { group: "M", y2024: 0.01181, y2030: 0.00403 },
};

export const LL97_PENALTY_PER_T = 268;

// Screening prices to turn metered use into an energy bill. Assumptions.
export const ENERGY_PRICES = {
  electricityPerKwh: 0.22,
  gasPerMmbtu: 12,
  steamPerMmbtu: 35,
  oilPerMmbtu: 25,
};

// ICP segment each LL84 use type maps to.
export const SEGMENT_FOR_TYPE: Record<string, string> = {
  Office: "nyc-office-bc",
  "College/University": "higher-ed",
  "Multifamily Housing": "multifamily",
  Hotel: "hotels",
  "Hospital (General Medical & Surgical)": "hospitals",
  "K-12 School": "k12",
  "Museum": "premium-venues",
  "Performing Arts": "premium-venues",
  "Other - Entertainment/Public Assembly": "premium-venues",
  "Restaurant": "premium-venues",
  "Other - Restaurant/Bar": "premium-venues",
  "Fitness Center/Health Club/Gym": "premium-venues",
  "Retail Store": "premium-venues",
};

// LL84 use types that belong to any of these ICP segments, for sizing SAM.
// Offices also serve Class A repositioning; colleges serve all three campus segments.
const ALSO_SERVES: Record<string, string[]> = {
  Office: ["class-a-reposition"],
  "College/University": ["athletic-campus", "liberal-arts"],
};

export function typesForSegments(segmentIds: string[]) {
  return Object.keys(SEGMENT_FOR_TYPE).filter((type) =>
    [SEGMENT_FOR_TYPE[type], ...(ALSO_SERVES[type] ?? [])].some((id) => segmentIds.includes(id)),
  );
}

// ICP segment for one building: colleges split by athletics and liberal-arts
// standing, everything else by use type.
export function segmentIdFor(b: Ll84Building) {
  if (b.type === "College/University") {
    const campus = campusOf(`${b.owner} ${b.managingAgent} ${b.name}`);
    if (campus?.liberalArts) return "liberal-arts";
    if (campus?.athletics === "D1" || campus?.athletics === "D2") return "athletic-campus";
  }
  return SEGMENT_FOR_TYPE[b.type];
}

export type BuildingView = {
  emissions: number;
  limit2024: number;
  limit2030: number;
  penalty2024: number;
  penalty2030: number;
  electricityMwh: number;
  fuelMmbtu: number;
  energySpend: number;
  glassSqft: number;
};

// Glass as a share of floor area, by the façade on the latest LL11 filing.
// Screening assumptions: curtain walls run about twice the glass of punched
// masonry windows; buildings with no filing keep the old 12% average.
export const GLASS_PCT_BY_FACADE = { glass: 20, masonry: 10, unknown: 12 } as const;

export function facadeKind(b: Pick<Ll84Building, "facadeWall">): keyof typeof GLASS_PCT_BY_FACADE {
  if (!b.facadeWall.trim()) return "unknown";
  return /CURTAIN WALL|GLASS/.test(b.facadeWall) ? "glass" : "masonry";
}

export const glassPctFor = (b: Pick<Ll84Building, "facadeWall">) => GLASS_PCT_BY_FACADE[facadeKind(b)];

export function buildingView(b: Ll84Building, glassPctOfGfa: number = glassPctFor(b)): BuildingView {
  const emissions = (Object.keys(LL97_FACTORS) as Fuel[]).reduce((a, k) => a + b[k] * LL97_FACTORS[k], 0);
  const lim = LL97_LIMITS[b.type] ?? LL97_LIMITS.Office;
  const limit2024 = b.gfa * lim.y2024;
  const limit2030 = b.gfa * lim.y2030;
  const oilKbtu = b.oil2Kbtu + b.oil4Kbtu + b.oil56Kbtu;
  const energySpend =
    b.electricityKwh * ENERGY_PRICES.electricityPerKwh +
    (b.gasKbtu / 1000) * ENERGY_PRICES.gasPerMmbtu +
    (b.steamKbtu / 1000) * ENERGY_PRICES.steamPerMmbtu +
    (oilKbtu / 1000) * ENERGY_PRICES.oilPerMmbtu;
  return {
    emissions,
    limit2024,
    limit2030,
    penalty2024: Math.max(0, emissions - limit2024) * LL97_PENALTY_PER_T,
    penalty2030: Math.max(0, emissions - limit2030) * LL97_PENALTY_PER_T,
    electricityMwh: b.electricityKwh / 1000,
    fuelMmbtu: (b.gasKbtu + b.steamKbtu + oilKbtu) / 1000,
    energySpend,
    glassSqft: Math.round(b.gfa * (glassPctOfGfa / 100)),
  };
}

// Economics inputs that come from the building; everything else is kept.
// The stricter limit starts in project year 4 (2030 for a 2027 start).
export function econFromBuilding(b: Ll84Building, v: BuildingView): Partial<EconInputs> {
  return {
    glassSqft: v.glassSqft,
    buildingSqft: b.gfa,
    energySpend: Math.round(v.energySpend),
    emissions: Math.round(v.emissions),
    emissionsLimit: Math.round(v.limit2024),
    emissionsLimitLater: Math.round(v.limit2030),
    laterLimitYear: 4,
    penaltyRate: LL97_PENALTY_PER_T,
  };
}

// BBL "1007390001" → borough 1, block 739, lot 1.
export function splitBbl(bbl: string) {
  return { borough: Number(bbl.slice(0, 1)), block: Number(bbl.slice(1, 6)), lot: Number(bbl.slice(6, 10)) };
}

export function zolaUrl(bbl: string) {
  const { borough, block, lot } = splitBbl(bbl);
  return `https://zola.planning.nyc.gov/l/lot/${borough}/${block}/${lot}`;
}

export function acrisUrl(bbl: string) {
  const { borough, block, lot } = splitBbl(bbl);
  return `https://a836-acris.nyc.gov/bblsearch/bblsearch.asp?borough=${borough}&block=${block}&lot=${lot}`;
}

// DOB Building Information System property profile (blocks scripts; opens in a browser).
export function bisUrl(bbl: string) {
  const { borough, block, lot } = splitBbl(bbl);
  return `https://a810-bisweb.nyc.gov/bisweb/PropertyBrowseByBBLServlet?allborough=${borough}&allblock=${block}&alllot=${lot}`;
}

export function mapsUrl(b: Pick<Ll84Building, "address" | "borough" | "zip">) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.address}, ${b.borough}, NY ${b.zip}`)}`;
}

// The building's LL84 filing on NYC Open Data.
export function ll84RecordUrl(propertyId: string, reportYear: number) {
  return `https://data.cityofnewyork.us/resource/5zyy-y8am.json?property_id=${encodeURIComponent(propertyId)}&report_year=${reportYear}`;
}
