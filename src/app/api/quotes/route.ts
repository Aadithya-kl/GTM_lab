import { z } from "zod";
import { api, convexClient, convexConfigured, rateLimited, serverSecret } from "@/lib/convex-server";
import { visitorKey } from "@/lib/visitor";
import type { Quote } from "@/lib/quote";

const bodySchema = z.object({
  quote: z.record(z.string(), z.unknown()),
  expectedUpdatedAt: z.union([z.number(), z.null()]),
});

export async function GET() {
  if (!convexConfigured()) return Response.json({ error: "Convex is not configured." }, { status: 503 });
  const quotes = await convexClient().query(api.quotes.list, { secret: serverSecret() });
  return Response.json({ quotes });
}

export async function POST(request: Request) {
  if (!convexConfigured()) return Response.json({ error: "Convex is not configured." }, { status: 503 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || typeof parsed.data.quote.number !== "string" || !parsed.data.quote.number.trim()) {
    return Response.json({ error: "Invalid quote." }, { status: 400 });
  }
  try {
    const result = await convexClient().mutation(api.quotes.save, {
      secret: serverSecret(),
      visitorKey: await visitorKey(),
      quote: parsed.data.quote as Quote,
      expectedUpdatedAt: parsed.data.expectedUpdatedAt,
      by: "Visitor",
    });
    if (!result.ok) return Response.json({ error: "This quote changed in another session.", current: result.current }, { status: 409 });
    return Response.json({ ok: true, updatedAt: result.updatedAt });
  } catch (error) {
    const limited = rateLimited(error);
    if (limited) return limited;
    console.error("Quote save failed", error);
    return Response.json({ error: "Could not save the shared quote." }, { status: 502 });
  }
}
