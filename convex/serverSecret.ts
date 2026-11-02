import { env } from "./_generated/server";

// These functions are public in Convex terms, but only the Next.js server
// holds this secret; browsers never call them directly.
export function assertServer(secret: string) {
  const expected = env.APP_SERVER_SECRET;
  if (!expected || secret !== expected) throw new Error("Unauthorized");
}
