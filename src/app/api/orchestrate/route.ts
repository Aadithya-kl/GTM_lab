import { createAgentUIStreamResponse, safeValidateUIMessages } from "ai";
import { z } from "zod";
import { estimateTokens, reserveAi } from "@/lib/ai-budget";
import { aiModel } from "@/lib/ai-model";
import { AGENT_MAX_OUTPUT_TOKENS, AGENT_MAX_STEPS, createGtmAgent, parseWorkbenchState } from "@/lib/orchestration";

const requestSchema = z.object({
  messages: z.array(z.unknown()).min(1).max(24),
  workbenchState: z.unknown(),
});

const MAX_MESSAGES_CHARS = 40_000;
const MAX_STATE_CHARS = 150_000;
// Instructions, tool definitions and tool results the model reads on every step.
const AGENT_OVERHEAD_TOKENS = 3_000;

export const maxDuration = 30;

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
  if (!parsed.success) {
    return Response.json({ error: "Request must include chat messages and the current workbench state." }, { status: 400 });
  }
  const messagesText = JSON.stringify(parsed.data.messages);
  if (messagesText.length > MAX_MESSAGES_CHARS) {
    return Response.json({ error: "This conversation is too long. Start a new one." }, { status: 413 });
  }
  if (JSON.stringify(parsed.data.workbenchState ?? null).length > MAX_STATE_CHARS) {
    return Response.json({ error: "The workbench state is too large to send." }, { status: 413 });
  }

  const workbenchState = parseWorkbenchState(parsed.data.workbenchState);
  if (!workbenchState) {
    return Response.json({ error: "The current workbench state is incomplete or invalid. Reload the app and try again." }, { status: 400 });
  }

  const agent = createGtmAgent(workbenchState, ai);
  const validation = await safeValidateUIMessages({ messages: parsed.data.messages, tools: agent.tools });
  if (!validation.success) {
    return Response.json({ error: "Chat history is invalid. Start a new conversation and try again." }, { status: 400 });
  }

  // Worst case: every step rereads the conversation and writes a full answer.
  const estimate = AGENT_MAX_STEPS * (estimateTokens(messagesText) + AGENT_OVERHEAD_TOKENS + AGENT_MAX_OUTPUT_TOKENS);
  const grant = await reserveAi(estimate);
  if (grant instanceof Response) return grant;

  let used = 0;
  return createAgentUIStreamResponse({
    agent,
    uiMessages: validation.data,
    abortSignal: request.signal,
    timeout: 25_000,
    onStepEnd: (step) => {
      used += step.usage.totalTokens ?? (step.usage.inputTokens ?? 0) + (step.usage.outputTokens ?? 0);
    },
    onEnd: () => grant.settle(used),
  });
}
