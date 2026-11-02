import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { LL97_FACTORS, LL97_LIMITS, LL97_PENALTY_PER_T, buildingView, econFromBuilding, glassPctFor, splitBbl, typesForSegments, zolaUrl, type Ll84Building } from "../src/lib/ll97.ts";
import { cautionsOf, dealSizeScore, gradeBuilding, prosOf } from "../src/lib/grade.ts";
import { segmentIdFor } from "../src/lib/ll97.ts";
import sample from "../src/data/nyc-ll84-sample.json" with { type: "json" };

const close = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

const office = (patch: Partial<Ll84Building> = {}): Ll84Building => ({
  id: "1",
  name: "Test",
  address: "1 Test St",
  borough: "MANHATTAN",
  zip: "10001",
  bbl: "1007390001",
  type: "Office",
  yearBuilt: 1970,
  gfa: 500_000,
  energyStar: 0,
  siteEui: 100,
  electricityKwh: 10_000_000,
  gasKbtu: 20_000_000,
  steamKbtu: 0,
  oil2Kbtu: 0,
  oil4Kbtu: 0,
  oil56Kbtu: 0,
  lat: 40.74136,
  lng: -74.00321,
  owner: "TEST LLC",
  floors: 30,
  lastAltered: 0,
  landmark: "",
  facadeStatus: "",
  facadeWall: "",
  facadeConsultant: "",
  managingAgent: "",
  ...patch,
});

describe("LL97 screening", () => {
  test("emissions = Σ fuel × coefficient", () => {
    const v = buildingView(office(), 12);
    close(v.emissions, 10_000_000 * LL97_FACTORS.electricityKwh + 20_000_000 * LL97_FACTORS.gasKbtu);
  });

  test("limits scale with floor area; penalty only above the limit", () => {
    const v = buildingView(office(), 12);
    close(v.limit2024, 500_000 * LL97_LIMITS.Office.y2024);
    close(v.limit2030, 500_000 * LL97_LIMITS.Office.y2030);
    close(v.penalty2024, Math.max(0, v.emissions - v.limit2024) * LL97_PENALTY_PER_T);
    close(v.penalty2030, (v.emissions - v.limit2030) * LL97_PENALTY_PER_T);
    assert.equal(buildingView(office({ electricityKwh: 0, gasKbtu: 0 }), 12).penalty2030, 0);
  });

  test("glass and fuel units", () => {
    const v = buildingView(office({ steamKbtu: 5_000_000 }), 10);
    assert.equal(v.glassSqft, 50_000);
    close(v.fuelMmbtu, 25_000);
    close(v.electricityMwh, 10_000);
  });

  test("economics inputs carry the building's numbers", () => {
    const b = office();
    const v = buildingView(b, 12);
    const e = econFromBuilding(b, v);
    assert.equal(e.buildingSqft, 500_000);
    assert.equal(e.glassSqft, 60_000);
    assert.equal(e.emissions, Math.round(v.emissions));
    assert.equal(e.emissionsLimitLater, Math.round(v.limit2030));
  });

  test("BBL splits into borough, block, lot", () => {
    assert.deepEqual(splitBbl("1007390001"), { borough: 1, block: 739, lot: 1 });
    assert.equal(zolaUrl("3053910001"), "https://zola.planning.nyc.gov/l/lot/3/5391/1");
  });

  test("sample buildings with map coordinates sit inside New York City, and nearly all have them", () => {
    const located = sample.buildings.filter((b) => b.lat && b.lng);
    const outside = located.filter((b) => !(b.lat > 40.47 && b.lat < 40.93 && b.lng > -74.27 && b.lng < -73.68));
    assert.deepEqual(outside.map((b) => b.name), []);
    assert.ok(located.length >= sample.buildings.length * 0.99, `${sample.buildings.length - located.length} buildings have no coordinates`);
  });

  test("sample snapshot is clean", () => {
    const buildings = sample.buildings as Ll84Building[];
    assert.ok(buildings.length > 0);
    for (const b of buildings) {
      assert.match(b.bbl, /^\d{10}$/);
      assert.ok(b.type in LL97_LIMITS, b.type);
      assert.ok(b.gfa >= 25_000 && b.yearBuilt <= 1985);
      assert.ok(Number.isFinite(buildingView(b, 12).penalty2030));
    }
    assert.equal(new Set(buildings.map((b) => b.id)).size, buildings.length);
  });
});

describe("building grade", () => {
  const band = { minGlass: 5_000, maxGlass: 60_000 };

  test("deal size prefers the small-to-medium band", () => {
    assert.equal(dealSizeScore(30_000, band), 100);
    assert.ok(dealSizeScore(240_000, band) < 50);
    assert.ok(dealSizeScore(2_500, band) >= 50 && dealSizeScore(2_500, band) < 100);
    assert.ok(dealSizeScore(120_000, band) > dealSizeScore(240_000, band));
  });

  test("façade repairs, glass walls and landmarks count as pros", () => {
    const b = office({ facadeStatus: "SWARMP", facadeWall: "CURTAIN WALL · GLASS; METAL", landmark: "HISTORIC DISTRICT" });
    const ids = prosOf(b, buildingView(b, 12)).map((p) => p.id);
    assert.ok(ids.includes("swarmp") && ids.includes("glass") && ids.includes("landmark"));
  });

  test("colleges split by athletics and liberal-arts standing", () => {
    const college = (owner: string) => office({ type: "College/University", owner });
    assert.equal(segmentIdFor(college("FORDHAM UNIVERSITY")), "athletic-campus");
    assert.equal(segmentIdFor(college("BARNARD COLLEGE")), "liberal-arts");
    assert.equal(segmentIdFor(college("NEW YORK UNIVERSITY")), "higher-ed");
    const ids = prosOf(college("PACE UNIVERSITY"), buildingView(college("PACE UNIVERSITY"), 12)).map((p) => p.id);
    assert.ok(ids.includes("athletics"));
  });

  test("same segment, different buildings, different grades", () => {
    const small = office({ gfa: 150_000, facadeStatus: "UNSAFE" });
    const big = office({ gfa: 3_000_000 });
    const g1 = gradeBuilding(small, buildingView(small, 12), 70, band);
    const g2 = gradeBuilding(big, buildingView(big, 12), 70, band);
    assert.notEqual(g1.score, g2.score);
    assert.ok(g1.parts.size > g2.parts.size && g1.parts.pros > g2.parts.pros);
  });
});

describe("prospect screening", () => {
  const band = { minGlass: 5_000, maxGlass: 60_000 };

  test("glass share follows the façade on the LL11 filing", () => {
    assert.equal(glassPctFor(office({ facadeWall: "CURTAIN WALL · GLASS; METAL" })), 20);
    assert.equal(glassPctFor(office({ facadeWall: "MASONRY CAVITY WALL · MASONRY" })), 10);
    assert.equal(glassPctFor(office({ facadeWall: "" })), 12);
    const b = office({ facadeWall: "STEEL FRAME · GLASS; METAL" });
    assert.equal(buildingView(b).glassSqft, Math.round(b.gfa * 0.2));
  });

  test("outlier filings and public owners get no urgency from modeled fines", () => {
    const plain = office();
    const g = gradeBuilding(plain, buildingView(plain), 70, band);
    assert.deepEqual(g.cautions, []);
    assert.ok(g.parts.urgency > 0);

    const campus = office({ siteEui: 900 });
    const gc = gradeBuilding(campus, buildingView(campus), 70, band);
    assert.deepEqual(gc.cautions.map((c) => c.id), ["dataCheck"]);
    assert.equal(gc.parts.urgency, 0);

    const nycha = office({ owner: "NEW YORK CITY HOUSING AUTHORITY", electricityKwh: 20_000_000 });
    const v = buildingView(nycha);
    assert.ok(v.penalty2024 > 0);
    const gp = gradeBuilding(nycha, v, 70, band);
    assert.deepEqual(gp.cautions.map((c) => c.id), ["publicOwner"]);
    assert.equal(gp.parts.urgency, 0);
    assert.ok(!gp.pros.some((p) => p.id === "finedNow"));
    assert.deepEqual(cautionsOf(office({ owner: "EMPIRE STATE REALTY OP LP" }), buildingView(office())), []);
  });

  test("ICP segments map to the building types SAM counts", () => {
    assert.deepEqual(typesForSegments(["nyc-office-bc"]), ["Office"]);
    assert.deepEqual(typesForSegments(["class-a-reposition"]), ["Office"]);
    assert.deepEqual(typesForSegments(["liberal-arts"]), ["College/University"]);
    assert.ok(typesForSegments(["premium-venues"]).includes("Museum"));
    assert.deepEqual(typesForSegments(["public"]), []);
  });
});
