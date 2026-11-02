import type { BuildingView, Ll84Building } from "./ll97.ts";

export type LeadStatus = "new" | "researching" | "contacted" | "engaged" | "qualified" | "disqualified";

export const LEAD_STATUSES: { id: LeadStatus; label: string }[] = [
  { id: "new", label: "New" },
  { id: "researching", label: "Researching" },
  { id: "contacted", label: "Contacted" },
  { id: "engaged", label: "Engaged" },
  { id: "qualified", label: "Qualified (SQL)" },
  { id: "disqualified", label: "Disqualified" },
];

export type ContactSide = "owner" | "operator" | "capital" | "influencer";

export type Contact = {
  id: string;
  name: string;
  title: string;
  company: string;
  side: ContactSide;
  email: string;
  phone: string;
  linkedin: string;
  source: string;
};

// 0 unknown, 1 partial or unconfirmed, 2 confirmed.
export type Level = 0 | 1 | 2;
export type BantKey = "budget" | "authority" | "need" | "timeline";

export const BANT: { id: BantKey; label: string; question: string }[] = [
  { id: "budget", label: "Budget", question: "Is money set aside: capital plan, reserve, C-PACE or incentives?" },
  { id: "authority", label: "Authority", question: "Have we reached the person who signs, or someone who can get us there?" },
  { id: "need", label: "Need", question: "Do they have a problem glass fixes: fines, comfort, failing seals, energy cost?" },
  { id: "timeline", label: "Timeline", question: "Is there a date that forces a decision: 2030 limit, refinance, façade cycle, lease-up?" },
];

export type IntentId = "ll97Plan" | "capitalPlan" | "facadeWork" | "comfort" | "energyCost" | "esg" | "refinance" | "pilotOpen";

export const INTENT_SIGNALS: { id: IntentId; label: string }[] = [
  { id: "ll97Plan", label: "Working on an LL97 compliance plan" },
  { id: "capitalPlan", label: "Windows or envelope in the capital plan" },
  { id: "facadeWork", label: "Façade or window work already scheduled" },
  { id: "comfort", label: "Tenant comfort complaints near windows" },
  { id: "energyCost", label: "Energy cost is a stated concern" },
  { id: "esg", label: "ESG or decarbonization target with a date" },
  { id: "refinance", label: "Refinance, sale or lease-up coming" },
  { id: "pilotOpen", label: "Open to a pilot or free assessment" },
];

export type ActivityChannel = "call" | "email" | "linkedin" | "meeting" | "note";

export type Activity = { id: string; date: string; channel: ActivityChannel; outcome: string; note: string };

export const DISQUALIFY_REASONS = [
  "No window or envelope need",
  "Frames not serviceable",
  "Recently re-glazed or replacing façade",
  "No budget in the next 24 months",
  "Can't reach a decision maker",
  "Building being sold or demolished",
  "Chose a competitor",
  "Other",
];

export type SequenceStep = { day: number; channel: ActivityChannel; kind: "email" | "linkedin" | "call" | "followup" | "breakup"; label: string };

// Default outreach cadence; days count from the sequence start.
export const SEQUENCE: SequenceStep[] = [
  { day: 0, channel: "email", kind: "email", label: "Send intro email" },
  { day: 3, channel: "linkedin", kind: "linkedin", label: "Connect on LinkedIn" },
  { day: 5, channel: "call", kind: "call", label: "Call" },
  { day: 8, channel: "email", kind: "followup", label: "Send follow-up email" },
  { day: 14, channel: "email", kind: "breakup", label: "Send closing email" },
];

export type Lead = {
  status: LeadStatus;
  disqualifyReason?: string;
  // Outreach cadence: start date and the index of the next step to do.
  sequence?: { startedOn: string; step: number };
  contacts: Contact[];
  bant: Record<BantKey, { level: Level; note: string }>;
  intent: Partial<Record<IntentId, boolean>>;
  nextStep: string;
  nextDate: string;
  activities: Activity[];
};

export function newLead(): Lead {
  return {
    status: "new",
    contacts: [],
    bant: { budget: { level: 0, note: "" }, authority: { level: 0, note: "" }, need: { level: 0, note: "" }, timeline: { level: 0, note: "" } },
    intent: {},
    nextStep: "",
    nextDate: "",
    activities: [],
  };
}

export function newId() {
  return Math.random().toString(36).slice(2, 10);
}

export type PublicSignal = { label: string; strength: "strong" | "moderate" };

// Intent visible in public filings before anyone picks up the phone.
export function publicSignals(b: Ll84Building, v: BuildingView, thisYear = new Date().getFullYear()): PublicSignal[] {
  const out: PublicSignal[] = [];
  if (v.penalty2024 > 0) out.push({ label: "Already over its 2024 LL97 limit", strength: "strong" });
  else if (v.penalty2030 > 0) out.push({ label: `Over its 2030 LL97 limit by ${Math.round((v.emissions / v.limit2030 - 1) * 100)}%`, strength: "moderate" });
  if (b.facadeStatus === "UNSAFE") out.push({ label: "Façade filed UNSAFE under LL11: repairs required now", strength: "strong" });
  if (b.facadeStatus === "SWARMP") out.push({ label: "Façade filed SWARMP under LL11: repairs due this cycle", strength: "moderate" });
  if (/GLASS|CURTAIN WALL/.test(b.facadeWall)) out.push({ label: "Glass or curtain-wall façade", strength: "moderate" });
  if (b.landmark) out.push({ label: "Landmark or historic district: replacement is hard to approve", strength: "moderate" });
  if (thisYear - Math.max(b.lastAltered, b.yearBuilt) >= 30) out.push({ label: "No major alteration in 30+ years", strength: "moderate" });
  if (b.energyStar > 0 && b.energyStar < 50) out.push({ label: `ENERGY STAR score ${b.energyStar} (below median)`, strength: "moderate" });
  return out;
}

// 0–100: BANT carries 60, call-confirmed intent 25, public signals 15.
export function qualification(lead: Lead, signals: PublicSignal[]) {
  const bant = BANT.reduce((a, k) => a + lead.bant[k.id].level, 0) / (BANT.length * 2);
  const intent = Math.min(1, INTENT_SIGNALS.filter((s) => lead.intent[s.id]).length / 4);
  const pub = Math.min(1, signals.reduce((a, s) => a + (s.strength === "strong" ? 2 : 1), 0) / 4);
  const score = Math.round(bant * 60 + intent * 25 + pub * 15);
  const confirmed = (k: BantKey) => lead.bant[k].level === 2;
  // Qualified needs a confirmed need and authority, plus budget or timeline.
  const suggested: LeadStatus =
    confirmed("need") && confirmed("authority") && (confirmed("budget") || confirmed("timeline"))
      ? "qualified"
      : lead.activities.some((a) => a.channel === "meeting") || score >= 45
        ? "engaged"
        : lead.activities.length > 0
          ? "contacted"
          : lead.contacts.length > 0
            ? "researching"
            : "new";
  const missing = BANT.filter((k) => lead.bant[k.id].level < 2).map((k) => k.label);
  return { score, suggested, missing };
}

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// Starts the cadence: first step due today.
export function startSequence(lead: Lead, today: string): Lead {
  return { ...lead, sequence: { startedOn: today, step: 0 }, nextStep: SEQUENCE[0].label, nextDate: today };
}

// Marks the current step done and schedules the next one, or ends the cadence.
export function advanceSequence(lead: Lead): Lead {
  if (!lead.sequence) return lead;
  const step = lead.sequence.step + 1;
  if (step >= SEQUENCE.length) return { ...lead, sequence: { ...lead.sequence, step }, nextStep: "Decide: nurture or disqualify", nextDate: addDays(lead.sequence.startedOn, SEQUENCE[SEQUENCE.length - 1].day + 7) };
  return { ...lead, sequence: { ...lead.sequence, step }, nextStep: SEQUENCE[step].label, nextDate: addDays(lead.sequence.startedOn, SEQUENCE[step].day) };
}

export function currentStep(lead: Lead) {
  return lead.sequence && lead.sequence.step < SEQUENCE.length ? SEQUENCE[lead.sequence.step] : null;
}

export function isOverdue(lead: Lead, today = new Date().toISOString().slice(0, 10)) {
  return Boolean(lead.nextDate) && lead.nextDate < today && lead.status !== "qualified" && lead.status !== "disqualified";
}

// One row per contact (or one row for a lead without contacts).
export function leadsCsv(rows: { b: Ll84Building; lead: Lead; score: number }[]) {
  const head = ["Building", "Address", "BBL", "Owner of record", "Status", "Score", "Budget", "Authority", "Need", "Timeline", "Next step", "Next date", "Contact", "Title", "Company", "Side", "Email", "Phone", "LinkedIn", "Last activity"];
  const lvl = (l: Level) => ["Unknown", "Partial", "Confirmed"][l];
  const esc = (x: string | number) => `"${String(x).replace(/"/g, '""')}"`;
  const lines = rows.flatMap(({ b, lead, score }) => {
    const last = [...lead.activities].sort((x, y) => y.date.localeCompare(x.date))[0];
    const base = [b.name, `${b.address}, ${b.borough} ${b.zip}`, b.bbl, b.owner, LEAD_STATUSES.find((s) => s.id === lead.status)!.label, score, lvl(lead.bant.budget.level), lvl(lead.bant.authority.level), lvl(lead.bant.need.level), lvl(lead.bant.timeline.level), lead.nextStep, lead.nextDate];
    const lastText = last ? `${last.date} ${last.channel}: ${last.outcome}` : "";
    const contacts = lead.contacts.length ? lead.contacts : [null];
    return contacts.map((c) => [...base, c?.name ?? "", c?.title ?? "", c?.company ?? "", c?.side ?? "", c?.email ?? "", c?.phone ?? "", c?.linkedin ?? "", lastText].map(esc).join(","));
  });
  return [head.map(esc).join(","), ...lines].join("\n");
}

// Markdown brief for handing a qualified lead to an account executive.
export function handoffBrief(input: {
  building: Ll84Building;
  lead: Lead;
  score: number;
  signals: PublicSignal[];
  economicsLines: string[];
  segmentName: string;
}) {
  const { building: b, lead } = input;
  const lvl = (l: Level) => ["Unknown", "Partial", "Confirmed"][l];
  const intents = INTENT_SIGNALS.filter((s) => lead.intent[s.id]).map((s) => s.label);
  return [
    `# Hand-off: ${b.name}`,
    `${b.address}, ${b.borough} ${b.zip} · ${input.segmentName} · BBL ${b.bbl}`,
    `Status: ${LEAD_STATUSES.find((s) => s.id === lead.status)!.label} · qualification ${input.score}/100`,
    "",
    "### BANT",
    ...BANT.map((k) => `- **${k.label}:** ${lvl(lead.bant[k.id].level)}${lead.bant[k.id].note ? `: ${lead.bant[k.id].note}` : ""}`),
    "",
    "### Why now",
    ...(input.signals.length ? input.signals.map((s) => `- ${s.label}`) : ["- No public signals found"]),
    ...intents.map((i) => `- Heard on a call: ${i}`),
    "",
    "### Contacts",
    ...(lead.contacts.length
      ? lead.contacts.map((c) => `- ${c.name || "(no name)"}, ${c.title || "title unknown"}, ${c.company || ""} (${c.side})${c.email ? ` · ${c.email}` : ""}${c.phone ? ` · ${c.phone}` : ""}`)
      : ["- None logged yet"]),
    `- Owner of record: ${b.owner || "not listed"}${b.managingAgent ? ` · managing agent: ${b.managingAgent}` : ""}`,
    "",
    "### Estimated economics (modeled)",
    ...input.economicsLines.map((l) => `- ${l}`),
    "",
    "### Activity",
    ...(lead.activities.length ? lead.activities.slice(0, 8).map((a) => `- ${a.date} ${a.channel}: ${a.outcome}${a.note ? ` (${a.note})` : ""}`) : ["- None logged"]),
    "",
    `### Next step`,
    `${lead.nextStep || "Not set"}${lead.nextDate ? ` · due ${lead.nextDate}` : ""}`,
  ].join("\n");
}
