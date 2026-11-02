// The site's working order. Nav, home page steps and page kickers read from here.
import { BRAND } from "../brand/index.ts";

export type FlowPage = { href: string; label: string; title: string; blurb: string; ai?: boolean };
// Each stage names a business outcome: question is the one sentence it answers,
// deliverable what you leave it with. scope: a note shown under the header of
// every page in the stage. Ids stay fixed; saved sidebar state keys on them.
export type FlowStage = { id: string; n: number; label: string; question: string; deliverable: string; scope?: string; pages: FlowPage[] };

export const FLOW: FlowStage[] = [
  {
    id: "proof",
    n: 1,
    label: "Validate",
    question: `What can ${BRAND.company} prove today, and what is still modeled?`,
    deliverable: "An evidence ledger: what's measured, what's modeled, and what reps can say.",
    pages: [{ href: "/evidence", label: "Evidence ledger", title: "Evidence ledger", blurb: "What's measured vs modeled, and what reps can say." }],
  },
  {
    id: "target",
    n: 2,
    label: "Define",
    question: "Who should we sell to, and how big is the opportunity?",
    deliverable: "An ICP and sales motion, a sized market, and a ranked list of NYC prospects.",
    scope:
      "NYC prospects. Every page in this step is built for New York City buildings: the prospects come from NYC's LL84 energy filings and are scored against Local Law 97 limits.",
    pages: [
      { href: "/icp", label: "ICP & sales motion", title: "ICP, positioning & GTM", blurb: "Value proposition and positioning, segments ranked by fit, what to say to each buyer, and the motion to lead with." },
      { href: "/market", label: "Market sizing", title: "Market sizing: TAM, SAM, SOM", blurb: "How big the market is, from NYC filings or your own numbers." },
      { href: "/accounts", label: "NYC prospects", title: "NYC prospects", blurb: "Real buildings graded by fit, deal size, LL97 exposure and pros, with owners and contacts." },
      { href: "/personas", label: "Buyer personas", title: "Buyer personas", blurb: "Who signs, who can block, and what proof each needs." },
      { href: "/pressure-test", label: "Pressure test", title: "Founder pressure test", blurb: "26 diligence questions and what a good answer looks like." },
    ],
  },
  {
    id: "gtm",
    n: 3,
    label: "Build",
    question: "Does the deal pay off, and can we win it?",
    deliverable: "A commercial model: deal economics, customer savings, prices and quotes, and qualified outbound.",
    pages: [
      { href: "/economics", label: "Deal economics", title: "Deal economics", blurb: "Cost, savings, payback and NPV for owner and operator, with confidence intervals." },
      { href: "/savings", label: "Customer savings", title: "Seasonal savings calculator", blurb: "Monthly, building-specific energy savings valued at historical New York commercial prices." },
      { href: "/bdr", label: "BDR workspace", title: "BDR workspace", blurb: "Qualify prospects from the NYC prospects list: intent signals, contacts, BANT, activity log and tailored outreach.", ai: true },
      { href: "/quote", label: "Sales quote", title: "Quote builder", blurb: "Line-item quote from the economics, with a discount per line and its effect on owner payback." },
      { href: "/tiers", label: "Pricing assumptions", title: "Pricing assumptions & deal mix", blurb: "Default price per ft² by deal size; see revenue and capacity needed." },
    ],
  },
  {
    id: "decide",
    n: 4,
    label: "Decide",
    question: "Is it worth pursuing, and what happens next?",
    deliverable: "A go / no-go decision and an execution plan, stress-tested by a skeptical owner's CFO.",
    pages: [
      { href: "/plan", label: "Execution plan", title: "Execution plan & decision", blurb: "One plan from every step, with an AI co-author that drafts the decision, risks and next steps for you to accept.", ai: true },
      { href: "/red-team", label: "Adversarial review", title: "Owner CFO red team", blurb: "A skeptical owner's CFO attacks the plan: live checks on your numbers plus an AI review. Answer each objection or add it to the plan's risks.", ai: true },
    ],
  },
];

export const FLOW_PAGES = FLOW.flatMap((s) => s.pages.map((p) => ({ ...p, stage: s })));

export function stageOf(path: string) {
  return FLOW.find((s) => s.pages.some((p) => p.href === path)) ?? null;
}

// "Step 2 · Target · ICP builder" for a page header.
export function kickerFor(href: string) {
  const p = FLOW_PAGES.find((x) => x.href === href);
  return p ? `Step ${p.stage.n} · ${p.stage.label} · ${p.title}` : "";
}

export function scopeFor(href: string) {
  return stageOf(href)?.scope;
}

export function nextPage(path: string) {
  const i = FLOW_PAGES.findIndex((p) => p.href === path);
  return i >= 0 ? FLOW_PAGES[i + 1] ?? null : FLOW_PAGES[0];
}
