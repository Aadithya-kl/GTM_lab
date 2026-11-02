"use client";

import { PERSONAS } from "@/data/personas";
import { useWorkbench } from "@/lib/store";
import { Card, PageHeader } from "@/components/ui";
import { kickerFor, scopeFor } from "@/data/flow";

export default function PersonasPage() {
  const { state, update } = useWorkbench();
  return (
    <>
      <PageHeader kicker={kickerFor("/personas")} scope={scopeFor("/personas")} title="Who signs, who can block, and who resells">
        A façade deal involves 5–8 people, and each needs different proof. Edit each opening message. Drafts save automatically and go into the plan export.
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        {PERSONAS.map((p) => (
          <div key={p.id} id={p.id} className="scroll-mt-20">
          <Card className="h-full">
            <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent">
              {p.role}
              <span className="rounded bg-panel-2 px-1.5 py-0.5 text-[10px] font-medium text-muted">{p.side} side</span>
            </p>
            <h3 className="mt-1 text-lg font-semibold">{p.title}</h3>
            <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-muted">Cares about</p>
                <ul className="mt-1 space-y-0.5">{p.cares.map((c) => <li key={c}>· {c}</li>)}</ul>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Will object</p>
                <ul className="mt-1 space-y-0.5">{p.objections.map((c) => <li key={c}>· {c}</li>)}</ul>
              </div>
            </div>
            <p className="mt-3 text-sm">
              <span className="font-medium">Proof needed: </span>
              <span className="text-muted">{p.proof}</span>
            </p>
            <label className="mt-4 block">
              <span className="text-xs font-medium text-muted">Opening message</span>
              <textarea
                rows={3}
                value={state.messages[p.id] ?? ""}
                onChange={(e) => update((s) => ({ ...s, messages: { ...s.messages, [p.id]: e.target.value } }))}
                className="mt-1 w-full rounded-md border border-line bg-bg p-2 text-sm outline-none focus:border-accent"
              />
            </label>
          </Card>
          </div>
        ))}
      </div>
    </>
  );
}
