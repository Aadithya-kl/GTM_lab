import { BRAND } from "../brand/index.ts";

export type QuoteCategory = "materials" | "labor" | "equipment" | "general" | "reserve";

export const CATEGORIES: { id: QuoteCategory; label: string; hint: string }[] = [
  { id: "materials", label: "Materials", hint: "Glass units and install consumables" },
  { id: "labor", label: "Labor", hint: "Removal, installation and supervision" },
  { id: "equipment", label: "Equipment & site conditions", hint: "Rentals, inspections and extra labor this site needs" },
  { id: "general", label: "General conditions", hint: "Mobilization, site setup, protection" },
  { id: "reserve", label: "Reserve", hint: "Spare units and contingency held for the job" },
];

export type QuoteLine = {
  id: string;
  category: QuoteCategory;
  // Quantity follows the economics glass area.
  perGlassSqft: boolean;
  description: string;
  qty: number;
  unit: string;
  listPrice: number;
  discountPct: number;
};

// Sales tax on construction depends on the job: a capital improvement is
// exempt with Form ST-124; repair or maintenance is taxed on the full charge.
export type TaxMode = "full" | "materials" | "exempt";

export const TAX_MODES: { id: TaxMode; label: string; note: string }[] = [
  { id: "full", label: "Taxable: repair or maintenance", note: "Tax on the full charge" },
  { id: "materials", label: "Tax on materials only", note: "Separately stated materials" },
  { id: "exempt", label: "Capital improvement (exempt)", note: "Customer gives Form ST-124" },
];

// NYC combined rate: 4% New York State + 4.5% New York City + 0.375% MCTD.
export const NYC_SALES_TAX_PCT = 8.875;

export type QuoteFee = {
  id: string;
  description: string;
  // "fixed" is dollars; "pct" is a percent of the contract value.
  mode: "fixed" | "pct";
  value: number;
  on: boolean;
};

// Pass-through fees: not discounted, not taxed. Amounts are estimates to
// confirm per job (DOB fees scale with job cost; bonds with the contract).
export const DEFAULT_FEES: QuoteFee[] = [
  { id: "dob", description: "NYC DOB alteration permit and filing fees (estimate)", mode: "pct", value: 0.4, on: true },
  { id: "street", description: "Sidewalk shed, hoist and street-use permits (estimate)", mode: "fixed", value: 2_500, on: true },
  { id: "bond", description: "Payment and performance bond", mode: "pct", value: 1.5, on: false },
  { id: "lpc", description: "Landmarks (LPC) permit expediting", mode: "fixed", value: 0, on: false },
];

export type Quote = {
  number: string;
  issuedOn: string;
  validDays: number;
  preparedFor: string;
  notes: string;
  lines: QuoteLine[];
  taxMode: TaxMode;
  taxRatePct: number;
  fees: QuoteFee[];
};

// Discounts above this need sign-off before the quote goes out.
export const APPROVAL_DISCOUNT_PCT = 15;

// How the installed $/ft² splits into line items, from the brand's price book.
// The shares sum to 1 so the default quote matches the economics contract value.
export const PRICE_SPLIT: { id: string; category: QuoteCategory; description: string; share: number }[] = BRAND.quoteSplit;

export type AddOnGroup = "Equipment rental" | "Inspections and testing" | "Extra labor and conditions";

export type AddOn = { id: string; group: AddOnGroup; description: string; unit: string; qty: number; listPrice: number; when: string };

// Optional site-specific items, priced on top of the base $/ft². Placeholder
// NYC rates to confirm with vendors per job.
export const ADD_ONS: AddOn[] = [
  { id: "crane", group: "Equipment rental", description: "Mobile crane with operator", unit: "day", qty: 2, listPrice: 9_500, when: "Large units or no hoist access" },
  { id: "lift", group: "Equipment rental", description: "Boom or scissor lift rental", unit: "week", qty: 4, listPrice: 2_800, when: "Low-rise or atrium glazing" },
  { id: "swingstage", group: "Equipment rental", description: "Swing stage / suspended scaffold rental", unit: "month", qty: 2, listPrice: 14_000, when: "Exterior access on towers" },
  { id: "hoist", group: "Equipment rental", description: "Mast climber or material hoist rental", unit: "month", qty: 2, listPrice: 18_000, when: "Moving units to upper floors" },
  { id: "shed", group: "Equipment rental", description: "Sidewalk shed rental", unit: "month", qty: 3, listPrice: 6_500, when: "Work above a public sidewalk" },
  { id: "special", group: "Inspections and testing", description: "DOB special inspections", unit: "lot", qty: 1, listPrice: 7_500, when: "Required by the alteration permit" },
  { id: "fisp", group: "Inspections and testing", description: "Facade inspector (QEWI) pre- and post-work inspection", unit: "lot", qty: 1, listPrice: 6_000, when: "Building in an LL11 cycle or SWARMP/UNSAFE" },
  { id: "fieldtest", group: "Inspections and testing", description: "Field water and air infiltration testing", unit: "test", qty: 3, listPrice: 2_200, when: "Spec or warranty requires it" },
  { id: "abatement", group: "Inspections and testing", description: "Asbestos and lead survey of existing glazing putty", unit: "lot", qty: 1, listPrice: 4_500, when: "Pre-1985 glazing compounds" },
  { id: "afterhours", group: "Extra labor and conditions", description: "After-hours and weekend labor premium", unit: "hour", qty: 200, listPrice: 95, when: "Occupied building, tenant restrictions" },
  { id: "protection", group: "Extra labor and conditions", description: "Interior protection and tenant coordination", unit: "floor", qty: 10, listPrice: 1_800, when: "Furnished or occupied floors" },
  { id: "winter", group: "Extra labor and conditions", description: "Winter conditions: heated enclosures", unit: "week", qty: 4, listPrice: 3_200, when: "Install between December and March" },
];

const addOnLineId = (id: string) => `addon-${id}`;

export function hasAddOn(q: Quote, id: string) {
  return q.lines.some((l) => l.id === addOnLineId(id));
}

// Adds the catalog item as an editable line, or removes it if already there.
export function toggleAddOn(q: Quote, id: string): Quote {
  if (hasAddOn(q, id)) return { ...q, lines: q.lines.filter((l) => l.id !== addOnLineId(id)) };
  const a = ADD_ONS.find((x) => x.id === id);
  if (!a) return q;
  return {
    ...q,
    lines: [...q.lines, { id: addOnLineId(id), category: "equipment", perGlassSqft: false, description: a.description, qty: a.qty, unit: a.unit, listPrice: a.listPrice, discountPct: 0 }],
  };
}

const round2 = (x: number) => Math.round(x * 100) / 100;

export function newLineId() {
  return Math.random().toString(36).slice(2, 10);
}

export function defaultQuote(input: { glassSqft: number; pricePerSqft: number; mobilization: number; preparedFor: string; today: Date }): Quote {
  const d = input.today;
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const lines: QuoteLine[] = PRICE_SPLIT.map((p) => ({
    id: p.id,
    category: p.category,
    perGlassSqft: true,
    description: p.description,
    qty: input.glassSqft,
    unit: "ft²",
    listPrice: round2(input.pricePerSqft * p.share),
    discountPct: 0,
  }));
  if (input.mobilization > 0) {
    lines.push({ id: "mobilization", category: "general", perGlassSqft: false, description: "Mobilization, site setup and protection", qty: 1, unit: "lot", listPrice: input.mobilization, discountPct: 0 });
  }
  return {
    number: `Q-${stamp}-01`,
    issuedOn: d.toISOString().slice(0, 10),
    validDays: 30,
    preparedFor: input.preparedFor,
    notes: "",
    lines,
    taxMode: "full",
    taxRatePct: NYC_SALES_TAX_PCT,
    fees: DEFAULT_FEES.map((f) => ({ ...f })),
  };
}

// Quotes saved before categories used a single `kind` field.
type LegacyLine = Partial<QuoteLine> & { kind?: "supply" | "install" | "mobilization" | "other" };
const LEGACY_CATEGORY: Record<string, QuoteCategory> = { supply: "materials", install: "labor", mobilization: "general", other: "materials" };

export function normalizeQuote(q: Quote): Quote {
  return {
    ...q,
    taxMode: q.taxMode ?? "full",
    taxRatePct: q.taxRatePct ?? NYC_SALES_TAX_PCT,
    fees: q.fees ?? DEFAULT_FEES.map((f) => ({ ...f })),
    lines: q.lines.map((raw) => {
      const l = raw as LegacyLine & QuoteLine;
      return {
        ...l,
        category: l.category ?? LEGACY_CATEGORY[l.kind ?? "other"],
        perGlassSqft: l.perGlassSqft ?? (l.kind === "supply" || l.kind === "install"),
      };
    }),
  };
}

const clampPct = (p: number) => Math.min(100, Math.max(0, p));

export function lineTotals(l: QuoteLine) {
  const list = l.qty * l.listPrice;
  const discount = list * (clampPct(l.discountPct) / 100);
  return { list, discount, net: list - discount, netUnit: l.listPrice * (1 - clampPct(l.discountPct) / 100) };
}

export function quoteTotals(q: Quote, incentiveTotal: number) {
  const lines = q.lines.map((l) => ({ line: l, ...lineTotals(l) }));
  const sum = (xs: typeof lines, k: "list" | "discount" | "net") => xs.reduce((a, x) => a + x[k], 0);
  const byCategory = Object.fromEntries(
    CATEGORIES.map((c) => {
      const xs = lines.filter((x) => x.line.category === c.id);
      return [c.id, { list: sum(xs, "list"), discount: sum(xs, "discount"), net: sum(xs, "net"), count: xs.length }];
    }),
  ) as Record<QuoteCategory, { list: number; discount: number; net: number; count: number }>;
  const list = sum(lines, "list");
  const discount = sum(lines, "discount");
  const contract = list - discount;
  const taxBase = q.taxMode === "full" ? contract : q.taxMode === "materials" ? byCategory.materials.net : 0;
  const tax = taxBase * (Math.max(0, q.taxRatePct) / 100);
  const fees = q.fees
    .filter((f) => f.on)
    .map((f) => ({ fee: f, amount: f.mode === "pct" ? contract * (f.value / 100) : f.value }));
  const feesTotal = fees.reduce((a, f) => a + f.amount, 0);
  const outTheDoor = contract + tax + feesTotal;
  return {
    lines,
    byCategory,
    list,
    discount,
    discountPct: list > 0 ? (discount / list) * 100 : 0,
    contract,
    taxBase,
    tax,
    fees,
    feesTotal,
    outTheDoor,
    // Incentives go to the owner after the job; they do not reduce the invoice.
    incentives: Math.min(incentiveTotal, outTheDoor),
    netToCustomer: Math.max(0, outTheDoor - incentiveTotal),
    needsApproval: q.lines.filter((l) => l.discountPct > APPROVAL_DISCOUNT_PCT),
  };
}

// Glass-area lines whose quantity no longer matches the economics.
export function staleGlassLines(q: Quote, glassSqft: number) {
  return q.lines.filter((l) => l.perGlassSqft && l.qty !== glassSqft);
}
