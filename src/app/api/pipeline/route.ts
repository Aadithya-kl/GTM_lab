import { z } from "zod";
import { api, convexClient, convexConfigured, rateLimited, serverSecret } from "@/lib/convex-server";
import { visitorKey } from "@/lib/visitor";
import type { Lead } from "@/lib/leads";

// The full lead shape is validated again by Convex; this only checks routing.
const bodySchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("prospect"), propertyId: z.string().min(1).max(40), picked: z.boolean() }),
  z.object({ op: z.literal("lead"), propertyId: z.string().min(1).max(40), lead: z.record(z.string(), z.unknown()), expectedUpdatedAt: z.union([z.number(), z.null()]) }),
]);

export async function GET() {
  if (!convexConfigured()) return Response.json({ error: "Convex is not configured." }, { status: 503 });
  return Response.json(await convexClient().query(api.pipeline.get, { secret: serverSecret() }));
}

export async function POST(request: Request) {
  if (!convexConfigured()) return Response.json({ error: "Convex is not configured." }, { status: 503 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid pipeline update." }, { status: 400 });
  const body = parsed.data;
  const visitor = await visitorKey();
  try {
    if (body.op === "prospect") {
      await convexClient().mutation(api.pipeline.setProspect, { secret: serverSecret(), visitorKey: visitor, propertyId: body.propertyId, picked: body.picked, by: "Visitor" });
    } else {
      const result = await convexClient().mutation(api.pipeline.upsertLead, { secret: serverSecret(), visitorKey: visitor, propertyId: body.propertyId, lead: body.lead as Lead, by: "Visitor", expectedUpdatedAt: body.expectedUpdatedAt });
      if (!result.ok) return Response.json({ error: "This lead changed in another session.", current: { lead: result.lead, updatedAt: result.updatedAt, by: result.by } }, { status: 409 });
    }
  } catch (error) {
    const limited = rateLimited(error);
    if (limited) return limited;
    console.error("Pipeline update failed", error);
    return Response.json({ error: "Could not save to the shared pipeline." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
