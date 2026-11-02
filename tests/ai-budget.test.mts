import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { budgetDay, estimateTokens, fitsBudget, secondsUntilReset, settleTokens } from "../convex/aiBudget.ts";

describe("AI budget", () => {
  test("estimates about 4 characters per token, rounding up", () => {
    assert.equal(estimateTokens(""), 0);
    assert.equal(estimateTokens("abcd"), 1);
    assert.equal(estimateTokens("abcde"), 2);
  });

  test("budget day follows New York, not UTC", () => {
    // 03:30 UTC on Oct 31 is still Oct 30 in New York (EDT, UTC-4).
    assert.equal(budgetDay(new Date("2026-10-31T03:30:00Z")), "2026-10-30");
    assert.equal(budgetDay(new Date("2026-10-31T04:30:00Z")), "2026-10-31");
    // Winter (EST, UTC-5).
    assert.equal(budgetDay(new Date("2026-01-15T04:59:00Z")), "2026-01-14");
  });

  test("reset countdown reaches New York midnight", () => {
    assert.equal(secondsUntilReset(new Date("2026-10-31T03:00:00Z")), 3600); // 23:00 EDT
    assert.equal(secondsUntilReset(new Date("2026-10-31T04:00:00Z")), 86_400); // 00:00 EDT
  });

  test("a call fits only if its full estimate fits", () => {
    assert.equal(fitsBudget(999_000, 1_000, 1_000_000), true);
    assert.equal(fitsBudget(999_001, 1_000, 1_000_000), false);
    assert.equal(fitsBudget(0, 1_000_001, 1_000_000), false);
  });

  test("settling swaps the reservation for actual use and never goes negative", () => {
    assert.equal(settleTokens(50_000, 40_000, 12_000), 22_000);
    assert.equal(settleTokens(50_000, 40_000, 60_000), 70_000);
    assert.equal(settleTokens(10_000, 40_000, 0), 0);
    assert.equal(settleTokens(10_000, 5_000, -3), 5_000);
  });
});
