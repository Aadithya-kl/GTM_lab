"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { BRAND } from "@/brand";
import { CRITERIA, SEGMENTS } from "@/data/segments";
import { PERSONAS } from "@/data/personas";
import { MOTIONS } from "@/data/motions";
import { PROGRAMS, type Program } from "@/data/incentives";
import { TIERS_DEFAULT, type DealTier } from "@/data/tiers";
import type { Quote } from "@/lib/quote";
import type { Lead } from "@/lib/leads";
import { DEFAULT_MARKET, type MarketSettings } from "@/lib/market";
import { EMPTY_PLAN_DRAFT, mergePlanDraft, type PlanDraft } from "@/lib/plan-draft";
import { DEFAULT_RED_TEAM, mergeRedTeam, type RedTeamState } from "@/lib/red-team";
import { BET_POSITIONS, type BetId } from "@/data/bets";
import {
  applySavingsBasis,
  DEFAULT_ECON,
  DEFAULT_FINANCING,
  savedSavingsBasis,
  type EconInputs,
  type Financing,
  type PricingInputs,
  type TierBasis,
} from "@/lib/economics";

export type Rag = "red" | "amber" | "green" | null;

export type WorkbenchState = {
  weights: Record<string, number>;
  segmentScores: Record<string, Record<string, number>>;
  messages: Record<string, string>;
  motionScores: Record<string, { speed: number; scale: number }>;
  primaryMotion: string;
  econ: EconInputs;
  programs: Record<string, Program>;
  financing: Financing;
  tiers: DealTier[];
  tierBasis: TierBasis;
  useTierPricing: boolean;
  capacitySqft: number;
  // Building last loaded into Economics from the NYC prospects list.
  econSource: {
    name: string;
    bbl: string;
    propertyId?: string;
    reportYear: number;
    address?: string;
    owner?: string;
    type?: string;
    // Values copied into econ, to tell when the user has since edited them.
    inputs?: Partial<EconInputs>;
    // Prospect-list cautions on this building's data or LL97 status.
    cautions?: string[];
  } | null;
  // Saved quote; null until one is built from the economics.
  quote: Quote | null;
  betScores: Record<BetId, { evidence: number; impact: number }>;
  // LL84 property ids picked on NYC prospects for prospect materials.
  prospects: string[];
  // BDR qualification records keyed by LL84 property id.
  leads: Record<string, Lead>;
  market: MarketSettings;
  answers: Record<string, { answer: string; evidence: string; rag: Rag }>;
  // Decision, risks and next steps accepted into the plan.
  planDraft: PlanDraft;
  // Owner CFO red team: hurdle, last AI review, and how each objection was handled.
  redTeam: RedTeamState;
};

export function defaultState(): WorkbenchState {
  return {
    weights: Object.fromEntries(CRITERIA.map((c) => [c.id, c.weight])),
    segmentScores: Object.fromEntries(SEGMENTS.map((s) => [s.id, { ...s.scores }])),
    messages: Object.fromEntries(PERSONAS.map((p) => [p.id, p.message])),
    motionScores: Object.fromEntries(MOTIONS.map((m) => [m.id, { speed: m.speed, scale: m.scale }])),
    primaryMotion: "land-expand",
    econ: { ...DEFAULT_ECON },
    programs: Object.fromEntries(PROGRAMS.map((p) => [p.id, { ...p }])),
    financing: { ...DEFAULT_FINANCING },
    tiers: TIERS_DEFAULT.map((t) => ({ ...t })),
    tierBasis: "sqft",
    useTierPricing: true,
    capacitySqft: 400_000,
    econSource: null,
    quote: null,
    betScores: structuredClone(BET_POSITIONS),
    prospects: [],
    leads: {},
    market: { ...DEFAULT_MARKET, extra: [] },
    answers: {},
    planDraft: { ...EMPTY_PLAN_DRAFT },
    redTeam: { ...DEFAULT_RED_TEAM },
  };
}

export function pricingOf(s: WorkbenchState): PricingInputs {
  return { tiers: s.tiers, tierBasis: s.tierBasis, useTierPricing: s.useTierPricing, programs: s.programs };
}

const KEY = `${BRAND.id}-workbench-v1`;

type Ctx = {
  state: WorkbenchState;
  update: (fn: (s: WorkbenchState) => WorkbenchState) => void;
  reset: () => void;
};

const WorkbenchContext = createContext<Ctx | null>(null);

export function WorkbenchProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WorkbenchState>(defaultState);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<WorkbenchState>;
        const base = defaultState();
        const programs = { ...base.programs, ...saved.programs };
        const econ = { ...base.econ, ...saved.econ };
        // Saved models predate the stepped limit; their single limit stays in force.
        if (saved.econ && saved.econ.emissionsLimitLater === undefined) econ.emissionsLimitLater = econ.emissionsLimit;
        if (saved.econ) econ.savingsBasis = savedSavingsBasis(saved.econ);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from storage
        setState({
          ...base,
          ...saved,
          econ: applySavingsBasis(econ),
          // SAM follows the ICP unless the save picked its own building types.
          market: { ...base.market, ...saved.market, samFollowsIcp: saved.market?.samFollowsIcp ?? !saved.market?.samTypes?.length },
          programs,
          financing: { ...base.financing, ...saved.financing },
          // New criteria, segments and personas get their defaults in older saves.
          weights: { ...base.weights, ...saved.weights },
          segmentScores: Object.fromEntries(
            Object.entries(base.segmentScores).map(([id, scores]) => [id, { ...scores, ...saved.segmentScores?.[id] }]),
          ),
          messages: { ...base.messages, ...saved.messages },
          planDraft: mergePlanDraft(saved.planDraft),
          redTeam: mergeRedTeam(saved.redTeam),
        });
      }
    } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  }, [state, loaded]);

  // Every edit re-derives glass-based savings, so glass area and energy changes carry through.
  const update = useCallback(
    (fn: (s: WorkbenchState) => WorkbenchState) =>
      setState((s) => {
        const next = fn(s);
        const econ = applySavingsBasis(next.econ);
        return econ === next.econ ? next : { ...next, econ };
      }),
    [],
  );
  const reset = useCallback(() => setState(defaultState()), []);

  return <WorkbenchContext.Provider value={{ state, update, reset }}>{children}</WorkbenchContext.Provider>;
}

export function useWorkbench() {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) throw new Error("useWorkbench must be used inside WorkbenchProvider");
  return ctx;
}
