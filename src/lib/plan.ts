import market from "@/data/nyc-market.json";
import { BRAND } from "@/brand";
import { PERSONAS } from "@/data/personas";
import { CASE_STUDIES, DONT_SAY, SAFE_TO_SAY } from "@/data/evidence";
import { FLOW } from "@/data/flow";
import type { WorkbenchState } from "@/lib/store";
import { icpSamTypes, pressureSummary, rankMotions, rankSegments } from "@/lib/scoring";
import { dealCost, financingView, scenarios } from "@/lib/economics";
import { marketSize, type TypeAggregate } from "@/lib/market";
import { LEAD_STATUSES } from "@/lib/leads";
import { normalizeQuote, quoteTotals } from "@/lib/quote";
import { gradedProspects } from "@/lib/prospects";
import { positioningFor } from "@/lib/positioning";
import { COMPANY_RESEARCH } from "@/data/company-research";
import { sectionStatus, type NextStep, type SectionId, type SectionStatus } from "@/lib/plan-draft";
import { cfoCase, cfoObjections, openSummary, review } from "@/lib/red-team";
import { usd, years } from "@/lib/format";

// Used until the team accepts its own next steps.
const DEFAULT_NEXT_STEPS: NextStep[] = [
  {
    owner: "Project and M&V lead",
    action: `Confirm ${BRAND.flagship}: installation, occupancy and an independent measurement plan, with a date for first results.`,
    due: "",
  },
  {
    owner: "Finance and operations lead",
    action: "Replace placeholder price, replacement cost, utility split, incentive and capacity inputs with comparable quotes and verified eligibility.",
    due: "",
  },
  {
    owner: "GTM lead",
    action: "Validate one city and segment with a named account list and a tracked assessment-to-contract pilot, and name the segment to defer.",
    due: "",
  },
];

export const STATUS_LABEL: Record<SectionStatus, string> = {
  evidenced: "Evidenced",
  assumed: "Assumptions",
  missing: "Missing",
};

export type PlanFact = { label: string; value: string };
export type PlanSection = {
  id: SectionId;
  n: number;
  label: string;
  question: string;
  status: SectionStatus;
  href: string;
  editLabel: string;
  summary: string;
  facts: PlanFact[];
  note: string;
};

const stage = (id: SectionId) => FLOW.find((s) => s.id === id)!;

export function buildPlan(state: WorkbenchState) {
  const segments = rankSegments(state).slice(0, 3);
  const motions = rankMotions(state);
  const lead = motions.find((m) => m.motion.id === state.primaryMotion) ?? motions[0];
  const secondary = motions.find((m) => m.motion.id !== lead.motion.id)!;
  // Inline rather than pricingOf(): the store is a client module and this also runs on the server.
  const deal = dealCost(state.econ, { tiers: state.tiers, tierBasis: state.tierBasis, useTierPricing: state.useTierPricing, programs: state.programs });
  const econ = scenarios(state.econ, deal.netCost);
  const fin = financingView(deal.netCost - econ.base.operatorCost, state.financing, econ.base.ownerBenefit);
  const pressure = pressureSummary(state);
  const blockers = [
    ...pressure.blockers.filter((q) => state.answers[q.id]?.rag === "red"),
    ...pressure.blockers.filter((q) => state.answers[q.id]?.rag !== "red"),
  ].slice(0, 5);

  // Illustrative demo case studies are never evidence.
  const claims = CASE_STUDIES.filter((c) => !c.illustrative).flatMap((c) => c.claims);
  const measured = claims.filter((c) => c.tier === "measured").length;

  const marketPrice = state.market.priceMode === "economics" ? deal.pricePerSqft : state.market.customPrice;
  const size = marketSize(market.byType as Record<string, TypeAggregate>, state.market, marketPrice, {
    icpTypes: icpSamTypes(state),
    capacitySqft: state.capacitySqft,
  });
  const prospects = gradedProspects(state);
  const gradeA = prospects.filter((p) => p.g.grade === "A").length;

  const leads = Object.values(state.leads);
  const pipeline = LEAD_STATUSES.map((s) => ({ ...s, count: leads.filter((l) => l.status === s.id).length })).filter((s) => s.count > 0);
  const quote = state.quote ? quoteTotals(normalizeQuote(state.quote), deal.incentiveTotal) : null;
  const positioning = segments[0] ? positioningFor(segments[0].seg, lead.motion) : null;

  const draft = state.planDraft;
  const decision = draft.decision.trim();
  const suggestedDecision = `Lead with ${lead.motion.name} into ${segments[0]?.seg.name ?? "the top segment"}, starting from the ${gradeA} A-grade NYC prospects, and close "${blockers[0]?.q ?? "the top proof gap"}" before scaling.`;
  const nextSteps = draft.nextSteps.length > 0 ? draft.nextSteps : DEFAULT_NEXT_STEPS;
  const redTeam = review([...cfoObjections(cfoCase(state)), ...(state.redTeam.ai?.objections ?? [])], state.redTeam.responses);

  const section = (id: SectionId, rest: Omit<PlanSection, "id" | "n" | "label" | "question" | "status" | "note">, hasInputs: boolean): PlanSection => ({
    id,
    n: stage(id).n,
    label: stage(id).label,
    question: stage(id).question,
    status: sectionStatus(id, state.answers, hasInputs, decision),
    note: draft.notes[id] ?? "",
    ...rest,
  });

  const sections: PlanSection[] = [
    section("proof", {
      href: "/pressure-test",
      editLabel: "Pressure test",
      summary: `${measured} of ${claims.length} published claims are measured; the rest are modeled or qualitative.`,
      facts: [
        { label: "Measured claims", value: `${measured} of ${claims.length}` },
        { label: "Pressure test", value: `${pressure.green} green · ${pressure.amber} amber · ${pressure.red} red · ${pressure.unrated} open` },
        { label: "Top blocker", value: blockers[0]?.q ?? "None" },
      ],
    }, false),
    section("target", {
      href: "/icp",
      editLabel: "ICP & motion",
      summary: `${segments[0]?.seg.name ?? "No segment"} leads at ${segments[0]?.score ?? 0}/100; ${gradeA} A-grade buildings in the NYC sample.`,
      facts: [
        { label: "Positioning", value: positioning ? `${COMPANY_RESEARCH.positioning.headline} ${positioning.statement}` : COMPANY_RESEARCH.positioning.headline },
        { label: "Top segments", value: segments.map((s) => `${s.seg.name} (${s.score})`).join(" · ") },
        {
          label: "SOM per year",
          value: size.somCapped
            ? `${usd(size.somAnnual)}, capped at install capacity (${state.market.somSharePct}% of SAM would be ${usd(size.somByShare)})`
            : `${usd(size.somAnnual)} (${state.market.somSharePct}% of SAM)`,
        },
        { label: "Graded prospects", value: `${gradeA} A-grade · ${state.prospects.length} picked for BDR` },
        { label: "First calls", value: prospects.slice(0, 3).map((p) => p.b.name).join(" · ") },
      ],
    }, state.prospects.length > 0),
    section("gtm", {
      href: "/economics",
      editLabel: "Economics",
      summary: `${lead.motion.name}; owner payback ${years(econ.base.paybackYears)} on ${state.econSource?.name ?? "an illustrative building"}.`,
      facts: [
        { label: "Lead motion", value: `${lead.motion.name}, then test ${secondary.motion.name}` },
        { label: "Reference deal", value: `${usd(deal.netCost)} net · ${deal.tier.name} default price band · ${state.econSource?.name ?? "illustrative building"}` },
        { label: "Owner / operator NPV", value: `${usd(econ.base.npv)} / ${usd(econ.base.operatorNpv)}` },
        { label: "Quote", value: quote ? `${usd(quote.outTheDoor)} out the door` : "Not built yet" },
        { label: "BDR pipeline", value: pipeline.length ? pipeline.map((s) => `${s.count} ${s.label.toLowerCase()}`).join(" · ") : "No leads yet" },
      ],
    }, state.econSource !== null),
    section("decide", {
      href: "/plan",
      editLabel: "Plan",
      summary: decision || suggestedDecision,
      facts: [
        { label: "Risks", value: draft.risks.length ? `${draft.risks.length} accepted` : "None accepted yet" },
        { label: "Next steps", value: draft.nextSteps.length ? `${draft.nextSteps.length} accepted` : "Suggested defaults" },
        { label: "Owner CFO red team", value: `${redTeam.verdict}: ${openSummary(redTeam.counts)}` },
      ],
    }, false),
  ];

  return { sections, segments, lead, secondary, deal, econ, fin, pressure, blockers, decision, suggestedDecision, nextSteps, risks: draft.risks, market: size, positioning, redTeam };
}

export type Plan = ReturnType<typeof buildPlan>;

export function planMarkdown(state: WorkbenchState) {
  const p = buildPlan(state);
  const e = p.econ;
  const drafted = state.planDraft.updatedAt ? " _(drafted with AI or by hand, reviewed)_" : "";
  const sectionLines = (id: SectionId) => {
    const s = p.sections.find((x) => x.id === id)!;
    return [
      `## ${s.n}. ${s.label}: ${s.question}`,
      `_Status: ${STATUS_LABEL[s.status]}_`,
      "",
      ...s.facts.map((f) => `- **${f.label}:** ${f.value}`),
      ...(s.note ? ["", `> ${s.note}`] : []),
      "",
    ];
  };
  const lines: string[] = [
    `# ${BRAND.company} GTM Plan (draft)`,
    "",
    `**Decision:** ${p.decision || `${p.suggestedDecision} _(suggested, not yet accepted)_`}${p.decision ? drafted : ""}`,
    "",
    ...sectionLines("proof"),
    "### Top blockers",
    ...p.blockers.map((q) => {
      const a = state.answers[q.id];
      const status = a?.rag === "red" ? "RED" : "UNRATED";
      return `- [${status}] ${q.q}\n  - Green looks like: ${q.green}${a?.answer ? `\n  - Answer: ${a.answer}` : ""}${a?.evidence ? `\n  - Evidence / owner: ${a.evidence}` : ""}`;
    }),
    "",
    ...sectionLines("target"),
    "### Positioning",
    `**${COMPANY_RESEARCH.positioning.headline}**`,
    "",
    p.positioning?.statement ?? COMPANY_RESEARCH.positioning.positioningStatement,
    "",
    ...COMPANY_RESEARCH.positioning.messagePillars.map((m) => `- **${m.title}:** ${m.detail}`),
    ...(p.positioning ? ["", `Main alternatives: ${p.positioning.versus.map((a) => `${a.name} (we win when: ${a.weWin})`).join("; ")}`] : []),
    "",
    "### Ideal customer profile (top 3)",
    ...p.segments.flatMap(({ seg, score }, i) => [
      `${i + 1}. **${seg.name}** (fit ${score}/100): ${seg.firmographics}`,
      `   - Triggers: ${seg.triggers.join("; ")}`,
      `   - Disqualify if: ${seg.disqualifiers.join("; ")}`,
      `   - Find them: ${seg.findThem}`,
      `   - Primary buyer: ${seg.primaryBuyer}. ${seg.ownership.structure} Utilities: ${seg.ownership.utilities} Capex: ${seg.ownership.capex}`,
      ...seg.decisionMakers.map((d) => `     - ${d.title} (${d.side}, ${d.role}): ${d.motive}. Find: ${d.findThem}`),
    ]),
    "",
    "### Buying committee messages",
    ...PERSONAS.map((x) => `- **${x.title}:** ${state.messages[x.id] ?? x.message}`),
    "",
    ...sectionLines("gtm"),
    "### Go-to-market motion",
    `- **Working hypothesis:** ${p.lead.motion.name} (subjective speed ${p.lead.speed}/5, scale ${p.lead.scale}/5). First move: ${p.lead.motion.firstMove}`,
    `  - Needs first: ${p.lead.motion.prerequisites.join("; ")}`,
    `- **Test next:** ${p.secondary.motion.name}. First move: ${p.secondary.motion.firstMove}`,
    "",
    "### Reference deal economics (modeled, not measured)",
    `- Default price band: ${p.deal.tier.name} (${state.econ.glassSqft.toLocaleString()} ft² glass at $${p.deal.pricePerSqft}/ft²)`,
    `- Gross cost ${usd(p.deal.grossCost)}, incentives ${usd(p.deal.incentiveTotal)} (${p.deal.lines.filter((l) => l.amount > 0).map((l) => `${l.program.name} ${usd(l.amount)}`).join("; ") || "none"}), net ${usd(p.deal.netCost)}`,
    `- Total savings ${usd(p.deal.incentiveTotal + e.base.pvEnergySavings)} (incentives + PV of whole-building energy OPEX savings)`,
    `- Base case (${e.base.savingsPct}% savings): ${usd(e.base.ownerBenefit)}/yr owner benefit; owner payback ${years(e.base.paybackYears)}`,
    `- Stress case (${e.half.savingsPct}% savings): ${usd(e.half.ownerBenefit)}/yr owner benefit; owner payback ${years(e.half.paybackYears)}`,
    `- Lifecycle (${state.econ.analysisYears} yrs @ ${state.econ.discountRatePct}%): owner NPV ${usd(e.base.npv)}; operator NPV ${usd(e.base.operatorNpv)}; whole-building NPV ${usd(e.base.wholeBuildingNpv)}`,
    ...(state.financing.on
      ? [`- Financed ${state.financing.pctFinanced}% at ${state.financing.rate}% over ${state.financing.termYears} yrs: ${usd(p.fin.upfront)} upfront, ${usd(p.fin.netCashFlow)}/yr net cash flow (base)`]
      : []),
    "",
    `## 4. Decide: risks and next steps${state.planDraft.nextSteps.length ? "" : " (suggested; assign owners and dates)"}`,
    ...(p.risks.length ? ["### Risks", ...p.risks.map((r) => `- ${r}`), ""] : []),
    "### Owner CFO red team",
    `**Would the owner's CFO sign?** ${p.redTeam.verdict} (${openSummary(p.redTeam.counts)})`,
    ...p.redTeam.open.map((o) => `- [${o.severity}] ${o.title}: "${o.quote}" To answer: ${o.toAnswer}`),
    "",
    "### Next steps",
    ...p.nextSteps.map((s, i) => `${i + 1}. ${s.action}${s.owner ? ` **Owner:** ${s.owner}.` : ""}${s.due ? ` **Due:** ${s.due}.` : ""}`),
    ...(state.planDraft.notes.decide ? ["", `> ${state.planDraft.notes.decide}`] : []),
    "",
    "## Messaging guardrail",
    `Say: ${SAFE_TO_SAY}`,
    `Don't say: ${DONT_SAY}`,
  ];
  return lines.join("\n");
}
