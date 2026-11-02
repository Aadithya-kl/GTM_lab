import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { leadValidator } from "./schema";
import { rateLimiter } from "./limits";
import { assertServer } from "./serverSecret";

// Shared BDR pipeline: the prospect pick list and one lead record per prospect.
export const get = query({
  args: { secret: v.string() },
  returns: v.object({
    prospects: v.array(v.string()),
    leads: v.record(v.string(), leadValidator),
    updatedAt: v.record(v.string(), v.object({ at: v.number(), by: v.string() })),
  }),
  handler: async (ctx, { secret }) => {
    assertServer(secret);
    const prospects = await ctx.db.query("prospects").order("asc").take(2000);
    const leads = await ctx.db.query("leads").order("asc").take(2000);
    return {
      prospects: prospects.sort((a, b) => a.addedAt - b.addedAt).map((p) => p.propertyId),
      leads: Object.fromEntries(leads.map((l) => [l.propertyId, l.lead])),
      updatedAt: Object.fromEntries(leads.map((l) => [l.propertyId, { at: l.updatedAt, by: l.updatedBy }])),
    };
  },
});

export const setProspect = mutation({
  args: { secret: v.string(), visitorKey: v.string(), propertyId: v.string(), picked: v.boolean(), by: v.string() },
  returns: v.null(),
  handler: async (ctx, { secret, visitorKey, propertyId, picked, by }) => {
    assertServer(secret);
    await rateLimiter.limit(ctx, "writeMinute", { key: visitorKey, throws: true });
    const existing = await ctx.db.query("prospects").withIndex("by_property", (q) => q.eq("propertyId", propertyId)).unique();
    if (picked && !existing) await ctx.db.insert("prospects", { propertyId, addedBy: by, addedAt: Date.now() });
    if (!picked && existing) await ctx.db.delete(existing._id);
    return null;
  },
});

const leadSaveResult = v.union(
  v.object({ ok: v.literal(true), updatedAt: v.number(), by: v.string() }),
  v.object({ ok: v.literal(false), updatedAt: v.union(v.number(), v.null()), by: v.union(v.string(), v.null()), lead: v.union(leadValidator, v.null()) }),
);

// Compare and save atomically so stale edits cannot silently replace a lead.
export const upsertLead = mutation({
  args: { secret: v.string(), visitorKey: v.string(), propertyId: v.string(), lead: leadValidator, by: v.string(), expectedUpdatedAt: v.union(v.number(), v.null()) },
  returns: leadSaveResult,
  handler: async (ctx, { secret, visitorKey, propertyId, lead, by, expectedUpdatedAt }) => {
    assertServer(secret);
    await rateLimiter.limit(ctx, "writeMinute", { key: visitorKey, throws: true });
    const existing = await ctx.db.query("leads").withIndex("by_property", (q) => q.eq("propertyId", propertyId)).unique();
    if ((existing?.updatedAt ?? null) !== expectedUpdatedAt) {
      return { ok: false as const, updatedAt: existing?.updatedAt ?? null, by: existing?.updatedBy ?? null, lead: existing?.lead ?? null };
    }
    const updatedAt = Date.now();
    if (existing) await ctx.db.patch(existing._id, { lead, updatedBy: by, updatedAt });
    else await ctx.db.insert("leads", { propertyId, lead, updatedBy: by, updatedAt });
    return { ok: true as const, updatedAt, by };
  },
});
