"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import sample from "@/data/nyc-ll84-sample.json";
import { campusOf } from "@/data/campuses";
import { GRADE_WEIGHTS, PRO_LABELS, gradeBuilding, type BuildingGrade, type Grade } from "@/lib/grade";
import {
  ENERGY_PRICES,
  GLASS_PCT_BY_FACADE,
  LL97_PENALTY_PER_T,
  acrisUrl,
  bisUrl,
  ll84RecordUrl,
  mapsUrl,
  buildingView,
  econFromBuilding,
  segmentIdFor,
  zolaUrl,
  type Ll84Building,
} from "@/lib/ll97";
import { rankSegments } from "@/lib/scoring";
import { useWorkbench } from "@/lib/store";
import { usd } from "@/lib/format";
import { Card, PageHeader, Stat } from "@/components/ui";
import type { MapPin } from "@/components/prospect-map";
import { kickerFor, scopeFor } from "@/data/flow";

// Leaflet needs the browser, so the map loads on the client only.
const ProspectMap = dynamic(() => import("@/components/prospect-map"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-panel-2" />,
});

const BUILDINGS = sample.buildings as Ll84Building[];
const BOROUGHS = [...new Set(BUILDINGS.map((b) => b.borough))].sort();
const PAGE_SIZE = 50;

// Short use labels for the LL84 largest-use types in the sample.
const USE_LABEL: Record<string, string> = {
  Office: "Office",
  "Multifamily Housing": "Residential",
  Hotel: "Hotel",
  "Hospital (General Medical & Surgical)": "Hospital",
  "College/University": "College",
  "K-12 School": "School",
  Museum: "Museum",
  "Performing Arts": "Performing arts",
  "Other - Entertainment/Public Assembly": "Event venue",
  Restaurant: "Restaurant",
  "Other - Restaurant/Bar": "Restaurant / bar",
  "Retail Store": "Luxury retail",
  "Fitness Center/Health Club/Gym": "Premium fitness",
};
// Colleges carry their athletics division or liberal-arts standing.
const labelOfUse = (b: Ll84Building) => {
  const base = USE_LABEL[b.type] ?? b.type;
  if (b.type !== "College/University") return base;
  const campus = campusOf(`${b.owner} ${b.managingAgent} ${b.name}`);
  if (campus?.liberalArts) return "College · liberal arts";
  if (campus?.athletics === "D1" || campus?.athletics === "D2") return `College · ${campus.athletics}`;
  return base;
};
const USES = [...new Set(BUILDINGS.map(labelOfUse))].sort();
const GRADES: Grade[] = ["A", "B", "C", "D"];
const GRADE_STYLE: Record<Grade, string> = {
  A: "bg-green/15 text-green border-green/40",
  B: "bg-panel-2 text-ink border-line",
  C: "bg-warn/10 text-warn border-warn/40",
  D: "bg-panel-2 text-muted border-line",
};
// Legend swatches; the map pins use the same theme colors.
const PIN_DOT: Record<Grade, string> = { A: "bg-green", B: "bg-accent", C: "bg-warn", D: "bg-muted" };

type Row = { b: Ll84Building; v: ReturnType<typeof buildingView>; fit: number; g: BuildingGrade };

type Filter =
  | { kind: "text"; placeholder: string; match: (r: Row) => string }
  | { kind: "select"; options: string[]; match: (r: Row) => string }
  | { kind: "has"; options: string[]; match: (r: Row) => string[] }
  | { kind: "min" | "max"; placeholder: string; match: (r: Row) => number };

type Column = {
  id: string;
  label: string;
  numeric: boolean;
  sortValue: (r: Row) => number | string;
  filter?: Filter;
};

const over2030Pct = (r: Row) => (r.v.limit2030 > 0 ? (r.v.emissions / r.v.limit2030 - 1) * 100 : 0);
const ownerOf = (b: Ll84Building) => (b.owner && b.owner !== "UNAVAILABLE OWNER" ? b.owner : "");

const COLUMNS: Column[] = [
  { id: "name", label: "Building", numeric: false, sortValue: (r) => r.b.name.toLowerCase(), filter: { kind: "text", placeholder: "Name, address, ZIP", match: (r) => `${r.b.name} ${r.b.address} ${r.b.zip}` } },
  { id: "grade", label: "Grade", numeric: true, sortValue: (r) => r.g.score, filter: { kind: "select", options: GRADES, match: (r) => r.g.grade } },
  { id: "use", label: "Use", numeric: false, sortValue: (r) => labelOfUse(r.b), filter: { kind: "select", options: USES, match: (r) => labelOfUse(r.b) } },
  { id: "pros", label: "Pros", numeric: true, sortValue: (r) => r.g.parts.pros, filter: { kind: "has", options: Object.values(PRO_LABELS), match: (r) => r.g.pros.map((p) => p.label) } },
  { id: "owner", label: "Owner", numeric: false, sortValue: (r) => ownerOf(r.b).toLowerCase() || "~", filter: { kind: "text", placeholder: "Owner", match: (r) => ownerOf(r.b) } },
  { id: "built", label: "Built (≤ year)", numeric: true, sortValue: (r) => r.b.yearBuilt, filter: { kind: "max", placeholder: "≤ year", match: (r) => r.b.yearBuilt } },
  { id: "gfa", label: "Floor area (≥ ft²)", numeric: true, sortValue: (r) => r.b.gfa, filter: { kind: "min", placeholder: "≥ ft²", match: (r) => r.b.gfa } },
  { id: "energy", label: "Electricity (≥ MWh)", numeric: true, sortValue: (r) => r.v.electricityMwh, filter: { kind: "min", placeholder: "≥ MWh", match: (r) => r.v.electricityMwh } },
  { id: "emissions", label: "% over 2030 limit (≥)", numeric: true, sortValue: over2030Pct, filter: { kind: "min", placeholder: "≥ % over", match: over2030Pct } },
  { id: "fine", label: "2030 fine / yr (≥ $)", numeric: true, sortValue: (r) => r.v.penalty2030, filter: { kind: "min", placeholder: "≥ $ 2030", match: (r) => r.v.penalty2030 } },
  { id: "fit", label: "ICP fit (≥)", numeric: true, sortValue: (r) => r.fit, filter: { kind: "min", placeholder: "≥", match: (r) => r.fit } },
];

// Grouped table columns; each header sorts by one field.
const TABLE_HEADS = [
  { label: "Grade", sortId: "grade", right: false },
  { label: "Building", sortId: "name", right: false },
  { label: "Owner & contacts", sortId: "owner", right: false },
  { label: "Size", sortId: "gfa", right: true },
  { label: "Energy · LL97", sortId: "emissions", right: true },
  { label: "Fine / yr", sortId: "fine", right: true },
];

const n0 = (x: number) => Math.round(x).toLocaleString();
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function csv(rows: Row[]) {
  const head = ["Grade", "Score", "Pros", "Cautions", "Name", "Address", "Borough", "BBL", "Owner (PLUTO)", "Managing agent (LL11)", "Façade consultant (LL11)", "Façade status (LL11)", "Landmark", "Use", "LL84 type", "Year built", "Floors", "GFA ft²", "Site EUI", "Electricity kWh", "Fuel MMBtu", "LL97 tCO2e", "2024 limit", "2030 limit", "2024 penalty $", "2030 penalty $", "Est. glass ft²", "Est. energy spend $"];
  const esc = (x: string | number) => `"${String(x).replace(/"/g, '""')}"`;
  const lines = rows.map(({ b, v, g }) =>
    [g.grade, g.score, g.pros.map((x) => x.label).join("; "), g.cautions.map((x) => x.label).join("; "), b.name, b.address, b.borough, b.bbl, b.owner, b.managingAgent, b.facadeConsultant, b.facadeStatus, b.landmark, labelOfUse(b), b.type, b.yearBuilt, b.floors, b.gfa, b.siteEui, Math.round(b.electricityKwh), Math.round(v.fuelMmbtu), Math.round(v.emissions), Math.round(v.limit2024), Math.round(v.limit2030), Math.round(v.penalty2024), Math.round(v.penalty2030), v.glassSqft, Math.round(v.energySpend)].map(esc).join(","),
  );
  return [head.map(esc).join(","), ...lines].join("\n");
}

function passes(f: Filter, value: string, r: Row) {
  if (!value) return true;
  if (f.kind === "text") return f.match(r).toLowerCase().includes(value.trim().toLowerCase());
  if (f.kind === "select") return f.match(r) === value;
  if (f.kind === "has") return f.match(r).includes(value);
  const n = Number(value);
  if (!Number.isFinite(n)) return true;
  return f.kind === "min" ? f.match(r) >= n : f.match(r) <= n;
}

export default function AccountsPage() {
  const { state, update } = useWorkbench();
  const router = useRouter();
  const [borough, setBorough] = useState("");
  const [onlyOver2030, setOnlyOver2030] = useState(true);
  const [band, setBand] = useState({ minGlass: 5_000, maxGlass: 60_000 });
  const [filterToPreferredDeal, setFilterToPreferredDeal] = useState(false);
  const [sort, setSort] = useState<{ col: string; dir: "asc" | "desc" }>({ col: "grade", dir: "desc" });
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  // The building last picked on the map; `at` re-scrolls when the same pin is clicked again.
  const [selected, setSelected] = useState<{ id: string; at: number } | null>(null);

  const fitBySegment = useMemo(() => Object.fromEntries(rankSegments(state).map((r) => [r.seg.id, r.score])), [state]);

  const rows = useMemo(() => {
    const col = COLUMNS.find((c) => c.id === sort.col) ?? COLUMNS[0];
    const sign = sort.dir === "asc" ? 1 : -1;
    return BUILDINGS.filter((b) => !borough || b.borough === borough)
      .map((b) => {
        const v = buildingView(b);
        const fit = fitBySegment[segmentIdFor(b)] ?? 0;
        return { b, v, fit, g: gradeBuilding(b, v, fit, band) };
      })
      .filter((r) =>
        (!onlyOver2030 || r.v.penalty2030 > 0) &&
        (!filterToPreferredDeal || (r.v.glassSqft >= band.minGlass && r.v.glassSqft <= band.maxGlass)) &&
        COLUMNS.every((c) => !c.filter || passes(c.filter, filters[c.id] ?? "", r)),
      )
      .sort((x, y) => {
        const a = col.sortValue(x);
        const b = col.sortValue(y);
        return sign * (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b)));
      });
  }, [borough, onlyOver2030, band, filterToPreferredDeal, sort, filters, fitBySegment]);

  const totals = rows.reduce(
    (a, r) => ({
      over2024: a.over2024 + (r.v.penalty2024 > 0 && r.g.cautions.length === 0 ? 1 : 0),
      topGrades: a.topGrades + (r.g.grade === "A" || r.g.grade === "B" ? 1 : 0),
      // Flagged buildings' modeled fines are unreliable or may not apply.
      penalty2030: a.penalty2030 + (r.g.cautions.length === 0 ? r.v.penalty2030 : 0),
      flagged: a.flagged + (r.g.cautions.length > 0 ? 1 : 0),
      glass: a.glass + r.v.glassSqft,
    }),
    { over2024: 0, topGrades: 0, penalty2030: 0, flagged: 0, glass: 0 },
  );

  const activeFilters = Object.values(filters).filter(Boolean).length + (borough ? 1 : 0) + (filterToPreferredDeal ? 1 : 0);

  const pins = useMemo<MapPin[]>(
    () =>
      rows
        .filter((r) => r.b.lat && r.b.lng)
        .map((r) => ({
          id: r.b.id,
          lat: r.b.lat,
          lng: r.b.lng,
          grade: r.g.grade,
          picked: state.prospects.includes(r.b.id),
          title: r.b.name,
          detail: `Grade ${r.g.grade} · ${labelOfUse(r.b)} · ${usd(r.v.penalty2030)} 2030 fine / yr`,
        })),
    [rows, state.prospects],
  );

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  // Filters can shrink the list below the current page.
  const current = Math.min(page, pageCount - 1);
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  // Show a building picked on the map in the list, turning to its page.
  const showInList = (id: string) => {
    const i = rows.findIndex((r) => r.b.id === id);
    if (i === -1) return;
    setPage(Math.floor(i / PAGE_SIZE));
    setSelected({ id, at: Date.now() });
  };

  const listTop = useRef<HTMLDivElement>(null);
  const turnPage = (p: number) => {
    setPage(p);
    listTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    if (!selected) return;
    // The table and the mobile cards both render; scroll to whichever is visible.
    const row = [...document.querySelectorAll<HTMLElement>(`[data-building="${selected.id}"]`)].find((e) => e.offsetParent !== null);
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [selected]);

  const sortBy = (c: Column) => {
    setSort((cur) => (cur.col === c.id ? { col: c.id, dir: cur.dir === "asc" ? "desc" : "asc" } : { col: c.id, dir: c.numeric ? "desc" : "asc" }));
    setPage(0);
  };

  const setFilter = (id: string, value: string) => {
    setFilters((cur) => ({ ...cur, [id]: value }));
    setPage(0);
  };

  const modelBuilding = ({ b, v, g }: Row) => {
    update((s) => ({
      ...s,
      econ: { ...s.econ, ...econFromBuilding(b, v) },
      econSource: {
        name: b.name,
        bbl: b.bbl,
        propertyId: b.id,
        reportYear: sample.reportYear,
        address: `${b.address}, ${titleCase(b.borough)} ${b.zip}`,
        owner: ownerOf(b),
        type: b.type,
        inputs: econFromBuilding(b, v),
        cautions: g.cautions.map((c) => c.label),
      },
    }));
    router.push("/economics");
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([csv(rows)], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `nyc-prospects-${sample.reportYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const inputCls = "w-full rounded border border-line bg-bg px-1.5 py-1 text-xs font-normal text-ink outline-none focus:border-accent";

  const gradeCell = (r: Row) => (
    <span className="block text-center" title={`Score ${r.g.score}: fit ${Math.round(r.g.parts.fit)} · deal size ${Math.round(r.g.parts.size)} · urgency ${Math.round(r.g.parts.urgency)} · pros ${Math.round(r.g.parts.pros)}`}>
      <span className={`inline-block rounded-md border px-2 py-0.5 text-sm font-semibold ${GRADE_STYLE[r.g.grade]}`}>{r.g.grade}</span>
      <span className="block text-xs text-muted tabular-nums">{r.g.score}</span>
      <span className="block text-[11px] text-muted tabular-nums">fit {r.fit}</span>
    </span>
  );

  const buildingCell = (r: Row) => (
    <>
      <span className="block font-medium">{r.b.name}</span>
      <span className="block text-xs text-muted">{r.b.address}, {titleCase(r.b.borough)} {r.b.zip}</span>
      <span className="mt-1 flex flex-wrap items-center gap-1">
        <span className="rounded-full bg-panel-2 px-2 py-0.5 text-xs">{labelOfUse(r.b)}</span>
        <span className="text-xs text-muted">EUI {r.b.siteEui}{r.b.energyStar > 0 && <> · ENERGY STAR {r.b.energyStar}</>}</span>
      </span>
      <span className="mt-1 flex flex-wrap gap-x-2 text-xs">
        {[
          { label: "Map", href: mapsUrl(r.b), title: "Google Maps" },
          { label: "Zoning & lot", href: zolaUrl(r.b.bbl), title: "NYC ZoLa: zoning, lot, landmark status" },
          { label: "Deeds", href: acrisUrl(r.b.bbl), title: "ACRIS: deeds, mortgages, owner filings" },
          { label: "Permits", href: bisUrl(r.b.bbl), title: "DOB BIS: permits, violations, façade filings" },
          { label: "Energy filing", href: ll84RecordUrl(r.b.id, sample.reportYear), title: `LL84 ${sample.reportYear} record on NYC Open Data` },
        ].map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noreferrer" title={l.title} className="text-accent hover:underline">
            {l.label} ↗
          </a>
        ))}
      </span>
      {(r.g.pros.length > 0 || r.g.cautions.length > 0) && (
        <span className="mt-1 flex flex-wrap gap-1">
          {r.g.cautions.map((c) => (
            <span key={c.id} className="rounded bg-warn/15 px-1.5 py-0.5 text-[11px] leading-tight text-warn">! {c.label}</span>
          ))}
          {r.g.pros.map((p) => (
            <span key={p.id} className="rounded bg-panel-2 px-1.5 py-0.5 text-[11px] leading-tight text-ink">+ {p.label}</span>
          ))}
        </span>
      )}
    </>
  );

  const ownerCell = (r: Row) => {
    const owner = ownerOf(r.b);
    return (
      <>
        <span className="block">{owner || <span className="text-muted">Owner not listed</span>}</span>
        {r.b.managingAgent && r.b.managingAgent.toUpperCase() !== owner.toUpperCase() && <span className="block text-xs text-muted">Agent: {r.b.managingAgent}</span>}
        {r.b.facadeConsultant && <span className="block text-xs text-muted">Façade consultant: {r.b.facadeConsultant}</span>}
      </>
    );
  };

  const sizeCell = (r: Row) => (
    <>
      <span className="block">{n0(r.b.gfa)} ft²</span>
      <span className="block text-xs text-muted">~{n0(r.v.glassSqft)} ft² glass</span>
      <span className="block text-xs text-muted">
        {r.b.yearBuilt}{r.b.floors > 0 && <> · {r.b.floors} fl</>}{r.b.lastAltered > 0 && <> · alt. {r.b.lastAltered}</>}
      </span>
    </>
  );

  const energyCell = (r: Row) => {
    const pct = over2030Pct(r);
    return (
      <>
        <span className="block">{n0(r.v.electricityMwh)} MWh</span>
        <span className="block text-xs text-muted">{n0(r.v.fuelMmbtu)} MMBtu fuel</span>
        <span className="block text-xs">
          {n0(r.v.emissions)} / {n0(r.v.limit2030)} t{" "}
          <span className={pct > 0 ? "text-warn" : "text-muted"}>{r.v.limit2030 > 0 ? `${Math.round(Math.abs(pct))}% ${pct > 0 ? "over" : "under"}` : ""}</span>
        </span>
      </>
    );
  };

  const fineCell = (r: Row) => (
    <>
      <span className="block font-medium">{usd(r.v.penalty2030)}</span>
      <span className="block text-xs text-muted">2030+</span>
      <span className={`block text-xs ${r.v.penalty2024 > 0 ? "text-warn" : "text-muted"}`}>{usd(r.v.penalty2024)} now</span>
    </>
  );

  const toggleProspect = (id: string) =>
    update((s) => ({ ...s, prospects: s.prospects.includes(id) ? s.prospects.filter((x) => x !== id) : [...s.prospects, id] }));

  const modelButton = (r: Row) => {
    const loaded = state.econSource?.bbl === r.b.bbl;
    const picked = state.prospects.includes(r.b.id);
    return (
      <span className="inline-flex flex-col items-end gap-1.5">
      <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs ${picked ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-ink"}`}>
        <input type="checkbox" checked={picked} onChange={() => toggleProspect(r.b.id)} />
        Prospect
      </label>
      <button
        onClick={() => modelBuilding(r)}
        className={`rounded-md border px-2 py-1 text-xs font-medium ${loaded ? "border-accent bg-accent/10 text-accent" : "border-line hover:border-accent hover:text-accent"}`}
      >
        {loaded ? "In Economics →" : "Model deal →"}
      </button>
      </span>
    );
  };

  return (
    <>
      {state.prospects.length > 0 && (
        <div className="no-print sticky top-[6.5rem] z-20 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 text-sm backdrop-blur lg:top-2">
          <span>
            <span className="font-semibold">{state.prospects.length} prospect{state.prospects.length === 1 ? "" : "s"}</span> selected for the BDR workspace
          </span>
          <span className="flex gap-3">
            <button onClick={() => update((s) => ({ ...s, prospects: [] }))} className="text-xs text-muted hover:text-ink">Clear</button>
            <Link href="/bdr" className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-accent-ink hover:opacity-90">Open in BDR workspace →</Link>
          </span>
        </div>
      )}
      <PageHeader kicker={kickerFor("/accounts")} scope={scopeFor("/accounts")} title="Which NYC buildings to call first">
      </PageHeader>

      <details className="mb-5 overflow-hidden rounded-xl border border-line bg-panel">
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold marker:hidden">
          Prospect coverage, estimates & grading
          <span className="ml-2 text-xs font-normal text-muted">Data scope and how each building is scored</span>
        </summary>
        <div className="grid gap-4 border-t border-line px-4 py-4 text-sm md:grid-cols-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-accent">Coverage</h2>
            <p className="mt-2 text-muted">
              {BUILDINGS.length} real buildings from NYC&apos;s {sample.reportYear} energy benchmarking filings (LL84), built at or before 1985 and generally over 100,000 ft². Every qualifying office, hotel, hospital, college and venue is included; multifamily and K-12, which rank low on the ICP, are limited to the 400 and 150 buildings with the largest 2030 LL97 exposure. The threshold is 25,000 ft² for museums, venues, restaurants, retail, and gyms; restaurants, retail, and gyms are limited to affluent Manhattan ZIP codes. Owner of record comes from MapPLUTO. Each row estimates LL97 emissions and fines from reported fuel and electricity use.
            </p>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-warn">Screening estimates</h2>
            <p className="mt-2 text-muted">
              Emissions use LL97 2024–29 coefficients for both periods, so 2030 figures can run high for electric-heavy buildings. Limits use one occupancy group per building rather than its actual use mix. Glass area is estimated from the LL11 façade type ({GLASS_PCT_BY_FACADE.glass}% of floor area for glass or curtain wall, {GLASS_PCT_BY_FACADE.masonry}% for masonry, {GLASS_PCT_BY_FACADE.unknown}% with no filing), not from a façade survey. Buildings flagged for outlier energy data or a public owner get no urgency from modeled fines. Energy spend uses ${ENERGY_PRICES.electricityPerKwh}/kWh electricity, ${ENERGY_PRICES.gasPerMmbtu}/MMBtu gas, and ${ENERGY_PRICES.steamPerMmbtu}/MMBtu steam.
            </p>
            <p className="mt-2 text-xs text-muted">Snapshot fetched {sample.fetched}. Refresh with <code>node scripts/fetch-ll84.mjs</code>.</p>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-accent">How the grade works</h2>
            <p className="mt-2 text-muted">
              {GRADE_WEIGHTS.fit * 100}% ICP segment fit + {GRADE_WEIGHTS.size * 100}% deal size + {GRADE_WEIGHTS.urgency * 100}% LL97 urgency (% over the 2030 limit) + {GRADE_WEIGHTS.pros * 100}% prospect signals. Grades: A ≥ 75, B ≥ 60, C ≥ 45, otherwise D. Deal-size points are highest inside your preferred range and taper for larger jobs.
            </p>
            <p className="mt-2 text-xs text-muted">Signals include LL11 façade repairs, glass façade, landmark status, no major alteration in 20+ years, institutional capital program, NCAA D1/D2 or top liberal arts campus, wealthy clientele area, and prior fines.</p>
          </div>
        </div>
      </details>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Buildings matching" value={rows.length.toLocaleString()} note={`of ${BUILDINGS.length.toLocaleString()} in the list`} />
        <Stat label="Grade A or B" value={totals.topGrades.toLocaleString()} note="Call these first" />
        <Stat label="Already over 2024 limit" value={totals.over2024.toLocaleString()} note="Fined today unless they comply another way" />
        <Stat
          label="2030 fines / yr, combined"
          value={usd(totals.penalty2030)}
          note={`At $${LL97_PENALTY_PER_T}/t over the limit${totals.flagged ? `; leaves out ${totals.flagged} flagged buildings` : ""}`}
        />
        <Stat
          label="Est. glass, combined"
          value={`${(totals.glass / 1e6).toFixed(1)}M ft²`}
          note={`By façade: ${GLASS_PCT_BY_FACADE.glass}% of floor area for glass or curtain wall, ${GLASS_PCT_BY_FACADE.masonry}% masonry, ${GLASS_PCT_BY_FACADE.unknown}% with no filing`}
        />
      </div>

      <Card className="mb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">Filter and sort</p>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-muted">
              Sort by
              <select
                value={sort.col}
                onChange={(e) => {
                  const c = COLUMNS.find((x) => x.id === e.target.value) ?? COLUMNS[0];
                  setSort({ col: c.id, dir: c.numeric ? "desc" : "asc" });
                }}
                className="rounded border border-line bg-bg px-1.5 py-1 text-xs text-ink"
              >
                {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
            <button onClick={() => setSort((x) => ({ ...x, dir: x.dir === "asc" ? "desc" : "asc" }))} className="rounded border border-line px-2 py-1 hover:border-accent hover:text-accent">
              {sort.dir === "asc" ? "▲ Low to high" : "▼ High to low"}
            </button>
            <button onClick={download} disabled={rows.length === 0} className="rounded border border-line px-2 py-1 font-medium hover:border-accent hover:text-accent disabled:opacity-40">
              Download CSV ({rows.length})
            </button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-bg px-3 py-2 text-xs">
          <label className="flex items-center gap-2 font-medium text-ink">
            <input type="checkbox" checked={filterToPreferredDeal} onChange={(e) => { setFilterToPreferredDeal(e.target.checked); setPage(0); }} />
            Filter to preferred deal size
          </label>
          <span className="text-muted">Glass area:</span>
          <label className="flex items-center gap-1 text-muted">
            Min
            <input aria-label="Preferred deal minimum glass area" type="number" min={0} step={1_000} value={band.minGlass} onChange={(e) => { setBand((x) => ({ ...x, minGlass: Math.max(0, Number(e.target.value) || 0) })); setPage(0); }} className="w-24 rounded border border-line bg-panel px-1.5 py-1 tabular-nums text-ink" />
            ft²
          </label>
          <label className="flex items-center gap-1 text-muted">
            Max
            <input aria-label="Preferred deal maximum glass area" type="number" min={1} step={5_000} value={band.maxGlass} onChange={(e) => { setBand((x) => ({ ...x, maxGlass: Math.max(1, Number(e.target.value) || 1) })); setPage(0); }} className="w-24 rounded border border-line bg-panel px-1.5 py-1 tabular-nums text-ink" />
            ft²
          </label>
          <span className="text-muted">Also sets full deal-size grade points in this range.</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <label className="block text-xs text-muted">
            Borough
            <select value={borough} onChange={(e) => { setBorough(e.target.value); setPage(0); }} className={`mt-1 ${inputCls}`}>
              <option value="">All</option>
              {BOROUGHS.map((x) => <option key={x} value={x}>{titleCase(x)}</option>)}
            </select>
          </label>
          {COLUMNS.map((c) => {
            const f = c.filter;
            if (!f) return null;
            const value = filters[c.id] ?? "";
            return (
              <label key={c.id} className="block text-xs text-muted">
                {c.label}
                {f.kind === "select" || f.kind === "has" ? (
                  <select value={value} onChange={(e) => setFilter(c.id, e.target.value)} className={`mt-1 ${inputCls}`}>
                    <option value="">All</option>
                    {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <input
                    type={f.kind === "text" ? "text" : "number"}
                    placeholder={f.placeholder}
                    value={value}
                    onChange={(e) => setFilter(c.id, e.target.value)}
                    className={`mt-1 ${inputCls} ${f.kind === "text" ? "" : "tabular-nums"}`}
                  />
                )}
              </label>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={onlyOver2030} onChange={(e) => { setOnlyOver2030(e.target.checked); setPage(0); }} />
            Only buildings over their 2030 limit
          </label>
          {activeFilters > 0 && (
            <button onClick={() => { setFilters({}); setBorough(""); setFilterToPreferredDeal(false); setPage(0); }} className="text-xs text-accent hover:underline">
              Clear {activeFilters} filter{activeFilters > 1 ? "s" : ""}
            </button>
          )}
          <span className="text-xs text-muted">Click a table header to sort by it. Each building links to its map, zoning and lot page, deeds, DOB permits and LL84 energy filing.</span>
        </div>
      </Card>

      {rows.length > 0 && (
        <section className="no-print mb-3 overflow-hidden rounded-xl border border-line bg-panel" aria-label="Map of matching buildings">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <p className="text-sm font-semibold">
              Where they are
              <span className="ml-2 text-xs font-normal text-muted">
                {pins.length} building{pins.length === 1 ? "" : "s"} · click a pin to jump to its row
              </span>
            </p>
            <span className="flex flex-wrap items-center gap-3 text-xs text-muted">
              {GRADES.map((g) => (
                <span key={g} className="inline-flex items-center gap-1">
                  <span className={`h-2.5 w-2.5 rounded-full ${PIN_DOT[g]}`} />
                  {g}
                </span>
              ))}
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full border-2 border-ink" />
                Prospect
              </span>
            </span>
          </div>
          <div className="prospect-map isolate h-72 border-t border-line sm:h-80">
            <ProspectMap pins={pins} selectedId={selected?.id ?? null} onSelect={showInList} />
          </div>
        </section>
      )}

      <div ref={listTop} className="scroll-mt-4" />
      {pageCount > 1 && <Pager page={current} pageCount={pageCount} total={rows.length} onPage={setPage} />}

      {rows.length === 0 && (
        <p className="rounded-xl border border-line bg-panel px-3 py-6 text-center text-sm text-muted">No buildings match. Clear or widen the filters.</p>
      )}

      {rows.length > 0 && (
        <div className="hidden overflow-hidden rounded-xl border border-line bg-panel lg:block">
          <table className="w-full table-fixed text-sm">
            <colgroup>
              <col className="w-[68px]" />
              <col className="w-[28%]" />
              <col className="w-[22%]" />
              <col />
              <col />
              <col />
              <col className="w-[104px]" />
            </colgroup>
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                {TABLE_HEADS.map((h) => {
                  const active = sort.col === h.sortId;
                  const col = COLUMNS.find((c) => c.id === h.sortId)!;
                  return (
                    <th key={h.sortId} className={`px-3 py-2 font-medium ${h.right ? "text-right" : ""}`} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                      <button onClick={() => sortBy(col)} className={`inline-flex items-center gap-1 hover:text-ink ${active ? "text-ink" : ""}`}>
                        {h.label}
                        <span aria-hidden className={active ? "text-accent" : "opacity-30"}>{active ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}</span>
                      </button>
                    </th>
                  );
                })}
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {pageRows.map((r) => (
                <tr key={r.b.id} data-building={r.b.id} className={`border-t border-line align-top ${selected?.id === r.b.id ? "bg-accent/10" : ""}`}>
                  <td className="px-3 py-2">{gradeCell(r)}</td>
                  <td className="break-words px-3 py-2">{buildingCell(r)}</td>
                  <td className="break-words px-3 py-2">{ownerCell(r)}</td>
                  <td className="px-3 py-2 text-right">{sizeCell(r)}</td>
                  <td className="px-3 py-2 text-right">{energyCell(r)}</td>
                  <td className="px-3 py-2 text-right">{fineCell(r)}</td>
                  <td className="px-3 py-2 text-right">{modelButton(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="space-y-3 lg:hidden">
        {pageRows.map((r) => (
          <div key={r.b.id} data-building={r.b.id} className={`rounded-xl border bg-panel p-4 text-sm ${selected?.id === r.b.id ? "border-accent" : "border-line"}`}>
            <div className="flex items-start gap-3">
              {gradeCell(r)}
              <div className="min-w-0 flex-1 break-words">{buildingCell(r)}</div>
            </div>
            <div className="mt-3 break-words">{ownerCell(r)}</div>
            <div className="mt-3 grid grid-cols-3 gap-3 tabular-nums">
              <div><p className="text-xs text-muted">Size</p>{sizeCell(r)}</div>
              <div><p className="text-xs text-muted">Energy · LL97</p>{energyCell(r)}</div>
              <div><p className="text-xs text-muted">Fine / yr</p>{fineCell(r)}</div>
            </div>
            <div className="mt-3 text-right">{modelButton(r)}</div>
          </div>
        ))}
      </div>
      {pageCount > 1 && <Pager page={current} pageCount={pageCount} total={rows.length} onPage={turnPage} />}
      <p className="mt-3 text-xs text-muted">
        Model deal copies glass area, floor area, energy spend, LL97 emissions, both limits and the ${LL97_PENALTY_PER_T}/t rate into Economics; the stricter limit starts in project year 4. Your pricing, savings and owner/operator split stay as set.
      </p>
    </>
  );
}

// Page numbers to show: the first, the last, and two either side of the current one.
function pageItems(page: number, pageCount: number): (number | "gap")[] {
  const keep = [...new Set([0, page - 2, page - 1, page, page + 1, page + 2, pageCount - 1])].filter((p) => p >= 0 && p < pageCount).sort((a, b) => a - b);
  return keep.flatMap((p, i) => (i > 0 && p - keep[i - 1] > 1 ? ["gap" as const, p] : [p]));
}

function Pager({ page, pageCount, total, onPage }: { page: number; pageCount: number; total: number; onPage: (p: number) => void }) {
  const btn = "min-w-9 rounded-md border px-2.5 py-1 disabled:opacity-40";
  return (
    <nav aria-label="Prospect list pages" className="no-print my-3 flex flex-wrap items-center justify-between gap-2 text-sm">
      <p className="text-muted">
        {(page * PAGE_SIZE + 1).toLocaleString()}–{Math.min(total, (page + 1) * PAGE_SIZE).toLocaleString()} of {total.toLocaleString()}
      </p>
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" onClick={() => onPage(page - 1)} disabled={page === 0} className={`${btn} border-line hover:border-accent`}>
          ‹ Prev
        </button>
        {pageItems(page, pageCount).map((p, i) =>
          p === "gap" ? (
            <span key={`gap-${i}`} className="px-1 text-muted">…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={`${btn} ${p === page ? "border-accent bg-accent/10 text-accent" : "border-line hover:border-accent"}`}
            >
              {p + 1}
            </button>
          ),
        )}
        <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pageCount - 1} className={`${btn} border-line hover:border-accent`}>
          Next ›
        </button>
      </div>
    </nav>
  );
}
