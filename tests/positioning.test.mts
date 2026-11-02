import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { SEGMENTS } from "../src/data/segments.ts";
import { MOTIONS } from "../src/data/motions.ts";
import { ALTERNATIVES, BUYER_POSITIONING } from "../src/data/gtm-strategy.ts";
import { CASE_STUDIES } from "../src/data/evidence.ts";
import { COMPANY_RESEARCH as R } from "../src/data/company-research.ts";
import { positioningFor, strongestTier, valuePropositionFor, VALUE_LINE } from "../src/lib/positioning.ts";
import { BRAND } from "../src/brand/index.ts";

const short = (id: string) => ALTERNATIVES.find((a) => a.id === id)!.short;

describe("segment positioning", () => {
  test("every segment has complete positioning that points at real alternatives and case studies", () => {
    const alternatives = new Set(ALTERNATIVES.map((a) => a.id));
    const studies = new Set(CASE_STUDIES.map((c) => c.id));
    for (const seg of SEGMENTS) {
      const p = seg.positioning;
      assert.ok(p.who && p.need && p.angle, `${seg.id} is missing positioning text`);
      assert.ok(p.versus.length > 0, `${seg.id} needs at least one alternative`);
      for (const id of p.versus) assert.ok(alternatives.has(id), `${seg.id}: unknown alternative ${id}`);
      for (const id of p.references) assert.ok(studies.has(id), `${seg.id}: unknown case study ${id}`);
      // The fragments are spliced into one sentence.
      assert.doesNotMatch(p.need, /^who\b|\.$/, `${seg.id}: need should continue "who …" without a period`);
      assert.doesNotMatch(p.angle, /^[A-Z]|\.$/, `${seg.id}: angle should continue "Unlike …," without a capital or period`);
    }
  });

  test("the statement reads as one positioning sentence", () => {
    const office = SEGMENTS.find((s) => s.id === "nyc-office-bc")!;
    const p = positioningFor(office, { name: "Pilot-to-portfolio (land & expand)" });
    assert.match(p.statement, /^For owners of 1950s–80s NYC Class B\/C office towers who face LL97 penalties/);
    assert.ok(p.statement.includes(`, ${BRAND.company} is `) && p.statement.includes(` that ${VALUE_LINE}. `), p.statement);
    assert.ok(p.statement.endsWith(`Unlike ${short("do-nothing")} or ${short("full-replacement")}, ${office.positioning.angle}.`), p.statement);
    assert.match(p.motionLine, /^Lead with Pilot-to-portfolio \(land & expand\)/);
    assert.deepEqual(p.signs, ["Principal / asset manager"]);
    assert.deepEqual(p.blocks, ["Chief engineer"]);
  });

  test("references report their strongest evidence", () => {
    const office = positioningFor(SEGMENTS.find((s) => s.id === "nyc-office-bc")!);
    assert.equal(strongestTier(office.references.find((c) => c.id === "gsa-denver")!), "measured");
    assert.ok(office.references.some((c) => c.illustrative), "the office segment also cites an illustrative pilot");
  });
});

describe("value proposition by buyer and channel", () => {
  test("every buyer and motion has complete positioning", () => {
    const alternatives = new Set(ALTERNATIVES.map((a) => a.id));
    const pillars = R.positioning.messagePillars.map((p) => p.id);
    const evidence = new Set(R.publicEvidence.map((e) => e.id));
    for (const [buyer, b] of Object.entries(BUYER_POSITIONING)) {
      assert.ok(b.audience && b.valueProposition && b.who && b.need && b.angle, `${buyer} is missing text`);
      for (const id of b.versus) assert.ok(alternatives.has(id), `${buyer}: unknown alternative ${id}`);
      assert.ok(pillars.includes(b.leadPillar), `${buyer}: unknown lead pillar ${b.leadPillar}`);
      for (const id of pillars) assert.ok(b.pillarLines[id], `${buyer}: no line for pillar ${id}`);
      for (const id of b.proofFirst) assert.ok(evidence.has(id), `${buyer}: unknown evidence ${id}`);
      assert.doesNotMatch(b.need, /^who\b|\.$/, `${buyer}: need should continue "who …" without a period`);
      assert.doesNotMatch(b.angle, /^[A-Z]|\.$/, `${buyer}: angle should continue "Unlike …," without a capital or period`);
    }
    for (const m of MOTIONS) {
      const p = m.positioning;
      assert.ok(p.carrier && p.pitch, `${m.id} is missing positioning text`);
      assert.ok(p.versus.length > 0, `${m.id} needs at least one alternative`);
      for (const id of p.versus) assert.ok(alternatives.has(id), `${m.id}: unknown alternative ${id}`);
    }
  });

  test("without a buyer or channel it keeps the company-level wording", () => {
    const vp = valuePropositionFor("all");
    assert.equal(vp.valueProposition, R.positioning.valueProposition);
    assert.equal(vp.statement, null);
    assert.equal(vp.channel, null);
    assert.deepEqual(vp.pillars.map((p) => p.id), R.positioning.messagePillars.map((p) => p.id));
    assert.ok(vp.pillars.every((p) => !p.lead && p.line === null));
    assert.deepEqual(vp.evidence.map((e) => e.id), R.publicEvidence.map((e) => e.id));
    assert.deepEqual(vp.versus, []);
  });

  test("the buyer and channel tailor the wording, pillars, proof and alternatives", () => {
    const vp = valuePropositionFor("operator", MOTIONS.find((m) => m.id === "glazier-channel")!);
    assert.equal(vp.valueProposition, BUYER_POSITIONING.operator.valueProposition);
    assert.deepEqual(vp.pillars.map((p) => [p.id, p.lead]), [["performance", true], ["no-facade", false], ["business-case", false]]);
    assert.ok(vp.pillars.every((p) => p.line));
    assert.deepEqual(vp.evidence.map((e) => [e.id, e.lead]).slice(0, 3), [["category-performance", true], ["certification", true], ["category-savings", false]]);
    assert.match(vp.statement!, /^For building operators and facility teams who pay the utilities, field comfort and noise complaints/);
    assert.ok(vp.statement!.includes(`, ${BRAND.company} is `) && vp.statement!.includes(` that ${VALUE_LINE}. `), vp.statement!);
    assert.ok(vp.statement!.endsWith(`Unlike ${short("hvac-first")} or ${short("film")}, ${BUYER_POSITIONING.operator.angle}.`), vp.statement!);
    assert.equal(vp.channel?.carrier, "Trained glaziers and window contractors");
    assert.deepEqual(vp.channel?.alternatives.map((a) => a.id), ["igu-swap", "full-replacement"]);
    assert.deepEqual(vp.versus, ["hvac-first", "film", "igu-swap", "full-replacement"]);
  });
});
