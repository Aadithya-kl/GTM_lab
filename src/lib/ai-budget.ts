import "server-only";
import { budgetDay, DEFAULT_DAILY_TOKEN_CAP, secondsUntilReset } from "../../convex/aiBudget";
import { api, convexClient, convexConfigured, serverSecret } from "@/lib/convex-server";
import { visitorKey } from "@/lib/visitor";

export { estimateTokens } from "../../convex/aiBudget";

export function dailyTokenCap() {
  const fromEnv = Number(process.env.AI_DAILY_TOKEN_CAP);
  return Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : DEFAULT_DAILY_TOKEN_CAP;
}

export type AiGrant = { settle: (actualTokens: number) => Promise<void> };

// Gate for every AI call: AI enabled, under the visitor's request rate, and
// the worst-case estimate fits today's shared token budget.
// Fails closed: if usage can't be metered, the call doesn't run.
export async function reserveAi(estimate: number): Promise<Response | AiGrant> {
  if (process.env.AI_DISABLED === "1") return Response.json({ error: "AI features are turned off right now." }, { status: 503 });
  if (!convexConfigured()) return Response.json({ error: "AI is unavailable: usage tracking is not configured." }, { status: 503 });

  const day = budgetDay();
  const secret = serverSecret();
  try {
    const result = await convexClient().mutation(api.aiUsage.reserve, {
      secret,
      visitorKey: await visitorKey(),
      day,
      estimate,
      cap: dailyTokenCap(),
    });
    if (!result.ok) {
      const budget = result.reason === "budget";
      const retryAfter = budget ? secondsUntilReset() : Math.max(1, Math.ceil(result.retryAfterMs / 1000));
      return Response.json(
        { error: budget ? "Today's AI budget for this demo is used up. It resets at midnight ET." : "Too many AI requests. Wait a minute and try again." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }
  } catch (error) {
    console.error("Could not reserve AI budget", error);
    return Response.json({ error: "AI is unavailable right now. Try again later." }, { status: 503 });
  }

  let settled = false;
  return {
    async settle(actualTokens) {
      if (settled) return;
      settled = true;
      try {
        await convexClient().mutation(api.aiUsage.settle, { secret, day, estimate, actual: actualTokens });
      } catch (error) {
        // The reservation stays counted, which errs on the side of the cap.
        console.error("Could not settle AI usage", error);
      }
    },
  };
}
