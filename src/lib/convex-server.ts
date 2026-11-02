import "server-only";
import { ConvexError } from "convex/values";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";

export { api };

export function convexConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_CONVEX_URL && process.env.APP_SERVER_SECRET);
}

// Server-only client; every call carries the shared server secret.
export function convexClient() {
  return new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
}

export function serverSecret() {
  return process.env.APP_SERVER_SECRET!;
}

// A write refused by a Convex rate limit, as a 429 the client can show.
export function rateLimited(error: unknown) {
  if (!(error instanceof ConvexError)) return null;
  const data = error.data as { kind?: string; retryAfter?: number } | null;
  if (data?.kind !== "RateLimited") return null;
  const retryAfter = Math.max(1, Math.ceil((data.retryAfter ?? 60_000) / 1000));
  return Response.json({ error: "Too many changes at once. Wait a minute and try again." }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
}
