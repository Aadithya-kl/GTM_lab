import { BRAND } from "../brand/index.ts";
import { CASE_STUDIES, SAFE_TO_SAY } from "../data/evidence.ts";
import { PERSONAS } from "../data/personas.ts";
import { applySavingsBasis, dealCost, scenarios, type EconInputs, type PricingInputs } from "./economics.ts";
import type { BuildingGrade } from "./grade.ts";
import { LL97_PENALTY_PER_T, buildingView, econFromBuilding, type BuildingView, type Ll84Building } from "./ll97.ts";

export type Audience = "owner" | "operator" | "facilities" | "sustainability";
export type MaterialKind = "onepager" | "email" | "linkedin" | "call" | "followup" | "breakup";

export const AUDIENCES: { id: Audience; label: string; personaId: string }[] = [
  { id: "owner", label: "Owner / asset manager", personaId: "asset-manager" },
  { id: "operator", label: "Property manager / operator", personaId: "property-manager" },
  { id: "facilities", label: "Chief engineer / facilities", personaId: "chief-engineer" },
  { id: "sustainability", label: "Sustainability lead", personaId: "sustainability" },
];

export const MATERIALS: { id: MaterialKind; label: string }[] = [
  { id: "onepager", label: "One-pager" },
  { id: "email", label: "Intro email" },
  { id: "linkedin", label: "LinkedIn note" },
  { id: "call", label: "Call opener" },
  { id: "followup", label: "Follow-up email" },
  { id: "breakup", label: "Closing email" },
];

export type ProspectFacts = {
  b: Ll84Building;
  v: BuildingView;
  grade?: BuildingGrade;
  segmentName: string;
  reportYear: number;
  // Economics run on this building's numbers with the current pricing and savings assumptions.
  econ: {
    grossCost: number;
    netCost: number;
    replacementCost: number;
    year1Savings: number;
    savingsPct: number;
    ownerCapturePct: number;
    ownerPaybackYears: number;
    ownerNpv: number;
    analysisYears: number;
  };
};

export function prospectFacts(input: {
  b: Ll84Building;
  econ: EconInputs;
  pricing: PricingInputs;
  // Glass as a share of floor area; defaults to the façade-based estimate.
  glassPct?: number;
  segmentName: string;
  reportYear: number;
  grade?: BuildingGrade;
}): ProspectFacts {
  const v = buildingView(input.b, input.glassPct);
  // Glass-based savings follow this building's glass and bill, not the Economics building's.
  const econ: EconInputs = applySavingsBasis({ ...input.econ, ...econFromBuilding(input.b, v) });
  const deal = dealCost(econ, input.pricing);
  const r = scenarios(econ, deal.netCost).base;
  return {
    b: input.b,
    v,
    grade: input.grade,
    segmentName: input.segmentName,
    reportYear: input.reportYear,
    econ: {
      grossCost: deal.grossCost,
      netCost: deal.netCost,
      replacementCost: r.replacementCost,
      year1Savings: r.energySavings,
      savingsPct: econ.savingsBase,
      ownerCapturePct: econ.ownerEnergyCapturePct,
      ownerPaybackYears: r.incrementalCost <= 0 ? 0 : r.paybackYears,
      ownerNpv: r.npv,
      analysisYears: econ.analysisYears,
    },
  };
}

const usd = (x: number) => {
  const a = Math.abs(x);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `$${Math.round(a / 1e3)}k` : `$${Math.round(a)}`;
  return x < 0 ? `−${s}` : s;
};
const n0 = (x: number) => Math.round(x).toLocaleString("en-US");
const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function payback(f: ProspectFacts) {
  const y = f.econ.ownerPaybackYears;
  if (y <= 0) return "immediate";
  return Number.isFinite(y) ? `about ${y.toFixed(1)} years` : `over ${f.econ.analysisYears} years`;
}

// Measured, published claims only: no modeled savings presented as fact, and
// no illustrative demo case studies.
const MEASURED = CASE_STUDIES.filter((c) => !c.illustrative).flatMap((c) => c.claims.filter((x) => x.tier === "measured").map((x) => x.text)).slice(0, 3);

function hooks(f: ProspectFacts) {
  const { b, v } = f;
  const over = v.limit2030 > 0 ? Math.round((v.emissions / v.limit2030 - 1) * 100) : 0;
  return {
    over,
    fine: v.penalty2030 > 0 ? `about ${usd(v.penalty2030)} a year in LL97 fines from 2030` : "",
    fineNow: v.penalty2024 > 0 ? `${usd(v.penalty2024)} a year at today's limit` : "",
    facade:
      b.facadeStatus === "UNSAFE" || b.facadeStatus === "SWARMP"
        ? `The latest LL11 façade filing lists the building as ${b.facadeStatus}, so façade access and a consultant${b.facadeConsultant ? ` (${title(b.facadeConsultant)})` : ""} may already be in place. Glass work could share that schedule and scaffolding.`
        : "",
    landmark: b.landmark ? `Because the building is ${b.landmark.toLowerCase().includes("district") ? "in a historic district" : "landmarked"}, keeping the existing frames avoids a full façade replacement approval.` : "",
    glassWall: /GLASS|CURTAIN WALL/.test(b.facadeWall),
  };
}

function firstLine(f: ProspectFacts, audience: Audience) {
  const h = hooks(f);
  const name = f.b.name;
  if (audience === "owner") return h.fine ? `${name} is on track for ${h.fine}, based on its ${f.reportYear} LL84 filing.` : `${name}'s ${f.reportYear} LL84 filing shows room to cut energy cost without replacing the windows.`;
  if (audience === "operator") return `${name} spends roughly ${usd(f.v.energySpend)} a year on energy, and perimeter zones next to old glass are usually where the comfort complaints start.`;
  if (audience === "facilities") return `${name} used about ${n0(f.v.electricityMwh)} MWh of electricity and ${n0(f.v.fuelMmbtu)} MMBtu of heating fuel in ${f.reportYear}, at ${f.b.siteEui} kBtu/ft².`;
  return h.over > 0 ? `${name} reported ${n0(f.v.emissions)} tCO₂e, about ${h.over}% over its 2030 LL97 limit.` : `${name} reported ${n0(f.v.emissions)} tCO₂e in ${f.reportYear}; the 2030 limit is ${n0(f.v.limit2030)} t.`;
}

export function economicsLines(f: ProspectFacts) {
  return [
    `About ${n0(f.v.glassSqft)} ft² of glass (estimated at 12% of floor area)`,
    `Roughly ${usd(f.econ.grossCost)} installed${f.econ.replacementCost > f.econ.grossCost ? `, vs about ${usd(f.econ.replacementCost)} for full window replacement` : ""}`,
    `About ${usd(f.econ.year1Savings)} a year in energy savings at ${f.econ.savingsPct}% (modeled, not measured)`,
    `Owner payback ${payback(f)}, with the owner keeping ${f.econ.ownerCapturePct}% of utility savings${f.v.penalty2030 > 0 ? " plus avoided LL97 fines" : ""}`,
  ];
}

const SOURCES = (f: ProspectFacts) =>
  `Sources: NYC LL84 ${f.reportYear} benchmarking filing, MapPLUTO, DOB LL11 façade filings. Fines use LL97 2024–29 emission factors at $${LL97_PENALTY_PER_T}/t. Economics are screening estimates from public data and ${BRAND.company} list pricing; ${BRAND.product.offer} replaces them with the building's own numbers.`;

export function draft(kind: MaterialKind, audience: Audience, f: ProspectFacts, sender: { name: string; company: string }): { subject?: string; body: string } {
  const h = hooks(f);
  const persona = PERSONAS.find((p) => p.id === AUDIENCES.find((a) => a.id === audience)!.personaId);
  const who = f.b.owner && f.b.owner !== "UNAVAILABLE OWNER" ? title(f.b.owner) : "the owner";
  const sign = [sender.name, sender.company].filter(Boolean).join("\n");
  const extras = [h.facade, h.landmark].filter(Boolean);

  if (kind === "email") {
    const subject =
      audience === "owner" && f.v.penalty2030 > 0
        ? `${f.b.name}: ${usd(f.v.penalty2030)}/yr in LL97 fines from 2030`
        : audience === "sustainability"
          ? `${f.b.name}: closing the gap to the 2030 LL97 limit`
          : `${f.b.name}: warmer perimeter, lower energy bill, same frames`;
    const body = [
      "Hi [first name],",
      "",
      firstLine(f, audience),
      "",
      `${BRAND.company} ${BRAND.product.mechanism}, room by room, without moving tenants out. For ${f.b.name} we estimate:`,
      ...economicsLines(f).map((l) => `- ${l}`),
      "",
      ...(extras.length ? [...extras, ""] : []),
      `${MEASURED[0] ? `Published test result: ${MEASURED[0]}.` : "Published tests show large thermal gains at the window."} Would ${BRAND.product.offer} be useful? It replaces these estimates with ${f.b.name}'s own data.`,
      "",
      "Best,",
      sign || "[Your name]",
    ].join("\n");
    return { subject, body };
  }

  if (kind === "followup") {
    const ask = f.v.penalty2030 > 0 ? `the ${usd(f.v.penalty2030)}/yr LL97 exposure from 2030` : `${f.b.name}'s energy cost`;
    return {
      subject: `Re: ${f.b.name}`,
      body: [
        "Hi [first name],",
        "",
        `Following up on my note about ${ask}. One number that tends to matter: replacing only the glass in ${f.b.name} would cost roughly ${usd(f.econ.grossCost)}${f.econ.replacementCost > f.econ.grossCost ? `, against about ${usd(f.econ.replacementCost)} for full window replacement` : ""} (our estimate from public data).`,
        "",
        ...(extras.length ? [extras[0], ""] : []),
        "Is there someone on your team who owns LL97 planning or the capital plan I should talk to instead?",
        "",
        "Best,",
        sign || "[Your name]",
      ].join("\n"),
    };
  }

  if (kind === "breakup") {
    return {
      subject: `Close the loop on ${f.b.name}?`,
      body: [
        "Hi [first name],",
        "",
        `I haven't heard back, so I'll assume glass isn't a priority for ${f.b.name} right now and stop following up.`,
        "",
        `If that changes, for the 2030 LL97 limit, a façade cycle or tenant comfort, ${BRAND.product.offer} is the quickest way to see real numbers for the building. Just reply to this email.`,
        "",
        "Best,",
        sign || "[Your name]",
      ].join("\n"),
    };
  }

  if (kind === "linkedin") {
    const hook = audience === "owner" && f.v.penalty2030 > 0 ? `${f.b.name} looks set for ${usd(f.v.penalty2030)}/yr in LL97 fines from 2030.` : firstLine(f, audience);
    return { body: `Hi [first name], ${hook} ${BRAND.company} ${BRAND.product.mechanism}, so no window replacement. Open to a short call about ${BRAND.product.offer}?` };
  }

  if (kind === "call") {
    return {
      body: [
        `### Call opener: ${f.b.name}`,
        `**Who:** ${persona?.title ?? "Decision maker"} at ${who}${f.b.managingAgent && f.b.managingAgent.toUpperCase() !== (f.b.owner ?? "").toUpperCase() ? ` (managing agent: ${title(f.b.managingAgent)})` : ""}`,
        "",
        `**Open:** "${firstLine(f, audience)} I'm calling because ${BRAND.company} ${BRAND.product.mechanism}, and buildings like yours are where it pays back fastest."`,
        "",
        "**Ask:**",
        "- How are you planning to meet the 2030 LL97 limit?",
        "- Where do tenants complain about comfort today?",
        "- Is any façade or window work already on the capital plan?",
        "",
        "**If they push back:**",
        ...(persona?.objections ?? []).map((o) => `- "${o}": ${persona?.proof ?? `Offer ${BRAND.product.offer} and a reference site visit.`}`),
        "",
        `**Close:** Offer ${BRAND.product.offer} using the building's own utility data.`,
      ].join("\n"),
    };
  }

  // One-pager
  return {
    body: [
      `# ${f.b.name}`,
      `${f.b.address}, ${title(f.b.borough)} ${f.b.zip} · ${f.segmentName} · prepared for ${who}`,
      "",
      "### What the public data shows",
      `- ${n0(f.v.emissions)} tCO₂e in ${f.reportYear} against a 2030 LL97 limit of ${n0(f.v.limit2030)} t${h.over > 0 ? ` (${h.over}% over)` : ""}`,
      ...(f.v.penalty2030 > 0 ? [`- Estimated LL97 fines: ${h.fineNow ? `${h.fineNow}, ` : ""}${usd(f.v.penalty2030)} a year from 2030`] : []),
      `- ${n0(f.v.electricityMwh)} MWh electricity and ${n0(f.v.fuelMmbtu)} MMBtu heating fuel; energy spend about ${usd(f.v.energySpend)} a year`,
      `- Built ${f.b.yearBuilt}${f.b.floors ? `, ${f.b.floors} floors` : ""}, ${n0(f.b.gfa)} ft²${f.b.facadeStatus ? `; latest LL11 façade status ${f.b.facadeStatus}` : ""}`,
      "",
      `### What ${BRAND.company} would do`,
      `Fit ${BRAND.product.name} units on the room side of the existing windows. Work goes room by room with tenants in place, and the façade stays as it is.`,
      ...(extras.length ? ["", ...extras] : []),
      "",
      "### Estimated economics (modeled)",
      ...economicsLines(f).map((l) => `- ${l}`),
      "",
      "### Published test results (measured)",
      ...MEASURED.map((m) => `- ${m}`),
      "",
      `### Next step`,
      `${BRAND.product.offer.charAt(0).toUpperCase()}${BRAND.product.offer.slice(1)} using ${f.b.name}'s utility data, to replace these estimates with building-specific results.`,
      "",
      SAFE_TO_SAY,
      "",
      SOURCES(f),
      ...(sign ? ["", `Contact: ${sign.replace("\n", ", ")}`] : []),
    ].join("\n"),
  };
}

// Plain-text version for copy and download.
export function asText(d: { subject?: string; body: string }) {
  return d.subject ? `Subject: ${d.subject}\n\n${d.body}` : d.body;
}
