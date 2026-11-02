"use client";

import { useRef, useState } from "react";
import { useWorkbench } from "@/lib/store";
import { rankMotions } from "@/lib/scoring";
import { Card } from "@/components/ui";
import { YAxisLabel } from "@/components/quadrant";

type Axis = "speed" | "scale";

// Scores run 1–5 with the chart padded half a point on each side.
const toPct = (v: number) => ((v - 0.5) / 5) * 100;
const fromFrac = (f: number) => Math.min(5, Math.max(1, Math.round((0.5 + f * 5) * 10) / 10));
const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

// GTM motion portfolio: lives on the ICP page so target and motion are chosen together.
export function MotionLab({ fitIds, focusName }: { fitIds?: Set<string>; focusName?: string } = {}) {
  const { state, update } = useWorkbench();
  const ranked = rankMotions(state);
  const chartRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  // Card order frozen while sliders move; null follows the live ranking.
  const [frozenOrder, setFrozenOrder] = useState<string[] | null>(null);

  const rankedIds = ranked.map((r) => r.motion.id);
  const byId = Object.fromEntries(ranked.map((r) => [r.motion.id, r]));
  const cards = (frozenOrder ?? rankedIds).map((id) => byId[id]).filter(Boolean);
  const outOfOrder = frozenOrder !== null && frozenOrder.some((id, i) => id !== rankedIds[i]);

  const setScores = (id: string, patch: Partial<Record<Axis, number>>) =>
    update((s) => ({ ...s, motionScores: { ...s.motionScores, [id]: { ...s.motionScores[id], ...patch } } }));

  const setFromSlider = (id: string, key: Axis, v: number) => {
    setFrozenOrder((o) => o ?? rankedIds);
    setScores(id, { [key]: v });
  };

  // Pointer position as 0–1 fractions of the chart, x left→right, y bottom→top.
  const chartFrac = (clientX: number, clientY: number) => {
    const rect = chartRef.current!.getBoundingClientRect();
    return { x: (clientX - rect.left) / rect.width, y: (rect.bottom - clientY) / rect.height };
  };

  const startDrag = (e: React.PointerEvent, id: string, speed: number, scale: number) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = chartFrac(e.clientX, e.clientY);
    // Keep the grab offset so the label does not jump to the pointer.
    drag.current = { id, dx: p.x - toPct(speed) / 100, dy: p.y - toPct(scale) / 100 };
    setDragging(id);
  };

  const moveDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = chartFrac(e.clientX, e.clientY);
    setScores(d.id, { speed: fromFrac(p.x - d.dx), scale: fromFrac(p.y - d.dy) });
  };

  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(null);
    setFrozenOrder(null);
  };

  const nudge = (e: React.KeyboardEvent, id: string, speed: number, scale: number) => {
    const step = e.shiftKey ? 1 : 0.1;
    const move: Record<string, [Axis, number]> = {
      ArrowLeft: ["speed", -step],
      ArrowRight: ["speed", step],
      ArrowDown: ["scale", -step],
      ArrowUp: ["scale", step],
    };
    const m = move[e.key];
    if (!m) return;
    e.preventDefault();
    const [axis, delta] = m;
    const current = axis === "speed" ? speed : scale;
    setScores(id, { [axis]: Math.min(5, Math.max(1, Math.round((current + delta) * 10) / 10)) });
    setFrozenOrder(null);
  };

  return (
    <>

      <div id="motion-workbench" className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card className="h-fit lg:sticky lg:top-4">
          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Motion portfolio</p>
            <h2 className="mt-1 font-semibold">Where can the team win?</h2>
            <p className="mt-1 text-xs text-muted">Move each play by speed to revenue and potential to scale.</p>
          </div>
          <div className="flex gap-1.5">
          <YAxisLabel>more scalable</YAxisLabel>
          <div ref={chartRef} className="relative aspect-square min-w-0 flex-1">
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 overflow-hidden rounded-lg border border-line">
              <div className="border-b border-r border-line bg-panel-2/40 p-2 text-[11px] text-muted">Slow but scales: build now, harvest later</div>
              <div className="border-b border-line bg-accent/10 p-2 text-right text-[11px] font-medium text-accent">Fast and scales: lead here</div>
              <div className="border-r border-line p-2 text-[11px] text-muted">Avoid for now</div>
              <div className="bg-panel-2/40 p-2 text-right text-[11px] text-muted">Fast cash, capped upside</div>
            </div>
            {ranked.map(({ motion, speed, scale }) => {
              const primary = state.primaryMotion === motion.id;
              const active = dragging === motion.id;
              return (
                <div
                  key={motion.id}
                  role="slider"
                  tabIndex={0}
                  aria-label={`${motion.name}: speed ${fmt(speed)}, scale ${fmt(scale)}. Drag or use arrow keys to move.`}
                  aria-valuemin={1}
                  aria-valuemax={5}
                  aria-valuenow={speed}
                  aria-valuetext={`speed ${fmt(speed)}, scale ${fmt(scale)}`}
                  onPointerDown={(e) => startDrag(e, motion.id, speed, scale)}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onKeyDown={(e) => nudge(e, motion.id, speed, scale)}
                  className={`absolute -translate-x-1/2 translate-y-1/2 touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-accent ${active ? "z-20 cursor-grabbing" : "z-10 cursor-grab transition-all"}`}
                  style={{ left: `${toPct(speed)}%`, bottom: `${toPct(scale)}%` }}
                >
                  <div className={`max-w-[84px] rounded-md border px-1.5 py-0.5 text-center text-[10px] leading-tight shadow-sm ${primary ? "border-accent bg-accent text-accent-ink" : fitIds?.has(motion.id) ? "border-accent bg-panel ring-1 ring-accent/50" : "border-line bg-panel"} ${fitIds && !fitIds.has(motion.id) && !primary ? "opacity-50" : ""} ${active ? "shadow-md ring-2 ring-accent/40" : ""}`}>
                    {motion.name}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
          <div className="mt-2 flex justify-between pl-6 text-xs text-muted">
            <span>← slower revenue</span>
            <span>faster revenue →</span>
          </div>
          <p className="mt-1 text-center text-xs text-muted">Drag a label to move it; the list re-sorts when you let go.</p>
        </Card>

        <div className="space-y-3">
          {outOfOrder && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-panel px-3 py-2 text-xs text-muted" role="status">
              <span>Scores changed. The list keeps its order until you re-sort.</span>
              <button onClick={() => setFrozenOrder(null)} className="rounded border border-accent px-2 py-0.5 font-medium text-accent hover:bg-accent/10">
                Re-sort
              </button>
            </div>
          )}
          {cards.map(({ motion, speed, scale, total }) => {
            const primary = state.primaryMotion === motion.id;
            return (
              <Card key={motion.id} className={primary ? "border-accent" : fitIds?.has(motion.id) ? "border-accent/40" : ""}>
                {fitIds?.has(motion.id) && focusName && (
                  <p className="mb-2 inline-block rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">Fits {focusName}</p>
                )}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{motion.name}</h3>
                    <p className="mt-0.5 text-sm text-muted">{motion.summary}</p>
                  </div>
                  <button
                    onClick={() => update((s) => ({ ...s, primaryMotion: motion.id }))}
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${primary ? "border-accent bg-accent text-accent-ink" : "border-line text-muted hover:text-ink"}`}
                  >
                    {primary ? "Lead motion" : "Make lead"}
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-[1fr_1fr_auto] items-end gap-4 text-sm">
                  {(["speed", "scale"] as const).map((k) => (
                    <label key={k} className="block">
                      <span className="flex justify-between text-xs text-muted">
                        <span>{k === "speed" ? "Speed" : "Scale"}</span>
                        <span className="tabular-nums">{fmt(k === "speed" ? speed : scale)}</span>
                      </span>
                      <input type="range" min={1} max={5} step={0.1} value={k === "speed" ? speed : scale} onChange={(e) => setFromSlider(motion.id, k, Number(e.target.value))} className="w-full" />
                    </label>
                  ))}
                  <span className="pb-1 font-mono text-xs text-muted" title="Subjective speed × scale; not observed performance">{fmt(Math.round(total * 10) / 10)}/25*</span>
                </div>
                <div className="mt-3 text-sm">
                  <p className="text-xs font-medium text-muted">Needs first</p>
                  <p>{motion.prerequisites.join(" · ")}</p>
                </div>
                <p className="mt-2 text-sm">
                  <span className="font-medium">First move: </span>
                  <span className="text-muted">{motion.firstMove}</span>
                </p>
              </Card>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">*Subjective workshop score. No market size, sales conversion, CAC, gross margin, channel take rate, or validated cycle data is included.</p>
    </>
  );
}
