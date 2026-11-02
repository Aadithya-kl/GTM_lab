// Pushes overlapping markers apart until none touch, with a light pull back
// toward each true spot so leader lines stay short. Coordinates are px from the
// chart's bottom-left corner. The size × size chart splits into quadrants at its
// midlines, and each marker stays inside its own quadrant: a nudge never moves a
// point across a midline.
export function spreadMarkers(anchors: { x: number; y: number }[], size: number, markerPx: number) {
  const r = markerPx / 2;
  const min = markerPx + 2;
  const half = size / 2;
  const range = (v: number) => (v < half ? [r, half - min / 2] : [half + min / 2, size - r]);
  const box = anchors.map((a) => ({ x: range(a.x), y: range(a.y) }));
  const at = anchors.map((a) => ({ ...a }));
  for (let step = 0; step < 400; step++) {
    let touching = false;
    for (let i = 0; i < at.length; i++) {
      for (let j = i + 1; j < at.length; j++) {
        let dx = at[j].x - at[i].x;
        let dy = at[j].y - at[i].y;
        let d = Math.hypot(dx, dy);
        if (d >= min) continue;
        touching = true;
        if (d < 0.01) {
          // Same spot: split the pair along a fixed angle.
          dx = Math.cos(i + j);
          dy = Math.sin(i + j);
          d = 1;
        }
        const push = (min - d) / 2 / d;
        at[i].x -= dx * push;
        at[i].y -= dy * push;
        at[j].x += dx * push;
        at[j].y += dy * push;
      }
    }
    const pull = step < 200 ? 0.05 : 0;
    for (let i = 0; i < at.length; i++) {
      at[i].x = Math.min(box[i].x[1], Math.max(box[i].x[0], at[i].x + (anchors[i].x - at[i].x) * pull));
      at[i].y = Math.min(box[i].y[1], Math.max(box[i].y[0], at[i].y + (anchors[i].y - at[i].y) * pull));
    }
    if (!touching && step >= 200) break;
  }
  return at;
}
