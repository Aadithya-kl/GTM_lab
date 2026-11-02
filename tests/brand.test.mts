import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { BRAND } from "../src/brand/index.ts";
import { TIERS } from "../src/data/evidence.ts";

const https = (url: string) => /^https:\/\/[^\s]+$/.test(url);
const isoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

// WCAG relative luminance and contrast ratio.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
// Panel surfaces from globals.css, light and dark.
const PANEL = { light: "#fffdfa", dark: "#21221f" };

describe("brand pack", () => {
  test("names the company, product and demo framing", () => {
    for (const value of [BRAND.id, BRAND.appName, BRAND.company, BRAND.product.name, BRAND.product.category, BRAND.product.oneLiner, BRAND.product.mechanism, BRAND.product.valueLine, BRAND.product.offer, BRAND.flagship]) {
      assert.ok(value.trim(), "empty brand field");
    }
    assert.match(BRAND.id, /^[a-z0-9-]+$/);
    assert.ok(BRAND.demo, "the public demo carries a banner and disclaimer");
    assert.match(BRAND.demo.banner, /fictional/i);
    assert.ok(BRAND.home.thesis && BRAND.home.risks.length >= 3);
  });

  test("every case study claim has a tier; benchmarks are sourced, illustrative ones aren't", () => {
    assert.ok(BRAND.evidence.caseStudies.some((c) => c.benchmark), "at least one public category benchmark");
    for (const c of BRAND.evidence.caseStudies) {
      assert.ok(c.claims.length > 0, c.id);
      for (const claim of c.claims) assert.ok(claim.tier in TIERS, `${c.id}: ${claim.text}`);
      if (c.illustrative) {
        assert.equal(c.source, undefined, `${c.id}: illustrative data must not link to a source`);
        assert.match(c.caveat, /illustrative/i, `${c.id}: the caveat must say it is illustrative`);
      } else {
        assert.ok(c.source && https(c.source), `${c.id}: needs a public source`);
        assert.ok(isoDate(c.checkedOn), `${c.id}: needs a checked-on date`);
      }
    }
  });

  test("research claims cite sources that exist", () => {
    const ids = new Set(BRAND.research.sources.map((s) => s.id));
    assert.equal(ids.size, BRAND.research.sources.length, "source ids are unique");
    for (const s of BRAND.research.sources) assert.ok(https(s.url), s.id);
    for (const e of BRAND.research.publicEvidence) for (const id of e.sourceIds) assert.ok(ids.has(id), `${e.id}: unknown source ${id}`);
  });

  test("named competitors each carry a public source and an as-of date", () => {
    const vendors = BRAND.strategy.alternatives.flatMap((a) => a.vendors ?? []);
    assert.ok(vendors.length >= 6, "the competitive set names real companies");
    for (const v of vendors) {
      assert.ok(v.name && v.note, v.name);
      assert.ok(https(v.url), `${v.name}: ${v.url}`);
      assert.ok(isoDate(v.asOf), `${v.name}: as-of date`);
    }
  });

  test("prices step down with deal size and the quote split sums to 1", () => {
    const tiers = BRAND.pricing;
    for (let i = 1; i < tiers.length; i++) {
      assert.ok(tiers[i].maxSqft > tiers[i - 1].maxSqft, `${tiers[i].id} covers bigger deals`);
      assert.ok(tiers[i].pricePerSqft < tiers[i - 1].pricePerSqft, `${tiers[i].id} is cheaper per ft²`);
    }
    assert.equal(tiers[tiers.length - 1].maxSqft, Infinity);
    const total = BRAND.quoteSplit.reduce((sum, line) => sum + line.share, 0);
    assert.ok(Math.abs(total - 1) < 1e-9, `quote shares sum to ${total}`);
  });

  test("the accent reads on its own fill and on panels, in both themes", () => {
    for (const mode of ["light", "dark"] as const) {
      const { accent, accentInk } = BRAND.theme[mode];
      assert.ok(contrast(accent, accentInk) >= 4.5, `${mode}: accent ink on accent is ${contrast(accent, accentInk).toFixed(2)}:1`);
      assert.ok(contrast(accent, PANEL[mode]) >= 4.5, `${mode}: accent text on panel is ${contrast(accent, PANEL[mode]).toFixed(2)}:1`);
    }
  });
});
