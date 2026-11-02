"use client";

import Link from "next/link";
import { BRAND } from "@/brand";
import { useRef, useState } from "react";
import { useWorkbench } from "@/lib/store";
import { buildPlan, planMarkdown, STATUS_LABEL, type PlanSection } from "@/lib/plan";
import { type NextStep, type SectionId, type SectionStatus } from "@/lib/plan-draft";
import { Card, PageHeader } from "@/components/ui";
import { AiIcon } from "@/components/nav";
import { OrchestratorChat } from "@/components/orchestrator-chat";
import { kickerFor } from "@/data/flow";

const STATUS_STYLE: Record<SectionStatus, string> = {
  evidenced: "bg-green/10 text-green",
  assumed: "bg-warn/10 text-warn",
  missing: "bg-red/10 text-red",
};

function StatusChip({ status }: { status: SectionStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}

const sectionPrompts = (s: PlanSection) => [
  { label: "Pressure-test this", text: `Pressure-test the ${s.label} section (step ${s.n}). What is weakest, and what evidence would make it Evidenced?` },
  { label: "What's missing?", text: `What is missing or still a default in the ${s.label} section (step ${s.n}), and where in the app do I fix it?` },
  { label: "Draft a note", text: `Propose a short note for the ${s.label} section (step ${s.n}) that a founder could read in 20 seconds.` },
];

export default function PlanPage() {
  const { state, update } = useWorkbench();
  const p = buildPlan(state);
  const draft = state.planDraft;
  const [copied, setCopied] = useState(false);
  const [ask, setAsk] = useState<{ id: number; text: string } | null>(null);
  const [flash, setFlash] = useState<SectionId | null>(null);
  const [editingDecision, setEditingDecision] = useState(false);
  const [decisionText, setDecisionText] = useState("");
  const [newRisk, setNewRisk] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const askId = useRef(0);

  const send = (text: string) => {
    askId.current += 1;
    setAsk({ id: askId.current, text });
    if (window.matchMedia("(max-width: 1023px)").matches) panelRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const applied = (section: SectionId) => {
    setFlash(section);
    setTimeout(() => setFlash(null), 1600);
  };

  const setDraft = (patch: Partial<typeof draft>) => update((s) => ({ ...s, planDraft: { ...s.planDraft, ...patch, updatedAt: Date.now() } }));
  const setStep = (i: number, patch: Partial<NextStep>) => setDraft({ nextSteps: p.nextSteps.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(planMarkdown(state));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const download = () => {
    const blob = new Blob([planMarkdown(state)], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${BRAND.id}-gtm-plan.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const ring = (id: SectionId) => (flash === id ? "ring-2 ring-accent transition-shadow" : "transition-shadow");
  const decide = p.sections.find((s) => s.id === "decide")!;

  return (
    <>
      <PageHeader kicker={kickerFor("/plan")} title="Plan & decision">
        One plan, built from every step of the workbench. Each section shows whether it rests on evidence or assumptions. Ask the co-author to pressure-test a section or draft the decision; nothing goes into the plan until you add it.
      </PageHeader>

      <div className="no-print mb-6 flex flex-wrap gap-2">
        <button onClick={copy} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-ink">{copied ? "Copied" : "Copy Markdown"}</button>
        <button onClick={download} className="rounded-md border border-line px-3 py-2 text-sm hover:border-accent">Download .md</button>
        <button onClick={() => window.print()} className="rounded-md border border-line px-3 py-2 text-sm hover:border-accent">Print / PDF</button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-4">
          <Card className={`border-accent/40 ${ring("decide")}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">Decision</p>
              <StatusChip status={decide.status} />
            </div>
            {editingDecision ? (
              <div className="mt-2">
                <label htmlFor="decision" className="sr-only">Decision</label>
                <textarea id="decision" value={decisionText} onChange={(e) => setDecisionText(e.target.value)} rows={3} className="w-full rounded-md border border-line bg-bg px-3 py-2 text-sm" />
                <div className="mt-2 flex gap-2 text-sm">
                  <button onClick={() => { setDraft({ decision: decisionText.trim() }); setEditingDecision(false); }} className="rounded-md bg-accent px-3 py-1 font-medium text-accent-ink">Save</button>
                  <button onClick={() => setEditingDecision(false)} className="rounded-md border border-line px-3 py-1">Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <p className={`mt-2 text-lg font-semibold ${p.decision ? "" : "text-muted"}`}>{p.decision || p.suggestedDecision}</p>
                {!p.decision && <p className="mt-1 text-xs text-muted">Suggested from the sections below. Not accepted yet.</p>}
                <div className="no-print mt-3 flex flex-wrap gap-2 text-sm">
                  <button onClick={() => send("Draft the decision for this plan in one or two sentences, based on the sections' facts and statuses. Propose it with proposePlanEdit.")} className="flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 font-medium text-accent-ink">
                    <AiIcon /> Draft with AI
                  </button>
                  <button onClick={() => { setDecisionText(p.decision || p.suggestedDecision); setEditingDecision(true); }} className="rounded-md border border-line px-3 py-1.5 hover:border-accent">
                    {p.decision ? "Edit" : "Accept & edit"}
                  </button>
                  <Link href="/red-team" className="rounded-md border border-line px-3 py-1.5 hover:border-accent">
                    Red-team this plan: <span className="font-medium">{p.redTeam.verdict}</span> →
                  </Link>
                </div>
              </>
            )}
          </Card>

          {p.sections.filter((s) => s.id !== "decide").map((s) => (
            <Card key={s.id} className={ring(s.id)}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">
                  <span className="mr-2 font-mono text-xs text-muted">{s.n}</span>{s.label}: <span className="font-normal text-muted">{s.question}</span>
                </h2>
                <StatusChip status={s.status} />
              </div>
              <p className="mt-2 text-sm">{s.summary}</p>
              <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[160px_1fr]">
                {s.facts.map((f) => (
                  <div key={f.label} className="contents">
                    <dt className="text-muted">{f.label}</dt>
                    <dd className="min-w-0 break-words">{f.value}</dd>
                  </div>
                ))}
              </dl>
              {s.note && <p className="mt-3 border-l-2 border-accent pl-3 text-sm">{s.note}</p>}
              <div className="no-print mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs">
                <Link href={s.href} className="text-accent hover:underline">Edit on {s.editLabel} →</Link>
                <span className="text-line">|</span>
                {sectionPrompts(s).map((q) => (
                  <button key={q.label} onClick={() => send(q.text)} className="flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-muted hover:border-accent hover:text-accent">
                    <AiIcon /> {q.label}
                  </button>
                ))}
                {s.note && <button onClick={() => setDraft({ notes: { ...draft.notes, [s.id]: "" } })} className="ml-auto text-muted hover:text-ink">Remove note</button>}
              </div>
            </Card>
          ))}

          <Card className={ring("decide")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold"><span className="mr-2 font-mono text-xs text-muted">{decide.n}</span>Decide: risks and next steps</h2>
              <button onClick={() => send("Propose the top risks to this plan and three to five next steps with an owner role and due date, using proposePlanEdit.")} className="no-print flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:border-accent hover:text-accent">
                <AiIcon /> Draft risks & next steps
              </button>
            </div>

            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Risks</h3>
            {p.risks.length === 0 && <p className="mt-1 text-sm text-muted">None accepted yet.</p>}
            <ul className="mt-1 space-y-1 text-sm">
              {p.risks.map((r) => (
                <li key={r} className="flex items-start justify-between gap-2">
                  <span>• {r}</span>
                  <button aria-label={`Remove risk: ${r}`} onClick={() => setDraft({ risks: draft.risks.filter((x) => x !== r) })} className="no-print shrink-0 text-xs text-muted hover:text-red">Remove</button>
                </li>
              ))}
            </ul>
            <form className="no-print mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newRisk.trim()) { setDraft({ risks: [...draft.risks, newRisk.trim()] }); setNewRisk(""); } }}>
              <label htmlFor="new-risk" className="sr-only">Add a risk</label>
              <input id="new-risk" value={newRisk} onChange={(e) => setNewRisk(e.target.value)} placeholder="Add a risk" className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2 py-1 text-sm" />
              <button className="rounded-md border border-line px-3 py-1 text-sm hover:border-accent">Add</button>
            </form>

            <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">
              Next steps {draft.nextSteps.length === 0 && <span className="font-normal normal-case">(suggested; edit any field to adopt them)</span>}
            </h3>
            <ol className="mt-2 space-y-3">
              {p.nextSteps.map((s, i) => (
                <li key={i} className="grid gap-2 border-t border-line pt-2 text-sm sm:grid-cols-[24px_1fr]">
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                  <div className="min-w-0 space-y-1.5">
                    <textarea aria-label={`Step ${i + 1} action`} value={s.action} onChange={(e) => setStep(i, { action: e.target.value })} rows={2} className="w-full resize-y rounded-md border border-transparent bg-transparent px-1 py-0.5 hover:border-line focus:border-accent" />
                    <div className="flex flex-wrap gap-2 text-xs">
                      <input aria-label={`Step ${i + 1} owner`} value={s.owner} onChange={(e) => setStep(i, { owner: e.target.value })} placeholder="Owner" className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2 py-1" />
                      <input aria-label={`Step ${i + 1} due date`} type="date" value={s.due} onChange={(e) => setStep(i, { due: e.target.value })} className="rounded-md border border-line bg-bg px-2 py-1" />
                      <button onClick={() => setDraft({ nextSteps: p.nextSteps.filter((_, j) => j !== i) })} className="no-print text-muted hover:text-red">Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <button onClick={() => setDraft({ nextSteps: [...p.nextSteps, { action: "", owner: "", due: "" }] })} className="no-print mt-3 text-sm text-accent hover:underline">+ Add a step</button>
          </Card>

          <details className="no-print rounded-xl border border-line bg-panel p-4">
            <summary className="cursor-pointer text-sm font-semibold">Markdown preview</summary>
            <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-panel-2 p-3 font-mono text-xs">{planMarkdown(state)}</pre>
          </details>
        </div>

        <div ref={panelRef} id="co-author" className="no-print lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)]">
          <OrchestratorChat ask={ask} onApplied={applied} />
        </div>
      </div>

      <a href="#co-author" className="no-print fixed bottom-4 right-4 flex items-center gap-1 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink shadow-lg lg:hidden">
        <AiIcon /> Ask AI
      </a>
    </>
  );
}
