import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const level = v.union(v.literal(0), v.literal(1), v.literal(2));
const bantItem = v.object({ level, note: v.string() });

export const leadValidator = v.object({
  status: v.union(
    v.literal("new"),
    v.literal("researching"),
    v.literal("contacted"),
    v.literal("engaged"),
    v.literal("qualified"),
    v.literal("disqualified"),
  ),
  disqualifyReason: v.optional(v.string()),
  sequence: v.optional(v.object({ startedOn: v.string(), step: v.number() })),
  contacts: v.array(
    v.object({
      id: v.string(),
      name: v.string(),
      title: v.string(),
      company: v.string(),
      side: v.union(v.literal("owner"), v.literal("operator"), v.literal("capital"), v.literal("influencer")),
      email: v.string(),
      phone: v.string(),
      linkedin: v.string(),
      source: v.string(),
    }),
  ),
  bant: v.object({ budget: bantItem, authority: bantItem, need: bantItem, timeline: bantItem }),
  intent: v.record(v.string(), v.boolean()),
  nextStep: v.string(),
  nextDate: v.string(),
  activities: v.array(
    v.object({
      id: v.string(),
      date: v.string(),
      channel: v.union(v.literal("call"), v.literal("email"), v.literal("linkedin"), v.literal("meeting"), v.literal("note")),
      outcome: v.string(),
      note: v.string(),
    }),
  ),
});

export const quoteValidator = v.object({
  number: v.string(),
  issuedOn: v.string(),
  validDays: v.number(),
  preparedFor: v.string(),
  notes: v.string(),
  lines: v.array(v.object({
    id: v.string(),
    category: v.union(v.literal("materials"), v.literal("labor"), v.literal("equipment"), v.literal("general"), v.literal("reserve")),
    perGlassSqft: v.boolean(),
    description: v.string(),
    qty: v.number(),
    unit: v.string(),
    listPrice: v.number(),
    discountPct: v.number(),
  })),
  taxMode: v.union(v.literal("full"), v.literal("materials"), v.literal("exempt")),
  taxRatePct: v.number(),
  fees: v.array(v.object({
    id: v.string(),
    description: v.string(),
    mode: v.union(v.literal("fixed"), v.literal("pct")),
    value: v.number(),
    on: v.boolean(),
  })),
});

export default defineSchema({
  // Shared BDR pick list: LL84 property ids chosen on NYC prospects.
  prospects: defineTable({
    propertyId: v.string(),
    addedBy: v.string(),
    addedAt: v.number(),
  }).index("by_property", ["propertyId"]),

  // Shared BDR qualification record per prospect.
  leads: defineTable({
    propertyId: v.string(),
    lead: leadValidator,
    updatedBy: v.string(),
    updatedAt: v.number(),
  }).index("by_property", ["propertyId"]),

  // Team-shared quotes keyed by their visible quote number.
  quotes: defineTable({
    quoteId: v.string(),
    quote: quoteValidator,
    updatedBy: v.string(),
    updatedAt: v.number(),
  }).index("by_quote_id", ["quoteId"]).index("by_updated_at", ["updatedAt"]),

  // Daily AI token ledger shared by every session (day = America/New_York date).
  aiUsage: defineTable({
    day: v.string(),
    tokens: v.number(),
    requests: v.number(),
    updatedAt: v.number(),
  }).index("by_day", ["day"]),
});
