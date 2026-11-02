import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { ADD_ONS, APPROVAL_DISCOUNT_PCT, hasAddOn, toggleAddOn, NYC_SALES_TAX_PCT, PRICE_SPLIT, defaultQuote, lineTotals, normalizeQuote, quoteTotals, staleGlassLines, type Quote } from "../src/lib/quote.ts";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≉ ${b}`);
const base = () => defaultQuote({ glassSqft: 10_000, pricePerSqft: 50, mobilization: 40_000, preparedFor: "Test", today: new Date("2026-10-29T12:00:00Z") });

describe("quote", () => {
  test("default lines reproduce the economics contract value", () => {
    const q = base();
    assert.equal(q.lines.length, PRICE_SPLIT.length + 1);
    close(PRICE_SPLIT.reduce((a, p) => a + p.share, 0), 1);
    close(quoteTotals(q, 0).contract, 10_000 * 50 + 40_000);
  });

  test("line discount reduces only that line", () => {
    const q = base();
    q.lines[0].discountPct = 10;
    const t = quoteTotals(q, 0);
    close(t.discount, 10_000 * q.lines[0].listPrice * 0.1);
    close(lineTotals(q.lines[1]).discount, 0);
  });

  test("incentives come off the out-the-door total and never go below zero", () => {
    const q = base();
    const t = quoteTotals(q, 100_000);
    close(t.netToCustomer, t.outTheDoor - 100_000);
    assert.equal(quoteTotals(q, 10_000_000).netToCustomer, 0);
  });

  test("out the door = subtotal + sales tax + fees", () => {
    const q = { ...base(), fees: [{ id: "a", description: "Permit", mode: "fixed" as const, value: 1_000, on: true }, { id: "b", description: "Bond", mode: "pct" as const, value: 1, on: true }, { id: "c", description: "Off", mode: "fixed" as const, value: 9_999, on: false }] };
    const t = quoteTotals(q, 0);
    close(t.tax, t.contract * NYC_SALES_TAX_PCT / 100);
    close(t.feesTotal, 1_000 + t.contract * 0.01);
    close(t.outTheDoor, t.contract + t.tax + t.feesTotal);
  });

  test("tax follows the job's classification", () => {
    const q = base();
    q.lines[0].discountPct = 20;
    assert.equal(quoteTotals({ ...q, taxMode: "exempt" }, 0).tax, 0);
    const m = quoteTotals({ ...q, taxMode: "materials" }, 0);
    close(m.taxBase, m.byCategory.materials.net);
    close(quoteTotals({ ...q, taxMode: "full" }, 0).taxBase, m.contract);
  });

  test("flags discounts over the approval threshold", () => {
    const q = base();
    q.lines[1].discountPct = APPROVAL_DISCOUNT_PCT + 1;
    assert.deepEqual(quoteTotals(q, 0).needsApproval.map((l) => l.id), [q.lines[1].id]);
  });

  test("detects glass quantity drift from the economics", () => {
    const q = base();
    assert.equal(staleGlassLines(q, 10_000).length, 0);
    assert.equal(staleGlassLines(q, 12_000).length, PRICE_SPLIT.length);
  });

  test("category subtotals add up to the contract", () => {
    const q = base();
    const t = quoteTotals(q, 0);
    close(Object.values(t.byCategory).reduce((a, c) => a + c.net, 0), t.contract);
    assert.ok(t.byCategory.materials.net > 0 && t.byCategory.labor.net > 0 && t.byCategory.reserve.net > 0 && t.byCategory.general.net === 40_000);
  });

  test("quotes saved before categories are converted", () => {
    const legacy = { ...base(), lines: [{ id: "supply", kind: "supply", description: "Glass", qty: 10_000, unit: "ft²", listPrice: 35, discountPct: 0 }] } as unknown as Quote;
    const line = normalizeQuote(legacy).lines[0];
    assert.equal(line.category, "materials");
    assert.equal(line.perGlassSqft, true);
    const n = normalizeQuote(legacy);
    assert.equal(n.taxMode, "full");
    assert.ok(n.fees.length > 0);
  });

  test("add-ons toggle editable equipment lines on top of the base price", () => {
    const q = base();
    const before = quoteTotals(q, 0).contract;
    const crane = ADD_ONS.find((a) => a.id === "crane")!;
    const withCrane = toggleAddOn(q, "crane");
    assert.ok(hasAddOn(withCrane, "crane"));
    const t = quoteTotals(withCrane, 0);
    close(t.contract, before + crane.qty * crane.listPrice);
    close(t.byCategory.equipment.net, crane.qty * crane.listPrice);
    assert.equal(hasAddOn(toggleAddOn(withCrane, "crane"), "crane"), false);
  });
});
