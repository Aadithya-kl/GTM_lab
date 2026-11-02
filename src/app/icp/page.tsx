"use client";

import Link from "next/link";
import { useState } from "react";
import { BETS } from "@/data/bets";
import { CRITERIA, CRITERION_GROUPS, type BuyerRole, type CriterionGroup, type BuyerSide, type PrimaryBuyer } from "@/data/segments";
import { PERSONAS } from "@/data/personas";
import { MOTIONS } from "@/data/motions";
import { ALTERNATIVES, OFFER_LADDER, TALK_TRACK } from "@/data/gtm-strategy";
import { COMPANY_RESEARCH as R, RESEARCH_REVIEWED_ON } from "@/data/company-research";
import { DONT_SAY, SAFE_TO_SAY } from "@/data/evidence";
import { kickerFor, scopeFor } from "@/data/flow";
import { BRAND } from "@/brand";
import { pricingOf, useWorkbench } from "@/lib/store";
import { rankMotions, rankSegments, segmentPositions } from "@/lib/scoring";
import { dealCost, scenarios } from "@/lib/economics";
import { positioningFor, strongestTier, VALUE_LINE, valuePropositionFor, type Positioning } from "@/lib/positioning";
import { usd, years } from "@/lib/format";
import { Card, PageHeader, TierBadge } from "@/components/ui";
import { MotionLab } from "@/components/motion-lab";
import { Quadrant } from "@/components/quadrant";

const BET_NUMBER = Object.fromEntries(BETS.map((b, i) => [b.id, i + 1]));
const BET_TITLE = Object.fromEntries(BETS.map((b) => [b.id, b.title]));
const PERSONA = Object.fromEntries(PERSONAS.map((p) => [p.id, p]));

const GROUP_COLOR: Record<CriterionGroup, string> = {
  owner: "bg-accent",
  operator: "bg-accent/50",
  capital: "bg-ink/55",
  sales: "bg-muted/45",
};

const BUYER_LABEL: Record<PrimaryBuyer, string> = {
  owner: "Owner-led",
  operator: "Operator-led",
  joint: "Owner + operator",
};

const BUYER_STYLE: Record<PrimaryBuyer, string> = {
  owner: "border-accent/40 text-accent",
  operator: "border-line text-ink",
  joint: "border-line text-muted",
};

const SIDES: { id: BuyerSide; label: string; hint: string }[] = [
  { id: "owner", label: "Owner side", hint: "Owns the envelope: asset value, NOI, capex, penalties" },
  { id: "operator", label: "Operator side", hint: "Runs the building and pays utilities: opex, comfort, uptime" },
  { id: "capital", label: "Capital", hint: "Funds or finances the project" },
  { id: "influencer", label: "Influencers & gatekeepers", hint: "Specify, approve or block" },
];
const SIDE_LABEL = Object.fromEntries(SIDES.map((s) => [s.id, s.label])) as Record<BuyerSide, string>;

// Red only where the role can stop the deal.
const ROLE_STYLE: Record<BuyerRole, string> = {
  signs: "bg-accent/10 text-accent",
  approves: "bg-panel-2 text-ink",
  blocks: "bg-red/10 text-red",
  influences: "bg-panel-2 text-muted",
};
const ROLE_ORDER: BuyerRole[] = ["signs", "approves", "blocks", "influences"];

const CORNERS: [string, string, string, string] = [
  "Valuable, hard to close: build proof first",
  "Valuable and winnable: lead here",
  "Neither: deprioritize",
  "Easy but small: fill-in deals",
];

const SECTIONS = [
  { href: "#positioning", label: "1 Positioning" },
  { href: "#segments", label: "2 Segments" },
  { href: "#messaging", label: "3 Messaging" },
  { href: "#motions", label: "4 GTM motion" },
  { href: "#bets", label: "5 Bets & proof" },
  { href: "#sources", label: "Sources" },
];
const SECTION_IDS = SECTIONS.map((s) => s.href.slice(1));

const shortName = (name: string) => name.split(/[(:]/)[0].trim();
const listAnd = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

function ProofToCite({ label, references, className }: { label: string; references: Positioning["references"]; className: string }) {
  return (
    <p className={`flex flex-wrap items-center gap-1.5 text-xs text-muted ${className}`}>
      <span className="font-medium text-ink">{label}</span>
      {references.length === 0 ? (
        <span>none in this segment yet; a measured pilot creates the first reference.</span>
      ) : (
        references.map((cs) => (
          <Link key={cs.id} href="/evidence" className="inline-flex items-center gap-1 hover:text-accent">
            {cs.name}{cs.illustrative ? " (illustrative)" : ""} <TierBadge tier={strongestTier(cs)} />
          </Link>
        ))
      )}
    </p>
  );
}

type Fold = { id: string; collapsed: boolean; onToggle: () => void };

function CollapseButton({ id, collapsed, onToggle }: Fold) {
  return (
    <button onClick={onToggle} aria-expanded={!collapsed} aria-controls={id} className="no-print ml-auto mt-1 shrink-0 rounded-md border border-line px-2.5 py-1 text-xs text-muted hover:border-accent hover:text-ink">
      {collapsed ? "Expand" : "Collapse"}
    </button>
  );
}

function SectionHead({ n, kicker, title, children, ...fold }: Fold & { n: number; kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-ink">{n}</span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{kicker}</p>
        <h2 className="text-2xl font-semibold tracking-tight text-balance">{title}</h2>
        {children && !fold.collapsed && <p className="mt-1 max-w-3xl text-sm text-muted">{children}</p>}
      </div>
      <CollapseButton {...fold} />
    </div>
  );
}

function SourceLinks({ ids }: { ids: readonly string[] }) {
  return (
    <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
      {ids.map((id) => {
        const source = R.sources.find((item) => item.id === id);
        return source ? (
          <a key={id} href={source.url} target="_blank" rel="noreferrer" className="text-xs text-accent hover:underline">
            {source.label} ↗
          </a>
        ) : null;
      })}
    </span>
  );
}

export default function IcpPage() {
  const { state, update } = useWorkbench();
  const ranked = rankSegments(state);
  const [open, setOpen] = useState<string | null>(ranked[0]?.seg.id ?? null);
  const [weightsOpen, setWeightsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  // What the segment map selects drives the rest of the page.
  const [pick, setPick] = useState<{ segment?: string; corner?: number }>({});
  const [buyer, setBuyer] = useState<PrimaryBuyer | "all">("all");
  const [channel, setChannel] = useState<string>("all");
  // A collapsed section keeps only its heading row, the section's first child.
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const toggleSection = (id: string) =>
    setCollapsed((c) => {
      const next = new Set(c);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const expand = (id: string) => setCollapsed((c) => (c.has(id) ? new Set([...c].filter((x) => x !== id)) : c));
  const fold = (id: string): Fold => ({ id, collapsed: collapsed.has(id), onToggle: () => toggleSection(id) });
  const foldClass = (id: string) => (collapsed.has(id) ? " [&>*:not(:first-child)]:hidden" : "");

  const positions = segmentPositions(state);
  const posById = Object.fromEntries(positions.map((p) => [p.seg.id, p]));
  const cornerOf = (id: string) => {
    const p = posById[id];
    return (p.value >= 3 ? 0 : 2) + (p.ease >= 3 ? 1 : 0);
  };
  const passes = (id: string, b: PrimaryBuyer | "all", c: string) =>
    (b === "all" || ranked.find((x) => x.seg.id === id)?.seg.primaryBuyer === b) && (c === "all" || !!MOTIONS.find((m) => m.id === c)?.fits.includes(id));
  const passesFilters = (id: string) => passes(id, buyer, channel);
  // A buyer or channel that rules out the focused segment clears the focus.
  const chooseBuyer = (b: PrimaryBuyer | "all") => {
    setBuyer(b);
    if (pick.segment && !passes(pick.segment, b, channel)) setPick({});
  };
  const chooseChannel = (c: string) => {
    setChannel(c);
    if (pick.segment && !passes(pick.segment, buyer, c)) setPick({});
  };
  const pickSegment = (id: string) => {
    setPick((p) => (p.segment === id ? {} : { segment: id }));
    setOpen(id);
  };
  const visible = ranked.filter(({ seg }) => passesFilters(seg.id) && (pick.segment ? seg.id === pick.segment : pick.corner === undefined || cornerOf(seg.id) === pick.corner));
  const focus = visible[0] ?? null;
  const focusLabel = pick.segment ? focus?.seg.name : pick.corner !== undefined ? CORNERS[pick.corner].split(":")[0] : focus?.seg.name;
  const fitIds = new Set(MOTIONS.filter((m) => visible.some(({ seg }) => m.fits.includes(seg.id))).map((m) => m.id));
  const motionsRanked = rankMotions(state);
  const lead = motionsRanked.find((m) => m.motion.id === state.primaryMotion);
  const bestFitMotion = motionsRanked.find((m) => fitIds.has(m.motion.id));
  // A chosen channel is the motion to lead with; otherwise the best-scoring fit.
  const channelMotion = motionsRanked.find((m) => m.motion.id === channel);
  const heroMotion = channelMotion ?? bestFitMotion ?? lead;
  const pos = focus ? positioningFor(focus.seg, heroMotion?.motion) : null;
  // The Buyer filter, or the picked segment's primary buyer, tailors the value
  // proposition; the Channel filter adds how it is sold.
  const pickedBuyer = ranked.find((x) => x.seg.id === pick.segment)?.seg.primaryBuyer;
  const vpBuyer = buyer !== "all" ? buyer : pickedBuyer ?? "all";
  const vp = valuePropositionFor(vpBuyer, channelMotion?.motion);
  const versusIds = new Set([...(pos?.versus.map((a) => a.id) ?? []), ...vp.versus]);
  const segmentTag = focus ? shortName(focus.seg.name) : null;
  const buyerTag = vpBuyer === "all" ? null : `${BUYER_LABEL[vpBuyer]} buyers`;
  const channelTag = channelMotion?.motion.name ?? null;
  const committee = focus ? [...focus.seg.decisionMakers].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)) : [];

  // How much each bet matters to the selected segments: weighted fit on the
  // criteria that test it, as a percent of the maximum.
  const betRelevance = Object.fromEntries(
    BETS.map((b) => {
      const cs = CRITERIA.filter((c) => c.bets.includes(b.id));
      const max = cs.reduce((a, c) => a + (state.weights[c.id] ?? 0) * 5, 0) * Math.max(1, visible.length);
      const got = visible.reduce((a, { seg }) => a + cs.reduce((x, c) => x + (state.weights[c.id] ?? 0) * (state.segmentScores[seg.id]?.[c.id] ?? 0), 0), 0);
      return [b.id, max > 0 ? Math.round((got / max) * 100) : 0];
    }),
  );
  // Highest impact relative to evidence, weighted by relevance, is the bet to test next.
  const testNext = BETS.map((b, i) => ({ ...b, n: i + 1, gap: (state.betScores[b.id].impact - state.betScores[b.id].evidence) * (betRelevance[b.id] / 100) })).sort((x, y) => y.gap - x.gap)[0];
  const deal = dealCost(state.econ, pricingOf(state));
  const dealCase = scenarios(state.econ, deal.netCost).base;
  const payback = dealCase.incrementalCost <= 0 ? "immediate" : Number.isFinite(dealCase.paybackYears) ? years(dealCase.paybackYears) : `> ${state.econ.analysisYears} yrs`;
  const filtered = buyer !== "all" || channel !== "all" || pick.segment !== undefined || pick.corner !== undefined;
  const tailoredTo = [buyerTag, channelTag, filtered ? segmentTag : null].filter((t): t is string => !!t);
  const clearAll = () => {
    setPick({});
    setBuyer("all");
    setChannel("all");
  };
  const focusOn = (id: string) => {
    setPick({ segment: id });
    setOpen(id);
    document.getElementById("filters")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const copyStatement = async () => {
    if (!pos) return;
    try {
      await navigator.clipboard.writeText(`${R.positioning.headline}\n\n${pos.statement}\n\n${pos.motionLine}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  // Points a group adds when every criterion in it scores 5.
  const totalWeight = CRITERIA.reduce((a, c) => a + (state.weights[c.id] ?? 0), 0) || 1;
  const groupMax = Object.fromEntries(
    CRITERION_GROUPS.map((g) => [g.id, (CRITERIA.filter((c) => c.group === g.id).reduce((a, c) => a + (state.weights[c.id] ?? 0), 0) / totalWeight) * 100]),
  ) as Record<CriterionGroup, number>;

  const chip = (active: boolean) => `rounded-full border px-3 py-1 text-xs ${active ? "border-accent bg-accent text-accent-ink" : "border-line text-muted hover:text-ink"}`;

  return (
    <>
      <PageHeader kicker={kickerFor("/icp")} scope={scopeFor("/icp")} title="Who we sell to, what we say, and how we sell">
        One GTM strategy: the value proposition and positioning from {BRAND.company}&apos;s research, segments ranked by fit, the message for each buyer, the motion to lead with, and the bets it all rests on. Filter by buyer, channel or segment to tailor every section. Scores and wording are workshop assumptions until evidence backs them.
      </PageHeader>

      <section id="filters" className="no-print mb-4 scroll-mt-24 space-y-2 rounded-2xl border border-line bg-panel px-4 py-3" aria-label="Filters">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="w-16 shrink-0 text-xs font-medium text-muted">Buyer</span>
          {(["all", "owner", "operator", "joint"] as const).map((b) => (
            <button key={b} onClick={() => chooseBuyer(b)} aria-pressed={buyer === b} className={chip(buyer === b)}>
              {b === "all" ? "All" : BUYER_LABEL[b]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="w-16 shrink-0 text-xs font-medium text-muted">Channel</span>
          <button onClick={() => chooseChannel("all")} aria-pressed={channel === "all"} className={chip(channel === "all")}>All</button>
          {MOTIONS.map((m) => (
            <button key={m.id} onClick={() => chooseChannel(m.id)} aria-pressed={channel === m.id} className={chip(channel === m.id)}>
              {m.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="w-16 shrink-0 text-xs font-medium text-muted">Segment</span>
          <button onClick={() => setPick({})} aria-pressed={!pick.segment && pick.corner === undefined} className={chip(!pick.segment && pick.corner === undefined)}>
            All
          </button>
          {pick.corner !== undefined && (
            <span className="rounded-full border border-accent bg-accent/10 px-3 py-1 text-xs text-accent">
              {CORNERS[pick.corner]}
              <button onClick={() => setPick({})} aria-label="Clear corner focus" className="ml-2 font-semibold">×</button>
            </span>
          )}
          {ranked
            .filter(({ seg }) => passesFilters(seg.id) || seg.id === pick.segment)
            .map(({ seg, score }) => (
              <button key={seg.id} onClick={() => pickSegment(seg.id)} aria-pressed={pick.segment === seg.id} title={`${seg.name} · fit ${score} / 100`} className={chip(pick.segment === seg.id)}>
                {shortName(seg.name)}
              </button>
            ))}
          {filtered && <button onClick={clearAll} className="ml-auto text-xs text-accent hover:underline">Clear all filters</button>}
        </div>
      </section>

      <section id="strategy" className="mb-6 scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-panel" aria-label="GTM strategy on a page">
        <div className="border-b border-line bg-accent/10 px-5 py-6 text-ink sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Strategy on a page · {filtered ? `focused on ${focusLabel ?? "no segment"}` : "top-ranked segment; filter above to tailor it"}
            </p>
            {pos && (
              <button onClick={copyStatement} className="no-print rounded-md border border-line bg-panel px-2.5 py-1 text-xs text-muted hover:border-accent hover:text-ink">
                {copied ? "Copied" : "Copy statement"}
              </button>
            )}
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{R.positioning.headline}</h2>
          {pos ? (
            <>
              <p className="mt-3 max-w-4xl text-[15px] leading-relaxed text-ink/90">
                For <strong className="font-semibold text-ink">{pos.who}</strong> who {pos.need}, {BRAND.company} is <strong className="font-semibold text-ink">{pos.category}</strong> that {VALUE_LINE}. Unlike <strong className="font-semibold text-ink">{pos.unlike}</strong>, {pos.angle}.
              </p>
              <p className="mt-2 max-w-4xl text-sm text-muted">
                {pos.motionLine}
                {pos.signs.length > 0 && ` ${pos.signs.join(" or ")} signs${pos.blocks.length ? `; ${pos.blocks.join(" and ")} can block` : ""}.`}
              </p>
            </>
          ) : (
            <p className="mt-3 max-w-4xl text-ink/85">{R.positioning.positioningStatement}</p>
          )}
        </div>

        <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          <a href="#segments" onClick={() => expand("segments")} className="bg-panel p-4 hover:bg-panel-2/50">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Target</p>
            <p className="mt-1 font-semibold">{focus?.seg.name ?? "—"}</p>
            <p className="text-xs text-muted">{focus ? `Fit ${focus.score} / 100 · ${BUYER_LABEL[focus.seg.primaryBuyer]}` : "Widen the filters"}</p>
          </a>
          <a href="#motions" onClick={() => expand("motions")} className="bg-panel p-4 hover:bg-panel-2/50">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Motion</p>
            <p className="mt-1 font-semibold">{heroMotion?.motion.name ?? "—"}</p>
            <p className="text-xs text-muted">
              {channelMotion
                ? `Channel filter · ${Number(channelMotion.total.toFixed(1))} / 25`
                : bestFitMotion
                  ? `Best-scoring fit · ${Number(bestFitMotion.total.toFixed(1))} / 25`
                  : "No motion fits"}
              {lead && heroMotion && lead.motion.id !== heroMotion.motion.id ? ` · lead is ${lead.motion.name}` : ""}
            </p>
          </a>
          <a href={state.econSource ? "/economics" : "/accounts"} className="bg-panel p-4 hover:bg-panel-2/50">
            <p className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Deal case
              <span className={`rounded-full px-2 py-0.5 text-[10px] normal-case tracking-normal ${dealCase.npv >= 0 ? "bg-green/15 text-green" : "bg-warn/15 text-warn"}`}>{dealCase.npv >= 0 ? "Value positive" : "Needs a lever"}</span>
            </p>
            <p className="mt-1 truncate font-semibold">{state.econSource?.name ?? "Illustrative building"}</p>
            <p className="text-xs text-muted">{usd(deal.grossCost)} gross · {payback} owner payback</p>
          </a>
          <a href="#bets" onClick={() => expand("bets")} className="bg-panel p-4 hover:bg-panel-2/50">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Bet to test next</p>
            <p className="mt-1 font-semibold">{testNext ? `${testNext.n}. ${testNext.title}` : "—"}</p>
            <p className="text-xs text-muted">
              {testNext ? `Impact ${state.betScores[testNext.id].impact.toFixed(1)} · evidence ${state.betScores[testNext.id].evidence.toFixed(1)} · ${betRelevance[testNext.id]}% relevant` : ""}
            </p>
          </a>
        </div>
      </section>

      <nav className="no-print sticky top-[6.5rem] z-20 -mx-1 mb-8 flex gap-1 overflow-x-auto rounded-lg border border-line bg-bg/95 p-1 text-sm backdrop-blur lg:top-2" aria-label="On this page">
        {SECTIONS.map((l) => (
          <a key={l.href} href={l.href} onClick={() => expand(l.href.slice(1))} className="shrink-0 rounded-md px-3 py-1.5 text-muted hover:bg-panel-2 hover:text-ink">{l.label}</a>
        ))}
        <span className="ml-auto flex shrink-0 gap-1 border-l border-line pl-1">
          <button onClick={() => setCollapsed(new Set())} disabled={collapsed.size === 0} className="rounded-md px-3 py-1.5 text-muted hover:bg-panel-2 hover:text-ink disabled:pointer-events-none disabled:opacity-40">
            Expand all
          </button>
          <button onClick={() => setCollapsed(new Set(SECTION_IDS))} disabled={collapsed.size === SECTION_IDS.length} className="rounded-md px-3 py-1.5 text-muted hover:bg-panel-2 hover:text-ink disabled:pointer-events-none disabled:opacity-40">
            Collapse all
          </button>
        </span>
      </nav>

      <section id="positioning" className={`scroll-mt-24${foldClass("positioning")}`}>
        <SectionHead n={1} {...fold("positioning")} kicker="Value proposition & positioning" title={vp.audience ? `What ${BRAND.company} sells to ${vp.audience}, and why they pick it` : `What ${BRAND.company} sells, and why buyers pick it`}>
          From {BRAND.company}&apos;s positioning and public category research, reviewed {RESEARCH_REVIEWED_ON}. Product figures are company claims; building savings stay modeled until they are measured.
        </SectionHead>

        <p className="no-print -mt-2 mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          {tailoredTo.length > 0 ? "Tailored to" : "Company-level wording. Pick a buyer, channel or segment at the top to tailor it."}
          {tailoredTo.map((t) => (
            <span key={t} className="rounded-full border border-accent/40 px-2 py-0.5 font-medium text-accent">{t}</span>
          ))}
          <a href="#filters" className="text-accent hover:underline">{tailoredTo.length > 0 ? "Change filters" : "Go to filters"}</a>
        </p>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <Card className="border-accent/40">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Value proposition · {vp.audience ? `for ${vp.audience}` : R.positioning.category}</p>
            <p className="mt-2 text-base leading-relaxed">{vp.valueProposition}</p>
            {vp.channel && (
              <div className="mt-4 rounded-lg border border-line bg-bg p-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">Through {vp.channel.name}</p>
                <p className="mt-1.5 leading-relaxed">{vp.channel.pitch}</p>
                <dl className="mt-2 grid gap-x-3 gap-y-1 text-xs sm:grid-cols-[110px_1fr]">
                  <dt className="text-muted">Who carries it</dt>
                  <dd>{vp.channel.carrier}</dd>
                  {vp.channel.partnerGets && (
                    <>
                      <dt className="text-muted">What they get</dt>
                      <dd>{vp.channel.partnerGets}</dd>
                    </>
                  )}
                  <dt className="text-muted">Competes with</dt>
                  <dd>{vp.channel.alternatives.map((a) => a.name).join(" · ")}</dd>
                </dl>
              </div>
            )}
            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">Message pillars{vp.audience ? ` · ordered for ${vp.audience}` : ""}</p>
            <div className="mt-2 grid gap-3 md:grid-cols-3">
              {vp.pillars.map((pillar, i) => (
                <div key={pillar.id} className={`rounded-lg border bg-bg p-3 ${pillar.lead ? "border-accent/50" : "border-line"}`}>
                  <p className="text-sm font-semibold">
                    <span className="mr-1.5 font-mono text-xs text-muted">{i + 1}</span>
                    {pillar.title}
                    {pillar.lead && <span className="ml-1.5 rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent">Lead</span>}
                  </p>
                  {pillar.line && <p className="mt-1 text-xs font-medium leading-relaxed">{pillar.line}</p>}
                  <p className="mt-1 text-xs leading-relaxed text-muted">{pillar.detail}</p>
                </div>
              ))}
            </div>
            {vp.statement && (
              <div className="mt-4 rounded-lg border border-accent/30 bg-accent/5 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">Positioning statement for {vp.audience}</p>
                <p className="mt-1.5 text-sm leading-relaxed">{vp.statement}</p>
              </div>
            )}
            <details className="mt-4 rounded-lg border border-line bg-bg p-3">
              <summary className="cursor-pointer text-sm font-medium">Company-level positioning statement</summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{R.positioning.positioningStatement}</p>
            </details>
            <SourceLinks ids={["gsa-gpg-049", "pnnl-swip-coned", "nyc-ll97"]} />
          </Card>

          <Card>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Reasons to believe{vp.audience ? ` · ordered for ${vp.audience}` : ""}</p>
            {filtered && pos && segmentTag && (
              <ProofToCite label={`Proof to cite for ${segmentTag}:`} references={pos.references} className="mt-2 rounded-lg bg-panel-2/60 px-3 py-2" />
            )}
            <ul className="mt-2 divide-y divide-line">
              {vp.evidence.map((item) => (
                <li key={item.id} className="py-2.5 first:pt-1">
                  <p className="text-sm">
                    {item.lead && <span className="mr-1.5 rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent">Lead with</span>}
                    {item.claim}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{item.status}</p>
                  <SourceLinks ids={item.sourceIds} />
                </li>
              ))}
              {R.founderResearch && (
                <li className="py-2.5">
                  <p className="text-sm">{R.founderResearch.credential}</p>
                  <p className="mt-0.5 text-xs text-muted">A credibility signal and the source of the cost-of-inaction story, not product validation.</p>
                  <SourceLinks ids={R.founderResearch.sourceIds} />
                </li>
              )}
            </ul>
            <div className="mt-3 space-y-2 text-sm">
              <p className="rounded-lg bg-green/10 px-3 py-2"><span className="font-medium text-green">Say: </span>{SAFE_TO_SAY}</p>
              <p className="rounded-lg bg-red/10 px-3 py-2"><span className="font-medium text-red">Don&apos;t say: </span>{DONT_SAY}</p>
            </div>
            <Link href="/evidence" className="mt-2 inline-block text-xs text-accent hover:underline">Full evidence ledger →</Link>
          </Card>
        </div>

        <Card className="mt-4 p-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
            <h3 className="font-semibold">Why {BRAND.company} instead of…</h3>
            <p className="text-xs text-muted">
              Workshop view of the alternatives; test it in win/loss interviews.
              {versusIds.size > 0 && ` Highlighted for ${listAnd([segmentTag, buyerTag, channelTag].filter((t): t is string => !!t))}.`}
            </p>
          </div>
          <div className="mt-3 hidden gap-4 border-y border-line bg-panel-2/40 px-5 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted md:grid md:grid-cols-[minmax(150px,1fr)_1.2fr_1.5fr_1.2fr]">
            <span>Alternative</span>
            <span>Buyer picks it when</span>
            <span>{BRAND.company} wins when</span>
            <span>Walk away when</span>
          </div>
          <ul className="mt-3 divide-y divide-line border-t border-line md:mt-0 md:border-t-0">
            {ALTERNATIVES.map((a) => {
              const hit = versusIds.has(a.id);
              return (
                <li key={a.id} className={`grid gap-1.5 px-5 py-3 text-sm md:grid-cols-[minmax(150px,1fr)_1.2fr_1.5fr_1.2fr] md:gap-4 ${hit ? "bg-accent/5" : ""}`}>
                  <div>
                    <p className="font-medium">
                      {a.name}
                      {hit && <span className="ml-2 inline-block rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium text-accent">Main alternative</span>}
                    </p>
                    {a.vendors && (
                      <ul className="mt-1 space-y-1 text-xs">
                        {a.vendors.map((v) => (
                          <li key={v.name}>
                            <a href={v.url} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">{v.name} ↗</a>
                            <span className="block text-muted">{v.note}</span>
                          </li>
                        ))}
                        <li className="text-[11px] text-muted">As of {a.vendors[0].asOf}.</li>
                      </ul>
                    )}
                  </div>
                  <p className="text-muted"><span className="font-medium text-ink md:hidden">Picked when: </span>{a.choseWhen}</p>
                  <p><span className="font-medium md:hidden">{BRAND.company} wins: </span>{a.weWin}</p>
                  <p className="text-muted"><span className="font-medium text-ink md:hidden">Walk away: </span>{a.walkAway}</p>
                </li>
              );
            })}
          </ul>
        </Card>
      </section>

      <section id="segments" className={`mt-14 scroll-mt-24 border-t border-line pt-10${foldClass("segments")}`}>
        <SectionHead n={2} {...fold("segments")} kicker="Target segments" title={`Which buildings should ${BRAND.company} chase first?`}>
          Weight what matters, then adjust each segment&apos;s 1–5 fit. Each segment carries its own positioning; focus the strategy on one to tailor the statement, messaging and motions. Prioritization aid, not market sizing: validate a named account list before committing.
        </SectionHead>

        <div className="mb-4 rounded-xl border border-line bg-panel">
          <button
            onClick={() => setWeightsOpen((v) => !v)}
            aria-expanded={weightsOpen}
            className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left"
          >
            <span>
              <span className="text-sm font-semibold">Criterion weights</span>
              <span className="ml-2 text-xs text-muted">
                {CRITERIA.length} criteria · heaviest:{" "}
                {[...CRITERIA].sort((a, b) => (state.weights[b.id] ?? 0) - (state.weights[a.id] ?? 0)).slice(0, 3).map((c) => `${c.label} ${state.weights[c.id]}`).join(", ")}
              </span>
            </span>
            <span className="flex items-center gap-1.5 text-xs font-medium text-accent">
              {weightsOpen ? "Hide" : "Adjust weights"}
              <span aria-hidden className={`inline-block transition-transform ${weightsOpen ? "rotate-90" : ""}`}>▶</span>
            </span>
          </button>
          {weightsOpen && (
            <div className="border-t border-line px-4 pb-4">
              <p className="pt-3 text-xs text-muted">0 = ignore · 5 = critical · tags show which bet each criterion tests</p>
              <div className="mt-4 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
                {CRITERION_GROUPS.map((g) => (
                  <div key={g.id}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-accent">{g.label}</p>
                    <p className="text-xs text-muted">{g.hint}</p>
                    <div className="mt-2 space-y-4">
                      {CRITERIA.filter((c) => c.group === g.id).map((c) => (
                        <label key={c.id} className="block">
                          <span className="flex justify-between gap-2 text-sm">
                            <span>{c.label}</span>
                            <span className="tabular-nums text-muted">{state.weights[c.id]}</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={5}
                            value={state.weights[c.id]}
                            onChange={(e) => update((s) => ({ ...s, weights: { ...s.weights, [c.id]: Number(e.target.value) } }))}
                            className="w-full"
                          />
                          <span className="block text-xs text-muted">{c.hint}</span>
                          <span className="mt-1 flex flex-wrap gap-1">
                            {c.bets.length > 0 ? (
                              c.bets.map((id) => (
                                <span key={id} title={BET_TITLE[id]} className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] text-accent">
                                  Bet {BET_NUMBER[id]}
                                </span>
                              ))
                            ) : (
                              <span className="rounded bg-panel-2 px-1.5 py-0.5 text-[10px] text-muted">No bet</span>
                            )}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div className="lg:sticky lg:top-16">
            <Card>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Segment map</p>
              <h3 className="mt-1 font-semibold">Which segments are worth it and winnable?</h3>
              <p className="mt-1 mb-4 text-xs text-muted">
                Calculated from your weights and fit scores. Numbers are the fit ranks from the list; where segments crowd, a line points to each one&apos;s exact spot. Click a segment or a corner to focus the whole page; click again to clear.
              </p>
              <Quadrant
                points={ranked.map(({ seg }, i) => {
                  const { value, ease } = posById[seg.id];
                  return {
                    id: seg.id,
                    label: shortName(seg.name),
                    marker: String(i + 1),
                    title: `${i + 1}. ${seg.name}: value ${value.toFixed(1)}, ease ${ease.toFixed(1)}`,
                    x: ease,
                    y: value,
                    highlight: seg.id === focus?.seg.id,
                    dim: !visible.some((v) => v.seg.id === seg.id),
                  };
                })}
                xLabel={["harder to win", "easier to win"]}
                yLabel="value (owner and operator pain)"
                corners={CORNERS}
                selectedCorner={pick.corner ?? null}
                onCornerSelect={(c) => setPick((p) => (p.corner === c ? {} : { corner: c }))}
                onSelect={pickSegment}
              />
            </Card>
          </div>
          <div className="space-y-3">
            <div className="px-4">
              <div className="flex items-baseline justify-between gap-3 text-xs font-medium text-muted">
                <span><span className="inline-block w-9">Rank</span>Segment</span>
                <span>Fit score / 100</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Fit score = Σ(weight × 1–5 fit) ÷ (Σ weights × 5) × 100. 100 means a 5 on every weighted criterion; the floor is 20. The bar splits the score by group:
              </p>
              <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                {CRITERION_GROUPS.map((g) => (
                  <span key={g.id}><span className={`mr-1 inline-block h-2 w-2 rounded-full ${GROUP_COLOR[g.id]}`} />{g.label}</span>
                ))}
              </p>
            </div>
            {visible.length === 0 && (
              <p className="rounded-xl border border-line bg-panel px-4 py-6 text-center text-sm text-muted">
                No segment matches these filters. <button onClick={clearAll} className="text-accent hover:underline">Clear all filters</button>
              </p>
            )}
            {visible.map(({ seg, score, parts }) => {
              const i = ranked.findIndex((x) => x.seg.id === seg.id);
              const isOpen = open === seg.id;
              const scores = state.segmentScores[seg.id];
              const breakdown = CRITERION_GROUPS.map((g) => `${g.label} ${parts[g.id].toFixed(1)}`).join(" + ");
              const sp = positioningFor(seg);
              const focused = pick.segment === seg.id;
              return (
                <Card key={seg.id} className={`scroll-mt-28 p-0 ${i < 3 ? "border-accent/50" : ""}`}>
                  <span id={`seg-${seg.id}`} />
                  <button onClick={() => setOpen(isOpen ? null : seg.id)} aria-expanded={isOpen} className="w-full p-4 text-left">
                    <div className="flex items-center gap-3">
                      <span className="w-6 font-mono text-sm text-muted" title="Rank by fit score">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="font-medium">{seg.name}</span>
                            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${BUYER_STYLE[seg.primaryBuyer]}`}>{BUYER_LABEL[seg.primaryBuyer]}</span>
                          </span>
                          <span className="tabular-nums" title={`${breakdown} = ${score}`}>
                            <span className="font-semibold">{score}</span>
                            <span className="text-xs text-muted"> / 100</span>
                          </span>
                        </div>
                        <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-panel-2" role="img" aria-label={`Fit score ${score} of 100: ${breakdown}`} title={breakdown}>
                          {CRITERION_GROUPS.map((g) => (
                            <div key={g.id} className={`h-1.5 transition-all ${GROUP_COLOR[g.id]}`} style={{ width: `${parts[g.id]}%` }} />
                          ))}
                        </div>
                      </div>
                    </div>
                  </button>
                  {isOpen && (
                    <div className="border-t border-line p-4 text-sm">
                      <div className="rounded-lg border border-accent/30 bg-accent/5 p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Positioning for this segment</p>
                          <button
                            onClick={() => (focused ? setPick({}) : focusOn(seg.id))}
                            aria-pressed={focused}
                            className={`rounded border px-2 py-0.5 text-xs ${focused ? "border-accent bg-accent text-accent-ink" : "border-accent/50 text-accent hover:bg-accent/10"}`}
                          >
                            {focused ? "Strategy focused here · clear" : "Focus the strategy here"}
                          </button>
                        </div>
                        <p className="mt-1.5 leading-relaxed">{sp.statement}</p>
                        <ProofToCite label="Proof to cite:" references={sp.references} className="mt-2" />
                      </div>
                      <p className="mt-4 text-muted">{seg.firmographics}</p>
                      <div className="mt-4 grid gap-4 md:grid-cols-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Trigger events</p>
                          <ul className="mt-1 space-y-0.5">{seg.triggers.map((t) => <li key={t}>· {t}</li>)}</ul>
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-red">Disqualifiers</p>
                          <ul className="mt-1 space-y-0.5">{seg.disqualifiers.map((t) => <li key={t}>· {t}</li>)}</ul>
                        </div>
                      </div>
                      <p className="mt-4">
                        <span className="font-medium">Where to find the buildings: </span>
                        <span className="text-muted">{seg.findThem}</span>
                      </p>
                      <div className="mt-4 rounded-lg border border-line bg-bg p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Ownership & lease</p>
                          <button
                            onClick={() => update((s) => ({ ...s, econ: { ...s.econ, ownerEnergyCapturePct: seg.typicalOwnerCapturePct } }))}
                            className={`rounded border px-2 py-0.5 text-xs ${state.econ.ownerEnergyCapturePct === seg.typicalOwnerCapturePct ? "border-accent text-accent" : "border-line text-muted hover:text-ink"}`}
                          >
                            {state.econ.ownerEnergyCapturePct === seg.typicalOwnerCapturePct ? `Economics uses ${seg.typicalOwnerCapturePct}% owner capture` : `Use ${seg.typicalOwnerCapturePct}% owner capture in Economics`}
                          </button>
                        </div>
                        <dl className="mt-2 grid gap-x-3 gap-y-1 sm:grid-cols-[120px_1fr]">
                          <dt className="text-muted">Structure</dt>
                          <dd>{seg.ownership.structure}</dd>
                          <dt className="text-muted">Pays utilities</dt>
                          <dd>{seg.ownership.utilities}</dd>
                          <dt className="text-muted">Funds capex</dt>
                          <dd>{seg.ownership.capex}</dd>
                        </dl>
                      </div>
                      <div className="mt-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-accent">Decision makers & where to find them</p>
                        <div className="mt-2 space-y-3">
                          {SIDES.map((side) => {
                            const people = seg.decisionMakers.filter((d) => d.side === side.id);
                            if (people.length === 0) return null;
                            return (
                              <div key={side.id}>
                                <p className="text-xs font-medium">
                                  {side.label} <span className="font-normal text-muted">· {side.hint}</span>
                                </p>
                                <ul className="mt-1 divide-y divide-line rounded-md border border-line">
                                  {people.map((d) => (
                                    <li key={d.title} className="grid gap-1 p-2 sm:grid-cols-[minmax(150px,200px)_1fr]">
                                      <span className="flex flex-wrap items-start gap-1.5">
                                        {d.personaId ? (
                                          <Link href={`/personas#${d.personaId}`} className="font-medium hover:text-accent hover:underline">{d.title}</Link>
                                        ) : (
                                          <span className="font-medium">{d.title}</span>
                                        )}
                                        <span className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${ROLE_STYLE[d.role]}`}>{d.role}</span>
                                      </span>
                                      <span>
                                        <span className="block">{d.motive}</span>
                                        <span className="block text-xs text-muted">Find: {d.findThem}</span>
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            );
                          })}
                        </div>
                        <p className="mt-2 text-xs text-muted">Buyer map and sources are workshop assumptions; confirm on named accounts.</p>
                      </div>
                      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-accent">Segment fit (1–5)</p>
                      {CRITERION_GROUPS.map((g) => (
                        <div key={g.id} className="mt-2">
                          <p className="text-xs font-medium text-muted">
                            {g.label} · <span className="tabular-nums">{parts[g.id].toFixed(1)} of {groupMax[g.id].toFixed(1)} pts</span>
                          </p>
                          <div className="mt-1 grid gap-2 sm:grid-cols-3">
                            {CRITERIA.filter((c) => c.group === g.id).map((c) => (
                              <label key={c.id} className="flex items-center justify-between gap-2 rounded-md bg-panel-2 px-2 py-1.5">
                                <span className="text-xs">{c.label}</span>
                                <select
                                  value={scores[c.id]}
                                  onChange={(e) =>
                                    update((s) => ({
                                      ...s,
                                      segmentScores: {
                                        ...s.segmentScores,
                                        [seg.id]: { ...s.segmentScores[seg.id], [c.id]: Number(e.target.value) },
                                      },
                                    }))
                                  }
                                  className="rounded border border-line bg-panel px-1 text-sm tabular-nums"
                                >
                                  {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
                                </select>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      <section id="messaging" className={`mt-14 scroll-mt-24 border-t border-line pt-10${foldClass("messaging")}`}>
        <SectionHead n={3} {...fold("messaging")} kicker="Buyers & messaging" title={focus ? `What we say to the ${shortName(focus.seg.name)} buying committee` : "What we say to each buyer"}>
          The talk track sets the order of every conversation; each buyer then gets the message and proof that fit their role. Edit messages on Buyer personas; the plan export uses the same wording.
        </SectionHead>

        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Talk track</p>
          <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TALK_TRACK.map((t, i) => (
              <li key={t.beat} className="rounded-lg border border-line bg-bg p-3">
                <p className="text-sm font-semibold"><span className="mr-1.5 font-mono text-xs text-muted">{i + 1}</span>{t.beat}</p>
                <p className="mt-1 text-sm text-muted">{t.line}</p>
              </li>
            ))}
          </ol>
        </Card>

        {focus ? (
          <div className="mt-4 space-y-3">
            {committee.map((d) => {
              const persona = d.personaId ? PERSONA[d.personaId] : undefined;
              const message = persona ? state.messages[persona.id] ?? persona.message : null;
              const research = persona ? R.buyerMessages.find((m) => m.personaId === persona.id) : undefined;
              return (
                <Card key={d.title} className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{d.title}</p>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${ROLE_STYLE[d.role]}`}>{d.role}</span>
                    <span className="text-xs text-muted">{SIDE_LABEL[d.side]}</span>
                    {persona && <Link href={`/personas#${persona.id}`} className="ml-auto text-xs text-accent hover:underline">Edit message →</Link>}
                  </div>
                  <div className="mt-3 grid gap-4 text-sm md:grid-cols-3">
                    <div>
                      <p className="text-xs font-medium text-muted">Cares about</p>
                      <p className="mt-0.5">{d.motive}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-muted">We say</p>
                      {message ? <p className="mt-0.5">{message}</p> : <p className="mt-0.5 text-muted">No saved message for this role yet. Speak to what they care about.</p>}
                      {research && message !== research.message && (
                        <div className="mt-2 rounded-md border border-line bg-bg p-2 text-xs">
                          <p className="text-muted"><span className="font-medium text-ink">Research wording: </span>{research.message}</p>
                          <button
                            onClick={() => update((s) => ({ ...s, messages: { ...s.messages, [persona!.id]: research.message } }))}
                            className="mt-1 text-accent hover:underline"
                          >
                            Use this wording
                          </button>
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-muted">Proof they need</p>
                      <p className="mt-0.5">{persona?.proof ?? "—"}</p>
                      {persona && <p className="mt-1 text-xs text-muted">Expect: &ldquo;{persona.objections[0]}&rdquo;</p>}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-line bg-panel px-4 py-6 text-center text-sm text-muted">
            No segment matches the filters, so there is no buying committee to show. <button onClick={clearAll} className="text-accent hover:underline">Clear all filters</button>
          </p>
        )}
      </section>

      <section id="motions" className={`mt-14 scroll-mt-24 border-t border-line pt-10${foldClass("motions")}`}>
        <SectionHead n={4} {...fold("motions")} kicker="GTM motion" title="How we reach and sell to this target">
          The offer is the same in every motion: assess, pilot, roll out, publish. The motion decides who brings us the deal and who pays for it. Positions on the chart are the team&apos;s assumptions, not observed conversion, cycle time, partner economics or delivery capacity.
        </SectionHead>

        <Card className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">The offer · how every deal progresses</p>
          <ol className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {OFFER_LADDER.map((o, i) => (
              <li key={o.id} className="rounded-lg border border-line bg-bg p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold"><span className="mr-1.5 font-mono text-xs text-muted">{i + 1}</span>{o.name}</p>
                  <span className="flex shrink-0 gap-1">
                    {o.bets.map((b) => (
                      <a key={b} href="#bets" onClick={() => expand("bets")} title={BET_TITLE[b]}className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] text-accent hover:bg-accent/20">Bet {BET_NUMBER[b]}</a>
                    ))}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">{o.buyerGets}</p>
                <p className="mt-2 text-xs"><span className="font-medium">Track: </span>{o.weTrack}</p>
              </li>
            ))}
          </ol>
        </Card>

        {filtered && focusLabel && (
          <p className="mb-4 rounded-lg border border-accent/30 bg-accent/5 px-3 py-2 text-sm">
            Highlighted: motions that fit <span className="font-medium">{focusLabel}</span>
            {fitIds.size > 0 ? ` (${MOTIONS.filter((m) => fitIds.has(m.id)).map((m) => m.name).join(", ")})` : ": none yet"}. Others are dimmed on the chart.
          </p>
        )}
        <MotionLab fitIds={filtered ? fitIds : undefined} focusName={filtered ? focusLabel : undefined} />
      </section>

      <section id="bets" className={`mt-14 scroll-mt-24 border-t border-line pt-10${foldClass("bets")}`}>
        <SectionHead n={5} {...fold("bets")} kicker="Bets & proof gaps" title="What has to be true, and how we'll know">
          Place each bet by how much evidence backs it today and how much it matters if it holds. High impact with little evidence is what to test next. Open questions from the public research sit under the bet they test.
        </SectionHead>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Bet map</p>
            <h3 className="mt-1 font-semibold">Which bets are proven and which matter most?</h3>
            <p className="mt-1 mb-4 text-xs text-muted">Drag each bet to record the team&apos;s view; it saves with the workbench.</p>
            <Quadrant
              points={BETS.map((b, n) => ({
                id: b.id,
                label: `${n + 1}. ${b.title}`,
                title: b.test,
                x: state.betScores[b.id].evidence,
                y: state.betScores[b.id].impact,
                highlight: b.id === testNext?.id,
              }))}
              xLabel={["little evidence", "strong evidence"]}
              yLabel="impact if true"
              corners={["High impact, unproven: test next", "High impact, proven: scale it", "Low impact, unproven: park", "Proven but minor: keep running"]}
              onMove={(id, x, y) => update((s) => ({ ...s, betScores: { ...s.betScores, [id]: { evidence: x, impact: y } } }))}
            />
          </Card>
          <ol className="space-y-3">
            {BETS.map((b, n) => {
              const score = state.betScores[b.id];
              const questions = R.openQuestions.filter((q) => q.bet === b.id);
              return (
                <li key={b.id} className={`rounded-xl border bg-panel p-4 ${b.id === testNext?.id ? "border-accent" : "border-line"}`}>
                  <p className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{n + 1}. {b.title}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted">evidence {score.evidence.toFixed(1)} · impact {score.impact.toFixed(1)}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-muted">
                    Matters for {focusLabel ?? "these segments"}
                    <span className="h-1.5 w-20 overflow-hidden rounded-full bg-panel-2"><span className="block h-full bg-accent" style={{ width: `${betRelevance[b.id]}%` }} /></span>
                    <span className="tabular-nums">{betRelevance[b.id]}%</span>
                  </p>
                  <p className="mt-1 text-sm text-muted">{b.body}</p>
                  <p className="mt-2 text-sm"><span className="font-medium">Test: </span>{b.test}</p>
                  {questions.length > 0 && (
                    <div className="mt-3 rounded-lg bg-panel-2/60 p-3 text-xs">
                      <p className="font-medium">Open question from public research</p>
                      <ul className="mt-1 space-y-1 text-muted">
                        {questions.map((q) => <li key={q.question}>{q.question}</li>)}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section id="sources" className={`mt-14 scroll-mt-24 border-t border-line pt-10${foldClass("sources")}`}>
        <div className="flex items-start gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Sources · public research reviewed {RESEARCH_REVIEWED_ON}</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">Where the positioning comes from</h2>
          </div>
          <CollapseButton {...fold("sources")} />
        </div>
        <div className={`mt-4 grid items-start gap-4 ${R.founderResearch ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]" : ""}`}>
          {R.founderResearch && (
            <Card>
              <h3 className="font-semibold">Founder background</h3>
              <p className="mt-2 text-sm text-muted">{R.founderResearch.summary}</p>
              <p className="mt-3 rounded-lg bg-panel-2/60 p-3 text-sm"><span className="font-medium">How to use it: </span>{R.founderResearch.gtmUse}</p>
              <SourceLinks ids={R.founderResearch.sourceIds} />
            </Card>
          )}
          <Card>
            <h3 className="font-semibold">Sources</h3>
            <p className="mt-1 text-xs text-muted">Category benchmarks come from federal, national-lab and city sources; competitor notes are vendor-reported and dated. Recheck them before external use.</p>
            <div className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-2">
              {R.sources.map((source) => (
                <a key={source.id} href={source.url} target="_blank" rel="noreferrer" className="text-sm text-accent hover:underline">
                  {source.label} <span className="block text-[11px] text-muted">{source.kind}</span>
                </a>
              ))}
            </div>
          </Card>
        </div>
      </section>
    </>
  );
}
