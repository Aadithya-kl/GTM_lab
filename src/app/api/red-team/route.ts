import { generateText, Output } from "ai";
import { z } from "zod";
import { estimateTokens, reserveAi } from "@/lib/ai-budget";
import { aiModel } from "@/lib/ai-model";
import { parseWorkbenchState } from "@/lib/orchestration";
import { buildPlan } from "@/lib/plan";
import { acceptAiObjections, AI_OBJECTION_LIMIT, caseKey, cfoCase, cfoObjections, redTeamPrompt, SEVERITIES } from "@/lib/red-team";

export const maxDuration = 30;

const MAX_STATE_CHARS = 150_000;
const MAX_OUTPUT_TOKENS = 1_500;

const requestSchema = z.object({ workbenchState: z.unknown() });

// Plain strings rather than enums for ids, so one bad citation drops that
// objection (acceptAiObjections) instead of failing the whole review.
const outputSchema = z.object({
  objections: z
    .array(
      z.object({
        title: z.string().describe("Short claim, under 12 words."),
        quote: z.string().describe("The objection in your own voice, one to three sentences."),
        severity: z.enum(SEVERITIES),
        factIds: z.array(z.string()).describe("Ids from facts that this objection attacks, e.g. owner-npv."),
        toAnswer: z.string().describe("What evidence or change would answer it, one or two sentences."),
        fixHref: z.string().describe("href from fixPages where it gets fixed, e.g. /economics."),
      }),
    )
    .describe(`At most ${AI_OBJECTION_LIMIT} objections, most severe first.`),
});

// The owner CFO's AI review of the current plan. Rule objections run in the
// browser; this adds the ones the rules can't see.
export async function POST(request: Request) {
  const ai = aiModel();
  if ("error" in ai) return Response.json({ error: ai.error }, { status: 503 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Send the current workbench state." }, { status: 400 });
  if (JSON.stringify(parsed.data.workbenchState ?? null).length > MAX_STATE_CHARS) {
    return Response.json({ error: "The workbench state is too large to send." }, { status: 413 });
  }
  const state = parseWorkbenchState(parsed.data.workbenchState);
  if (!state) {
    return Response.json({ error: "The current workbench state is incomplete or invalid. Reload the app and try again." }, { status: 400 });
  }

  const c = cfoCase(state);
  const planFacts = buildPlan(state).sections.flatMap((s) => s.facts.map((f) => `${s.label} · ${f.label}: ${f.value}`));
  const { system, prompt } = redTeamPrompt(c, cfoObjections(c), planFacts);

  const estimate = estimateTokens(system + prompt) + MAX_OUTPUT_TOKENS;
  const grant = await reserveAi(estimate);
  if (grant instanceof Response) return grant;
  let used = estimate;
  try {
    const result = await generateText({
      ...ai,
      output: Output.object({ schema: outputSchema }),
      system,
      prompt,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      abortSignal: AbortSignal.any([request.signal, AbortSignal.timeout(25_000)]),
    });
    used = result.totalUsage.totalTokens ?? used;
    const ranAt = Date.now();
    return Response.json({ objections: acceptAiObjections(result.output.objections, c.facts, ranAt), ranAt, caseKey: caseKey(c) });
  } catch (error) {
    console.error("Red team review failed", error);
    return Response.json({ error: "The AI review didn't finish. Try again." }, { status: 502 });
  } finally {
    await grant.settle(used);
  }
}
