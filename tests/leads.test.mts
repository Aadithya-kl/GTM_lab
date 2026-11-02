import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { isOverdue, leadsCsv, newLead, publicSignals, qualification } from "../src/lib/leads.ts";
import { buildingView, type Ll84Building } from "../src/lib/ll97.ts";
import sample from "../src/data/nyc-ll84-sample.json" with { type: "json" };

const b = (sample.buildings as Ll84Building[]).find((x) => x.facadeStatus === "UNSAFE")!;
const signals = publicSignals(b, buildingView(b, 12));

describe("lead qualification", () => {
  test("public signals pick up an unsafe facade", () => {
    assert.ok(signals.some((s) => s.strength === "strong" && /UNSAFE/.test(s.label)));
  });

  test("a new lead scores only on public signals and suggests New", () => {
    const q = qualification(newLead(), signals);
    assert.ok(q.score <= 15);
    assert.equal(q.suggested, "new");
    assert.deepEqual(q.missing, ["Budget", "Authority", "Need", "Timeline"]);
  });

  test("confirmed need, authority and timeline suggest Qualified", () => {
    const lead = newLead();
    lead.bant.need.level = 2;
    lead.bant.authority.level = 2;
    lead.bant.timeline.level = 2;
    const q = qualification(lead, signals);
    assert.equal(q.suggested, "qualified");
    assert.ok(q.score >= 45);
  });

  test("past next-step date is overdue unless the lead is closed", () => {
    const lead = { ...newLead(), nextDate: "2020-01-01" };
    assert.equal(isOverdue(lead, "2026-10-29"), true);
    assert.equal(isOverdue({ ...lead, status: "disqualified" }, "2026-10-29"), false);
  });

  test("CSV has one row per contact", () => {
    const lead = newLead();
    lead.contacts.push({ id: "1", name: "A", title: "AM", company: "X", side: "owner", email: "", phone: "", linkedin: "", source: "" }, { id: "2", name: "B", title: "PM", company: "Y", side: "operator", email: "", phone: "", linkedin: "", source: "" });
    assert.equal(leadsCsv([{ b, lead, score: 10 }]).split("\n").length, 3);
  });
});
