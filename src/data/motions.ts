// Relative imports so tests can load this module.
import { SEGMENTS } from "./segments.ts";
import type { AlternativeId } from "./gtm-strategy.ts";

export type Motion = {
  id: string;
  name: string;
  speed: number;
  scale: number;
  summary: string;
  prerequisites: string[];
  firstMove: string;
  // ICP segments this motion suits; a workshop judgment to revisit.
  fits: string[];
  // How the value proposition reaches the buyer in this motion. Workshop
  // wording, like segment positioning.
  positioning: {
    // Who brings the product to the buyer.
    carrier: string;
    // How the deal is sold.
    pitch: string;
    // What a partner gets, when someone other than the seller carries it.
    partnerGets?: string;
    // Alternatives this motion usually competes with.
    versus: AlternativeId[];
  };
};

export const MOTIONS: Motion[] = [
  {
    id: "direct-owner",
    fits: ["nyc-office-bc", "class-a-reposition", "hotels", "premium-venues"],
    name: "Direct sales to large owners",
    speed: 3,
    scale: 3,
    summary: "Enterprise selling to NYC-style owners with LL97 exposure, led by the free window assessment.",
    prerequisites: ["Repeatable building model", "Reference owners", "Dedicated AE + solutions engineer"],
    firstMove: "Pull the 200 worst LL97 office emitters with pre-1985 curtain walls and offer free window assessments.",
    positioning: {
      carrier: "Our account executives and solutions engineers",
      pitch: "A free window assessment of the owner's building opens the deal: glass types, energy use, penalty exposure, inserts vs full replacement, incentives and owner economics.",
      versus: ["do-nothing", "full-replacement"],
    },
  },
  {
    id: "land-expand",
    fits: ["nyc-office-bc", "class-a-reposition", "hospitals", "higher-ed", "athletic-campus", "public"],
    name: "Pilot-to-portfolio (land & expand)",
    speed: 2,
    scale: 5,
    summary: "One-floor or one-façade pilot with sensors, then a portfolio-wide contract.",
    prerequisites: ["Instrumented pilot kit", "Clear pilot → portfolio pricing", "Portfolio-level owners"],
    firstMove: "Package a fixed-price, 60-day 'one floor, measured' pilot with pre-agreed expansion terms.",
    positioning: {
      carrier: "Our team, starting with one building in a larger portfolio",
      pitch: "The first decision is small: one floor or façade at a fixed price, measured before and after, with expansion terms agreed up front.",
      versus: ["do-nothing"],
    },
  },
  {
    id: "glazier-channel",
    fits: ["nyc-office-bc", "multifamily", "historic", "hotels", "premium-venues", "k12"],
    name: "Certified installer channel",
    speed: 3,
    scale: 5,
    summary: "Glaziers and window contractors resell and install; we supply inserts and leads.",
    prerequisites: ["Install playbook + training", "Partner margin", "Warranty structure", "Lead-time reliability"],
    firstMove: "Sign 3 NYC glaziers to an exclusive-territory installer program with shared leads.",
    positioning: {
      carrier: "Trained glaziers and window contractors",
      pitch: "The buyer's glazier offers inserts for the existing windows, fitted by a trained crew, next to a glass swap or full replacement.",
      partnerGets: "A fast, low-disruption scope to sell, shared leads, install training and a partner margin.",
      versus: ["igu-swap", "full-replacement"],
    },
  },
  {
    id: "esco",
    fits: ["hospitals", "higher-ed", "athletic-campus", "public", "k12"],
    name: "ESCO / energy-as-a-service bundle",
    speed: 2,
    scale: 4,
    summary: "Envelope measure bundled with HVAC retrofits under performance contracts.",
    prerequisites: ["Measured savings ESCOs can guarantee", "HVAC-downsizing model"],
    firstMove: "Co-model one ESCO deal where the glass shrinks the HVAC scope and improves total payback.",
    positioning: {
      carrier: "ESCOs and performance contractors",
      pitch: "The glass goes into the performance contract as an envelope measure next to the HVAC work, modeled to show whether a lower load at the glass can shrink the equipment scope.",
      partnerGets: "An envelope measure that can shrink the HVAC scope and improve total payback, once measured savings are strong enough to guarantee.",
      versus: ["hvac-first"],
    },
  },
  {
    id: "cpace",
    fits: ["nyc-office-bc", "class-a-reposition", "hotels", "multifamily", "premium-venues"],
    name: "C-PACE / green-financing bundle",
    speed: 3,
    scale: 4,
    summary: "No upfront cost for the owner, through C-PACE or green loans.",
    prerequisites: ["Lender partners", "Third-party engineering review", "Savings-to-investment template"],
    firstMove: "Partner with one C-PACE capital provider in NY and pre-qualify the product category.",
    positioning: {
      carrier: "C-PACE capital providers and green lenders",
      pitch: "The owner pays nothing up front where the project qualifies: C-PACE or a green loan funds the inserts, judged on a savings-to-investment case with a third-party engineering review.",
      partnerGets: "A financeable envelope measure with an engineering-reviewed savings-to-investment case.",
      versus: ["do-nothing"],
    },
  },
  {
    id: "incentives",
    // Utility, state and federal programs reach commercial and institutional owners alike.
    fits: SEGMENTS.map((s) => s.id),
    name: "Utility, state & federal incentive programs",
    speed: 2,
    scale: 3,
    summary: "Get listed in utility, state and federal efficiency programs (e.g. the 179D commercial-building deduction) to cut net cost for any building owner.",
    prerequisites: ["Program eligibility", "M&V data that fits program rules"],
    firstMove: "Map every utility, NY / MA / CO and federal incentive the product qualifies for and price net of them.",
    positioning: {
      carrier: "Utility, state and federal efficiency programs",
      pitch: "The quote is net of the programs the building qualifies for, such as utility rebates and the federal 179D deduction, with eligibility confirmed for each project.",
      versus: ["do-nothing", "film"],
    },
  },
  {
    id: "public",
    fits: ["public", "k12", "higher-ed"],
    name: "Federal / public evaluation programs",
    speed: 1,
    scale: 5,
    summary: "Win third-party evaluations (e.g. GSA Green Proving Ground) to open public portfolios and build credibility.",
    prerequisites: ["Patience (multi-year)", "Procurement readiness"],
    firstMove: "Apply to the next technology-evaluation call with the hospital and Midtown data.",
    positioning: {
      carrier: "Third-party evaluations such as GSA Green Proving Ground, then public procurement",
      pitch: "A third-party evaluation comes first; public portfolios then buy an evaluated envelope measure they can procure and verify, bundled into ESPC or UESC contracts where it fits.",
      versus: ["do-nothing", "hvac-first"],
    },
  },
  {
    id: "spec-in",
    fits: ["historic", "liberal-arts", "premium-venues", "class-a-reposition", "hospitals"],
    name: "Architect / façade-consultant spec-in",
    speed: 1,
    scale: 4,
    summary: "Get written into specs so every retrofit bid includes inserts.",
    prerequisites: ["Spec language", "CEU content", "Long-term durability data"],
    firstMove: "Run CEU sessions at the top 20 NYC façade consultancies.",
    positioning: {
      carrier: "Architects and façade consultants",
      pitch: "An insert option is written into retrofit specs, so the design team brings it to the owner with the technical review already under way.",
      partnerGets: "Spec language, CEU content and certified ratings for each insert configuration to review early; each building still needs a window survey and code review.",
      versus: ["full-replacement", "igu-swap"],
    },
  },
];
