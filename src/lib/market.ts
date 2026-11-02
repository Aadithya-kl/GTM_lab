export type TypeAggregate = {
  buildings: number;
  gfa: number;
  pre1985Buildings: number;
  pre1985Gfa: number;
  pre1985Over2030Buildings: number;
  pre1985Over2030Gfa: number;
  over2030Buildings: number;
  over2030Gfa: number;
};

export type ExtraMarket = { id: string; name: string; tam: number; sam: number };

export type MarketSettings = {
  // Window glass as a share of floor area.
  glassPct: number;
  // Price per ft² of glass: from Economics, or entered here.
  priceMode: "economics" | "custom";
  customPrice: number;
  // SAM counts the building types of the top ICP segments; off, samTypes picks them.
  samFollowsIcp: boolean;
  // Building types counted in SAM (TAM counts every type in the data).
  samTypes: string[];
  samPre1985: boolean;
  samOver2030: boolean;
  // Share of SAM won per year, and how many years SOM covers.
  somSharePct: number;
  somYears: number;
  // Typed-in totals replace the data-based ones when set.
  manualTam: number | null;
  manualSam: number | null;
  extra: ExtraMarket[];
};

export const DEFAULT_MARKET: MarketSettings = {
  glassPct: 12,
  priceMode: "economics",
  customPrice: 50,
  samFollowsIcp: true,
  samTypes: [],
  samPre1985: true,
  samOver2030: true,
  somSharePct: 1,
  somYears: 5,
  manualTam: null,
  manualSam: null,
  extra: [],
};

export type MarketRow = {
  type: string;
  buildings: number;
  gfa: number;
  tamValue: number;
  inSam: boolean;
  samBuildings: number;
  samGfa: number;
  samValue: number;
};

// icpTypes: building types of the top ICP segments, used when SAM follows the ICP.
// capacitySqft: glass the company can make and install a year; SOM can't exceed it.
export function marketSize(
  byType: Record<string, TypeAggregate>,
  s: MarketSettings,
  pricePerSqft: number,
  opts: { icpTypes?: string[]; capacitySqft?: number } = {},
) {
  const glass = s.glassPct / 100;
  const followIcp = s.samFollowsIcp && opts.icpTypes !== undefined;
  // An empty list means every type.
  const included = (t: string) => (followIcp ? opts.icpTypes!.includes(t) : s.samTypes.length === 0 || s.samTypes.includes(t));
  const rows: MarketRow[] = Object.entries(byType).map(([type, a]) => {
    const samGfa = !included(type) ? 0 : s.samPre1985 ? (s.samOver2030 ? a.pre1985Over2030Gfa : a.pre1985Gfa) : s.samOver2030 ? a.over2030Gfa : a.gfa;
    const samBuildings = !included(type) ? 0 : s.samPre1985 ? (s.samOver2030 ? a.pre1985Over2030Buildings : a.pre1985Buildings) : s.samOver2030 ? a.over2030Buildings : a.buildings;
    return {
      type,
      buildings: a.buildings,
      gfa: a.gfa,
      tamValue: a.gfa * glass * pricePerSqft,
      inSam: included(type),
      samBuildings,
      samGfa,
      samValue: samGfa * glass * pricePerSqft,
    };
  });
  const sum = (k: "tamValue" | "samValue" | "buildings" | "samBuildings" | "gfa" | "samGfa") => rows.reduce((x, r) => x + r[k], 0);
  const extraTam = s.extra.reduce((x, m) => x + m.tam, 0);
  const extraSam = s.extra.reduce((x, m) => x + m.sam, 0);
  const dataTam = sum("tamValue");
  const dataSam = sum("samValue");
  const tam = (s.manualTam ?? dataTam) + extraTam;
  const sam = Math.min(tam, (s.manualSam ?? dataSam) + extraSam);
  const somByShare = sam * (s.somSharePct / 100);
  const capacityValue = opts.capacitySqft !== undefined && opts.capacitySqft > 0 ? opts.capacitySqft * pricePerSqft : Infinity;
  const somAnnual = Math.min(somByShare, capacityValue);
  return {
    rows,
    pricePerSqft,
    buildings: sum("buildings"),
    samBuildings: sum("samBuildings"),
    glassSqft: sum("gfa") * glass,
    samGlassSqft: sum("samGfa") * glass,
    dataTam,
    dataSam,
    tam,
    sam,
    tamSource: s.manualTam !== null ? "manual" : "data",
    samSource: s.manualSam !== null ? "manual" : "data",
    followIcp,
    somByShare,
    capacityValue,
    somCapped: somByShare > capacityValue,
    somAnnual,
    somTotal: somAnnual * s.somYears,
  };
}
