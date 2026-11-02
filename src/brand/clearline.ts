import type { Brand } from "./types.ts";

// Clearline is a fictional company for the public demo. Its product, pilots and
// claims are invented and marked illustrative. Category benchmarks and the
// named competitors come from public sources, checked on AS_OF.
const AS_OF = "2026-11-02";

const SRC = {
  gsa: "https://www.gsa.gov/system/files/049-Lightweight%20Secondary%20Windows-Findings-508.pdf",
  swip: "https://www.pnnl.gov/sites/default/files/media/file/SWIP-Case-Study-Con-Edison.pdf",
  pnnl24826: "https://www.pnnl.gov/main/publications/external/technical_reports/PNNL-24826.pdf",
  aerc: "https://www.windowanddoor.com/news/aerc-certifies-commercial-secondary-window-systems",
  filmReview: "https://e3tnw.org/ItemDetail.aspx-33.html?id=475",
  filmCost: "https://www.buildings.com/articles/31395/new-low-e-glass-or-window-film-comparison-help-you-decide",
  ll97: "https://www.nyc.gov/site/buildings/codes/ll97-greenhouse-gas-emissions-reductions.page",
  ll84: "https://data.cityofnewyork.us/d/5zyy-y8am",
};

export const CLEARLINE = {
  id: "clearline",
  appName: "Clearline GTM Lab",
  company: "Clearline",
  product: {
    name: "Clearline Insert",
    category: "Secondary glazing for existing commercial windows",
    oneLiner: "thin-glass interior inserts that add an insulating pane to existing commercial windows",
    mechanism: "adds a thin-glass insert on the room side of each existing window, so the window, frame and façade stay as they are",
    valueLine: "adds an insulating pane inside the existing window for better perimeter comfort, less street noise and lower envelope-driven HVAC demand",
    offer: "a free window assessment",
  },
  demo: {
    banner: "Demo: Clearline is a fictional company. NYC building data is real public data from NYC Open Data.",
    disclaimer:
      "Portfolio demo. Clearline and its product claims are fictional; NYC building data, LL97 rules and category benchmarks come from public sources. Not engineering or investment advice.",
  },
  home: {
    thesis:
      "In older commercial buildings with single-pane or clear double-pane glass, a thin-glass insert on the room side cuts heat loss, drafts and street noise for a fraction of the cost and disruption of replacing the windows.",
    risks: [
      "Overclaiming whole-building savings on buildings that already have decent glass",
      "Condensation between the insert and the original window in winter",
      "Tenants or cleaners rejecting a second layer to open and wipe",
      "Made-to-measure production and install crews that can't keep up with demand",
      "Spreading across 12 segments before owning one",
    ],
  },
  research: {
    reviewedOn: AS_OF,
    positioning: {
      category: "Secondary glazing for existing commercial windows",
      headline: "Fix the window without replacing it.",
      valueProposition:
        "Clearline helps owners of older commercial buildings cut heat loss, drafts and street noise at the window by adding a thin-glass insert on the room side of each existing window. The façade, frames and sash stay; an installer fits an insert in minutes, room by room, with tenants in place. The business case is built from this building's glass, energy bills and LL97 exposure, and stays modeled until it is measured.",
      positioningStatement:
        "For owners and operators of older commercial buildings with single-pane or clear double-pane glass, Clearline is secondary glazing for existing windows that adds an insulating pane without touching the façade. Compared with replacing the windows or doing nothing, it costs a fraction per square foot, installs with tenants in place and suits landmarked façades. Building savings, LL97 impact and payback are modeled for each asset against public benchmarks and verified after installation.",
      messagePillars: [
        {
          id: "performance",
          title: "A second pane where it counts",
          detail:
            "Lead with whole-window performance: in a GSA test, a comparable double-pane insert took single-pane windows from U-1.20 to U-0.23 and cut air leakage by 97%. Quote the configuration tested, not the best case.",
        },
        {
          id: "no-facade",
          title: "No façade project",
          detail:
            "The existing window, frame and façade stay. No exterior scaffolding, no façade approval on landmarked buildings and no tenant moves: an installer fits an insert in minutes.",
        },
        {
          id: "business-case",
          title: "A building-specific business case",
          detail:
            "Model utility savings, LL97 exposure, incentives and owner and operator economics from the building's baseline, then agree how results will be measured after installation.",
        },
      ],
      narrative:
        "Start with the window everyone complains about: cold in winter, hot in summer, loud all year. Ask what is already driving a project—LL97, energy cost, tenant comfort or noise—then check the glass, frames and window operation. Close with a scoped business case built on public benchmarks and a measurement plan, not a generic savings promise.",
      thesis:
        "Clearline upgrades the window from the inside. For buildings with poor glass and sound frames, an insert delivers much of the thermal and acoustic gain of new windows without a façade project.",
      leadMessage:
        "Fix the window without replacing it: add an insulating pane inside each existing window, installed room by room with tenants in place.",
      segmentSignal:
        "Prioritize older buildings with single-pane or clear double-pane glass, LL97 exposure, comfort or noise complaints, and façades that can't or shouldn't change. Confirm window types, sill depth, operable sash and fire or egress constraints before quoting.",
    },
    buyerMessages: [
      {
        buyer: "Owner / asset manager",
        personaId: "asset-manager",
        message:
          "Compare inserts with window replacement and doing nothing, using this building's utility costs, LL97 exposure, incentives and capital plan. Show owner and operator economics separately.",
      },
      {
        buyer: "Property manager / operator",
        personaId: "property-manager",
        message:
          "Target cold and hot perimeter zones, drafts and street noise at the window. Pilot one floor, baseline comfort and energy, and agree how results will be measured.",
      },
      {
        buyer: "Architect / façade consultant",
        personaId: "facade-consultant",
        message:
          "Review window types, sill depth, operable sash, condensation risk and fire or egress requirements early. Inserts leave the façade untouched, which can simplify landmark and permit review.",
      },
    ],
    publicEvidence: [
      {
        id: "category-performance",
        claim:
          "In a GSA test, a comparable thin-glass double-pane insert took single-pane windows from U-1.20 to U-0.23 and cut air leakage from 2.0 to 0.06 cfm per ft².",
        status: "Independent federal test of another vendor's insert. Clearline's own whole-window ratings need AERC certification before they're quoted.",
        sourceIds: ["gsa-gpg-049"],
      },
      {
        id: "category-savings",
        claim:
          "NREL's modeling for GSA puts whole-building savings from double-pane inserts on single-pane glass at 11–18% for a medium office, and 16% in the Baltimore climate zone.",
        status: "Modeled, and it leaves out the air-leakage savings. A category benchmark, not a Clearline result.",
        sourceIds: ["gsa-gpg-049"],
      },
      {
        id: "utility-incentive",
        claim: "In 2023 Con Edison offered $200 per MMBtu of energy saved for commercial window inserts, citing LL97.",
        status: "Incentive terms change; confirm the current program before putting it in a proposal.",
        sourceIds: ["pnnl-swip-coned"],
      },
      {
        id: "certification",
        claim: "AERC has rated and certified commercial secondary windows since 2020, on U-factor, solar heat gain, visible transmittance and air leakage.",
        status: "Each Clearline configuration would need an AERC certificate to be compared with other inserts on equal terms.",
        sourceIds: ["aerc-commercial"],
      },
      {
        id: "clearline-pilots",
        claim: "Clearline reports two NYC pilots, with a 12-month metered result still to come.",
        status: "Illustrative demo data, not a real company record. In a live deal, ask for the pilot data, baseline and measurement plan.",
        sourceIds: [],
      },
    ],
    openQuestions: [
      { question: "What installed cost, lead time and monthly install capacity can Clearline commit to for a 50,000 ft² NYC office?", bet: "channel" },
      { question: "Which installations have 12 months of weather-normalized, whole-building results against an agreed baseline?", bet: "metered" },
      { question: "For each prospect, do the window types, sill depth and operable sash take an insert without fire, egress or landmark conflicts?", bet: "case" },
      { question: "Who pays the energy bill, who funds the inserts, and how are savings and LL97 exposure split in the lease?", bet: "case" },
    ],
    sources: [
      { id: "gsa-gpg-049", label: "GSA Green Proving Ground: Lightweight Secondary Windows (2021)", url: SRC.gsa, kind: "Federal test findings" },
      { id: "pnnl-swip-coned", label: "PNNL and DOE: window inserts for New York (2023)", url: SRC.swip, kind: "National lab case study" },
      { id: "pnnl-24826", label: "PNNL-24826: savings from low-e storm windows and panels (2015)", url: SRC.pnnl24826, kind: "National lab report" },
      { id: "aerc-commercial", label: "AERC certifies commercial secondary window systems", url: SRC.aerc, kind: "Trade press on the rating program" },
      { id: "film-review", label: "WSU Energy Program: window film retrofit review", url: SRC.filmReview, kind: "University program review" },
      { id: "nyc-ll97", label: "NYC Local Law 97", url: SRC.ll97, kind: "City law and guidance" },
      { id: "nyc-ll84", label: "NYC LL84 energy and water benchmarking data", url: SRC.ll84, kind: "NYC Open Data" },
    ],
  },
  evidence: {
    caseStudies: [
      {
        id: "gsa-denver",
        name: "GSA Denver Federal Center test (another vendor's insert)",
        segment: "Federal office",
        benchmark: true,
        source: SRC.gsa,
        sourceLabel: "GSA findings",
        checkedOn: AS_OF,
        claims: [
          { text: "Whole window U-1.20 → U-0.23 with a double-pane insert on single-pane glass", tier: "measured" },
          { text: "Air leakage 2.0 → 0.06 cfm/ft² (third-party AERC test)", tier: "measured" },
          { text: "Glass 20°F warmer on a 21°F day (68.2°F vs 48°F)", tier: "measured" },
          { text: "11–18% whole-building energy savings for a medium office", tier: "modeled" },
          { text: "$22/ft² for the insert plus $1.15/ft² to install; 5.6–11.2 year payback", tier: "capex" },
        ],
        caveat:
          "A category benchmark: another vendor's product (Alpen), tested on ten windows of a Denver office. Savings are NREL models at federal utility rates and leave out air-leakage gains. It says what the category can do, not what Clearline has done.",
      },
      {
        id: "pnnl-attachments",
        name: "PNNL modeling of window attachments",
        segment: "US buildings",
        benchmark: true,
        source: SRC.pnnl24826,
        sourceLabel: "PNNL-24826",
        relatedSources: [{ label: "DOE SWIP case study, New York", href: SRC.swip }],
        checkedOn: AS_OF,
        claims: [
          { text: "10–30% lower year-round energy use from upgrading poor windows with attachments", tier: "modeled" },
          { text: "Better acoustics and comfort near the window", tier: "qualitative" },
        ],
        caveat: "A national modeling range across building types and climates, not a measured NYC result.",
      },
      {
        id: "midtown-pilot",
        name: "Midtown office pilot",
        segment: "NYC office",
        illustrative: true,
        checkedOn: AS_OF,
        claims: [
          { text: "Perimeter air 5°F warmer at 8 a.m. on a 20°F morning", tier: "measured" },
          { text: "Street noise at the desk down 8 dB", tier: "measured" },
          { text: "About 9% lower whole-building energy use, projected", tier: "modeled" },
        ],
        caveat: "Illustrative demo data. A two-week pilot on one floor; no utility-bill result yet.",
      },
      {
        id: "brooklyn-hospital",
        name: "Brooklyn hospital wing",
        segment: "Healthcare",
        illustrative: true,
        checkedOn: AS_OF,
        claims: [
          { text: "Air leakage at the window down more than 90% (spot test)", tier: "measured" },
          { text: "Fitted in occupied patient rooms at about 12 minutes per window", tier: "qualitative" },
          { text: "Replacement of 400 windows deferred", tier: "capex" },
        ],
        caveat: "Illustrative demo data. No whole-building energy figure.",
      },
      {
        id: "uws-coop",
        name: "Upper West Side co-op",
        segment: "Multifamily / co-ops",
        illustrative: true,
        checkedOn: AS_OF,
        claims: [
          { text: "Heating fuel down 11% over one winter, weather-normalized", tier: "measured" },
          { text: "Board approved it without a landmark façade review", tier: "qualitative" },
        ],
        caveat: "Illustrative demo data. One winter in one building.",
      },
    ],
    safeToSay:
      "Independent federal testing of a comparable thin-glass insert measured single-pane windows going from U-1.20 to U-0.23 with almost no air leakage, and NREL modeling for GSA puts whole-building savings at 11–18% for medium offices with single-pane glass. Clearline's savings for a given building are modeled until they're measured.",
    dontSay: "Clearline inserts cut every building's energy use by 20%.",
    modelVariances: [
      {
        id: "whole-building-savings",
        topic: "Whole-building savings",
        published:
          "Clearline's sales deck (illustrative) claims up to 20% whole-building savings. The best public benchmark for the category is NREL's modeling for GSA: 11–18% for double-pane inserts over single-pane glass in a medium office, 16% in the Baltimore climate zone, not counting lower air leakage.",
        sources: [{ label: "GSA findings", href: SRC.gsa }],
        model:
          "Economics sizes savings from the glass: $2.00 / $3.50 / $5.50 per ft² of glass a year (P10 / P50 / P90). On the reference building (60,000 ft² of glass, $2.4M energy bill) that is 5% / 8.8% / 13.8% of the bill. Choose the whole-building basis on Deal economics to model a percentage as entered.",
        why:
          "GSA's Baltimore result is about $3.30 per ft² of glass a year at federal rates ($0.11/kWh, $7.43/MMBtu): 12.6 kBtu per ft² of floor across the 53,600 ft² DOE medium-office prototype, whose windows total about 7,000 ft². Higher NYC prices push single-pane buildings toward the high case; buildings with clear double-pane glass save less, the low case.",
        closeIt: "Twelve months of weather-normalized bills from a Clearline pilot (pressure test p1), or an AERC rating of the exact configuration with a calibrated energy model.",
      },
      {
        id: "glass-to-dollars",
        topic: "From whole-window performance to dollars",
        published:
          "GSA measured a comparable double-pane insert at U-0.23 over single-pane glass (U-1.20), with air leakage down from 2.0 to 0.06 cfm/ft². Clearline (illustrative) quotes the same configuration.",
        sources: [{ label: "GSA findings", href: SRC.gsa }],
        model:
          "The $3.50 base: cutting U by about 1.0 BTU per ft² per °F per hour over NYC's roughly 4,700 heating degree days saves about 0.11 MMBtu of heat per ft² of glass a year. At the app's fuel prices that's about $1.60 with a gas boiler and $4.60 with district steam, plus some cooling and the air-leakage gain.",
        why:
          "Clear double-pane windows start near U-0.48, so the same insert saves roughly a quarter as much heat there. That's why the low case is $2.00 and why the window survey matters.",
        closeIt: "An AERC certificate for the configuration and a window survey of the building: glass type and condition by floor.",
      },
      {
        id: "install-capacity",
        topic: "How much Clearline can install",
        published:
          "Clearline (illustrative) says it can make and install 400,000 ft² of inserts a year in NYC. Inserts are made to measure; in the GSA test one installer fitted an insert in under 10 minutes.",
        sources: [{ label: "GSA findings", href: SRC.gsa }],
        model:
          "SOM is capped at that capacity, a workshop assumption set on Pricing assumptions: about $10.4M a year at the $26/ft² whole-building price.",
        why: "Made-to-measure production and trained crews limit growth before demand does; no market share should be planned beyond what can be delivered.",
        closeIt: "Committed lead times, monthly output and crew counts for NYC projects.",
      },
    ],
  },
  pricing: [
    {
      id: "pilot",
      name: "Pilot",
      maxSqft: 5_000,
      maxCost: 200_000,
      pricePerSqft: 34,
      mobilization: 15_000,
      typicalSqft: 3_000,
      dealsPerYear: 12,
      cycle: "1–3 months",
      signer: "Chief engineer / property manager",
      motion: "Pilot-to-portfolio",
    },
    {
      id: "facade",
      name: "Floor / façade",
      maxSqft: 25_000,
      maxCost: 800_000,
      pricePerSqft: 29,
      mobilization: 25_000,
      typicalSqft: 15_000,
      dealsPerYear: 6,
      cycle: "3–6 months",
      signer: "Asset manager",
      motion: "Direct sales + utility incentives",
    },
    {
      id: "building",
      name: "Whole building",
      maxSqft: 100_000,
      maxCost: 2_700_000,
      pricePerSqft: 26,
      mobilization: 40_000,
      typicalSqft: 60_000,
      dealsPerYear: 3,
      cycle: "4–9 months",
      signer: "Owner / investment committee",
      motion: "Direct sales + C-PACE",
    },
    {
      id: "portfolio",
      name: "Portfolio",
      maxSqft: Infinity,
      maxCost: Infinity,
      pricePerSqft: 23,
      mobilization: 60_000,
      typicalSqft: 250_000,
      dealsPerYear: 1,
      cycle: "6–12 months",
      signer: "REIT / owner IC, often with lender",
      motion: "Land & expand, ESCO, installer channel",
    },
  ],
  quoteSplit: [
    { id: "inserts", category: "materials", description: "Clearline thin-glass inserts, made to measure", share: 0.55 },
    { id: "frames", category: "materials", description: "Insert frames, seals and fixings", share: 0.06 },
    { id: "survey", category: "labor", description: "Window survey and measurement", share: 0.06 },
    { id: "install", category: "labor", description: "Install inserts (existing windows stay)", share: 0.17 },
    { id: "supervision", category: "labor", description: "Project management and site supervision", share: 0.05 },
    { id: "attic", category: "reserve", description: "Attic stock: spare inserts (about 2%)", share: 0.02 },
    { id: "contingency", category: "reserve", description: "Contingency reserve", share: 0.09 },
  ],
  strategy: {
    alternatives: [
      {
        id: "do-nothing",
        name: "Do nothing / defer",
        short: "doing nothing",
        choseWhen: "No capital this cycle, fines look small next to the project, or a sale is coming.",
        weWin: "The cost of waiting is put in numbers: recurring LL97 exposure, energy spend and comfort complaints, next to an insert project priced per window.",
        walkAway: "Penalty exposure is negligible, or the owner sells before limits tighten.",
      },
      {
        id: "full-replacement",
        name: "Full window or curtain-wall replacement",
        short: "a full window replacement",
        choseWhen: "Frames are failing, a recladding is already funded, or the owner wants new glass, including dynamic glass.",
        weWin: "Frames and sash are sound: an insert adds a second pane for a fraction of the replacement cost per ft², with no façade permit or tenant moves. Price both on the same building.",
        walkAway: "Frames are corroded or leaking, or the façade is coming off anyway.",
        vendors: [
          { name: "SageGlass (Saint-Gobain)", url: "https://www.sageglass.com/", asOf: AS_OF, note: "Electrochromic glass for new and replacement windows; vendor-reported solar heat blocking and energy savings." },
          { name: "Halio", url: "https://halio.com/", asOf: AS_OF, note: "Electrochromic glass, also sold through Viracon; vendor-reported energy and peak-demand savings." },
        ],
      },
      {
        id: "igu-swap",
        name: "High-performance glass swap",
        short: "a glass swap",
        choseWhen: "The owner wants the window itself upgraded with no second layer to open or clean, and the frames and glazing pockets can take a new unit.",
        weWin: "Inserts cost less per ft², need no glazing work at the façade and work where the pocket can't take a new unit. Compare whole-window ratings on the same frame.",
        walkAway: "The glass is being replaced anyway, or the owner won't accept a second layer.",
        vendors: [
          { name: "Vitro VacuMax", url: "https://vcn.vitroglazings.com/vacumax-vig-qa", asOf: AS_OF, note: "Vacuum insulating glass; Vitro says it can replace standard-sized units without changing the framing." },
          { name: "AGC FINEO", url: "https://www.fineoglass.eu/", asOf: AS_OF, note: "Vacuum glazing marketed for renovation; vendor-reported performance." },
        ],
      },
      {
        id: "secondary-glazing",
        name: "Other insert and secondary-window vendors",
        short: "another insert vendor",
        choseWhen: "A competitor is already specified, or the buyer shops on price per window.",
        weWin: "Win on certified whole-window ratings, NYC install crews and lead time, and a building-specific business case with a measurement plan.",
        walkAway: "A competitor is cheaper on equal certified ratings and can install on schedule.",
        vendors: [
          { name: "Alpen WinSert", url: "https://thinkalpen.com/", asOf: AS_OF, note: "Thin-glass commercial inserts; the product GSA tested (U-0.23 double-pane over single-pane glass)." },
          { name: "Indow", url: SRC.aerc, asOf: AS_OF, note: "Press-fit window inserts; Standard and Acoustic grades AERC-certified for commercial use." },
          { name: "INOVUES", url: "https://inovues.com/", asOf: AS_OF, note: "Adds an insulating pane to existing windows in place; backed by Saint-Gobain. Says it has the largest pipeline in Con Edison's façade incentive program (company claim)." },
        ],
      },
      {
        id: "film",
        name: "Window film",
        short: "window film",
        choseWhen: "The problem is mainly solar heat or glare, on a small budget.",
        weWin: "The problem is heat loss, drafts and noise. An independent review puts typical film savings at 1–4% of building energy; a second pane addresses conduction and air leakage too.",
        walkAway: "Solar gain is the only issue and the budget is minimal.",
        vendors: [
          { name: "Eastman LLumar", url: "https://www.llumar.com/", asOf: AS_OF, note: "Low-e and solar-control films; vendor-reported commercial energy savings." },
          { name: "Independent benchmark (WSU)", url: SRC.filmReview, asOf: AS_OF, note: "Typical film retrofit savings of about 1–4%; installed cost about $5–8 per ft² (Buildings.com)." },
        ],
      },
      {
        id: "hvac-first",
        name: "HVAC or electrification first",
        short: "an HVAC-only upgrade",
        choseWhen: "The compliance plan centers on heat pumps or plant upgrades.",
        weWin: "Envelope first: a lower load at the window can shrink the equipment the HVAC project needs. GSA modeled $171k less HVAC capital for a large office with inserts. Sell inserts as a partner measure in the bundle.",
        walkAway: "Equipment is already sized and bought, or glass is a small share of the load.",
      },
    ],
    buyerPositioning: {
      owner: {
        audience: "owners",
        valueProposition:
          "For the owner who funds the building, Clearline turns drafty single-pane or clear double-pane windows into a small, scoped capital item: one insert per window, priced next to window replacement and the building's penalty exposure (LL97 in New York), incentives and the owner's share of the savings. Savings stay modeled until they are measured after installation.",
        who: "owners and asset managers of older buildings with poor glass",
        need: "face emissions penalties and windows that would be costly to replace",
        angle: "an insert per window costs a fraction of replacement, needs no façade permit and keeps tenants in place, priced against the building's penalty exposure",
        versus: ["do-nothing", "full-replacement"],
        leadPillar: "no-facade",
        pillarLines: {
          performance: "A measured upgrade for the asset's comfort and sustainability story.",
          "no-facade": "Price inserts against replacement on the same building, with no façade work and tenants in place.",
          "business-case": "This building's penalty exposure, incentives and the owner's share of savings, stated as modeled.",
        },
        proofFirst: ["category-savings", "utility-incentive"],
      },
      operator: {
        audience: "operators",
        valueProposition:
          "For the team that runs the building and pays the utilities, Clearline goes after the window as the source of drafts, cold and hot perimeter zones and street noise. Inserts go in room by room around occupied spaces. Comfort and energy are baselined before installation and measured against that baseline after; until then, savings are modeled.",
        who: "building operators and facility teams",
        need: "pay the utilities, field comfort and noise complaints and carry the HVAC load at the glass",
        angle: "an insert targets drafts, noise and HVAC load at the window, goes in room by room in minutes per window, and is measured against an agreed baseline",
        versus: ["hvac-first", "film"],
        leadPillar: "performance",
        pillarLines: {
          performance: "Aims at drafts, cold and hot perimeter zones and the HVAC load at the window.",
          "no-facade": "Fitted room by room around occupied spaces, with no façade work.",
          "business-case": "A comfort and energy baseline, and how results will be measured, agreed before installation.",
        },
        proofFirst: ["category-performance", "certification"],
      },
      joint: {
        audience: "owner and operator teams",
        valueProposition:
          "When one side funds the windows and the other pays the utilities, the deal needs one business case that reads both ways. The free window assessment models the building's energy use, penalty exposure and incentives, then splits the result into owner economics (capital, asset value, penalties) and operator economics (utility spend, comfort, noise), so both sides can approve the same insert scope. Agree how savings are allocated and measured before installation.",
        who: "owner and operator teams",
        need: "split the cost and savings of a window project and need one business case both sides can approve",
        angle: "the assessment shows owner and operator economics separately on one insert scope, so both sides can approve it and agree how savings are measured",
        versus: ["do-nothing", "hvac-first"],
        leadPillar: "business-case",
        pillarLines: {
          performance: "Comfort for occupants and lower envelope-driven HVAC demand from the same upgrade.",
          "no-facade": "One scope both sides can approve, fitted around operations with no façade work.",
          "business-case": "Owner and operator economics shown separately, with savings allocation and measurement agreed up front.",
        },
        proofFirst: ["category-savings", "utility-incentive"],
      },
    },
    offerLadder: [
      {
        id: "assessment",
        name: "Free window assessment",
        buyerGets: "A window survey and model of this building: glass types by floor, energy use and LL97 exposure, inserts vs replacement, incentives, and owner and operator economics.",
        weTrack: "Assessments → proposals",
        bets: ["case", "policy"],
      },
      {
        id: "pilot",
        name: "Measured pilot floor",
        buyerGets: "One floor at a fixed price, with comfort and energy sensors before and after, and expansion terms agreed up front.",
        weTrack: "Proposals → pilots; pilot results vs the model",
        bets: ["metered"],
      },
      {
        id: "rollout",
        name: "Building or portfolio rollout",
        buyerGets: "Inserts for every qualifying window at pre-agreed pricing, fitted by trained crews, financed where it fits (C-PACE, utility incentives).",
        weTrack: "Pilots → contracts; share financed",
        bets: ["channel", "policy"],
      },
      {
        id: "case-study",
        name: "Metered case study",
        buyerGets: "Twelve months of weather-normalized utility data (MMBtu, kWh, peak kW), published with the customer's approval.",
        weTrack: "Case studies with before/after meter data",
        bets: ["metered"],
      },
    ],
    talkTrack: [
      { beat: "Name the gap", line: "Old glass is the weak spot: drafts, cold and hot zones and street noise all come through the window." },
      { beat: "Find the trigger", line: "Ask what's already driving a project: LL97, energy cost, tenant comfort or noise." },
      { beat: "Check the fit", line: "Survey glass types, sill depth, operable sash and egress windows before quoting." },
      { beat: "Scope and measure", line: "Close on a building-specific business case and an agreed measurement plan, not a generic savings promise." },
    ],
  },
  flagship: "the Midtown office pilot",
  theme: {
    light: { accent: "#0f6b63", accentInk: "#ffffff" },
    dark: { accent: "#5cc8b8", accentInk: "#0b2a26" },
  },
} satisfies Brand;
