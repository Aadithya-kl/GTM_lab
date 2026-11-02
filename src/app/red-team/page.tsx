"use client";

import Link from "next/link";
import { useState } from "react";
import { useWorkbench } from "@/lib/store";
import { applyPlanEdit } from "@/lib/plan-draft";
import {
  caseKey,
  cfoCase,
  cfoObjections,
  factsKey,
  openSummary,
  responseFor,
  review,
  SEVERITIES,
  type Objection,
  type RedTeamResponse,
  type RedTeamState,
  type Severity,
  type Verdict,
} from "@/lib/red-team";
import { Card, NumberField, PageHeader } from "@/components/ui";
import { AiIcon } from "@/components/nav";
import { kickerFor } from "@/data/flow";

const SEVERITY_STYLE: Record<Severity, string> = {
  "deal-breaker": "bg-red/10 text-red",
  major: "bg-warn/10 text-warn",
  minor: "bg-panel-2 text-muted",
};
const SEVERITY_LABEL: Record<Severity, string> = { "deal-breaker": "Deal-breaker", major: "Major", minor: "Minor" };
const VERDICT_STYLE: Record<Verdict, string> = { No: "text-red", "Not yet": "text-warn", "Yes, with conditions": "text-accent", Yes: "text-green" };

const order = (a: Objection, b: Objection) =>
  SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || Number(a.source === "ai") - Number(b.source === "ai");

const handled = (o: Objection, status: RedTeamResponse["status"], note: string): RedTeamResponse => ({ status, note, factsKey: factsKey(o.facts), at: Date.now() });

export default function RedTeamPage() {
  const { state, update } = useWorkbench();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const c = cfoCase(state);
  const ai = state.redTeam.ai;
  const objections = [...cfoObjections(c), ...(ai?.objections ?? [])].sort(order);
  const r = review(objections, state.redTeam.responses);
  const stale = ai !== null && ai.caseKey !== caseKey(c);

  const setRedTeam = (fn: (t: RedTeamState) => RedTeamState) => update((s) => ({ ...s, redTeam: fn(s.redTeam) }));
  const answer = (o: Objection, note: string) => setRedTeam((t) => ({ ...t, responses: { ...t.responses, [o.id]: handled(o, "answered", note) } }));
  const reopen = (o: Objection) =>
    setRedTeam((t) => ({ ...t, responses: Object.fromEntries(Object.entries(t.responses).filter(([id]) => id !== o.id)) }));
  const addRisk = (o: Objection) =>
    update((s) => ({
      ...s,
      planDraft: applyPlanEdit(s.planDraft, { target: "risks", items: [`${o.title}: ${o.quote}`] }),
      redTeam: { ...s.redTeam, responses: { ...s.redTeam.responses, [o.id]: handled(o, "risk", "") } },
    }));

  async function runReview() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/red-team", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workbenchState: state }),
      });
      const body = (await res.json().catch(() => null)) as { objections?: Objection[]; ranAt?: number; caseKey?: string; error?: string } | null;
      if (!res.ok || !body?.objections || !body.ranAt || !body.caseKey) throw new Error(body?.error ?? "The AI review didn't finish.");
      const next = { objections: body.objections, ranAt: body.ranAt, caseKey: body.caseKey };
      // Answers to the previous AI review's objections no longer apply.
      setRedTeam((t) => ({ ...t, ai: next, responses: Object.fromEntries(Object.entries(t.responses).filter(([id]) => !id.startsWith("ai-"))) }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The AI review didn't finish.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader kicker={kickerFor("/red-team")} title="Would the owner's CFO sign?">
        A skeptical CFO on the owner&apos;s side reviews your plan and deal. Rule checks run on your numbers as you edit them; the AI review looks for what the rules can&apos;t see. Answer each objection with evidence, or add it to the plan&apos;s risks.
      </PageHeader>

      <Card className="border-accent/40">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Verdict</p>
            <p className={`mt-1 text-3xl font-semibold ${VERDICT_STYLE[r.verdict]}`}>{r.verdict}</p>
            <p className="mt-1 text-sm text-muted">
              {openSummary(r.counts)}
              {r.handled.length > 0 && ` · ${r.handled.length} handled`}
            </p>
          </div>
          <NumberField
            label="CFO payback hurdle"
            value={state.redTeam.paybackHurdleYears}
            onChange={(v) => setRedTeam((t) => ({ ...t, paybackHurdleYears: v }))}
            suffix="yrs"
            min={1}
            max={30}
            assumption
          />
        </div>
        <div className="no-print mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-sm">
          <button onClick={runReview} disabled={busy} className="flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 font-medium text-accent-ink disabled:opacity-60">
            <AiIcon /> {busy ? "Reviewing…" : ai ? "Run the AI review again" : "Run the AI review"}
          </button>
          {ai && (
            <span className="text-xs text-muted">
              Last AI review {new Date(ai.ranAt).toLocaleString()}: {ai.objections.length} objection{ai.objections.length === 1 ? "" : "s"}.
              {stale && <span className="text-warn"> The plan has changed since; run it again.</span>}
            </span>
          )}
          {error && <p role="alert" className="w-full text-sm text-red">{error}</p>}
        </div>
      </Card>

      <h2 className="mt-8 font-semibold">Open objections</h2>
      {r.open.length === 0 && <p className="mt-2 text-sm text-muted">Nothing open. On these numbers, the CFO would sign.</p>}
      <div className="mt-3 space-y-3">
        {r.open.map((o) => (
          <ObjectionCard key={o.id} o={o} earlier={state.redTeam.responses[o.id]} onAnswer={(note) => answer(o, note)} onRisk={() => addRisk(o)} onReopen={() => reopen(o)} />
        ))}
      </div>

      {r.handled.length > 0 && (
        <details className="mt-6 rounded-xl border border-line bg-panel p-4">
          <summary className="cursor-pointer text-sm font-semibold">Handled ({r.handled.length})</summary>
          <div className="mt-3 space-y-3">
            {r.handled.map((o) => (
              <ObjectionCard key={o.id} o={o} response={responseFor(o, state.redTeam.responses)} onAnswer={(note) => answer(o, note)} onRisk={() => addRisk(o)} onReopen={() => reopen(o)} />
            ))}
          </div>
        </details>
      )}

      <details className="mt-6 rounded-xl border border-line bg-panel p-4">
        <summary className="cursor-pointer text-sm font-semibold">What the CFO reads</summary>
        <p className="mt-2 text-xs text-muted">The rule checks and the AI review use only these facts, from the workbench as it stands. Objections cite them.</p>
        <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[220px_1fr]">
          {c.facts.map((f) => (
            <div key={f.id} className="contents">
              <dt className="text-muted">{f.label}</dt>
              <dd className="min-w-0 break-words">{f.value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}

function ObjectionCard({
  o,
  response,
  earlier,
  onAnswer,
  onRisk,
  onReopen,
}: {
  o: Objection;
  // Set when the objection is handled.
  response?: RedTeamResponse | null;
  // A response made before the attacked facts changed.
  earlier?: RedTeamResponse;
  onAnswer: (note: string) => void;
  onRisk: () => void;
  onReopen: () => void;
}) {
  const [answering, setAnswering] = useState(false);
  const [note, setNote] = useState("");
  const id = `answer-${o.id}`;

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${SEVERITY_STYLE[o.severity]}`}>{SEVERITY_LABEL[o.severity]}</span>
        <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{o.source === "ai" ? "AI review" : "Rule check"}</span>
      </div>
      <h3 className="mt-2 font-semibold">{o.title}</h3>
      <blockquote className="mt-1 border-l-2 border-line pl-3 text-sm italic text-pretty">“{o.quote}”</blockquote>
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[200px_1fr]">
        {o.facts.map((f) => (
          <div key={f.id} className="contents">
            <dt className="text-muted">{f.label}</dt>
            <dd className="min-w-0 break-words">{f.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm">
        <span className="font-medium">To answer it:</span> {o.toAnswer}
      </p>

      {earlier && !response && (
        <p className="mt-2 text-xs text-warn">
          Open again: the facts changed since you {earlier.status === "risk" ? "added it to the plan's risks" : "answered it"}.
          {earlier.note && ` Your answer was: ${earlier.note}`}
        </p>
      )}
      {response && (
        <p className="mt-3 rounded-md bg-panel-2 px-3 py-2 text-sm">
          {response.status === "risk" ? "Added to the plan's risks." : <><span className="font-medium">Answered:</span> {response.note}</>}
        </p>
      )}

      {answering ? (
        <form
          className="no-print mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            onAnswer(note.trim());
            setAnswering(false);
          }}
        >
          <label htmlFor={id} className="text-xs text-muted">Your answer and the evidence behind it</label>
          <textarea id={id} value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2 text-sm" />
          <div className="mt-2 flex gap-2 text-sm">
            <button disabled={!note.trim()} className="rounded-md bg-accent px-3 py-1 font-medium text-accent-ink disabled:opacity-60">Save answer</button>
            <button type="button" onClick={() => setAnswering(false)} className="rounded-md border border-line px-3 py-1">Cancel</button>
          </div>
        </form>
      ) : (
        <div className="no-print mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs">
          <Link href={o.fixHref} className="text-accent hover:underline">Fix on {o.fixLabel} →</Link>
          <span className="text-line">|</span>
          {response ? (
            <button onClick={onReopen} className="rounded-full border border-line px-2.5 py-1 text-muted hover:border-accent hover:text-accent">Reopen</button>
          ) : (
            <>
              <button onClick={() => { setNote(earlier?.note ?? ""); setAnswering(true); }} className="rounded-full border border-line px-2.5 py-1 text-muted hover:border-accent hover:text-accent">Answer</button>
              <button onClick={onRisk} className="rounded-full border border-line px-2.5 py-1 text-muted hover:border-accent hover:text-accent">Add to plan risks</button>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
