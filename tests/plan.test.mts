import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { applyPlanEdit, EMPTY_PLAN_DRAFT, mergePlanDraft, sectionStatus } from "../src/lib/plan-draft.ts";

describe("plan draft", () => {
  test("older saves without a draft get an empty one", () => {
    assert.deepEqual(mergePlanDraft(undefined), EMPTY_PLAN_DRAFT);
    const merged = mergePlanDraft({ decision: "Go" });
    assert.equal(merged.decision, "Go");
    assert.deepEqual(merged.risks, []);
    assert.deepEqual(merged.notes, {});
  });

  test("decision edits replace, risks and steps append without duplicates", () => {
    let d = applyPlanEdit(EMPTY_PLAN_DRAFT, { target: "decision", text: "  Lead with offices.  " }, 1);
    assert.equal(d.decision, "Lead with offices.");
    assert.equal(d.updatedAt, 1);
    d = applyPlanEdit(d, { target: "risks", items: ["No M&V yet", "", "No M&V yet"] });
    d = applyPlanEdit(d, { target: "risks", items: ["No M&V yet", "Capacity"] });
    assert.deepEqual(d.risks, ["No M&V yet", "Capacity"]);
    d = applyPlanEdit(d, { target: "nextSteps", steps: [{ action: "Call 5 owners", owner: "GTM lead", due: "2026-11-15" }, { action: " ", owner: "", due: "" }] });
    d = applyPlanEdit(d, { target: "nextSteps", steps: [{ action: "Call 5 owners", owner: "x", due: "" }] });
    assert.deepEqual(d.nextSteps, [{ action: "Call 5 owners", owner: "GTM lead", due: "2026-11-15" }]);
  });

  test("notes need a section", () => {
    const d = applyPlanEdit(EMPTY_PLAN_DRAFT, { target: "note", text: "orphan" });
    assert.deepEqual(d, EMPTY_PLAN_DRAFT);
    assert.equal(applyPlanEdit(EMPTY_PLAN_DRAFT, { target: "note", section: "target", text: "Offices first" }).notes.target, "Offices first");
  });
});

describe("section status", () => {
  test("nothing answered and no inputs is missing; inputs alone are assumptions", () => {
    assert.equal(sectionStatus("target", {}, false), "missing");
    assert.equal(sectionStatus("target", {}, true), "assumed");
  });

  test("green with evidence and no red is evidenced", () => {
    // p1 is a Proof question.
    assert.equal(sectionStatus("proof", { p1: { answer: "", evidence: "M&V report", rag: "green" } }, false), "evidenced");
    assert.equal(sectionStatus("proof", { p1: { answer: "", evidence: "", rag: "green" } }, false), "assumed");
    assert.equal(sectionStatus("proof", { p1: { answer: "", evidence: "M&V", rag: "green" }, p2: { answer: "", evidence: "", rag: "red" } }, false), "assumed");
  });

  test("decide depends only on an accepted decision", () => {
    assert.equal(sectionStatus("decide", {}, false, ""), "missing");
    assert.equal(sectionStatus("decide", {}, false, "Go"), "assumed");
  });
});
