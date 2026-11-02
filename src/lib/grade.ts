import { AFFLUENT_ZIPS } from "../data/affluent-zips.ts";
import { campusOf } from "../data/campuses.ts";
import type { BuildingView, Ll84Building } from "@/lib/ll97";

export type ProId = "unsafe" | "swarmp" | "glass" | "landmark" | "capitalCycle" | "institutional" | "athletics" | "liberalArts" | "affluent" | "finedNow";

export type Pro = { id: ProId; label: string; points: number };

export const PRO_LABELS: Record<ProId, string> = {
  unsafe: "Façade UNSAFE (LL11)",
  swarmp: "Façade repairs due (LL11 SWARMP)",
  glass: "Glass / curtain-wall façade",
  landmark: "Landmark or historic district",
  capitalCycle: "No major alteration in 20+ yrs",
  institutional: "Institutional capital program",
  athletics: "NCAA D1 / D2 campus",
  liberalArts: "Top liberal arts college",
  affluent: "Wealthy clientele area",
  finedNow: "Fined under 2024 limit",
};

// Points toward the 0–100 pros score; capped at 100. A façade already in
// repair means scaffolding, a consultant and a restoration budget exist.
const PRO_POINTS: Record<ProId, number> = {
  unsafe: 40,
  swarmp: 30,
  glass: 25,
  landmark: 15,
  capitalCycle: 10,
  institutional: 10,
  athletics: 15,
  liberalArts: 15,
  affluent: 10,
  finedNow: 10,
};

const INSTITUTIONAL = /UNIVERSITY|COLLEGE|HOSPITAL|HEALTH|DASNY|DORMITORY AUTHORITY|CITY OF NEW YORK|BOARD OF EDUCATION|SCHOOL CONSTRUCTION|HOUSING AUTHORITY/;

export function prosOf(b: Ll84Building, v: BuildingView, thisYear = new Date().getFullYear()): Pro[] {
  const ids: ProId[] = [];
  if (b.facadeStatus === "UNSAFE") ids.push("unsafe");
  else if (b.facadeStatus === "SWARMP") ids.push("swarmp");
  if (/GLASS|CURTAIN WALL/.test(b.facadeWall)) ids.push("glass");
  if (b.landmark) ids.push("landmark");
  if (thisYear - Math.max(b.lastAltered, b.yearBuilt) >= 20) ids.push("capitalCycle");
  if (["College/University", "Hospital (General Medical & Surgical)", "K-12 School"].includes(b.type) || INSTITUTIONAL.test(`${b.owner} ${b.managingAgent}`)) ids.push("institutional");
  const campus = b.type === "College/University" ? campusOf(`${b.owner} ${b.managingAgent} ${b.name}`) : null;
  if (campus?.athletics === "D1" || campus?.athletics === "D2") ids.push("athletics");
  if (campus?.liberalArts) ids.push("liberalArts");
  if (AFFLUENT_ZIPS.has(b.zip)) ids.push("affluent");
  if (v.penalty2024 > 0) ids.push("finedNow");
  return ids.map((id) => ({ id, label: PRO_LABELS[id], points: PRO_POINTS[id] }));
}

export type CautionId = "dataCheck" | "publicOwner";

export type Caution = { id: CautionId; label: string };

export const CAUTION_LABELS: Record<CautionId, string> = {
  dataCheck: "Check the LL84 data: energy looks like a campus or central-plant filing",
  publicOwner: "Public owner: LL97 fines may not apply as modeled; public procurement",
};

// City, state, NYCHA and federal owners. City-owned buildings and NYCHA housing
// follow different LL97 obligations than the per-ton fines modeled here.
const PUBLIC_OWNER =
  /CITY OF NEW YORK|NEW YORK CITY HOUSING|NYC HOUSING AUTH|\bNYCHA\b|HOUSING AUTHORITY|DORMITORY AUTHORITY|\bDASNY\b|STATE OF NEW YORK|PEOPLE OF THE STATE|BOARD OF EDUCATION|DEPARTMENT OF EDUCATION|DEPT OF EDUCATION|SCHOOL CONSTRUCTION AUTH|HEALTH AND HOSPITALS|\bH\+H(?![A-Z])|\bCUNY\b|CITY UNIVERSITY OF NEW YORK|\bSUNY\b|STATE UNIVERSITY OF NEW YORK|PORT AUTHORITY|METROPOLITAN TRANSPORTATION|UNITED STATES|GENERAL SERVICES ADMIN|ECONOMIC DEVELOPMENT CORP|\bNYCEDC\b|BATTERY PARK CITY AUTH/;

// Filings that can't be one building's use, and owners the modeled fines may not bind.
export function cautionsOf(b: Ll84Building, v: BuildingView): Caution[] {
  const ids: CautionId[] = [];
  if (b.siteEui > 500 || (v.limit2024 > 0 && v.emissions > 3 * v.limit2024)) ids.push("dataCheck");
  if (PUBLIC_OWNER.test(`${b.owner} ${b.managingAgent} ${b.name}`.toUpperCase())) ids.push("publicOwner");
  return ids.map((id) => ({ id, label: CAUTION_LABELS[id] }));
}

export type DealBand = { minGlass: number; maxGlass: number };

// Small-to-medium deals score 100 inside the band. Smaller jobs fall to 50
// at zero; bigger ones decay with size (4× the band top ≈ 38).
export function dealSizeScore(glassSqft: number, band: DealBand) {
  if (glassSqft >= band.minGlass && glassSqft <= band.maxGlass) return 100;
  if (glassSqft < band.minGlass) return 50 + 50 * (glassSqft / Math.max(1, band.minGlass));
  return 100 * Math.pow(band.maxGlass / glassSqft, 0.7);
}

// Percent over the 2030 limit, scaled so 100%+ over scores 100.
export function urgencyScore(v: BuildingView) {
  if (v.limit2030 <= 0) return 0;
  return Math.min(100, Math.max(0, (v.emissions / v.limit2030 - 1) * 100));
}

export const GRADE_WEIGHTS = { fit: 0.3, size: 0.25, urgency: 0.25, pros: 0.2 } as const;

export type Grade = "A" | "B" | "C" | "D";

export type BuildingGrade = {
  grade: Grade;
  score: number;
  parts: { fit: number; size: number; urgency: number; pros: number };
  pros: Pro[];
  cautions: Caution[];
};

export function gradeBuilding(b: Ll84Building, v: BuildingView, segmentFit: number, band: DealBand): BuildingGrade {
  const cautions = cautionsOf(b, v);
  // With a caution, the modeled fines can't make the building urgent.
  const pros = prosOf(b, v).filter((p) => !(cautions.length > 0 && p.id === "finedNow"));
  const parts = {
    fit: segmentFit,
    size: dealSizeScore(v.glassSqft, band),
    urgency: cautions.length > 0 ? 0 : urgencyScore(v),
    pros: Math.min(100, pros.reduce((a, p) => a + p.points, 0)),
  };
  const score = Math.round(
    parts.fit * GRADE_WEIGHTS.fit + parts.size * GRADE_WEIGHTS.size + parts.urgency * GRADE_WEIGHTS.urgency + parts.pros * GRADE_WEIGHTS.pros,
  );
  const grade: Grade = score >= 75 ? "A" : score >= 60 ? "B" : score >= 45 ? "C" : "D";
  return { grade, score, parts, pros, cautions };
}
