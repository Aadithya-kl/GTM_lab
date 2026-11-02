import type { BetId } from "../data/bets.ts";
import type { CaseStudy, ModelVariance } from "../data/evidence.ts";
import type { PrimaryBuyer } from "../data/segments.ts";
import type { DealTier } from "../data/tiers.ts";

// A brand pack is everything company-specific: who sells, what, with which
// claims, prices and competitors. The vertical logic (LL97, grading,
// economics) reads it and stays the same for every brand.

export type Source = { id: string; label: string; url: string; kind: string };

export type Research = {
  reviewedOn: string;
  positioning: {
    category: string;
    headline: string;
    valueProposition: string;
    positioningStatement: string;
    messagePillars: { id: string; title: string; detail: string }[];
    narrative: string;
    thesis: string;
    leadMessage: string;
    segmentSignal: string;
  };
  buyerMessages: { buyer: string; personaId: string; message: string }[];
  // Claims a rep might repeat, each with how far it can be trusted.
  publicEvidence: { id: string; claim: string; status: string; sourceIds: string[] }[];
  founderResearch?: { credential: string; summary: string; gtmUse: string; sourceIds: string[] };
  openQuestions: { question: string; bet: BetId }[];
  sources: Source[];
};

// What a buyer would do instead. The ids are shared by segments and motions.
export type AlternativeId = "do-nothing" | "full-replacement" | "igu-swap" | "secondary-glazing" | "film" | "hvac-first";

export type Vendor = { name: string; url: string; asOf: string; note: string };

export type Alternative = {
  id: AlternativeId;
  name: string;
  // Reads after "Unlike …" in a positioning statement.
  short: string;
  choseWhen: string;
  weWin: string;
  walkAway: string;
  // Named companies in this alternative, with a public source each.
  vendors?: Vendor[];
};

export type BuyerPositioning = {
  // Plural noun for labels, e.g. "Positioning statement for owners".
  audience: string;
  valueProposition: string;
  // Compose a positioning statement like a segment's: "For …", "who …",
  // "Unlike <alternatives>, …".
  who: string;
  need: string;
  angle: string;
  versus: AlternativeId[];
  // A message pillar id from the research.
  leadPillar: string;
  // What each message pillar means to this buyer, by pillar id.
  pillarLines: Record<string, string>;
  // Public evidence ids to cite first.
  proofFirst: string[];
};

export type OfferStep = { id: string; name: string; buyerGets: string; weTrack: string; bets: BetId[] };

export type Brand = {
  // Prefix for browser storage keys.
  id: string;
  appName: string;
  company: string;
  product: {
    name: string;
    category: string;
    oneLiner: string;
    // How the product works, after the company name: "Clearline adds …".
    mechanism: string;
    // What every positioning statement promises: "Clearline is … that <valueLine>".
    valueLine: string;
    // The free first step every deal opens with.
    offer: string;
  };
  // Null for a private client deployment: no banner, internal disclaimer.
  demo: { banner: string; disclaimer: string } | null;
  home: { thesis: string; risks: string[] };
  research: Research;
  evidence: { caseStudies: CaseStudy[]; safeToSay: string; dontSay: string; modelVariances: ModelVariance[] };
  pricing: DealTier[];
  // How the installed $/ft² splits into quote lines; shares sum to 1.
  quoteSplit: { id: string; category: "materials" | "labor" | "reserve"; description: string; share: number }[];
  strategy: {
    alternatives: Alternative[];
    buyerPositioning: Record<PrimaryBuyer, BuyerPositioning>;
    offerLadder: OfferStep[];
    talkTrack: { beat: string; line: string }[];
  };
  // The project named in pressure-test question p2.
  flagship: string;
  theme: { light: { accent: string; accentInk: string }; dark: { accent: string; accentInk: string } };
};
