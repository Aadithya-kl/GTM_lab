import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";

// An anonymous key per visitor, used only for rate limits: an HMAC of the
// client IP with the server secret, so no raw IP is sent or stored.
export async function visitorKey() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  return createHmac("sha256", process.env.APP_SERVER_SECRET ?? "local-dev").update(ip).digest("hex").slice(0, 24);
}
