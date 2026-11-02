import type { BetId } from "@/data/bets";
import type { AlternativeId } from "@/data/gtm-strategy";

export type CriterionGroup = "owner" | "operator" | "capital" | "sales";

export const CRITERION_GROUPS: { id: CriterionGroup; label: string; hint: string }[] = [
  { id: "owner", label: "Owner", hint: "Owns the envelope and pays for it" },
  { id: "operator", label: "Operator", hint: "Runs the building and pays the utilities" },
  { id: "capital", label: "Incentives & capital", hint: "Programs, penalties and partners that change the deal math" },
  { id: "sales", label: "Our sales", hint: "How fast we can prove and close" },
];

export type Criterion = {
  id: string;
  label: string;
  hint: string;
  weight: number;
  group: CriterionGroup;
  // Bets on the home page this criterion tests.
  bets: BetId[];
};

export const CRITERIA: Criterion[] = [
  { id: "bps", group: "owner", bets: ["policy"], label: "CO₂ penalty exposure", hint: "Fines for missing emissions limits: LL97, BERDO, DC BEPS, Denver, St. Louis…", weight: 5 },
  { id: "capex", group: "owner", bets: ["channel"], label: "Can't fund a full façade", hint: "Capex pressure favors low-cost retrofits and financing", weight: 3 },
  { id: "portfolio", group: "owner", bets: ["case"], label: "Portfolio / expand potential", hint: "One win leads to more buildings", weight: 4 },
  { id: "heritage", group: "owner", bets: [], label: "Façade preservation constraint", hint: "Landmark rules block replacement", weight: 2 },
  { id: "glazing", group: "operator", bets: ["case", "metered"], label: "Aging / single-pane glazing", hint: "Share of façade that is old, leaky glass", weight: 5 },
  { id: "frames", group: "operator", bets: ["case"], label: "Frames still serviceable", hint: "Windows can stay; an insert can be fitted", weight: 4 },
  { id: "eui", group: "operator", bets: ["metered", "policy"], label: "High energy use", hint: "High MMBtu and kWh per ft²; savings show up on the meter", weight: 3 },
  { id: "disruption", group: "operator", bets: [], label: "Cost of disrupting occupants", hint: "Higher = staying occupied matters more", weight: 4 },
  { id: "alignment", group: "operator", bets: ["metered"], label: "Owner–operator alignment", hint: "Whoever pays for the windows also gets the savings (owner-occupied = 5, multi-tenant NNN = 1)", weight: 3 },
  { id: "incentives", group: "capital", bets: ["policy"], label: "Incentives available", hint: "Utility rebates, DOE / state grants, county programs, tax credits", weight: 4 },
  { id: "channel", group: "capital", bets: ["channel"], label: "Installers & lenders in market", hint: "Trained glaziers and C-PACE / green lenders active locally", weight: 3 },
  { id: "caseData", group: "sales", bets: ["case", "metered"], label: "Utility data available", hint: "Public benchmarking or utility data to model the building and measure results", weight: 3 },
  { id: "proof", group: "sales", bets: ["metered"], label: "Proof already in segment", hint: "Existing reference projects", weight: 4 },
  { id: "cycle", group: "sales", bets: ["case"], label: "Decision speed", hint: "Higher = shorter sales cycle", weight: 3 },
];

export type BuyerSide = "owner" | "operator" | "capital" | "influencer";
export type BuyerRole = "signs" | "approves" | "blocks" | "influences";
export type PrimaryBuyer = "owner" | "operator" | "joint";

export type DecisionMaker = {
  title: string;
  side: BuyerSide;
  role: BuyerRole;
  // Links to the matching persona on the buying-committee page.
  personaId?: string;
  motive: string;
  findThem: string;
};

export type Segment = {
  id: string;
  name: string;
  firmographics: string;
  triggers: string[];
  disqualifiers: string[];
  findThem: string;
  // Who usually starts and funds the deal: the party that owns the envelope,
  // the party that runs the building and pays the utilities, or both.
  primaryBuyer: PrimaryBuyer;
  ownership: { structure: string; utilities: string; capex: string };
  // Typical share of utility savings the owner keeps; pre-fills Economics.
  typicalOwnerCapturePct: number;
  decisionMakers: DecisionMaker[];
  // How the product is positioned for this segment; composes the positioning
  // statement on the ICP page. Workshop wording to test with buyers.
  positioning: {
    // Reads after "For …".
    who: string;
    // Reads after "who …".
    need: string;
    // Reads after "Unlike <alternatives>, …".
    angle: string;
    versus: AlternativeId[];
    // Evidence-ledger case studies to cite in this segment.
    references: string[];
  };
  scores: Record<string, number>;
};

// Ownership, buyer and contact-source details are workshop assumptions to
// validate against named accounts, not researched market facts.
export const SEGMENTS: Segment[] = [
  {
    id: "nyc-office-bc",
    name: "NYC 1950s–80s Class B/C office",
    firmographics:
      "100k–1M ft² towers, single-pane or early double-pane curtain wall, emissions above LL97 2030 limits, owners refinancing or repositioning.",
    triggers: ["LL97 2030 limits tightening", "Loan maturity / refinance", "Tenant comfort complaints", "Lease-up push"],
    disqualifiers: ["Frames corroded or leaking", "Full gut renovation already funded", "Low window-to-wall ratio"],
    findThem: "NYC LL84 benchmarking data + LL97 covered-buildings list, filtered by year built and emissions intensity.",
    primaryBuyer: "owner",
    ownership: {
      structure: "Private owner, family office or fund; multi-tenant on gross / modified-gross leases; often third-party managed.",
      utilities: "Owner pays base-building HVAC; tenants pay submetered electric.",
      capex: "Owner / asset manager, often tied to refinance or lender reserves.",
    },
    typicalOwnerCapturePct: 50,
    positioning: {
      who: "owners of 1950s–80s NYC Class B/C office towers",
      need: "face LL97 penalties, cold-perimeter complaints and aging curtain wall they can't afford to replace",
      angle: "an insert in every window cuts drafts and heat loss with tenants in place and no façade work, scoped against the building's LL97 exposure, refinance timing and capital plan",
      versus: ["do-nothing", "full-replacement"],
      references: ["gsa-denver", "midtown-pilot"],
    },
    decisionMakers: [
      { title: "Principal / asset manager", side: "owner", role: "signs", personaId: "asset-manager", motive: "LL97 fines, NOI, refinance story, capex vs full façade", findThem: "ACRIS deed → LLC → sponsor; LL84 owner of record; CoStar/Reonomy true owner; REBNY member lists" },
      { title: "Property manager", side: "operator", role: "approves", personaId: "property-manager", motive: "Opex budget, tenant complaints, escalation recovery, install disruption", findThem: "LL84 reporting contact; building directory/management sign; BOMA NY and IREM NYC rosters" },
      { title: "Chief engineer", side: "operator", role: "blocks", personaId: "chief-engineer", motive: "Perimeter comfort, HVAC load, water tightness, install risk", findThem: "Local 94 engineers; LinkedIn 'chief engineer' + building address; site walk via PM" },
      { title: "LL97 / energy consultant", side: "influencer", role: "influences", personaId: "esco", motive: "Compliance pathway for client; credible measures", findThem: "LL97 filings (registered design professional); Urban Green Council; NYC Accelerator service providers" },
      { title: "Lender / C-PACE provider", side: "capital", role: "approves", personaId: "lender", motive: "SIR, collateral value, refinance risk", findThem: "Mortgage records in ACRIS; NYC PACE program capital providers" },
    ],
    scores: { glazing: 5, frames: 4, bps: 5, disruption: 4, capex: 5, cycle: 3, proof: 5, portfolio: 4, heritage: 2, alignment: 3, incentives: 4, channel: 4, caseData: 5, eui: 4 },
  },
  {
    id: "class-a-reposition",
    name: "Class A repositioning (flight to quality)",
    firmographics: "Owners spending on amenities to win tenants; ESG-reporting REITs; trophy assets with old glass.",
    triggers: ["Anchor tenant renewal", "GRESB score pressure", "Lobby / amenity capex cycle"],
    disqualifiers: ["Recently re-glazed", "Glass meets current code"],
    findThem: "REIT sustainability reports, GRESB participants, brokers' repositioning lists.",
    primaryBuyer: "owner",
    ownership: {
      structure: "REIT or institutional fund; multi-tenant gross or full-service leases; in-house or affiliated property management.",
      utilities: "Owner pays base-building; large tenants pay direct-metered electric.",
      capex: "Asset manager within annual capital plan; sustainability team holds ESG budget.",
    },
    typicalOwnerCapturePct: 50,
    positioning: {
      who: "owners repositioning Class A towers to win and keep tenants",
      need: "need the comfort, daylight and ESG scores their rents promise, without taking floors offline",
      angle: "upgraded glass improves perimeter comfort and the building's sustainability story while keeping the façade's look and tenants in place",
      versus: ["full-replacement", "film"],
      references: ["midtown-pilot"],
    },
    decisionMakers: [
      { title: "Asset manager / SVP asset management", side: "owner", role: "signs", personaId: "asset-manager", motive: "Rent premium, lease-up, valuation, GRESB score", findThem: "REIT 10-K property schedules; NAREIT/NCREIF member lists; LinkedIn title + asset name" },
      { title: "Head of sustainability / ESG", side: "owner", role: "influences", personaId: "sustainability", motive: "Scope 1–2 targets, GRESB, green-lease clauses", findThem: "REIT sustainability reports; GRESB and ULI Greenprint participants" },
      { title: "General manager / property manager", side: "operator", role: "approves", personaId: "property-manager", motive: "Tenant experience, work-hour disruption, opex", findThem: "Building website; BOMA chapter rosters; LL84/benchmarking contact" },
      { title: "Anchor tenant real-estate / workplace lead", side: "operator", role: "influences", personaId: "tenant-rep", motive: "Comfort, daylight, own net-zero commitments", findThem: "Lease comps (CoStar); tenant sustainability reports; tenant-rep brokers" },
      { title: "Façade consultant", side: "influencer", role: "blocks", personaId: "facade-consultant", motive: "Liability, spec fit, test data", findThem: "Building permit filings (architect of record); façade-consultant firms on owner's prior projects" },
    ],
    scores: { glazing: 3, frames: 3, bps: 4, disruption: 5, capex: 2, cycle: 3, proof: 4, portfolio: 3, heritage: 3, alignment: 2, incentives: 3, channel: 4, caseData: 4, eui: 3 },
  },
  {
    id: "hospitals",
    name: "Hospitals & healthcare campuses",
    firmographics: "24/7 occupied, strict infection control, comfort complaints near perimeter rooms, large aging campuses.",
    triggers: ["Patient-experience scores", "Decarbonization pledges (e.g. Health Sector Climate Pledge)", "Wing renovation"],
    disqualifiers: ["New-build wings", "No capital-planning window"],
    findThem: "Hospital capital plans, facility-director associations (ASHE), health-system sustainability leads.",
    primaryBuyer: "joint",
    ownership: {
      structure: "Health system owns and operates (owner-occupied); some medical office buildings sale-leaseback to healthcare REITs.",
      utilities: "Health system pays all utilities.",
      capex: "System capital committee; facilities proposes, CFO approves; bonds or philanthropy for large projects.",
    },
    typicalOwnerCapturePct: 100,
    positioning: {
      who: "health systems running 24/7 campuses",
      need: "need perimeter comfort and lower energy use in rooms that can't go offline",
      angle: "inserts go in room by room in minutes under an infection-control plan, and a lower load at the window can trim the HVAC work",
      versus: ["full-replacement", "hvac-first"],
      references: ["brooklyn-hospital"],
    },
    decisionMakers: [
      { title: "VP facilities / plant operations", side: "operator", role: "approves", personaId: "chief-engineer", motive: "Uptime, infection control, comfort complaints, energy budget", findThem: "ASHE membership; AHA Guide; LinkedIn 'VP facilities' + system name" },
      { title: "CFO / capital committee", side: "owner", role: "signs", personaId: "asset-manager", motive: "Capital rationing, payback, bond covenants", findThem: "Bond official statements (EMMA); IRS 990 officers; annual reports" },
      { title: "Sustainability officer", side: "owner", role: "influences", personaId: "sustainability", motive: "Health Sector Climate Pledge, Scope 1–2 reporting", findThem: "HHS Climate Pledge signatories; Practice Greenhealth members" },
      { title: "Infection-control lead", side: "operator", role: "blocks", motive: "ICRA compliance during install", findThem: "Via facilities director; APIC chapter" },
      { title: "ESCO partner", side: "capital", role: "influences", personaId: "esco", motive: "Bundle envelope with HVAC in performance contract", findThem: "NAESCO members active in healthcare; existing system energy contracts" },
    ],
    scores: { glazing: 4, frames: 3, bps: 4, disruption: 5, capex: 4, cycle: 1, proof: 3, portfolio: 4, heritage: 2, alignment: 5, incentives: 3, channel: 3, caseData: 3, eui: 5 },
  },
  {
    id: "higher-ed",
    name: "Higher-ed campuses",
    firmographics: "Universities with carbon-neutral pledges, deferred maintenance backlogs, many mid-century buildings.",
    triggers: ["Climate action plan deadlines", "Deferred-maintenance bonds", "Summer work windows"],
    disqualifiers: ["Buildings scheduled for demolition"],
    findThem: "AASHE STARS reports, campus climate action plans, facilities RFPs.",
    primaryBuyer: "joint",
    ownership: {
      structure: "University owns and operates; residence halls sometimes P3-operated.",
      utilities: "University pays (central plant); P3 housing pays its own.",
      capex: "Facilities / capital planning with board approval; green revolving funds for paybacks.",
    },
    typicalOwnerCapturePct: 100,
    positioning: {
      who: "universities with climate-action deadlines and deferred-maintenance backlogs",
      need: "need envelope upgrades that fit summer work windows and revolving-fund paybacks",
      angle: "insert work fits short campus work windows and pairs with central-plant and HVAC projects instead of competing with them",
      versus: ["full-replacement", "hvac-first"],
      references: [],
    },
    decisionMakers: [
      { title: "AVP facilities / capital planning", side: "operator", role: "approves", personaId: "chief-engineer", motive: "Deferred maintenance backlog, summer work windows, comfort", findThem: "APPA membership; campus facilities org charts; capital plan documents" },
      { title: "CFO / VP finance & board", side: "owner", role: "signs", personaId: "asset-manager", motive: "Bond capacity, payback, revolving-fund rules", findThem: "Bond official statements (EMMA); board minutes; IRS 990" },
      { title: "Director of sustainability", side: "owner", role: "influences", personaId: "sustainability", motive: "Climate action plan dates, STARS score", findThem: "AASHE STARS reports; Second Nature signatories" },
      { title: "Procurement", side: "operator", role: "blocks", motive: "Bid rules, qualified-vendor lists", findThem: "Campus procurement portals; cooperative contracts (E&I, Sourcewell)" },
    ],
    scores: { glazing: 4, frames: 3, bps: 3, disruption: 4, capex: 4, cycle: 2, proof: 1, portfolio: 5, heritage: 4, alignment: 5, incentives: 4, channel: 3, caseData: 4, eui: 4 },
  },
  {
    id: "athletic-campus",
    name: "NCAA Division I / II campuses",
    firmographics: "Universities with D1 or D2 athletics: arenas, field houses, rec centers and training facilities with large glass areas, funded through donor campaigns and athletics capital plans.",
    triggers: ["Athletics capital campaign or naming gift", "Arena / rec-center renovation", "Conference realignment facility upgrades", "Recruiting-driven facility refresh"],
    disqualifiers: ["Venue scheduled for replacement", "Single-season shutdown not possible"],
    findThem: "NCAA directory by division, conference facility master plans, athletics capital campaign announcements, NACDA and CoSIDA rosters.",
    primaryBuyer: "joint",
    ownership: {
      structure: "University owns; athletics department runs venues, sometimes with a venue-management firm.",
      utilities: "University central plant or venue operator pays.",
      capex: "Athletics capital plan funded by donors, naming gifts and conference revenue; board approves.",
    },
    typicalOwnerCapturePct: 100,
    positioning: {
      who: "NCAA Division I and II athletics departments",
      need: "want visible, donor-ready upgrades to glass-heavy arenas and training facilities between seasons",
      angle: "a glass upgrade improves comfort near the glass while keeping the venue's look, can be scheduled between seasons, and gives donors a visible sustainability project",
      versus: ["full-replacement", "film"],
      references: [],
    },
    decisionMakers: [
      { title: "Deputy AD, facilities & capital projects", side: "operator", role: "approves", personaId: "chief-engineer", motive: "Event-day comfort, glare, uptime between seasons", findThem: "Athletics staff directories; NACDA and NACMA rosters; LinkedIn 'deputy athletic director facilities'" },
      { title: "Athletic director", side: "owner", role: "influences", motive: "Recruiting, fan experience, donor showcase", findThem: "NCAA directory; conference websites" },
      { title: "VP advancement / major gifts", side: "capital", role: "influences", motive: "Naming opportunities, campaign milestones", findThem: "Capital campaign pages; CASE (advancement) member lists" },
      { title: "CFO / VP finance & board", side: "owner", role: "signs", personaId: "asset-manager", motive: "Bond capacity, payback, campaign cash timing", findThem: "Bond official statements (EMMA); board minutes; IRS 990" },
      { title: "Director of sustainability", side: "owner", role: "influences", personaId: "sustainability", motive: "Climate action plan, visible green projects", findThem: "AASHE STARS reports; Second Nature signatories" },
    ],
    scores: { glazing: 4, frames: 3, bps: 3, disruption: 4, capex: 3, cycle: 3, proof: 1, portfolio: 4, heritage: 2, alignment: 5, incentives: 4, channel: 3, caseData: 3, eui: 4 },
  },
  {
    id: "liberal-arts",
    name: "Top-tier liberal arts colleges",
    firmographics: "Highly ranked residential colleges with large endowments, historic campuses, carbon-neutral pledges and long-range restoration programs.",
    triggers: ["Campus master plan / restoration program", "Carbon-neutral target date", "Endowment-funded capital campaign", "Summer renovation windows"],
    disqualifiers: ["Building slated for demolition", "Wood sash beyond repair"],
    findThem: "National liberal arts rankings, Annapolis Group and Oberlin Group members, AASHE STARS reports, campus master plans.",
    primaryBuyer: "owner",
    ownership: {
      structure: "College owns and operates every building.",
      utilities: "College pays (central plant).",
      capex: "Facilities capital plan and restoration budget approved by trustees' buildings & grounds committee; endowment and gifts fund it.",
    },
    typicalOwnerCapturePct: 100,
    positioning: {
      who: "endowed liberal arts colleges with historic campuses",
      need: "must meet carbon-neutral dates without losing historic windows and sightlines",
      angle: "a room-side insert leaves the historic sash and façade untouched, keeping the character that replacement would change",
      versus: ["secondary-glazing", "full-replacement"],
      references: [],
    },
    decisionMakers: [
      { title: "VP finance & administration", side: "owner", role: "signs", personaId: "asset-manager", motive: "Endowment draw, deferred maintenance, total cost of ownership", findThem: "College leadership pages; IRS 990; NACUBO members" },
      { title: "Director of facilities", side: "operator", role: "approves", personaId: "chief-engineer", motive: "Historic windows, comfort complaints, summer schedule", findThem: "APPA membership; campus facilities pages" },
      { title: "Trustees' buildings & grounds committee", side: "owner", role: "approves", motive: "Stewardship of historic campus, master-plan fit", findThem: "Board of trustees pages; annual reports" },
      { title: "Director of sustainability", side: "owner", role: "influences", personaId: "sustainability", motive: "Carbon-neutral date, STARS rating", findThem: "AASHE STARS reports; Second Nature signatories" },
      { title: "Preservation architect", side: "influencer", role: "blocks", personaId: "facade-consultant", motive: "Sightlines, historic fabric", findThem: "Campus master-plan consultants; APT membership" },
    ],
    scores: { glazing: 5, frames: 4, bps: 2, disruption: 4, capex: 3, cycle: 3, proof: 1, portfolio: 4, heritage: 5, alignment: 5, incentives: 3, channel: 2, caseData: 3, eui: 3 },
  },
  {
    id: "historic",
    name: "Historic / landmarked buildings",
    firmographics: "Buildings where landmark rules make façade replacement hard; thin glass keeps original sightlines.",
    triggers: ["Landmark approval for envelope work", "Adaptive reuse / office-to-resi conversion"],
    disqualifiers: ["Wood frames beyond repair", "Window shapes or sills that can't take an insert"],
    findThem: "Landmarks commission filings, preservation architects, conversion developers.",
    primaryBuyer: "owner",
    ownership: {
      structure: "Private owner or conversion developer; nonprofits/institutions for civic landmarks.",
      utilities: "Varies: developer pays during conversion; residential tenants pay after.",
      capex: "Developer budget, often with historic tax credits that require approved scope.",
    },
    typicalOwnerCapturePct: 25,
    positioning: {
      who: "owners and developers of landmarked buildings",
      need: "need better-performing windows that landmark reviewers will approve",
      angle: "an interior insert preserves sightlines and historic fabric, which can make approval simpler than replacement",
      versus: ["secondary-glazing", "full-replacement"],
      references: [],
    },
    decisionMakers: [
      { title: "Developer / owner", side: "owner", role: "signs", personaId: "asset-manager", motive: "Approval speed, historic tax credits, conversion budget", findThem: "Landmarks commission permit filings; conversion pipeline press; ACRIS/county deeds" },
      { title: "Preservation architect", side: "influencer", role: "blocks", personaId: "facade-consultant", motive: "Sightlines, landmark approval, spec risk", findThem: "Landmarks applications (architect of record); APT membership" },
      { title: "SHPO / landmarks reviewer", side: "influencer", role: "approves", motive: "Preserve original fabric", findThem: "State Historic Preservation Office; local landmarks commission staff" },
      { title: "Tax-credit syndicator / lender", side: "capital", role: "approves", personaId: "lender", motive: "Credit eligibility, Part 2 approval", findThem: "NPS Part 2 applications; HTC Coalition members" },
    ],
    scores: { glazing: 5, frames: 4, bps: 3, disruption: 3, capex: 3, cycle: 2, proof: 2, portfolio: 2, heritage: 5, alignment: 3, incentives: 4, channel: 2, caseData: 2, eui: 3 },
  },
  {
    id: "public",
    name: "Federal / state / municipal buildings",
    firmographics: "Large public portfolios under federal and state building-performance mandates.",
    triggers: ["Agency decarbonization mandates", "Technology-evaluation programs (e.g. GSA Green Proving Ground)"],
    disqualifiers: ["Procurement rules lock out unproven vendors"],
    findThem: "GSA / state facilities agencies, technology-evaluation program calls, ESPC contracts.",
    primaryBuyer: "operator",
    ownership: {
      structure: "Agency owns and occupies; some leased space where landlord owns the envelope.",
      utilities: "Agency pays (owned); landlord or agency via lease (leased).",
      capex: "Appropriations or ESPC/UESC third-party financing; long budget cycles.",
    },
    typicalOwnerCapturePct: 100,
    positioning: {
      who: "federal, state and municipal facility managers",
      need: "must meet building-performance mandates with technologies they can procure and verify",
      angle: "a third-party-evaluated envelope measure can be bundled into ESPC or UESC contracts alongside the HVAC work",
      versus: ["do-nothing", "hvac-first"],
      references: [],
    },
    decisionMakers: [
      { title: "Agency facilities / energy manager", side: "operator", role: "approves", personaId: "chief-engineer", motive: "Mandate compliance, deferred maintenance, tested tech", findThem: "FEMP contacts; state energy offices; agency sustainability plans" },
      { title: "Contracting officer", side: "owner", role: "signs", motive: "Procurement compliance, vehicle eligibility", findThem: "SAM.gov notices; GSA schedules; state procurement portals" },
      { title: "ESCO (ESPC / UESC)", side: "capital", role: "influences", personaId: "esco", motive: "Bankable savings in a performance contract", findThem: "DOE IDIQ ESCO list; NAESCO members; utility UESC programs" },
      { title: "Technology-evaluation program lead", side: "influencer", role: "influences", motive: "Field-test new building tech", findThem: "GSA Green Proving Ground calls; DOE/NREL programs" },
    ],
    scores: { glazing: 4, frames: 3, bps: 3, disruption: 3, capex: 3, cycle: 1, proof: 1, portfolio: 5, heritage: 4, alignment: 4, incentives: 3, channel: 3, caseData: 3, eui: 3 },
  },
  {
    id: "hotels",
    name: "Urban hotels",
    firmographics: "Older city hotels where rooms off the market cost revenue; noise and comfort drive reviews.",
    triggers: ["PIP (brand-required renovation)", "Guest noise complaints", "BPS exposure"],
    disqualifiers: ["PTAC-through-window units needing new openings"],
    findThem: "Brand PIP schedules, hotel asset managers, hospitality capex lenders.",
    primaryBuyer: "joint",
    ownership: {
      structure: "Owner (REIT, fund, family) + third-party management company + brand franchise; owner and operator are usually different firms.",
      utilities: "Owner pays through hotel P&L; operator manages it and is judged on GOP.",
      capex: "Owner funds PIP and FF&E reserve; asset manager approves; brand sets standards.",
    },
    typicalOwnerCapturePct: 100,
    positioning: {
      who: "owners and operators of older urban hotels",
      need: "lose revenue for every room out of service and hear about noise and comfort in guest reviews",
      angle: "inserts go in floor by floor, keeping most rooms sellable, and address comfort and street noise at the window",
      versus: ["full-replacement", "do-nothing"],
      references: [],
    },
    decisionMakers: [
      { title: "Owner's asset manager", side: "owner", role: "signs", personaId: "asset-manager", motive: "RevPAR, PIP cost, rooms out of service, exit value", findThem: "Lodging REIT 10-Ks; HAMA members; county deeds" },
      { title: "Management company GM / director of engineering", side: "operator", role: "approves", personaId: "property-manager", motive: "GOP, guest noise and comfort scores, install schedule", findThem: "Management co. portfolio lists (e.g. STR, CoStar); LinkedIn 'director of engineering' + hotel" },
      { title: "Brand design & construction", side: "influencer", role: "blocks", motive: "Brand standards, approved products", findThem: "Brand PIP documents; brand D&C team contacts" },
      { title: "Hospitality lender", side: "capital", role: "approves", personaId: "lender", motive: "Debt yield, PIP completion", findThem: "CMBS loan data (Trepp); C-PACE hotel deals" },
    ],
    scores: { glazing: 3, frames: 3, bps: 4, disruption: 5, capex: 3, cycle: 3, proof: 1, portfolio: 3, heritage: 2, alignment: 4, incentives: 3, channel: 4, caseData: 3, eui: 4 },
  },
  {
    id: "premium-venues",
    name: "Premium venues: art museums, performing arts, event spaces, luxury retail & dining",
    firmographics:
      "Art museums and galleries, performing-arts halls, gala and event venues, flagship luxury retail, high-end restaurants, private clubs and premium fitness serving wealthy patrons. Glass is part of the experience: views, daylight, display windows, and art that must be protected from UV and humidity swings.",
    triggers: ["Gallery or wing renovation / reinstallation", "Capital campaign or naming gift", "Flagship store refit or lease renewal", "Off-season or dark-period work window", "Conservation report flags UV, condensation or drafts at windows"],
    disqualifiers: ["Tenant lease ends within 3 years", "Landlord controls the façade and won't co-fund", "Glazing spec (laminated, UV, security) the unit can't meet"],
    findThem:
      "AAM and AAMD member lists, Museum Council of NYC and Cultural Institutions Group, performing-arts venue lists, Michelin guide, luxury corridors (Madison Ave and SoHo BIDs, Fifth Avenue Association), event-venue directories, private-club rosters.",
    primaryBuyer: "joint",
    ownership: {
      structure: "Museums and halls usually own their building or occupy a city-owned one (Cultural Institutions Group); restaurants, retail and gyms lease from a landlord who owns the façade.",
      utilities: "Institutions pay all utilities; tenants pay their own space on submeters.",
      capex: "Museums: board capital campaigns plus city capital grants. Retail and dining: brand store-development budget or landlord improvement allowance.",
    },
    typicalOwnerCapturePct: 50,
    positioning: {
      who: "museums, performing-arts venues and luxury flagships",
      need: "need clear, comfortable glass that protects collections and displays without a visible change",
      angle: "upgraded glass keeps views, daylight and display clarity while warmer interior glass can reduce condensation risk, scoped to the conservator's UV and light limits",
      versus: ["film", "full-replacement"],
      references: [],
    },
    decisionMakers: [
      { title: "COO / deputy director, operations (museum or hall)", side: "owner", role: "signs", personaId: "asset-manager", motive: "Protect the collection, visitor comfort, campaign-funded projects", findThem: "AAM / AAMD rosters; museum leadership pages; IRS 990" },
      { title: "Director of facilities", side: "operator", role: "approves", personaId: "chief-engineer", motive: "Stable humidity, no condensation, glare on art, uptime between exhibitions", findThem: "AAM facilities network; Museum Council of NYC; LinkedIn" },
      { title: "Chief conservator", side: "influencer", role: "blocks", motive: "UV and visible-light transmission, no off-gassing near art", findThem: "American Institute for Conservation directory; museum staff pages" },
      { title: "Head of store development / real estate (luxury brand)", side: "operator", role: "signs", personaId: "tenant-rep", motive: "Flagship experience, display clarity, fit-out timing", findThem: "Brand corporate real-estate teams; ICSC; Madison Ave and SoHo BIDs" },
      { title: "Restaurant group director of operations", side: "operator", role: "approves", personaId: "property-manager", motive: "Comfort at window tables, street noise, energy bills", findThem: "Michelin guide; restaurant group websites; NYC Hospitality Alliance" },
      { title: "City cultural capital program", side: "capital", role: "approves", motive: "City capital grants for city-owned cultural buildings", findThem: "NYC Department of Cultural Affairs capital unit" },
    ],
    scores: { glazing: 3, frames: 4, bps: 3, disruption: 5, capex: 3, cycle: 3, proof: 1, portfolio: 3, heritage: 4, alignment: 3, incentives: 3, channel: 3, caseData: 3, eui: 4 },
  },
  {
    id: "multifamily",
    name: "Multifamily / co-ops",
    firmographics: "Pre-war and postwar residential, often under LL97, windows sometimes owned per unit.",
    triggers: ["LL97 fines on co-op budgets", "Board capital plans"],
    disqualifiers: ["Split ownership of windows", "Board-vote cycles of 12+ months"],
    findThem: "Property managers with large co-op books, LL97 consultants.",
    primaryBuyer: "operator",
    ownership: {
      structure: "Co-op/condo board (shareholders own) or rental owner; managing agent runs operations.",
      utilities: "Building pays heat (central boiler); residents pay unit electric.",
      capex: "Board votes assessments or reserve use; rentals: owner capex.",
    },
    typicalOwnerCapturePct: 75,
    positioning: {
      who: "co-op boards and multifamily owners",
      need: "face LL97 fines that land on the maintenance budget and heat complaints from residents",
      angle: "a building-wide glass upgrade can be scheduled unit by unit and modeled against the board's fine exposure and reserve plan",
      versus: ["do-nothing", "secondary-glazing"],
      references: ["uws-coop"],
    },
    decisionMakers: [
      { title: "Managing agent / property manager", side: "operator", role: "influences", personaId: "property-manager", motive: "Fines on the budget, resident complaints, board workload", findThem: "LL84 reporting contact; DOB/HPD registration (managing agent); REBNY/ CNYC rosters" },
      { title: "Board president / treasurer", side: "owner", role: "signs", personaId: "asset-manager", motive: "Avoid assessments and LL97 fines, maintenance stability", findThem: "Via managing agent; HPD registration; CNYC/FNYHC member events" },
      { title: "Superintendent", side: "operator", role: "blocks", personaId: "chief-engineer", motive: "Install disruption, heat complaints", findThem: "Via managing agent on site visit" },
      { title: "LL97 consultant / engineer", side: "influencer", role: "influences", personaId: "esco", motive: "Compliance plan for board", findThem: "LL97 filings; NYC Accelerator providers" },
    ],
    scores: { glazing: 4, frames: 2, bps: 5, disruption: 4, capex: 4, cycle: 1, proof: 1, portfolio: 2, heritage: 3, alignment: 3, incentives: 4, channel: 3, caseData: 4, eui: 3 },
  },
  {
    id: "k12",
    name: "K-12 schools",
    firmographics: "Districts with old single-pane classrooms and bond-funded upgrades.",
    triggers: ["Bond referendum", "Federal/state school-facility grants"],
    disqualifiers: ["Lowest-bid procurement only"],
    findThem: "District bond filings, school-facility grant awardees.",
    primaryBuyer: "operator",
    ownership: {
      structure: "School district owns and operates.",
      utilities: "District pays all utilities.",
      capex: "Voter-approved bonds and state/federal grants; board approves contracts.",
    },
    typicalOwnerCapturePct: 100,
    positioning: {
      who: "school districts",
      need: "have single-pane classrooms, bond money with deadlines and summer-only work windows",
      angle: "inserts fit summer schedules and stretch bond dollars across more classrooms where frames are sound",
      versus: ["full-replacement", "igu-swap"],
      references: [],
    },
    decisionMakers: [
      { title: "Director of facilities / operations", side: "operator", role: "approves", personaId: "chief-engineer", motive: "Classroom comfort, maintenance backlog, summer schedule", findThem: "District websites; state school-facility associations (e.g. CASH, NCEF); LinkedIn" },
      { title: "Superintendent / CFO / school board", side: "owner", role: "signs", personaId: "asset-manager", motive: "Bond promises, budget, community optics", findThem: "Bond filings (EMMA); board agendas and minutes" },
      { title: "District architect", side: "influencer", role: "blocks", personaId: "facade-consultant", motive: "Spec and bid language", findThem: "Bond project lists; state architect approvals" },
      { title: "Procurement / purchasing", side: "operator", role: "blocks", motive: "Lowest-bid and cooperative-contract rules", findThem: "District bid portals; Sourcewell/OMNIA cooperative contracts" },
    ],
    scores: { glazing: 4, frames: 3, bps: 2, disruption: 3, capex: 5, cycle: 1, proof: 1, portfolio: 4, heritage: 2, alignment: 5, incentives: 4, channel: 2, caseData: 2, eui: 2 },
  },
];
