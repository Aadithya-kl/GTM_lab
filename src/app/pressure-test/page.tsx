"use client";

import { GROUPS, QUESTIONS } from "@/data/questions";
import { useWorkbench, type Rag } from "@/lib/store";
import { pressureSummary } from "@/lib/scoring";
import { Card, PageHeader, Stat } from "@/components/ui";
import { kickerFor, scopeFor } from "@/data/flow";

const RAGS: { id: Exclude<Rag, null>; label: string; cls: string }[] = [
  { id: "red", label: "Red", cls: "border-red bg-red text-panel" },
  { id: "amber", label: "Amber", cls: "border-amber bg-amber text-black" },
  { id: "green", label: "Green", cls: "border-green bg-green text-panel" },
];

export default function PressureTestPage() {
  const { state, update } = useWorkbench();
  const sum = pressureSummary(state);

  const setAnswer = (id: string, patch: Partial<{ answer: string; evidence: string; rag: Rag }>) =>
    update((s) => {
      const prev = s.answers[id] ?? { answer: "", evidence: "", rag: null };
      return { ...s, answers: { ...s.answers, [id]: { ...prev, ...patch } } };
    });

  return (
    <>
      <PageHeader kicker={kickerFor("/pressure-test")} scope={scopeFor("/pressure-test")} title="The questions a skeptical buyer, investor, or lender will ask">
        Record the answer, its supporting evidence, and a self-assessed RAG status. These ratings are unweighted diligence notes, not a company-readiness score. Unrated questions remain open risks.
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Green answers" value={String(sum.green)} note="Self-assessed; cite evidence below" />
        <Stat label="Red" value={String(sum.red)} />
        <Stat label="Amber" value={String(sum.amber)} />
        <Stat label="Unrated" value={String(sum.unrated)} />
      </div>

      {GROUPS.map((g) => (
        <section key={g} className="mt-10">
          <h2 className="text-lg font-semibold">{g}</h2>
          <div className="mt-3 space-y-3">
            {QUESTIONS.filter((q) => q.group === g).map((q) => {
              const a = state.answers[q.id] ?? { answer: "", evidence: "", rag: null };
              return (
                <Card key={q.id} className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium">{q.q}</p>
                      {q.fromBrief && <p className="mt-0.5 text-[11px] uppercase tracking-wide text-muted">From the diligence brief</p>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {RAGS.map((r) => (
                        <button
                          key={r.id}
                          onClick={() => setAnswer(q.id, { rag: a.rag === r.id ? null : r.id })}
                          className={`rounded-md border px-2.5 py-1 text-xs ${a.rag === r.id ? r.cls : "border-line text-muted hover:text-ink"}`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-muted">
                    <span className="font-medium text-green">Green looks like: </span>
                    {q.green}
                  </p>
                  <textarea
                    rows={2}
                    placeholder="Founder's answer…"
                    value={a.answer}
                    onChange={(e) => setAnswer(q.id, { answer: e.target.value })}
                    className="mt-3 w-full rounded-md border border-line bg-bg p-2 text-sm outline-none focus:border-accent"
                  />
                  <label className="mt-2 block">
                    <span className="text-xs font-medium text-muted">Evidence, source, or follow-up owner</span>
                    <input
                      type="text"
                      placeholder="Report, data room item, customer reference, or owner"
                      value={a.evidence ?? ""}
                      onChange={(e) => setAnswer(q.id, { evidence: e.target.value })}
                      className="mt-1 w-full rounded-md border border-line bg-bg px-2 py-2 text-sm outline-none focus:border-accent"
                    />
                  </label>
                </Card>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
