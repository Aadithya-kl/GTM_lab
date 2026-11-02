import { QUESTIONS } from "../data/questions.ts";

// The plan's four sections follow the app's flow steps.
export type SectionId = "proof" | "target" | "gtm" | "decide";
export type SectionStatus = "evidenced" | "assumed" | "missing";

export const SECTION_IDS: SectionId[] = ["proof", "target", "gtm", "decide"];

// Pressure-test groups that back each section.
export const SECTION_GROUPS: Record<SectionId, string[]> = {
  proof: ["Proof", "Product risk"],
  target: ["Focus", "Competition"],
  gtm: ["Unit economics", "Channel", "Capacity"],
  decide: [],
};

export type NextStep = { action: string; owner: string; due: string };

// What the team has accepted into the plan (typed by hand or drafted with AI).
export type PlanDraft = {
  decision: string;
  risks: string[];
  nextSteps: NextStep[];
  notes: Partial<Record<SectionId, string>>;
  updatedAt: number | null;
};

export const EMPTY_PLAN_DRAFT: PlanDraft = { decision: "", risks: [], nextSteps: [], notes: {}, updatedAt: null };

export function mergePlanDraft(saved?: Partial<PlanDraft> | null): PlanDraft {
  return {
    ...EMPTY_PLAN_DRAFT,
    ...saved,
    risks: saved?.risks ?? [],
    nextSteps: saved?.nextSteps ?? [],
    notes: { ...saved?.notes },
  };
}

// An edit proposed by the orchestrator; nothing changes until the user accepts it.
export type PlanEdit = {
  target: "decision" | "risks" | "nextSteps" | "note";
  section?: SectionId;
  text?: string;
  items?: string[];
  steps?: NextStep[];
};

export function applyPlanEdit(draft: PlanDraft, edit: PlanEdit, now = Date.now()): PlanDraft {
  const clean = (s: string) => s.trim();
  switch (edit.target) {
    case "decision":
      return { ...draft, decision: clean(edit.text ?? ""), updatedAt: now };
    case "risks": {
      const risks = [...new Set([...draft.risks, ...(edit.items ?? []).map(clean).filter(Boolean)])];
      return { ...draft, risks, updatedAt: now };
    }
    case "nextSteps": {
      const have = new Set(draft.nextSteps.map((s) => s.action));
      const add: NextStep[] = [];
      for (const s of edit.steps ?? []) {
        const step = { action: clean(s.action), owner: clean(s.owner), due: clean(s.due) };
        if (!step.action || have.has(step.action)) continue;
        have.add(step.action);
        add.push(step);
      }
      return { ...draft, nextSteps: [...draft.nextSteps, ...add], updatedAt: now };
    }
    case "note":
      if (!edit.section) return draft;
      return { ...draft, notes: { ...draft.notes, [edit.section]: clean(edit.text ?? "") }, updatedAt: now };
  }
}

type Answers = Record<string, { answer: string; evidence: string; rag: "red" | "amber" | "green" | null }>;

// Evidenced: some backing question is green with evidence and none is red.
// Missing: nothing answered and the section's own inputs are empty.
export function sectionStatus(id: SectionId, answers: Answers, hasInputs: boolean, decision = ""): SectionStatus {
  if (id === "decide") return decision.trim() ? "assumed" : "missing";
  const qs = QUESTIONS.filter((q) => SECTION_GROUPS[id].includes(q.group)).map((q) => answers[q.id]);
  const anyRed = qs.some((a) => a?.rag === "red");
  const greenWithEvidence = qs.some((a) => a?.rag === "green" && a.evidence.trim());
  if (greenWithEvidence && !anyRed) return "evidenced";
  const anyAnswered = qs.some((a) => a?.rag);
  return !anyAnswered && !hasInputs ? "missing" : "assumed";
}
