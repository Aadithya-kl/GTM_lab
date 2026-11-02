"use client";

import { useEffect, useRef, useState } from "react";
import { spreadMarkers } from "@/lib/quadrant-layout";

// marker: short text, such as a rank, drawn in a small circle instead of the label.
// Use it when points crowd: markers spread apart with leader lines to their true
// spots, and a legend under the chart names them in the order given.
export type QuadrantPoint = { id: string; label: string; x: number; y: number; highlight?: boolean; dim?: boolean; title?: string; marker?: string };

// Values run 1–5 with the chart padded half a point on each side.
const toPct = (v: number) => ((v - 0.5) / 5) * 100;
const fromFrac = (f: number) => Math.min(5, Math.max(1, Math.round((0.5 + f * 5) * 10) / 10));

// Marker diameter; it is also the marker's hit area.
const MARKER_PX = 24;

const markerTone = (p: QuadrantPoint) => (p.highlight ? "border-accent bg-accent text-accent-ink" : "border-ink/25 bg-panel text-ink");

export function YAxisLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-5 shrink-0 items-center justify-center">
      <span className="whitespace-nowrap text-xs text-muted [writing-mode:vertical-rl] rotate-180">{children} →</span>
    </div>
  );
}

// 2×2 chart. Corners are top-left, top-right, bottom-left, bottom-right; the
// top-right corner is the one to aim for. Drag points when onMove is given
// (labels only, not markers).
export function Quadrant({
  points,
  xLabel,
  yLabel,
  corners,
  onMove,
  onSelect,
  selectedCorner,
  onCornerSelect,
}: {
  points: QuadrantPoint[];
  xLabel: [string, string];
  yLabel: string;
  corners: [string, string, string, string];
  onMove?: (id: string, x: number, y: number) => void;
  onSelect?: (id: string) => void;
  // Corner index: 0 top-left, 1 top-right, 2 bottom-left, 3 bottom-right.
  selectedCorner?: number | null;
  onCornerSelect?: (corner: number) => void;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  // Chart width in px; markers need it to tell which ones overlap.
  const [size, setSize] = useState(0);

  useEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const markers = points.some((p) => p.marker);
  const spread = markers && size > 0 ? spreadMarkers(points.map((p) => ({ x: (toPct(p.x) / 100) * size, y: (toPct(p.y) / 100) * size })), size, MARKER_PX) : null;
  // Where each point is drawn, in % from the bottom-left corner.
  const drawnAt = (i: number) => (spread ? { x: (spread[i].x / size) * 100, y: (spread[i].y / size) * 100 } : { x: toPct(points[i].x), y: toPct(points[i].y) });

  const frac = (clientX: number, clientY: number) => {
    const rect = chartRef.current!.getBoundingClientRect();
    return { x: (clientX - rect.left) / rect.width, y: (rect.bottom - clientY) / rect.height };
  };

  return (
    <div>
      <div className="flex gap-1.5">
      <YAxisLabel>{yLabel}</YAxisLabel>
      <div ref={chartRef} className="relative aspect-square min-w-0 flex-1">
        <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 overflow-hidden rounded-lg border border-line">
          {corners.map((label, i) => {
            const base = ["border-b border-r border-line bg-panel-2/40 text-muted", "border-b border-line bg-accent/10 text-right font-medium text-accent", "border-r border-line text-muted", "bg-panel-2/40 text-right text-muted"][i];
            const selected = selectedCorner === i;
            const cls = `p-2 text-[11px] ${base} ${selected ? "outline outline-2 -outline-offset-2 outline-accent" : ""}`;
            return onCornerSelect ? (
              <button key={i} type="button" onClick={() => onCornerSelect(i)} aria-pressed={selected} className={`${cls} flex items-start ${i % 2 ? "justify-end" : ""} hover:bg-accent/5`} title={`Filter to: ${label}`}>
                {label}
              </button>
            ) : (
              <div key={i} className={cls}>{label}</div>
            );
          })}
        </div>
        {spread && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full text-muted" aria-hidden="true">
            {points.map((p, i) => {
              const at = drawnAt(i);
              const movedPx = (Math.hypot(at.x - toPct(p.x), at.y - toPct(p.y)) / 100) * size;
              if (movedPx < 3) return null;
              return (
                <g key={p.id} className={p.dim ? "opacity-35" : ""}>
                  <line x1={`${toPct(p.x)}%`} y1={`${100 - toPct(p.y)}%`} x2={`${at.x}%`} y2={`${100 - at.y}%`} stroke="currentColor" strokeWidth="1" />
                  <circle cx={`${toPct(p.x)}%`} cy={`${100 - toPct(p.y)}%`} r="2.5" fill="currentColor" />
                </g>
              );
            })}
          </svg>
        )}
        {points.map((p, i) => {
          const active = dragging === p.id;
          const movable = Boolean(onMove) && !p.marker;
          const at = drawnAt(i);
          return (
            <button
              key={p.id}
              type="button"
              title={p.title ?? `${p.label}: ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`}
              aria-label={`${p.label}. ${xLabel[1]} ${p.x.toFixed(1)}, ${yLabel} ${p.y.toFixed(1)}${movable ? ". Drag or use arrow keys to move." : ""}`}
              onClick={() => !movable && onSelect?.(p.id)}
              onPointerDown={(e) => {
                if (!movable) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                const f = frac(e.clientX, e.clientY);
                drag.current = { id: p.id, dx: f.x - toPct(p.x) / 100, dy: f.y - toPct(p.y) / 100 };
                setDragging(p.id);
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d || !onMove) return;
                const f = frac(e.clientX, e.clientY);
                onMove(d.id, fromFrac(f.x - d.dx), fromFrac(f.y - d.dy));
              }}
              onPointerUp={() => {
                drag.current = null;
                setDragging(null);
              }}
              onPointerCancel={() => {
                drag.current = null;
                setDragging(null);
              }}
              onKeyDown={(e) => {
                if (!movable || !onMove) return;
                const step = e.shiftKey ? 1 : 0.1;
                const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowDown: [0, -step], ArrowUp: [0, step] };
                const m = delta[e.key];
                if (!m) return;
                e.preventDefault();
                const clamp = (v: number) => Math.min(5, Math.max(1, Math.round(v * 10) / 10));
                onMove(p.id, clamp(p.x + m[0]), clamp(p.y + m[1]));
              }}
              className={`absolute -translate-x-1/2 translate-y-1/2 touch-none select-none ${movable ? (active ? "z-20 cursor-grabbing" : "z-10 cursor-grab transition-all") : "z-10 cursor-pointer transition-all"}`}
              style={{ left: `${at.x}%`, bottom: `${at.y}%` }}
            >
              {p.marker ? (
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums shadow-sm ${p.dim ? "opacity-35" : ""} ${markerTone(p)}`}>
                  {p.marker}
                </span>
              ) : (
                <span
                  className={`block max-w-[92px] rounded-md border px-1.5 py-0.5 text-center text-[10px] leading-tight shadow-sm ${p.dim ? "opacity-35" : ""} ${
                    p.highlight ? "border-accent bg-accent text-accent-ink" : "border-line bg-panel"
                  } ${active ? "shadow-md ring-2 ring-accent/40" : ""}`}
                >
                  {p.label}
                </span>
              )}
            </button>
          );
        })}
      </div>
      </div>
      <div className="mt-2 flex justify-between pl-6 text-xs text-muted">
        <span>← {xLabel[0]}</span>
        <span>{xLabel[1]} →</span>
      </div>
      {markers && (
        <ol className="mt-3 grid gap-x-4 gap-y-0.5 pl-6 text-xs sm:grid-cols-2">
          {points.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onSelect?.(p.id)} title={p.title} className={`flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left hover:bg-panel-2/60 ${p.dim ? "opacity-40" : ""}`}>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums ${markerTone(p)}`}>{p.marker}</span>
                <span className={`min-w-0 ${p.highlight ? "font-semibold" : ""}`}>{p.label}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
