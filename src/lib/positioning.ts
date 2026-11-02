import type { PrimaryBuyer, Segment } from "../data/segments.ts";
import type { Motion } from "../data/motions.ts";
import { ALTERNATIVES, BUYER_POSITIONING, type AlternativeId } from "../data/gtm-strategy.ts";
import { CASE_STUDIES, type CaseStudy, type Tier } from "../data/evidence.ts";
import { COMPANY_RESEARCH } from "../data/company-research.ts";
import { BRAND } from "../brand/index.ts";

const P = COMPANY_RESEARCH.positioning;
const CATEGORY = P.category.charAt(0).toLowerCase() + P.category.slice(1);

// What every positioning statement promises, in the brand's own terms.
export const VALUE_LINE = BRAND.product.valueLine;

const TIER_ORDER: Tier[] = ["measured", "modeled", "capex", "qualitative"];

// The strongest kind of evidence a case study offers.
export function strongestTier(cs: CaseStudy): Tier {
  return TIER_ORDER.find((t) => cs.claims.some((c) => c.tier === t)) ?? "qualitative";
}

function joinOr(items: string[]) {
  return items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}

const alternatives = (ids: AlternativeId[]) => ids.map((id) => ALTERNATIVES.find((a) => a.id === id)!).filter(Boolean);

// Positioning for one segment: the statement's parts, the alternatives it is
// compared with, the references to cite and who signs or can block.
export function positioningFor(seg: Segment, motion?: Pick<Motion, "name">) {
  const { who, need, angle } = seg.positioning;
  const versus = alternatives(seg.positioning.versus);
  const references = seg.positioning.references.map((id) => CASE_STUDIES.find((c) => c.id === id)!).filter(Boolean);
  const unlike = joinOr(versus.map((a) => a.short));
  return {
    who,
    need,
    angle,
    category: CATEGORY,
    unlike,
    versus,
    references,
    signs: seg.decisionMakers.filter((d) => d.role === "signs").map((d) => d.title),
    blocks: seg.decisionMakers.filter((d) => d.role === "blocks").map((d) => d.title),
    statement: `For ${who} who ${need}, ${BRAND.company} is ${CATEGORY} that ${VALUE_LINE}. Unlike ${unlike}, ${angle}.`,
    motionLine: `${motion ? `Lead with ${motion.name}` : "Lead with the chosen motion"}, and open every deal with ${BRAND.product.offer}.`,
  };
}

export type Positioning = ReturnType<typeof positioningFor>;

// The value proposition for the buyer who leads the deal and the motion that
// carries it. With neither, it is the company-level wording from the research.
export function valuePropositionFor(buyer: PrimaryBuyer | "all", motion?: Pick<Motion, "name" | "positioning">) {
  const b = buyer === "all" ? null : BUYER_POSITIONING[buyer];
  const proofRank = (id: string) => {
    const i = b ? b.proofFirst.indexOf(id) : -1;
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return {
    audience: b?.audience ?? null,
    valueProposition: b?.valueProposition ?? P.valueProposition,
    // The buyer's lead pillar first, then the research order.
    pillars: P.messagePillars
      .map((p) => ({ ...p, lead: p.id === b?.leadPillar, line: b?.pillarLines[p.id] ?? null }))
      .sort((x, y) => Number(y.lead) - Number(x.lead)),
    evidence: COMPANY_RESEARCH.publicEvidence
      .map((e) => ({ ...e, lead: proofRank(e.id) !== Number.MAX_SAFE_INTEGER }))
      .sort((x, y) => proofRank(x.id) - proofRank(y.id)),
    statement: b ? `For ${b.who} who ${b.need}, ${BRAND.company} is ${CATEGORY} that ${VALUE_LINE}. Unlike ${joinOr(alternatives(b.versus).map((a) => a.short))}, ${b.angle}.` : null,
    channel: motion ? { name: motion.name, carrier: motion.positioning.carrier, pitch: motion.positioning.pitch, partnerGets: motion.positioning.partnerGets ?? null, alternatives: alternatives(motion.positioning.versus) } : null,
    // What the buyer and the motion are weighed against.
    versus: [...new Set([...(b?.versus ?? []), ...(motion?.positioning.versus ?? [])])],
  };
}
