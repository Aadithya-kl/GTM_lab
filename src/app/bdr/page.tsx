"use client";

import Link from "next/link";
import { BRAND } from "@/brand";
import { useEffect, useState } from "react";
import sample from "@/data/nyc-ll84-sample.json";
import { SEGMENTS } from "@/data/segments";
import { kickerFor } from "@/data/flow";
import { AUDIENCES, MATERIALS, asText, draft, prospectFacts, type Audience, type MaterialKind } from "@/lib/collateral";
import { gradeBuilding } from "@/lib/grade";
import { acrisUrl, buildingView, segmentIdFor, zolaUrl, type Ll84Building } from "@/lib/ll97";
import {
  BANT,
  INTENT_SIGNALS,
  LEAD_STATUSES,
  DISQUALIFY_REASONS,
  SEQUENCE,
  advanceSequence,
  currentStep,
  isOverdue,
  startSequence,
  leadsCsv,
  newId,
  newLead,
  publicSignals,
  qualification,
  type Activity,
  type ActivityChannel,
  type Contact,
  type ContactSide,
  type Lead,
  type Level,
} from "@/lib/leads";
import { rankSegments } from "@/lib/scoring";
import { pricingOf, useWorkbench } from "@/lib/store";
import { usd } from "@/lib/format";
import { AiBadge, AiIcon } from "@/components/nav";
import { Markdown } from "@/components/markdown";
import { Card, PageHeader } from "@/components/ui";

const BUILDINGS = sample.buildings as Ll84Building[];
const SENDER_KEY = `${BRAND.id}-materials-sender`;
type Tab = "qualify" | "contacts" | "outreach" | "activity";

const STATUS_STYLE: Record<string, string> = {
  new: "bg-panel-2 text-muted",
  researching: "bg-panel-2 text-ink",
  contacted: "bg-accent/10 text-accent",
  engaged: "bg-accent/15 text-accent",
  qualified: "bg-green/15 text-green",
  disqualified: "bg-red/10 text-red",
};
const SIDE_LABEL: Record<ContactSide, string> = { owner: "Owner side", operator: "Operator side", capital: "Capital", influencer: "Influencer" };
const SIDE_AUDIENCE: Record<ContactSide, Audience> = { owner: "owner", operator: "operator", capital: "owner", influencer: "facilities" };
const LEVELS: { v: Level; label: string }[] = [
  { v: 0, label: "Unknown" },
  { v: 1, label: "Partial" },
  { v: 2, label: "Confirmed" },
];
const CHANNELS: ActivityChannel[] = ["call", "email", "linkedin", "meeting", "note"];
const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const today = () => new Date().toISOString().slice(0, 10);
const input = "w-full rounded border border-line bg-bg px-2 py-1 text-sm outline-none focus:border-accent";
const search = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
const linkedinPeople = (q: string) => `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(q)}`;

function defaultAudience(segmentId: string): Audience {
  return SEGMENTS.find((s) => s.id === segmentId)?.primaryBuyer === "operator" ? "operator" : "owner";
}

export default function BdrPage() {
  const { state, update } = useWorkbench();
  const prospects = state.prospects.map((id) => BUILDINGS.find((b) => b.id === id)).filter((b): b is Ll84Building => Boolean(b));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("qualify");
  const [kind, setKind] = useState<MaterialKind>("email");
  const [contactId, setContactId] = useState<string | null>(null);
  const [audiencePick, setAudiencePick] = useState<Record<string, Audience>>({});
  const [sender, setSender] = useState({ name: "", company: BRAND.company });
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [log, setLog] = useState<{ channel: ActivityChannel; outcome: string; note: string; date: string }>({ channel: "call", outcome: "", note: "", date: today() });

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from storage
      setSender(JSON.parse(localStorage.getItem(SENDER_KEY) ?? "") as { name: string; company: string });
    } catch {}
  }, []);

  const fit = Object.fromEntries(rankSegments(state).map((x) => [x.seg.id, x.score]));
  const leadOf = (id: string): Lead => state.leads[id] ?? newLead();
  const rows = prospects.map((b) => {
    const v = buildingView(b);
    const lead = leadOf(b.id);
    const signals = publicSignals(b, v);
    return { b, v, lead, signals, q: qualification(lead, signals) };
  });
  const active = rows.find((r) => r.b.id === activeId) ?? rows[0] ?? null;

  const setLead = (id: string, fn: (l: Lead) => Lead) => update((s) => ({ ...s, leads: { ...s.leads, [id]: fn(s.leads[id] ?? newLead()) } }));
  const removeProspect = (id: string) => update((s) => ({ ...s, prospects: s.prospects.filter((x) => x !== id) }));

  const download = (name: string, body: string, type: string) => {
    const url = URL.createObjectURL(new Blob([body], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Outreach draft for the active lead, tailored to the chosen contact's side.
  const segId = active ? segmentIdFor(active.b) : "";
  const contact = active?.lead.contacts.find((c) => c.id === contactId) ?? active?.lead.contacts[0] ?? null;
  const audience: Audience = active ? (audiencePick[active.b.id] ?? (contact ? SIDE_AUDIENCE[contact.side] : defaultAudience(segId))) : "owner";
  const facts = active
    ? prospectFacts({
        b: active.b,
        econ: state.econ,
        pricing: pricingOf(state),
        segmentName: SEGMENTS.find((s) => s.id === segId)?.name ?? active.b.type,
        reportYear: sample.reportYear,
        grade: gradeBuilding(active.b, active.v, fit[segId] ?? 0, { minGlass: 5_000, maxGlass: 60_000 }),
      })
    : null;
  const generated = facts ? draft(kind, audience, facts, sender) : null;
  const firstName = contact?.name.trim().split(/\s+/)[0];
  const baseText = generated ? asText(generated).replace("[first name]", firstName || "[first name]") : "";
  const key = active ? `${active.b.id}|${kind}|${audience}|${contact?.id ?? ""}` : "";
  const text = overrides[key] ?? baseText;

  async function polish() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, audience: AUDIENCES.find((a) => a.id === audience)!.label, draft: text }),
      });
      const body = (await res.json().catch(() => null)) as { text?: string; error?: string } | null;
      if (!res.ok || !body?.text) throw new Error(body?.error ?? "Could not polish the draft.");
      setOverrides((o) => ({ ...o, [key]: body.text! }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not polish the draft.");
    } finally {
      setBusy(false);
    }
  }

  const counts = Object.fromEntries(LEAD_STATUSES.map((s) => [s.id, rows.filter((r) => r.lead.status === s.id).length]));

  return (
    <>
      <PageHeader kicker={kickerFor("/bdr")} title="Qualify every prospect before it reaches sales">
        Prospects come from the NYC prospects list. For each one, check the public intent signals, find and log the contacts, confirm budget, authority, need and timeline, and send outreach tailored to the person you&apos;re contacting.
      </PageHeader>

      {rows.length === 0 ? (
        <Card className="text-center">
          <p className="text-lg font-medium">No prospects yet</p>
          <p className="mt-1 text-sm text-muted">Tick &ldquo;Prospect&rdquo; on any building in the NYC prospects list, then come back here.</p>
          <Link href="/accounts" className="mt-4 inline-block rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:opacity-90">Pick prospects on NYC prospects →</Link>
        </Card>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            {LEAD_STATUSES.map((s) => (
              <span key={s.id} className={`rounded-full px-2.5 py-1 text-xs ${STATUS_STYLE[s.id]}`}>
                {s.label} <span className="font-semibold tabular-nums">{counts[s.id]}</span>
              </span>
            ))}
            <button
              onClick={() => download(`leads-${today()}.csv`, leadsCsv(rows.map((r) => ({ b: r.b, lead: r.lead, score: r.q.score }))), "text/csv")}
              className="ml-auto rounded-md border border-line px-3 py-1.5 text-xs font-medium hover:border-accent hover:text-accent"
            >
              Export leads CSV
            </button>
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
            <aside className="space-y-2 lg:sticky lg:top-4">
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-semibold">{rows.length} prospect{rows.length === 1 ? "" : "s"}</p>
                <Link href="/accounts" className="text-xs text-accent hover:underline">Add more →</Link>
              </div>
              <ul className="space-y-1.5">
                {[...rows]
                  .sort((x, y) => y.q.score - x.q.score)
                  .map((r) => {
                    const on = active?.b.id === r.b.id;
                    const overdue = isOverdue(r.lead);
                    return (
                      <li key={r.b.id}>
                        <div className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${on ? "border-accent bg-accent/5" : "border-line bg-panel hover:border-accent/50"}`}>
                          <button onClick={() => { setActiveId(r.b.id); setContactId(null); setEditing(false); setError(""); }} className="min-w-0 flex-1 text-left">
                            <span className="block truncate text-sm font-medium">{r.b.name}</span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className={`rounded-full px-1.5 py-0.5 ${STATUS_STYLE[r.lead.status]}`}>{LEAD_STATUSES.find((s) => s.id === r.lead.status)!.label}</span>
                              <span className="tabular-nums text-muted">score {r.q.score}</span>
                              <span className="text-muted">· {r.lead.contacts.length} contact{r.lead.contacts.length === 1 ? "" : "s"}</span>
                            </span>
                            {r.lead.nextDate && (
                              <span className={`block text-[11px] ${overdue ? "font-medium text-red" : "text-muted"}`}>
                                {overdue ? "Overdue: " : "Next: "}{r.lead.nextStep || "follow up"} · {r.lead.nextDate}
                              </span>
                            )}
                          </button>
                          <button onClick={() => removeProspect(r.b.id)} aria-label={`Remove ${r.b.name}`} className="px-1 text-muted hover:text-red">×</button>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </aside>

            {active && (
              <section className="min-w-0 space-y-4">
                <div className="rounded-xl border border-line bg-panel p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg font-semibold">{active.b.name}</p>
                      <p className="text-sm text-muted">
                        {active.b.address}, {title(active.b.borough)} {active.b.zip} · {facts?.segmentName} · grade {facts?.grade?.grade}
                      </p>
                      <p className="text-sm text-muted">Owner of record: {active.b.owner || "not listed"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted">Qualification</p>
                      <p className="text-2xl font-semibold tabular-nums">{active.q.score}<span className="text-sm font-normal text-muted"> / 100</span></p>
                      <select
                        value={active.lead.status}
                        onChange={(e) => setLead(active.b.id, (l) => ({ ...l, status: e.target.value as Lead["status"] }))}
                        aria-label="Lead status"
                        className="mt-1 rounded border border-line bg-bg px-2 py-1 text-sm"
                      >
                        {LEAD_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-panel-2">
                    <div className="h-full bg-accent" style={{ width: `${active.q.score}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    Suggested status: <span className="font-medium text-ink">{LEAD_STATUSES.find((s) => s.id === active.q.suggested)!.label}</span>
                    {active.q.suggested !== active.lead.status && active.lead.status !== "disqualified" && (
                      <button onClick={() => setLead(active.b.id, (l) => ({ ...l, status: active.q.suggested }))} className="ml-2 text-accent hover:underline">Apply</button>
                    )}
                    {active.q.missing.length > 0 && <> · still to confirm: {active.q.missing.join(", ")}</>}
                  </p>
                  {active.lead.status === "disqualified" && (
                    <label className="mt-2 flex items-center gap-2 text-xs text-muted">
                      Reason
                      <select value={active.lead.disqualifyReason ?? ""} onChange={(e) => setLead(active.b.id, (l) => ({ ...l, disqualifyReason: e.target.value }))} className="rounded border border-line bg-bg px-2 py-1 text-sm text-ink">
                        <option value="">Pick a reason</option>
                        {DISQUALIFY_REASONS.map((x) => <option key={x} value={x}>{x}</option>)}
                      </select>
                    </label>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
                    <span className="text-xs font-semibold text-muted">Sequence</span>
                    {!active.lead.sequence ? (
                      <button onClick={() => setLead(active.b.id, (l) => startSequence(l, today()))} className="rounded-md border border-accent/40 px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent/10">
                        Start {SEQUENCE.length}-touch sequence
                      </button>
                    ) : (() => {
                      const step = currentStep(active.lead);
                      return step ? (
                        <>
                          <span className="text-xs">
                            Step {active.lead.sequence!.step + 1} of {SEQUENCE.length}: <span className="font-medium">{step.label}</span> · due {active.lead.nextDate}
                          </span>
                          <button onClick={() => { setKind(step.kind); setTab("outreach"); }} className="text-xs text-accent hover:underline">Draft it →</button>
                          <button onClick={() => setLead(active.b.id, advanceSequence)} className="text-xs text-muted hover:text-ink">Skip step</button>
                        </>
                      ) : (
                        <span className="text-xs text-muted">Sequence finished · decide: nurture or disqualify</span>
                      );
                    })()}
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-panel">
                  <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2" role="tablist" aria-label="Lead workspace">
                    {([
                      ["qualify", "Qualify"],
                      ["contacts", `Contacts (${active.lead.contacts.length})`],
                      ["outreach", "Outreach"],
                      ["activity", `Activity (${active.lead.activities.length})`],
                    ] as [Tab, string][]).map(([id, label]) => (
                      <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm ${tab === id ? "border-accent font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                        {label}
                        {id === "outreach" && <span className="ml-1.5"><AiBadge /></span>}
                      </button>
                    ))}
                  </div>

                  {tab === "qualify" && (
                    <div className="grid gap-6 p-5 lg:grid-cols-2">
                      <div className="space-y-5">
                        <div>
                          <p className="text-sm font-semibold">Public intent signals</p>
                          <p className="text-xs text-muted">From LL84, LL11 façade filings and MapPLUTO.</p>
                          <ul className="mt-2 space-y-1">
                            {active.signals.length === 0 && <li className="text-sm text-muted">None found in public data.</li>}
                            {active.signals.map((s) => (
                              <li key={s.label} className="flex items-start gap-2 text-sm">
                                <span className={`mt-0.5 rounded px-1.5 text-[10px] font-semibold uppercase ${s.strength === "strong" ? "bg-warn/15 text-warn" : "bg-panel-2 text-muted"}`}>{s.strength}</span>
                                {s.label}
                              </li>
                            ))}
                            {active.v.penalty2030 > 0 && <li className="text-xs text-muted">Estimated fines: {usd(active.v.penalty2024)}/yr now, {usd(active.v.penalty2030)}/yr from 2030.</li>}
                          </ul>
                        </div>
                        <div>
                          <p className="text-sm font-semibold">Intent confirmed in conversation</p>
                          <ul className="mt-2 space-y-1">
                            {INTENT_SIGNALS.map((s) => (
                              <li key={s.id}>
                                <label className="flex cursor-pointer items-center gap-2 text-sm">
                                  <input type="checkbox" checked={Boolean(active.lead.intent[s.id])} onChange={(e) => setLead(active.b.id, (l) => ({ ...l, intent: { ...l.intent, [s.id]: e.target.checked } }))} />
                                  {s.label}
                                </label>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      <div className="space-y-4">
                        <p className="text-sm font-semibold">BANT</p>
                        {BANT.map((k) => {
                          const cur = active.lead.bant[k.id];
                          return (
                            <div key={k.id}>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-medium">{k.label}</span>
                                <span className="flex rounded-md border border-line p-0.5" role="radiogroup" aria-label={k.label}>
                                  {LEVELS.map((lv) => (
                                    <button
                                      key={lv.v}
                                      role="radio"
                                      aria-checked={cur.level === lv.v}
                                      onClick={() => setLead(active.b.id, (l) => ({ ...l, bant: { ...l.bant, [k.id]: { ...l.bant[k.id], level: lv.v } } }))}
                                      className={`rounded px-2 py-0.5 text-xs ${cur.level === lv.v ? (lv.v === 2 ? "bg-green/15 text-green" : lv.v === 1 ? "bg-accent/10 text-accent" : "bg-panel-2 text-ink") : "text-muted hover:text-ink"}`}
                                    >
                                      {lv.label}
                                    </button>
                                  ))}
                                </span>
                              </div>
                              <p className="text-xs text-muted">{k.question}</p>
                              <input
                                value={cur.note}
                                placeholder="What you heard, from whom"
                                onChange={(e) => setLead(active.b.id, (l) => ({ ...l, bant: { ...l.bant, [k.id]: { ...l.bant[k.id], note: e.target.value } } }))}
                                className={`mt-1 ${input}`}
                              />
                            </div>
                          );
                        })}
                        <div className="grid grid-cols-[1fr_140px] gap-2 border-t border-line pt-4">
                          <label className="block text-xs text-muted">
                            Next step
                            <input value={active.lead.nextStep} placeholder="e.g. Call agent about capital plan" onChange={(e) => setLead(active.b.id, (l) => ({ ...l, nextStep: e.target.value }))} className={`mt-1 ${input}`} />
                          </label>
                          <label className="block text-xs text-muted">
                            Due
                            <input type="date" value={active.lead.nextDate} onChange={(e) => setLead(active.b.id, (l) => ({ ...l, nextDate: e.target.value }))} className={`mt-1 ${input}`} />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}

                  {tab === "contacts" && (
                    <div className="space-y-5 p-5">
                      <div>
                        <p className="text-sm font-semibold">Leads from public records</p>
                        <p className="text-xs text-muted">Start here, then find the named person and their contact details.</p>
                        <div className="mt-2 grid gap-2 md:grid-cols-3">
                          {[
                            { role: "Owner of record", company: active.b.owner, side: "owner" as ContactSide, title: "Asset manager", source: "MapPLUTO" },
                            { role: "Managing agent", company: active.b.managingAgent, side: "operator" as ContactSide, title: "Property manager", source: "LL11 façade filing" },
                            { role: "Façade consultant", company: active.b.facadeConsultant, side: "influencer" as ContactSide, title: "Façade engineer", source: "LL11 façade filing" },
                          ]
                            .filter((x) => x.company && x.company !== "UNAVAILABLE OWNER")
                            .map((x) => (
                              <div key={x.role} className="rounded-lg border border-line bg-bg p-3 text-sm">
                                <p className="text-xs text-muted">{x.role}</p>
                                <p className="font-medium">{title(x.company)}</p>
                                <p className="mt-1 flex flex-wrap gap-x-2 text-xs">
                                  <a href={linkedinPeople(`${x.company} ${x.title}`)} target="_blank" rel="noreferrer" className="text-accent hover:underline">LinkedIn people ↗</a>
                                  <a href={search(`"${x.company}" ${x.title} New York`)} target="_blank" rel="noreferrer" className="text-accent hover:underline">Web search ↗</a>
                                  {x.role === "Owner of record" && <a href={acrisUrl(active.b.bbl)} target="_blank" rel="noreferrer" className="text-accent hover:underline">Deeds ↗</a>}
                                  {x.role === "Owner of record" && <a href={zolaUrl(active.b.bbl)} target="_blank" rel="noreferrer" className="text-accent hover:underline">Lot ↗</a>}
                                </p>
                                <button
                                  onClick={() =>
                                    setLead(active.b.id, (l) => ({
                                      ...l,
                                      contacts: [...l.contacts, { id: newId(), name: "", title: x.title, company: title(x.company), side: x.side, email: "", phone: "", linkedin: "", source: x.source }],
                                    }))
                                  }
                                  className="mt-2 text-xs font-medium text-accent hover:underline"
                                >
                                  + Add a contact here
                                </button>
                              </div>
                            ))}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-baseline justify-between">
                          <p className="text-sm font-semibold">Contacts</p>
                          <button
                            onClick={() => setLead(active.b.id, (l) => ({ ...l, contacts: [...l.contacts, { id: newId(), name: "", title: "", company: "", side: "owner", email: "", phone: "", linkedin: "", source: "" }] }))}
                            className="text-xs font-medium text-accent hover:underline"
                          >
                            + Add contact
                          </button>
                        </div>
                        {active.lead.contacts.length === 0 && <p className="mt-2 text-sm text-muted">No contacts yet.</p>}
                        <div className="mt-2 space-y-3">
                          {active.lead.contacts.map((c) => {
                            const setC = (patch: Partial<Contact>) => setLead(active.b.id, (l) => ({ ...l, contacts: l.contacts.map((x) => (x.id === c.id ? { ...x, ...patch } : x)) }));
                            return (
                              <div key={c.id} className="rounded-lg border border-line bg-bg p-3">
                                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                  <input aria-label="Name" placeholder="Name" value={c.name} onChange={(e) => setC({ name: e.target.value })} className={input} />
                                  <input aria-label="Title" placeholder="Title" value={c.title} onChange={(e) => setC({ title: e.target.value })} className={input} />
                                  <input aria-label="Company" placeholder="Company" value={c.company} onChange={(e) => setC({ company: e.target.value })} className={input} />
                                  <select aria-label="Side" value={c.side} onChange={(e) => setC({ side: e.target.value as ContactSide })} className={input}>
                                    {(Object.keys(SIDE_LABEL) as ContactSide[]).map((s) => <option key={s} value={s}>{SIDE_LABEL[s]}</option>)}
                                  </select>
                                  <input aria-label="Email" type="email" placeholder="Email" value={c.email} onChange={(e) => setC({ email: e.target.value })} className={input} />
                                  <input aria-label="Phone" type="tel" placeholder="Phone" value={c.phone} onChange={(e) => setC({ phone: e.target.value })} className={input} />
                                  <input aria-label="LinkedIn URL" placeholder="LinkedIn URL" value={c.linkedin} onChange={(e) => setC({ linkedin: e.target.value })} className={input} />
                                  <input aria-label="Source" placeholder="Source (e.g. LinkedIn, referral)" value={c.source} onChange={(e) => setC({ source: e.target.value })} className={input} />
                                </div>
                                <div className="mt-2 flex flex-wrap gap-3 text-xs">
                                  {c.name && <a href={linkedinPeople(`${c.name} ${c.company}`)} target="_blank" rel="noreferrer" className="text-accent hover:underline">Find on LinkedIn ↗</a>}
                                  <button onClick={() => { setContactId(c.id); setTab("outreach"); }} className="text-accent hover:underline">Draft outreach →</button>
                                  <button onClick={() => setLead(active.b.id, (l) => ({ ...l, contacts: l.contacts.filter((x) => x.id !== c.id) }))} className="ml-auto text-muted hover:text-red">Remove</button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <p className="mt-3 text-xs text-muted">Contact details stay in this browser&apos;s workbench and the CSV export. Only record business contact information people have published or shared with you.</p>
                      </div>
                    </div>
                  )}

                  {tab === "outreach" && facts && (
                    <div className="p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-muted">To</span>
                        <select
                          aria-label="Contact"
                          value={contact?.id ?? ""}
                          onChange={(e) => { setContactId(e.target.value || null); setAudiencePick((o) => { const n = { ...o }; delete n[active.b.id]; return n; }); }}
                          className="rounded border border-line bg-bg px-2 py-1 text-sm"
                        >
                          {active.lead.contacts.length === 0 && <option value="">No contact yet</option>}
                          {active.lead.contacts.map((c) => <option key={c.id} value={c.id}>{c.name || "(no name)"} · {c.title || SIDE_LABEL[c.side]}</option>)}
                        </select>
                        <span className="ml-2 text-xs text-muted">Angle</span>
                        {AUDIENCES.map((a) => (
                          <button key={a.id} onClick={() => setAudiencePick((o) => ({ ...o, [active.b.id]: a.id }))} aria-pressed={audience === a.id} className={`rounded-full border px-2.5 py-1 text-xs ${audience === a.id ? "border-accent bg-accent text-accent-ink" : "border-line text-muted hover:text-ink"}`}>
                            {a.label}
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-line">
                        <div className="flex gap-1" role="tablist" aria-label="Material">
                          {MATERIALS.map((m) => (
                            <button key={m.id} role="tab" aria-selected={kind === m.id} onClick={() => { setKind(m.id); setEditing(false); setError(""); }} className={`-mb-px border-b-2 px-3 py-2 text-sm ${kind === m.id ? "border-accent font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                              {m.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-2 pb-2 text-xs">
                          <button onClick={() => setEditing((v) => !v)} className="rounded-md border border-line px-2.5 py-1 hover:border-accent hover:text-accent">{editing ? "Preview" : "Edit"}</button>
                          <button onClick={polish} disabled={busy} className="inline-flex items-center gap-1 rounded-md border border-accent/40 px-2.5 py-1 text-accent hover:bg-accent/10 disabled:opacity-50">
                            <AiIcon /> {busy ? "Polishing…" : "Polish with AI"}
                          </button>
                          {key in overrides && <button onClick={() => setOverrides((o) => { const n = { ...o }; delete n[key]; return n; })} className="rounded-md border border-line px-2.5 py-1 text-muted hover:text-ink">Reset draft</button>}
                          <button onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }} className="rounded-md border border-line px-2.5 py-1 hover:border-accent hover:text-accent">{copied ? "Copied" : "Copy"}</button>
                          {contact?.email && kind === "email" && generated?.subject && (
                            <a href={`mailto:${contact.email}?subject=${encodeURIComponent(generated.subject)}`} className="rounded-md border border-line px-2.5 py-1 hover:border-accent hover:text-accent">Open in mail</a>
                          )}
                          <button
                            onClick={() =>
                              setLead(active.b.id, (l) => {
                                const logged: Lead = { ...l, activities: [{ id: newId(), date: today(), channel: kind === "linkedin" ? "linkedin" : kind === "call" ? "call" : "email", outcome: `Sent ${MATERIALS.find((m) => m.id === kind)!.label.toLowerCase()}${contact?.name ? ` to ${contact.name}` : ""}`, note: "" }, ...l.activities], status: l.status === "new" || l.status === "researching" ? "contacted" : l.status };
                                // Sending the current sequence step moves the cadence on.
                                return currentStep(l)?.kind === kind ? advanceSequence(logged) : logged;
                              })
                            }
                            className="rounded-md border border-line px-2.5 py-1 hover:border-accent hover:text-accent"
                          >
                            Log as sent
                          </button>
                          <button onClick={() => download(`${active.b.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${kind}.md`, text, "text/markdown")} className="rounded-md border border-line px-2.5 py-1 hover:border-accent hover:text-accent">Download</button>
                        </div>
                      </div>
                      {error && <p role="alert" className="mt-3 rounded-lg border border-red/30 bg-red/5 p-2 text-sm text-red">{error}</p>}
                      <div className="pt-4">
                        {editing ? (
                          <textarea value={text} onChange={(e) => setOverrides((o) => ({ ...o, [key]: e.target.value }))} rows={20} aria-label="Edit draft" className="w-full rounded-md border border-line bg-bg p-3 font-mono text-sm" />
                        ) : (
                          <div className="text-sm leading-relaxed"><Markdown text={text} /></div>
                        )}
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3 text-xs text-muted">
                        <span>Signed by</span>
                        <input value={sender.name} placeholder="Your name" onChange={(e) => { const n = { ...sender, name: e.target.value }; setSender(n); try { localStorage.setItem(SENDER_KEY, JSON.stringify(n)); } catch {} }} className="w-36 rounded border border-line bg-bg px-2 py-0.5 text-sm text-ink" />
                        <input value={sender.company} placeholder="Company" onChange={(e) => { const n = { ...sender, company: e.target.value }; setSender(n); try { localStorage.setItem(SENDER_KEY, JSON.stringify(n)); } catch {} }} className="w-36 rounded border border-line bg-bg px-2 py-0.5 text-sm text-ink" />
                        <span className="w-full">Numbers are screening estimates from public filings and your Economics assumptions. Review before sending.</span>
                      </div>
                    </div>
                  )}

                  {tab === "activity" && (
                    <div className="p-5">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!log.outcome.trim()) return;
                          const entry: Activity = { id: newId(), date: log.date || today(), channel: log.channel, outcome: log.outcome.trim(), note: log.note.trim() };
                          setLead(active.b.id, (l) => ({ ...l, activities: [entry, ...l.activities].sort((x, y) => y.date.localeCompare(x.date)) }));
                          setLog({ channel: log.channel, outcome: "", note: "", date: today() });
                        }}
                        className="grid gap-2 sm:grid-cols-[130px_120px_1fr_auto]"
                      >
                        <input type="date" aria-label="Date" value={log.date} onChange={(e) => setLog({ ...log, date: e.target.value })} className={input} />
                        <select aria-label="Channel" value={log.channel} onChange={(e) => setLog({ ...log, channel: e.target.value as ActivityChannel })} className={input}>
                          {CHANNELS.map((c) => <option key={c} value={c}>{title(c)}</option>)}
                        </select>
                        <input aria-label="Outcome" placeholder="Outcome, e.g. Left voicemail with agent" value={log.outcome} onChange={(e) => setLog({ ...log, outcome: e.target.value })} className={input} />
                        <button type="submit" disabled={!log.outcome.trim()} className="rounded-md bg-accent px-3 py-1 text-sm font-semibold text-accent-ink disabled:opacity-40">Log</button>
                        <input aria-label="Notes" placeholder="Notes (optional)" value={log.note} onChange={(e) => setLog({ ...log, note: e.target.value })} className={`sm:col-span-4 ${input}`} />
                      </form>
                      <ol className="mt-4 space-y-2">
                        {active.lead.activities.length === 0 && <li className="text-sm text-muted">No activity yet.</li>}
                        {active.lead.activities.map((a) => (
                          <li key={a.id} className="flex items-start gap-3 rounded-lg border border-line bg-bg px-3 py-2 text-sm">
                            <span className="w-24 shrink-0 text-xs tabular-nums text-muted">{a.date}</span>
                            <span className="w-16 shrink-0 text-xs font-medium uppercase text-muted">{a.channel}</span>
                            <span className="min-w-0 flex-1">
                              {a.outcome}
                              {a.note && <span className="block text-xs text-muted">{a.note}</span>}
                            </span>
                            <button onClick={() => setLead(active.b.id, (l) => ({ ...l, activities: l.activities.filter((x) => x.id !== a.id) }))} aria-label="Delete activity" className="text-muted hover:text-red">×</button>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </>
      )}
    </>
  );
}
