import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { AUDIENCES, MATERIALS, draft, prospectFacts } from "../src/lib/collateral.ts";
import { DEFAULT_ECON, type PricingInputs } from "../src/lib/economics.ts";
import { TIERS_DEFAULT } from "../src/data/tiers.ts";
import { PROGRAMS } from "../src/data/incentives.ts";
import sample from "../src/data/nyc-ll84-sample.json" with { type: "json" };
import type { Ll84Building } from "../src/lib/ll97.ts";

const pricing: PricingInputs = { tiers: TIERS_DEFAULT.map((t) => ({ ...t })), tierBasis: "sqft", useTierPricing: true, programs: Object.fromEntries(PROGRAMS.map((p) => [p.id, { ...p }])) };
const b = (sample.buildings as Ll84Building[]).find((x) => x.facadeStatus === "SWARMP" && x.type === "Office")!;
const facts = prospectFacts({ b, econ: DEFAULT_ECON, pricing, glassPct: 12, segmentName: "NYC office", reportYear: sample.reportYear });

describe("prospect materials", () => {
  test("economics run on the building's own numbers", () => {
    assert.equal(facts.v.glassSqft, Math.round(b.gfa * 0.12));
    assert.ok(facts.econ.grossCost > 0 && Number.isFinite(facts.econ.year1Savings));
  });

  test("every material and audience produces a draft naming the building", () => {
    for (const m of MATERIALS)
      for (const a of AUDIENCES) {
        const d = draft(m.id, a.id, facts, { name: "Pat", company: "Clearline" });
        assert.ok(d.body.includes(b.name), `${m.id}/${a.id}`);
        assert.ok(!/undefined|NaN/.test(d.body + (d.subject ?? "")), `${m.id}/${a.id} has a gap`);
      }
  });

  test("modeled numbers are labelled and the facade hook appears", () => {
    const d = draft("onepager", "owner", facts, { name: "", company: "" });
    assert.match(d.body, /modeled/i);
    assert.match(d.body, /SWARMP/);
  });

  test("LinkedIn note stays short", () => {
    for (const a of AUDIENCES) assert.ok(draft("linkedin", a.id, facts, { name: "", company: "" }).body.length <= 400);
  });
});
