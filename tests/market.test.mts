import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_MARKET, marketSize, type TypeAggregate } from "../src/lib/market.ts";
import market from "../src/data/nyc-market.json" with { type: "json" };

const byType = market.byType as Record<string, TypeAggregate>;
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

describe("market size", () => {
  test("TAM = floor area × glass share × price; SAM ≤ TAM; SOM = SAM × share", () => {
    const m = marketSize(byType, DEFAULT_MARKET, 50);
    const gfa = Object.values(byType).reduce((a, t) => a + t.gfa, 0);
    close(m.dataTam, gfa * 0.12 * 50);
    assert.ok(m.sam > 0 && m.sam <= m.tam);
    close(m.somAnnual, m.sam * 0.01);
    close(m.somTotal, m.somAnnual * 5);
  });

  test("SAM filters narrow the market", () => {
    const all = marketSize(byType, { ...DEFAULT_MARKET, samPre1985: false, samOver2030: false }, 50);
    const old = marketSize(byType, { ...DEFAULT_MARKET, samOver2030: false }, 50);
    const both = marketSize(byType, DEFAULT_MARKET, 50);
    close(all.dataSam, all.dataTam);
    assert.ok(old.dataSam < all.dataSam && both.dataSam <= old.dataSam);
    const officeOnly = marketSize(byType, { ...DEFAULT_MARKET, samTypes: ["Office"] }, 50);
    assert.ok(officeOnly.dataSam < both.dataSam);
  });

  test("manual totals and extra markets override and add", () => {
    const m = marketSize(byType, { ...DEFAULT_MARKET, manualTam: 1e10, manualSam: 2e9, extra: [{ id: "a", name: "Boston", tam: 1e9, sam: 1e8 }] }, 50);
    close(m.tam, 1.1e10);
    close(m.sam, 2.1e9);
    assert.equal(m.tamSource, "manual");
  });
});

describe("market scope", () => {
  test("SAM can follow the ICP's building types", () => {
    const icp = marketSize(byType, DEFAULT_MARKET, 50, { icpTypes: ["Office"] });
    const officeOnly = marketSize(byType, { ...DEFAULT_MARKET, samFollowsIcp: false, samTypes: ["Office"] }, 50);
    assert.ok(icp.followIcp);
    close(icp.dataSam, officeOnly.dataSam);
    const byHand = marketSize(byType, { ...DEFAULT_MARKET, samFollowsIcp: false }, 50, { icpTypes: ["Office"] });
    assert.ok(!byHand.followIcp && byHand.dataSam > icp.dataSam);
  });

  test("SOM stops at install capacity", () => {
    const capped = marketSize(byType, DEFAULT_MARKET, 50, { capacitySqft: 100_000 });
    close(capped.somAnnual, 100_000 * 50);
    assert.ok(capped.somCapped && capped.somByShare > capped.somAnnual);
    const roomy = marketSize(byType, DEFAULT_MARKET, 50, { capacitySqft: 1e9 });
    assert.ok(!roomy.somCapped);
    close(roomy.somAnnual, roomy.sam * 0.01);
  });
});
