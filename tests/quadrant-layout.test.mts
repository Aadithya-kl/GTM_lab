import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spreadMarkers } from "../src/lib/quadrant-layout.ts";

const MARKER = 24;
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("segment map markers", () => {
  test("crowded markers end up apart, in their own quadrant, near their spots", () => {
    // The default segment map: ten of twelve segments within 15% of the width.
    const values = [[2.06, 3.33], [2.18, 3.55], [2.35, 3.82], [2.47, 3.42], [2.53, 3.52], [2.59, 3.42], [2.65, 4.06], [2.71, 3.52], [2.76, 3.61], [2.76, 3.94], [3.59, 3.21], [4.24, 4.18]];
    for (const size of [280, 470]) {
      const anchors = values.map(([x, y]) => ({ x: ((x - 0.5) / 5) * size, y: ((y - 0.5) / 5) * size }));
      const at = spreadMarkers(anchors, size, MARKER);
      for (let i = 0; i < at.length; i++) {
        for (let j = i + 1; j < at.length; j++) assert.ok(gap(at[i], at[j]) >= MARKER, `${size}px: markers ${i + 1} and ${j + 1} overlap`);
      }
      for (const p of at) assert.ok(p.x >= MARKER / 2 && p.x <= size - MARKER / 2 && p.y >= MARKER / 2 && p.y <= size - MARKER / 2);
      const side = (v: number) => v < size / 2;
      at.forEach((p, i) => assert.ok(side(p.x) === side(anchors[i].x) && side(p.y) === side(anchors[i].y), `${size}px: marker ${i + 1} left its quadrant`));
      const longest = Math.max(...at.map((p, i) => gap(p, anchors[i])));
      assert.ok(longest < size / 4, `${size}px: longest leader ${longest.toFixed(0)}px`);
    }
  });

  test("a marker with room stays on its spot; markers on the same spot split", () => {
    const at = spreadMarkers([{ x: 50, y: 50 }, { x: 300, y: 300 }, { x: 300, y: 300 }], 400, MARKER);
    assert.deepEqual(at[0], { x: 50, y: 50 });
    assert.ok(gap(at[1], at[2]) >= MARKER);
  });
});
