import type { BuyerSide } from "@/data/segments";

export type Persona = {
  id: string;
  role: string;
  // Owner-side personas weigh asset value and capex; operator-side personas
  // weigh opex, comfort and uptime.
  side: BuyerSide;
  title: string;
  cares: string[];
  objections: string[];
  proof: string;
  message: string;
};

export const PERSONAS: Persona[] = [
  {
    id: "asset-manager",
    side: "owner",
    role: "Economic buyer",
    title: "Owner / asset manager",
    cares: ["NOI and asset value", "Avoiding LL97-style fines", "Capex timing vs loan maturity"],
    objections: ["Savings are only modeled", "Who pays if it underperforms?", "Tenants get the energy savings, not me"],
    proof: "Building-specific window assessment, capex-avoided number, lender-friendly payback, a reference owner who will take the call.",
    message:
      "If your building remains above its applicable limit after available compliance options, the exposure can recur. We can compare an insert scope with full replacement and show which costs and savings the owner actually captures.",
  },
  {
    id: "property-manager",
    side: "operator",
    role: "Operating budget holder",
    title: "Property manager / building operator",
    cares: ["Opex budget and CAM / escalation recovery", "Tenant complaints and retention", "Uptime and install disruption"],
    objections: ["Owner gets the asset value, I get the disruption", "Savings land in tenants' bills, not my budget", "Who handles tenant access and scheduling?"],
    proof: "Floor-by-floor install schedule with no lost tenant hours, comfort before/after data, opex savings split showing what the operator keeps.",
    message:
      "You handle the cold-window complaints and the energy budget. We install floor by floor without moving tenants out, and show which savings stay in your budget.",
  },
  {
    id: "chief-engineer",
    side: "operator",
    role: "Technical gatekeeper",
    title: "Director of engineering / chief engineer",
    cares: ["Perimeter comfort complaints", "HVAC load and peak demand", "Water and air tightness"],
    objections: ["Condensation between the panes", "Can we still open and clean the windows?", "Who installs and warrants it?"],
    proof: "Whole-window U-factor, SHGC, VT and air-leakage ratings (AERC), a condensation detail, and a site visit to a live install.",
    message:
      "Rooms next to old glass run cold in winter. In our pilot buildings, interior glass measured 9–15°F warmer after install. We can glaze one floor and put sensors on it.",
  },
  {
    id: "sustainability",
    side: "owner",
    role: "Champion",
    title: "Sustainability / ESG lead",
    cares: ["Scope 1–2 cuts", "GRESB / CDP scores", "Embodied carbon"],
    objections: ["Need verified, reportable savings", "Is this better per dollar than heat pumps?"],
    proof: "IPMVP-style M&V plan, embodied-carbon comparison vs full replacement, carbon cost per ton avoided.",
    message:
      "Keeping the existing windows avoids most of the materials of a full replacement. We will compare embodied impacts and report operational reductions only within the building and inventory boundary your team uses.",
  },
  {
    id: "facade-consultant",
    side: "influencer",
    role: "Influencer / spec-writer",
    title: "Façade consultant / architect",
    cares: ["Liability", "Proven performance data", "Code compliance and sightlines"],
    objections: ["Looks of a second layer", "No long-term field history", "Egress and fire code"],
    proof: "Third-party test reports, accelerated-aging data, spec sheets, a CEU/lunch-and-learn.",
    message:
      "Inserts leave the façade untouched, which can simplify landmark and permit review. Here are the certified ratings for each configuration, a code-review checklist and draft spec language.",
  },
  {
    id: "glazier",
    side: "influencer",
    role: "Channel / delivery",
    title: "Glazing contractor / GC",
    cares: ["Margin per job", "Crew productivity", "Callbacks"],
    objections: ["New install method to learn", "Lead times", "Who owns the warranty?"],
    proof: "Install playbook, training and certification, lead-time guarantee, partner margin structure.",
    message:
      "Many owners skip window work because full replacement costs too much. Inserts turn some of them into jobs. Our trained installers get our leads.",
  },
  {
    id: "esco",
    side: "capital",
    role: "Channel / financing",
    title: "ESCO / energy-as-a-service provider",
    cares: ["Bankable, guaranteed savings", "Bundled measures", "Contract length"],
    objections: ["Can't guarantee modeled savings", "Envelope measures pay back slower than lighting/HVAC"],
    proof: "Measured savings data they can underwrite, M&V protocol, bundle economics with HVAC downsizing.",
    message:
      "Adding glass to an HVAC project can shrink the chillers and boilers it needs, which shortens payback on the whole package.",
  },
  {
    id: "lender",
    side: "capital",
    role: "Financing gate",
    title: "Lender / C-PACE provider",
    cares: ["Savings-to-investment ratio", "Collateral value", "Default risk"],
    objections: ["Unproven savings", "Unfamiliar technology"],
    proof: "Measured results, third-party engineering review, standard eligibility under state C-PACE programs.",
    message:
      "An insert retrofit may fit an assessment-based financing structure where the property and measure qualify. Here are the modeled owner benefits and the third-party review needed for underwriting.",
  },
  {
    id: "tenant-rep",
    side: "operator",
    role: "Demand-side influencer",
    title: "Tenant rep / leasing broker",
    cares: ["Space that leases faster", "Tenant ESG requirements", "Comfort and daylight"],
    objections: ["Tenants don't ask about windows"],
    proof: "Before/after comfort data, daylight numbers, a case where leasing improved.",
    message:
      "Tenants with net-zero goals screen out inefficient buildings. Upgraded glass gives your listing something the building next door lacks.",
  },
];
