"use client";

import { DefaultChatTransport, getToolName, isToolUIPart } from "ai";
import { useChat } from "@ai-sdk/react";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "@/brand";
import { Markdown } from "@/components/markdown";
import { AiIcon } from "@/components/nav";
import { useWorkbench } from "@/lib/store";
import { applyPlanEdit, type PlanEdit, type SectionId } from "@/lib/plan-draft";

export const PLAN_PROMPTS = [
  "Draft the decision from the current plan.",
  "Which section is weakest, and what would make it evidenced?",
  "Which five NYC buildings should we call first, and who do we contact?",
  `Use ${BRAND.company}'s research, the category benchmarks and the named competitors to sharpen our value proposition and positioning.`,
];

const TOOL_LABEL: Record<string, string> = {
  planSnapshot: "Plan",
  rankSegments: "ICP ranking",
  compareMotions: "GTM motions",
  reviewProofGaps: "Pressure test",
  dealEconomics: "Deal economics",
  topAccounts: "NYC prospects",
  companyResearch: `${BRAND.company} research`,
  proposePlanEdit: "Proposed edit",
};

const EDIT_TITLE: Record<PlanEdit["target"], string> = {
  decision: "Decision",
  risks: "Risks",
  nextSteps: "Next steps",
  note: "Section note",
};

// Route errors arrive as the raw JSON body; show just the message.
function errorText(message: string) {
  try {
    const parsed = JSON.parse(message) as { error?: unknown };
    if (typeof parsed.error === "string") return parsed.error;
  } catch {}
  return message || "The request failed. Try again in a moment.";
}

type ProposedInput = PlanEdit & { rationale?: string };

// One proposed edit. Text can be adjusted before it goes into the plan.
function ProposalCard({ input, state, onAdd, onDismiss }: {
  input: ProposedInput;
  state: "open" | "added" | "dismissed";
  onAdd: (edit: PlanEdit) => void;
  onDismiss: () => void;
}) {
  const initial = input.target === "risks" ? (input.items ?? []).join("\n") : input.text ?? "";
  const [text, setText] = useState(initial);
  const editable = input.target !== "nextSteps";
  const edited: PlanEdit = input.target === "risks" ? { ...input, items: text.split("\n").filter((l) => l.trim()) } : { ...input, text };

  return (
    <div className="mt-3 rounded-lg border border-accent/40 bg-panel p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">
        Proposed · {EDIT_TITLE[input.target]}{input.section ? ` · ${input.section}` : ""}
      </p>
      {editable ? (
        <textarea
          aria-label={`Proposed ${EDIT_TITLE[input.target].toLowerCase()}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={state !== "open"}
          rows={input.target === "risks" ? Math.max(2, (input.items ?? []).length) : 3}
          className="mt-2 w-full resize-y rounded-md border border-line bg-bg px-2 py-1.5 text-sm disabled:opacity-70"
        />
      ) : (
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          {(input.steps ?? []).map((s, i) => (
            <li key={i}>{s.action} <span className="text-muted">· {s.owner || "owner?"}{s.due ? ` · ${s.due}` : ""}</span></li>
          ))}
        </ol>
      )}
      {input.rationale && <p className="mt-2 text-xs text-muted">Why: {input.rationale}</p>}
      <div className="mt-2 flex gap-2 text-sm">
        {state === "open" ? (
          <>
            <button onClick={() => onAdd(edited)} className="rounded-md bg-accent px-3 py-1 font-medium text-accent-ink">Add to plan</button>
            <button onClick={onDismiss} className="rounded-md border border-line px-3 py-1 text-muted hover:text-ink">Dismiss</button>
          </>
        ) : (
          <p className="text-xs text-muted">{state === "added" ? "Added to the plan." : "Dismissed."}</p>
        )}
      </div>
    </div>
  );
}

// The plan's AI co-author. `ask` lets the page send a prompt (e.g. from a section's Ask AI menu).
export function OrchestratorChat({ ask, onApplied }: { ask?: { id: number; text: string } | null; onApplied?: (section: SectionId) => void }) {
  const { state, update } = useWorkbench();
  const [input, setInput] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [decided, setDecided] = useState<Record<string, "added" | "dismissed">>({});
  const endRef = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, setMessages, status, error, stop } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/orchestrate",
      body: () => ({ workbenchState: state }),
    }),
  });
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, status]);

  const lastAsk = useRef<number | null>(null);
  useEffect(() => {
    if (!ask || ask.id === lastAsk.current || busy) return;
    lastAsk.current = ask.id;
    void sendMessage({ text: ask.text });
  }, [ask, busy, sendMessage]);

  function submit(text = input) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    void sendMessage({ text: trimmed });
    setInput("");
  }

  function add(id: string, edit: PlanEdit) {
    update((s) => ({ ...s, planDraft: applyPlanEdit(s.planDraft, edit) }));
    setDecided((d) => ({ ...d, [id]: "added" }));
    onApplied?.(edit.target === "note" && edit.section ? edit.section : "decide");
  }

  async function copy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {}
  }

  return (
    <section className="flex h-full min-h-[480px] flex-col rounded-xl border border-line bg-panel">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <AiIcon className="text-accent" /> Plan co-author
        </p>
        <div className="flex gap-3 text-sm">
          {busy && <button className="text-muted hover:text-ink" onClick={() => stop()}>Stop</button>}
          {messages.length > 0 && !busy && <button className="text-muted hover:text-ink" onClick={() => { setMessages([]); setDecided({}); }}>New chat</button>}
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 ? (
          <div>
            <p className="text-sm text-muted">
              Reads the plan and the inputs behind it, can use the cited company research and benchmarks, and proposes edits you can add. It can&apos;t change anything on its own.
            </p>
            <div className="mt-4 space-y-2">
              {PLAN_PROMPTS.map((prompt) => (
                <button key={prompt} onClick={() => submit(prompt)} disabled={busy} className="block w-full rounded-lg border border-line bg-bg px-3 py-2 text-left text-sm hover:border-accent hover:text-accent">
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => {
            const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
            const tools = message.parts.filter(isToolUIPart);
            if (message.role === "user") {
              return (
                <div key={message.id} className="ml-auto max-w-[85%] rounded-xl bg-accent px-3 py-2 text-sm text-accent-ink">
                  {text}
                </div>
              );
            }
            const proposals = tools.filter((p) => getToolName(p) === "proposePlanEdit" && (p.state === "input-available" || p.state === "output-available"));
            return (
              <div key={message.id} className="rounded-xl border border-line bg-bg px-3 py-3 text-sm">
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  {tools.filter((p) => getToolName(p) !== "proposePlanEdit").map((part, i) => {
                    const name = getToolName(part);
                    const done = part.state === "output-available";
                    const failed = part.state === "output-error";
                    return (
                      <span key={i} className={`rounded-full px-2 py-0.5 text-[11px] ${failed ? "bg-red/10 text-red" : done ? "bg-green/10 text-green" : "bg-panel-2 text-muted"}`}>
                        {failed ? "✕" : done ? "✓" : "…"} {TOOL_LABEL[name] ?? name}
                      </span>
                    );
                  })}
                </div>
                {text ? <Markdown text={text} /> : proposals.length === 0 && <p className="text-muted">Reading the plan…</p>}
                {proposals.map((part) => (
                  <ProposalCard
                    key={part.toolCallId}
                    input={part.input as ProposedInput}
                    state={decided[part.toolCallId] ?? "open"}
                    onAdd={(edit) => add(part.toolCallId, edit)}
                    onDismiss={() => setDecided((d) => ({ ...d, [part.toolCallId]: "dismissed" }))}
                  />
                ))}
                {text && !busy && (
                  <button onClick={() => copy(message.id, text)} className="mt-2 text-xs text-muted hover:text-ink">
                    {copied === message.id ? "Copied" : "Copy answer"}
                  </button>
                )}
              </div>
            );
          })
        )}
        {status === "submitted" && <p className="text-xs text-muted">Reading the plan…</p>}
        {error && (
          <p role="alert" className="rounded-lg border border-red/30 bg-red/5 p-3 text-sm text-red">
            {errorText(error.message)}
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="flex gap-2 border-t border-line p-3">
        <label htmlFor="orchestrator-prompt" className="sr-only">Ask about the plan</label>
        <textarea
          id="orchestrator-prompt"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder="Ask about the plan… (Enter to send)"
          rows={2}
          maxLength={2000}
          disabled={busy}
          className="min-w-0 flex-1 resize-none rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-accent disabled:opacity-60"
        />
        <button type="submit" disabled={busy || !input.trim()} className="self-end rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-ink disabled:cursor-not-allowed disabled:opacity-50">
          Send
        </button>
      </form>
    </section>
  );
}
