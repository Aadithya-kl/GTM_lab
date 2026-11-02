import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ECON, DEFAULT_FINANCING, type EconInputs } from "../src/lib/economics.ts";
import { TIERS_DEFAULT } from "../src/data/tiers.ts";
import { PROGRAMS } from "../src/data/incentives.ts";
import { QUESTIONS } from "../src/data/questions.ts";
import {
  acceptAiObjections,
  cfoCase,
  cfoObjections,
  DEFAULT_RED_TEAM,
  factsKey,
  mergeRedTeam,
  responseFor,
  review,
  type CfoCase,
  type Objection,
} from "../src/lib/red-team.ts";

type Input = Parameters<typeof cfoCase>[0];

const input = (econ: Partial<EconInputs> = {}, patch: Partial<Input> = {}): Input => ({
  econ: { ...DEFAULT_ECON, ...econ },
  tiers: TIERS_DEFAULT.map((t) => ({ ...t })),
  tierBasis: "sqft",
  useTierPricing: true,
  programs: Object.fromEntries(PROGRAMS.map((p) => [p.id, { ...p }])),
  financing: { ...DEFAULT_FINANCING },
  econSource: null,
  quote: null,
  answers: {},
  redTeam: { ...DEFAULT_RED_TEAM },
  ...patch,
});

const OWNER_QUESTION_IDS = ["p1", "p2", "p4", "p5", "r3", "r4", "e3", "x2", "x3", "x4"];
const allGreen = Object.fromEntries(OWNER_QUESTION_IDS.map((id) => [id, { answer: "Yes", evidence: "Signed report", rag: "green" as const }]));

// Owner pays the utilities, a modest price, a real building, a quote and evidenced answers.
const strong = (econ: Partial<EconInputs> = {}, patch: Partial<Input> = {}) =>
  input(
    { ownerEnergyCapturePct: 100, productCostPerSqft: 20, savingsBasis: "building", savingsLow: 15, savingsBase: 20, savingsHigh: 30, ...econ },
    {
      useTierPricing: false,
      programs: {},
      econSource: { name: "Test Tower", bbl: "1000010001", reportYear: 2023 },
      quote: {} as Input["quote"],
      answers: allGreen,
      ...patch,
    },
  );

const ids = (c: CfoCase) => cfoObjections(c).map((o) => o.id);
// Override the computed numbers to test one rule at its boundary.
const withN = (c: CfoCase, n: Partial<CfoCase["n"]>): CfoCase => ({ ...c, n: { ...c.n, ...n } });

describe("owner CFO red team", () => {
  test("the default plan doesn't pass, and every objection cites real facts", () => {
    const c = cfoCase(input());
    const objections = cfoObjections(c);
    for (const id of ["illustrative-building", "savings-modeled", "no-firm-price", "pressure-open"]) {
      assert.ok(objections.some((o) => o.id === id), id);
    }
    assert.notEqual(review(objections, {}).verdict, "Yes");
    for (const o of objections) {
      assert.ok(o.facts.length > 0, o.id);
      assert.ok(o.facts.every((f) => c.facts.includes(f)), o.id);
    }
    const severities = objections.map((o) => ["deal-breaker", "major", "minor"].indexOf(o.severity));
    assert.deepEqual(severities, [...severities].sort((a, b) => a - b));
  });

  test("a strong, evidenced deal clears every check", () => {
    const c = cfoCase(strong());
    assert.deepEqual(ids(c), []);
    assert.equal(review(cfoObjections(c), {}).verdict, "Yes");
  });

  test("no owner benefit is a deal-breaker; a negative NPV is too, but not both", () => {
    const noBenefit = cfoCase(strong({ ownerEnergyCapturePct: 0, emissions: 1_000 }));
    assert.ok(ids(noBenefit).includes("no-owner-benefit"));
    assert.ok(!ids(noBenefit).includes("negative-npv"));
    assert.ok(!ids(noBenefit).includes("payback-over-hurdle"));

    const tooDear = cfoCase(strong({ productCostPerSqft: 400 }));
    assert.ok(tooDear.n.npv < 0);
    assert.ok(ids(tooDear).includes("negative-npv"));
    assert.equal(review(cfoObjections(tooDear), {}).verdict, "No");
  });

  test("payback is tested against the CFO's hurdle", () => {
    const c = cfoCase(strong());
    assert.ok(ids(withN(c, { hurdle: c.n.payback - 0.1 })).includes("payback-over-hurdle"));
    assert.ok(!ids(withN(c, { hurdle: c.n.payback + 0.1 })).includes("payback-over-hurdle"));
    const below = Math.floor(c.n.payback);
    assert.ok(below >= 1 && below < c.n.payback);
    const hurdle = cfoCase(strong({}, { redTeam: { ...DEFAULT_RED_TEAM, paybackHurdleYears: below } }));
    assert.equal(hurdle.n.hurdle, below);
    assert.ok(ids(hurdle).includes("payback-over-hurdle"));
  });

  test("half the savings and the downside interval only matter when the base case works", () => {
    const c = cfoCase(strong());
    const half = withN(c, { hurdle: (c.n.payback + c.n.halfPayback) / 2 });
    assert.ok(ids(half).includes("half-savings"));
    assert.ok(!ids(half).includes("payback-over-hurdle"));
    assert.ok(ids(withN(c, { halfNpv: -1 })).includes("half-savings"));
    assert.ok(!ids(withN(c, { halfNpv: -1, npv: -1 })).includes("half-savings"));

    assert.ok(ids(withN(c, { npvLow: -1 })).includes("downside-npv"));
    assert.ok(!ids(withN(c, { npvLow: -1, npv: -1 })).includes("downside-npv"));
  });

  test("savings count as measured only with green p1 evidence", () => {
    const blankEvidence = { ...allGreen, p1: { answer: "Yes", evidence: " ", rag: "green" as const } };
    assert.ok(ids(cfoCase(strong({}, { answers: blankEvidence }))).includes("savings-modeled"));
    const amber = { ...allGreen, p1: { answer: "Partly", evidence: "One building", rag: "amber" as const } };
    assert.ok(ids(cfoCase(strong({}, { answers: amber }))).includes("savings-modeled"));
  });

  test("incentives, fines, financing, savings per ft² and the operator share at their boundaries", () => {
    const c = cfoCase(strong());
    const severityOf = (x: CfoCase, id: string) => cfoObjections(x).find((o) => o.id === id)?.severity;
    assert.equal(severityOf(withN(c, { incentives: 1, incentiveShare: 0.1 }), "incentives-unconfirmed"), "minor");
    assert.equal(severityOf(withN(c, { incentives: 1, incentiveShare: 0.25 }), "incentives-unconfirmed"), "major");
    assert.ok(!ids(withN(c, { fineShare: 0.5 })).includes("fine-dependence"));
    assert.ok(ids(withN(c, { fineShare: 0.51 })).includes("fine-dependence"));
    assert.ok(ids(withN(c, { financed: true, payment: c.n.ownerBenefit + 1 })).includes("financing-cash-negative"));
    assert.ok(!ids(withN(c, { financed: true, payment: c.n.ownerBenefit })).includes("financing-cash-negative"));
    assert.ok(!ids(withN(c, { savingsPerGlassSqft: 10 })).includes("savings-per-sqft-high"));
    assert.ok(ids(withN(c, { savingsPerGlassSqft: 10.01 })).includes("savings-per-sqft-high"));
    assert.ok(ids(withN(c, { operatorShare: 10, operatorNpv: -1 })).includes("operator-pass-through"));
    assert.ok(!ids(withN(c, { operatorShare: 10, operatorNpv: 0 })).includes("operator-pass-through"));
  });

  test("incentives and financing come through from the economics inputs", () => {
    const c = cfoCase(strong({ incentives: 200_000 }));
    assert.equal(c.n.incentives, 200_000);
    assert.ok(ids(c).includes("incentives-unconfirmed"));
    const financed = cfoCase(strong({ ownerEnergyCapturePct: 5 }, { financing: { on: true, pctFinanced: 100, rate: 9, termYears: 5 } }));
    assert.ok(financed.n.financed);
    assert.ok(ids(financed).includes("financing-cash-negative"));
  });

  test("red owner questions become objections; unanswered ones are listed once", () => {
    const answers = { ...allGreen, p5: { answer: "Nobody yet", evidence: "", rag: "red" as const } };
    const red = cfoObjections(cfoCase(strong({}, { answers }))).find((o) => o.id === "pressure-p5");
    assert.ok(red);
    assert.equal(red.severity, "major");
    assert.equal(red.toAnswer, QUESTIONS.find((q) => q.id === "p5")!.green);
    assert.ok(red.facts.some((f) => f.id === "q-p5" && f.value.startsWith("Red")));

    const { r3, x4, ...someOpen } = allGreen;
    assert.ok(r3 && x4);
    const open = cfoObjections(cfoCase(strong({}, { answers: someOpen }))).filter((o) => o.id.startsWith("pressure-"));
    assert.deepEqual(open.map((o) => o.id), ["pressure-open"]);
    assert.deepEqual(open[0].facts.map((f) => f.id), ["q-r3", "q-x4"]);
    assert.match(open[0].quote, /window access, cleaning and warranty; why not do nothing/);
  });

  test("answers clear objections until the facts they answered change", () => {
    // The strong case pays back in about 2.5 years, past a 2-year hurdle.
    const before = cfoObjections(cfoCase(strong({}, { redTeam: { ...DEFAULT_RED_TEAM, paybackHurdleYears: 2 } })));
    const objection = before.find((o) => o.id === "payback-over-hurdle")!;
    const responses = { [objection.id]: { status: "answered" as const, note: "Owner accepts 3 years", factsKey: factsKey(objection.facts), at: 1 } };
    assert.equal(review(before, responses).open.some((o) => o.id === objection.id), false);
    assert.equal(review(before, responses).verdict, "Yes");

    const after = cfoObjections(cfoCase(strong({}, { redTeam: { ...DEFAULT_RED_TEAM, paybackHurdleYears: 1 } })));
    const changed = after.find((o) => o.id === objection.id)!;
    assert.equal(responseFor(changed, responses), null);
    assert.equal(review(after, responses).verdict, "Not yet");

    const risk = { [objection.id]: { ...responses[objection.id], status: "risk" as const, note: "" } };
    assert.equal(review(before, risk).handled.length, 1);
  });

  test("older saves get the defaults", () => {
    assert.deepEqual(mergeRedTeam(undefined), DEFAULT_RED_TEAM);
    assert.equal(mergeRedTeam({ paybackHurdleYears: -1 }).paybackHurdleYears, DEFAULT_RED_TEAM.paybackHurdleYears);
    const kept = mergeRedTeam({ paybackHurdleYears: 5, responses: { x: { status: "risk", note: "", factsKey: "k", at: 1 } } });
    assert.equal(kept.paybackHurdleYears, 5);
    assert.ok(kept.responses.x);
  });

  test("AI objections must cite real facts, and at most five are kept", () => {
    const c = cfoCase(input());
    const draft = (title: string, factIds: string[], fixHref = "/economics") => ({
      title,
      quote: `${title}, says the CFO.`,
      severity: "major" as const,
      factIds,
      toAnswer: "Show me.",
      fixHref,
    });
    const accepted: Objection[] = acceptAiObjections(
      [
        draft("Grounded", ["owner-npv", "made-up", "owner-npv"]),
        draft("Ungrounded", ["made-up"]),
        draft("Odd page", ["net-cost"], "/somewhere"),
        ...["A", "B", "C", "D", "E"].map((t) => draft(t, ["savings"])),
      ],
      c.facts,
      42,
    );
    assert.equal(accepted.length, 5);
    assert.deepEqual(accepted.map((o) => o.title), ["Grounded", "Odd page", "A", "B", "C"]);
    assert.deepEqual(accepted[0].facts.map((f) => f.id), ["owner-npv"]);
    assert.equal(accepted[0].id, "ai-42-0");
    assert.equal(accepted[0].source, "ai");
    assert.equal(accepted[1].fixHref, "/plan");
  });

  test("the savings fact gives the glass-based dollars", () => {
    const fact = cfoCase(input()).facts.find((f) => f.id === "savings")!;
    assert.match(fact.value, /from \$2 \/ \$3\.5 \/ \$5\.5 per ft² of glass a year/);
  });
});
