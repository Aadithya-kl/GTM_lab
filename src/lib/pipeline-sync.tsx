"use client";

import { useEffect, useRef, useState } from "react";
import type { Lead } from "@/lib/leads";
import { useWorkbench } from "@/lib/store";

const POLL_MS = 20_000;

type Version = { at: number; by: string };
type Snapshot = { prospects: string[]; leads: Record<string, Lead>; updatedAt: Record<string, Version> };
type LeadConflict = { propertyId: string; local: Lead; remote: Lead | null; updatedAt: number | null; by: string | null };

const post = async (body: unknown) => {
  const response = await fetch("/api/pipeline", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { response, data: await response.json().catch(() => null) };
};

export function PipelineSync({ label }: { label: string }) {
  const { state, update } = useWorkbench();
  const synced = useRef<Snapshot | null>(null);
  const enabled = useRef(false);
  const pending = useRef(0);
  const [conflicts, setConflicts] = useState<LeadConflict[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/pipeline").catch(() => null);
      if (!res?.ok || cancelled) return;
      const remote = (await res.json()) as Snapshot;
      enabled.current = true;
      if (remote.prospects.length === 0 && Object.keys(remote.leads).length === 0) {
        const local = { prospects: state.prospects, leads: state.leads };
        await Promise.all([
          ...local.prospects.map((propertyId) => post({ op: "prospect", propertyId, picked: true })),
          ...Object.entries(local.leads).map(([propertyId, lead]) => post({ op: "lead", propertyId, lead, expectedUpdatedAt: null })),
        ]);
        const imported = await fetch("/api/pipeline").catch(() => null);
        if (imported?.ok && !cancelled) synced.current = await imported.json() as Snapshot;
        return;
      }
      synced.current = remote;
      update((s) => ({ ...s, prospects: remote.prospects, leads: remote.leads }));
    })();
    return () => { cancelled = true; };
    // Runs once per page load; later changes go through the push effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [label]);

  useEffect(() => {
    const prev = synced.current;
    if (!enabled.current || !prev || pending.current > 0) return;
    const prospectOps = [
      ...state.prospects.filter((id) => !prev.prospects.includes(id)).map((propertyId) => ({ op: "prospect", propertyId, picked: true })),
      ...prev.prospects.filter((id) => !state.prospects.includes(id)).map((propertyId) => ({ op: "prospect", propertyId, picked: false })),
    ];
    const changedLeads = Object.entries(state.leads).filter(([id, lead]) => JSON.stringify(lead) !== JSON.stringify(prev.leads[id]));
    const changedIds = new Set(changedLeads.map(([id]) => id));
    const removedLeads = Object.keys(prev.leads).filter((id) => !(id in state.leads));
    const hasConflict = conflicts.some((conflict) => changedIds.has(conflict.propertyId) || removedLeads.includes(conflict.propertyId));
    if (hasConflict) return;
    const ops = [
      ...prospectOps,
      ...changedLeads.map(([propertyId, lead]) => ({ op: "lead", propertyId, lead, expectedUpdatedAt: prev.updatedAt[propertyId]?.at ?? null })),
    ];
    if (ops.length === 0) return;
    pending.current += 1;
    const timer = setTimeout(() => {
      Promise.all(ops.map(async (op) => ({ op, ...(await post(op)) }))).then((results) => {
        const next: Snapshot = { prospects: [...prev.prospects], leads: { ...prev.leads }, updatedAt: { ...prev.updatedAt } };
        const nextConflicts: LeadConflict[] = [];
        for (const { op, response, data } of results) {
          if (!("lead" in op)) {
            if (response.ok) {
              if (op.picked) next.prospects = [...new Set([...next.prospects, op.propertyId])];
              else next.prospects = next.prospects.filter((id) => id !== op.propertyId);
            }
            continue;
          }
          if (response.status === 409) {
            const latest = data?.current;
            if (latest?.lead) next.leads[op.propertyId] = latest.lead;
            else delete next.leads[op.propertyId];
            if (latest?.updatedAt) next.updatedAt[op.propertyId] = { at: latest.updatedAt, by: latest.by };
            else delete next.updatedAt[op.propertyId];
            nextConflicts.push({ propertyId: op.propertyId, local: op.lead, remote: latest?.lead ?? null, updatedAt: latest?.updatedAt ?? null, by: latest?.by ?? null });
          } else if (response.ok && data?.updatedAt) {
            next.leads[op.propertyId] = op.lead;
            next.updatedAt[op.propertyId] = { at: data.updatedAt, by: label };
          }
        }
        synced.current = next;
        if (nextConflicts.length) setConflicts((current) => [...current.filter((item) => !nextConflicts.some((nextItem) => nextItem.propertyId === item.propertyId)), ...nextConflicts]);
      }).catch((error) => console.error("Pipeline sync failed", error)).finally(() => { pending.current -= 1; });
    }, 400);
    return () => clearTimeout(timer);
  }, [state.prospects, state.leads, conflicts, label]);

  useEffect(() => {
    const id = setInterval(async () => {
      if (!enabled.current || pending.current > 0 || conflicts.length > 0 || document.visibilityState !== "visible") return;
      const res = await fetch("/api/pipeline").catch(() => null);
      if (!res?.ok) return;
      const remote = (await res.json()) as Snapshot;
      const prev = synced.current;
      if (prev && JSON.stringify(remote) === JSON.stringify(prev)) return;
      synced.current = remote;
      update((s) => ({ ...s, prospects: remote.prospects, leads: remote.leads }));
    }, POLL_MS);
    return () => clearInterval(id);
  }, [conflicts.length, update]);

  const resolveWithRemote = (conflict: LeadConflict) => {
    update((s) => {
      const leads = { ...s.leads };
      if (conflict.remote) leads[conflict.propertyId] = conflict.remote;
      else delete leads[conflict.propertyId];
      return { ...s, leads };
    });
    const snapshot = synced.current;
    if (snapshot) {
      const leads = { ...snapshot.leads };
      if (conflict.remote) leads[conflict.propertyId] = conflict.remote;
      else delete leads[conflict.propertyId];
      const updatedAt = { ...snapshot.updatedAt };
      if (conflict.updatedAt === null) delete updatedAt[conflict.propertyId];
      else updatedAt[conflict.propertyId] = { at: conflict.updatedAt, by: conflict.by ?? "Teammate" };
      synced.current = { ...snapshot, leads, updatedAt };
    }
    setConflicts((current) => current.filter((item) => item.propertyId !== conflict.propertyId));
  };

  const keepMine = async (conflict: LeadConflict) => {
    const local = state.leads[conflict.propertyId] ?? conflict.local;
    const { response, data } = await post({ op: "lead", propertyId: conflict.propertyId, lead: local, expectedUpdatedAt: conflict.updatedAt });
    if (response.status === 409) {
      const latest = data?.current;
      setConflicts((current) => current.map((item) => item.propertyId === conflict.propertyId
        ? { ...item, local, remote: latest?.lead ?? null, updatedAt: latest?.updatedAt ?? null, by: latest?.by ?? null }
        : item));
      return;
    }
    if (!response.ok) return;
    const snapshot = synced.current;
    if (snapshot && data?.updatedAt) synced.current = { ...snapshot, leads: { ...snapshot.leads, [conflict.propertyId]: local }, updatedAt: { ...snapshot.updatedAt, [conflict.propertyId]: { at: data.updatedAt, by: label } } };
    setConflicts((current) => current.filter((item) => item.propertyId !== conflict.propertyId));
  };

  if (conflicts.length === 0) return null;
  return (
    <aside className="fixed bottom-4 right-4 z-50 w-[min(28rem,calc(100vw-2rem))] rounded-xl border border-warn/50 bg-panel p-4 shadow-xl" aria-live="polite">
      <p className="font-semibold">Pipeline edit conflict</p>
      {conflicts.map((conflict) => (
        <div key={conflict.propertyId} className="mt-3 border-t border-line pt-3 text-sm">
          <p>Building {conflict.propertyId} changed{conflict.by ? ` by ${conflict.by}` : ""} while you were editing.</p>
          <div className="mt-2 flex gap-2">
            <button onClick={() => resolveWithRemote(conflict)} className="rounded-md border border-line px-3 py-1.5 hover:border-accent">Use teammate&apos;s version</button>
            <button onClick={() => void keepMine(conflict)} className="rounded-md bg-accent px-3 py-1.5 font-medium text-accent-ink">Keep my edits</button>
          </div>
        </div>
      ))}
    </aside>
  );
}
