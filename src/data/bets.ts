export type BetId = "case" | "metered" | "channel" | "policy";

export type Bet = { id: BetId; title: string; body: string; test: string };

// Starting quadrant positions, 1–5: how much evidence backs the bet today,
// and how much it moves growth if it holds. Workshop guesses to drag.
export const BET_POSITIONS: Record<BetId, { evidence: number; impact: number }> = {
  case: { evidence: 3, impact: 4 },
  metered: { evidence: 2, impact: 5 },
  channel: { evidence: 2, impact: 4 },
  policy: { evidence: 4, impact: 4 },
};

export const BETS: Bet[] = [
  {
    id: "case",
    title: "Start every deal with a window assessment",
    body: "Survey and model each prospect building for free, then track it as a funnel: assessments → proposals → pilots → portfolios.",
    test: "What share of window assessments turn into signed projects, by segment?",
  },
  {
    id: "metered",
    title: "Follow up each case study with metered utility use",
    body: "After each install, collect at least 12 months of utility data before and after: heating fuel (gas, steam, oil) in MMBtu and electricity in kWh and peak kW, weather-normalized. Publish it as a follow-up to the case study.",
    test: "How many case studies have before-and-after MMBtu and kWh data?",
  },
  {
    id: "channel",
    title: "Scale through installers and lenders",
    body: "Made-to-measure production, install crews and financing will limit growth before demand does. Treat trained glaziers, ESCOs and C-PACE lenders as sales channels.",
    test: "How many trained crews and lender partners in each target metro?",
  },
  {
    id: "policy",
    title: "Target places with incentives and CO₂ penalties",
    body: "Focus on metros where utility rebates, DOE and state grants, county C-PACE, and tax credits lower the net cost, and where building performance standards fine owners who don't cut emissions (NYC LL97, Boston BERDO, DC BEPS, Denver, St. Louis). Lower cost plus avoided fines makes the strongest case.",
    test: "Do buildings in metros with both incentives and penalties sign faster than elsewhere?",
  },
];
