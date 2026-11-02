import { BRAND } from "../brand/index.ts";

export type Tier = "measured" | "modeled" | "capex" | "qualitative";

export const TIERS: Record<Tier, { label: string; blurb: string }> = {
  measured: {
    label: "Measured",
    blurb: "Field or pilot test at the window. Strongest evidence.",
  },
  modeled: {
    label: "Modeled",
    blurb: "Projection or economic model. Not post-install utility data.",
  },
  capex: {
    label: "Capex avoidance",
    blurb: "Cost comparison vs full window or façade replacement.",
  },
  qualitative: {
    label: "Qualitative",
    blurb: "Described benefit with no published number.",
  },
};

export type Claim = { text: string; tier: Tier };

export type CaseStudy = {
  id: string;
  name: string;
  segment: string;
  // Public category evidence about other vendors' products, not the brand's own.
  benchmark?: boolean;
  // Invented demo data, shown with a label.
  illustrative?: boolean;
  // Absent for illustrative case studies.
  source?: string;
  sourceLabel?: string;
  relatedSources?: { label: string; href: string }[];
  checkedOn: string;
  claims: Claim[];
  caveat: string;
};

export const CASE_STUDIES: CaseStudy[] = BRAND.evidence.caseStudies;

export const SAFE_TO_SAY = BRAND.evidence.safeToSay;

export const DONT_SAY = BRAND.evidence.dontSay;

export const SAVINGS_DRIVERS = [
  "Glazing area and orientation",
  "Baseline glass and frame condition",
  "Air leakage",
  "Climate and weather",
  "Shading and solar heat-gain coefficient",
  "HVAC equipment, controls, and schedules",
  "Occupancy and internal loads",
  "Whether the envelope upgrade lets HVAC be downsized",
];

// Where the workbench model departs from, or fills a gap in, the published
// figures. Shown on the Evidence page and given to the AI co-author.
export type ModelVariance = {
  id: string;
  topic: string;
  // What the company and the public benchmarks say.
  published: string;
  sources: { label: string; href: string }[];
  model: string;
  why: string;
  closeIt: string;
};

export const MODEL_VARIANCES: ModelVariance[] = BRAND.evidence.modelVariances;
