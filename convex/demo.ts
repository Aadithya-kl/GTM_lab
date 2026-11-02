import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalMutation } from "./_generated/server";
import { budgetDay } from "./aiBudget";

const BATCH = 500;
// The daily AI budget reads today's row; keep a week for a look back.
const AI_USAGE_DAYS = 7;

// Clears the shared demo data so each day starts clean: the pick list, lead
// records and quotes, plus old AI usage rows. Runs only where DEMO_RESET is
// "1", so a private deployment keeps its data. Deletes in batches and
// schedules itself again until nothing is left.
export const reset = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    if (env.DEMO_RESET !== "1") return null;
    let deleted = 0;
    for (const table of ["prospects", "leads", "quotes"] as const) {
      const rows = await ctx.db.query(table).take(BATCH - deleted);
      for (const row of rows) await ctx.db.delete(row._id);
      deleted += rows.length;
      if (deleted >= BATCH) break;
    }
    if (deleted < BATCH) {
      const cutoff = budgetDay(new Date(Date.now() - AI_USAGE_DAYS * 86_400_000));
      const old = await ctx.db.query("aiUsage").withIndex("by_day", (q) => q.lt("day", cutoff)).take(BATCH - deleted);
      for (const row of old) await ctx.db.delete(row._id);
      deleted += old.length;
    }
    if (deleted >= BATCH) await ctx.scheduler.runAfter(0, internal.demo.reset, {});
    return null;
  },
});
