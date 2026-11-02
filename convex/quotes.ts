import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { quoteValidator } from "./schema";
import { rateLimiter } from "./limits";
import { assertServer } from "./serverSecret";

const savedQuote = v.object({
  quoteId: v.string(),
  quote: quoteValidator,
  updatedAt: v.number(),
  updatedBy: v.string(),
});

export const list = query({
  args: { secret: v.string() },
  returns: v.array(savedQuote),
  handler: async (ctx, { secret }) => {
    assertServer(secret);
    const rows = await ctx.db.query("quotes").withIndex("by_updated_at").order("desc").take(100);
    return rows.map(({ quoteId, quote, updatedAt, updatedBy }) => ({ quoteId, quote, updatedAt, updatedBy }));
  },
});

const saveResult = v.union(
  v.object({ ok: v.literal(true), updatedAt: v.number() }),
  v.object({ ok: v.literal(false), current: v.union(savedQuote, v.null()) }),
);

export const save = mutation({
  args: { secret: v.string(), visitorKey: v.string(), quote: quoteValidator, by: v.string(), expectedUpdatedAt: v.union(v.number(), v.null()) },
  returns: saveResult,
  handler: async (ctx, { secret, visitorKey, quote, by, expectedUpdatedAt }) => {
    assertServer(secret);
    await rateLimiter.limit(ctx, "writeMinute", { key: visitorKey, throws: true });
    const existing = await ctx.db.query("quotes").withIndex("by_quote_id", (q) => q.eq("quoteId", quote.number)).unique();
    if ((existing?.updatedAt ?? null) !== expectedUpdatedAt) {
      return {
        ok: false as const,
        current: existing ? { quoteId: existing.quoteId, quote: existing.quote, updatedAt: existing.updatedAt, updatedBy: existing.updatedBy } : null,
      };
    }
    const updatedAt = Date.now();
    if (existing) await ctx.db.patch(existing._id, { quote, updatedAt, updatedBy: by });
    else await ctx.db.insert("quotes", { quoteId: quote.number, quote, updatedAt, updatedBy: by });
    return { ok: true as const, updatedAt };
  },
});
