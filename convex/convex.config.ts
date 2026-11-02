import { defineApp } from "convex/server";
import { v } from "convex/values";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";

const app = defineApp({
  env: {
    // Shared with the Next.js server, which passes it on every call.
    APP_SERVER_SECRET: v.optional(v.string()),
    // "1" on the public demo: shared demo data is cleared every night.
    DEMO_RESET: v.optional(v.string()),
  },
});
app.use(rateLimiter);

export default app;
