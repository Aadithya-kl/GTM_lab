import { DAY, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";

// One rate limiter config for the app, so every limit lives in one place.
// Keys are anonymous visitor keys from the Next.js server.
export const rateLimiter = new RateLimiter(components.rateLimiter, {
  // Per visitor: AI chat, reviews and draft polish calls.
  aiMinute: { kind: "fixed window", rate: 6, period: MINUTE },
  aiDay: { kind: "fixed window", rate: 25, period: DAY },
  // Per visitor: writes to the shared pipeline and quotes.
  writeMinute: { kind: "fixed window", rate: 30, period: MINUTE },
});
