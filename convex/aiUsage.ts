import { v } from "convex/values";
import { MINUTE } from "@convex-dev/rate-limiter";
import { mutation } from "./_generated/server";
import { fitsBudget, settleTokens } from "./aiBudget";
import { rateLimiter } from "./limits";
import { assertServer } from "./serverSecret";

// Checks the visitor's request rate, then reserves the call's worst-case token
// estimate against the shared daily budget. Runs as one transaction, so
// concurrent calls can't overshoot the cap.
export const reserve = mutation({
  args: { secret: v.string(), visitorKey: v.string(), day: v.string(), estimate: v.number(), cap: v.number() },
  returns: v.union(
    v.object({ ok: v.literal(true) }),
    v.object({ ok: v.literal(false), reason: v.union(v.literal("rate"), v.literal("budget")), retryAfterMs: v.number() }),
  ),
  handler: async (ctx, { secret, visitorKey, day, estimate, cap }) => {
    assertServer(secret);
    const row = await ctx.db.query("aiUsage").withIndex("by_day", (q) => q.eq("day", day)).unique();
    if (!fitsBudget(row?.tokens ?? 0, estimate, cap)) return { ok: false as const, reason: "budget" as const, retryAfterMs: 0 };
    for (const name of ["aiMinute", "aiDay"] as const) {
      const limit = await rateLimiter.limit(ctx, name, { key: visitorKey });
      if (!limit.ok) return { ok: false as const, reason: "rate" as const, retryAfterMs: limit.retryAfter ?? MINUTE };
    }
    const now = Date.now();
    if (row) await ctx.db.patch(row._id, { tokens: row.tokens + estimate, requests: row.requests + 1, updatedAt: now });
    else await ctx.db.insert("aiUsage", { day, tokens: estimate, requests: 1, updatedAt: now });
    return { ok: true as const };
  },
});

// Swaps the reservation for the tokens the call actually used.
export const settle = mutation({
  args: { secret: v.string(), day: v.string(), estimate: v.number(), actual: v.number() },
  handler: async (ctx, { secret, day, estimate, actual }) => {
    assertServer(secret);
    const row = await ctx.db.query("aiUsage").withIndex("by_day", (q) => q.eq("day", day)).unique();
    if (row) await ctx.db.patch(row._id, { tokens: settleTokens(row.tokens, estimate, actual), updatedAt: Date.now() });
  },
});
