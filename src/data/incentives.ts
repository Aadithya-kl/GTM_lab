export type IncentiveKind = "perGlassSqft" | "pctCost" | "fixed";

export type Program = {
  id: string;
  name: string;
  category: "Utility" | "State" | "Federal" | "Local";
  kind: IncentiveKind;
  value: number;
  cap: number; // 0 = no cap
  on: boolean;
  examples: string;
  note: string;
  source?: string;
};

export const KIND_UNIT: Record<IncentiveKind, string> = {
  perGlassSqft: "$/ft² glass",
  pctCost: "% of cost",
  fixed: "$",
};

// Values are placeholders for scenario planning. Real programs change yearly,
// often pay per kWh/therm saved, and need pre-approval. Verify before quoting.
export const PROGRAMS: Program[] = [
  {
    id: "utility-custom",
    name: "Utility custom-measure rebate",
    category: "Utility",
    kind: "perGlassSqft",
    value: 4,
    cap: 250_000,
    on: false,
    examples: "Con Edison, National Grid, Xcel Energy, Eversource commercial programs",
    note: "Usually paid per modeled kWh/therm saved and needs pre-approval. Modeled here as $/ft² of glass.",
  },
  {
    id: "state-program",
    name: "State energy-agency program",
    category: "State",
    kind: "pctCost",
    value: 10,
    cap: 500_000,
    on: false,
    examples: "NYSERDA commercial/real-estate programs, Mass Save, Colorado Energy Office",
    note: "Often cost-share for deep retrofits or new-technology adoption.",
  },
  {
    id: "demo-grant",
    name: "Technology demonstration grant",
    category: "State",
    kind: "fixed",
    value: 250_000,
    cap: 0,
    on: false,
    examples: "NYSERDA innovation programs, state clean-energy centers, DOE building-technology demos",
    note: "Best for early flagship projects that will publish M&V data. Competitive and slow.",
  },
  {
    id: "179d",
    name: "Federal 179D deduction",
    category: "Federal",
    // The calculator must not turn an unverified deduction into project cash.
    // If a project qualifies, enter the verified net tax benefit as a fixed amount.
    kind: "fixed",
    value: 0,
    cap: 0,
    on: false,
    examples: "IRC §179D energy-efficient commercial buildings deduction",
    note: "Off by default. Enter only a tax-advisor-verified net benefit; eligibility, energy savings, certification, construction dates, and tax treatment must be confirmed. The deduction is unavailable for property whose construction begins after June 30, 2026.",
    source: "https://www.irs.gov/credits-deductions/energy-efficient-commercial-buildings-deduction",
  },
  {
    id: "federal-facility",
    name: "Federal / public-facility cost share",
    category: "Federal",
    kind: "pctCost",
    value: 0,
    cap: 0,
    on: false,
    examples: "GSA technology evaluations, DOE programs, ESPC/UESC contracts for public buildings",
    note: "Applies to public owners. Often funds evaluation or contracting structure rather than a rebate.",
  },
  {
    id: "local",
    name: "Local BPS / city program",
    category: "Local",
    kind: "fixed",
    value: 0,
    cap: 0,
    on: false,
    examples: "NYC Accelerator, Boston BERDO programs, DC BEPS incentives, Denver Energize",
    note: "Often technical help or low-cost loans rather than cash. Enter any cash value here.",
  },
];
