import { BRAND } from "../brand/index.ts";

export type Question = {
  id: string;
  group: string;
  q: string;
  green: string;
  fromBrief?: boolean;
};

export const GROUPS = ["Proof", "Product risk", "Unit economics", "Capacity", "Channel", "Competition", "Focus"] as const;

export const QUESTIONS: Question[] = [
  // Proof
  { id: "p1", group: "Proof", fromBrief: true, q: "Which projects have at least 12 months of post-install utility data, normalized for weather and occupancy?", green: "Two or more buildings with weather-normalized, 12-month savings within 25% of the model." },
  { id: "p2", group: "Proof", fromBrief: true, q: `For ${BRAND.flagship}, what is the baseline energy model, and will you run IPMVP-style M&V after installation?`, green: "Published baseline and an M&V plan run by an independent firm, with a date for results." },
  { id: "p3", group: "Proof", fromBrief: true, q: "How much of the savings comes from conduction, air leakage, solar control, or HVAC changes?", green: "A savings breakdown by mechanism for at least one building." },
  { id: "p4", group: "Proof", fromBrief: true, q: "Where have actual results differed most from the model, and why?", green: "An honest list of misses, with the building traits that caused them, built into the qualifying checklist." },
  { id: "p5", group: "Proof", q: "Which customer will take a reference call from a skeptical owner this week?", green: "Three named owners on the reference list, one of them outside NYC." },

  // Product risk
  { id: "r1", group: "Product risk", fromBrief: true, q: "Can you share whole-window U-factor, SHGC, VT, air leakage, and acoustic values for each insert configuration?", green: "An AERC certificate and data sheet per configuration." },
  { id: "r2", group: "Product risk", fromBrief: true, q: "How do you prevent condensation between the insert and the original window in winter?", green: "Condensation-resistance data and an install detail for NYC winter conditions, with field results." },
  { id: "r3", group: "Product risk", q: "How do occupants open operable windows and clean between the panes, and what does the warranty cover?", green: "A hinged or removable design with a documented cleaning routine, and a 10+ year warranty backed by a balance sheet or insurer." },
  { id: "r4", group: "Product risk", q: "What do code officials require for egress windows, smoke venting, and fire safety when a second layer is added?", green: "A code review by building type, with the windows that must stay operable flagged in every survey." },

  // Unit economics
  { id: "e1", group: "Unit economics", q: "What is the installed cost per ft² today, and the path to cut it by a third?", green: "Cost-down roadmap tied to volume, standard sizes, and crew productivity." },
  { id: "e2", group: "Unit economics", q: "What gross margin do you make per project at current volume?", green: "Positive project gross margin at current scale, with a clear target." },
  { id: "e3", group: "Unit economics", q: "Where tenants pay the energy bill, how does the owner capture value?", green: "A green-lease / penalty-avoidance story the owner actually signs off on." },
  { id: "e4", group: "Unit economics", q: "What's the payback if savings come in at half the model?", green: "Payback still under ~10 years at half savings, thanks to low cost per window and penalty relief." },

  // Capacity
  { id: "c1", group: "Capacity", q: "How many ft² of inserts can you make and install per year, and what's the lead time?", green: "Capacity plan that covers the next 24 months of pipeline with buffer." },
  { id: "c2", group: "Capacity", q: "How many trained install crews exist, and how long does it take to train one?", green: "Installer training program with crews in each target metro." },
  { id: "c3", group: "Capacity", q: "Inserts are made to measure: what share have to be remade, and what causes it?", green: "Remake rate tracked weekly with a target and known causes." },

  // Channel
  { id: "ch1", group: "Channel", q: "Who sells the deal: your AEs, glaziers, ESCOs, or lenders? Pick one to lead.", green: "One primary motion with quota, plus one secondary under test." },
  { id: "ch2", group: "Channel", q: "Why would a glazier or film dealer push you over products they already sell?", green: "Partner economics show more margin per crew-day than the alternative." },
  { id: "ch3", group: "Channel", q: "Is the free window assessment converting? What's the assessment → signed rate?", green: "Tracked funnel: assessments, proposals, signed, with a conversion rate." },

  // Competition
  { id: "x1", group: "Competition", q: "Why not window film, which is cheaper and faster?", green: "Side-by-side on heat loss, air leakage, and noise using independent data, not vendor sheets." },
  { id: "x2", group: "Competition", q: "Why you over other insert makers that are already AERC-certified?", green: "Certified ratings, NYC crews, lead time, and price per window compared on one real building." },
  { id: "x3", group: "Competition", q: "Why not full window replacement, which owners and architects trust?", green: "Capex, downtime, and embodied-carbon comparison on one real building." },
  { id: "x4", group: "Competition", q: "Why not do nothing and pay the fine?", green: "Penalty model showing fines exceed project cost over the hold period." },

  // Focus
  { id: "f1", group: "Focus", q: "If you could only sell to one segment in one city for 18 months, which, and why?", green: "A one-sentence beachhead and the number of buildings in it." },
  { id: "f2", group: "Focus", q: "What has to be true in 24 months for this to be a $50M+ revenue company?", green: "Bottom-up plan: buildings × ft² × price × win rate, with the capacity to deliver it." },
  { id: "f3", group: "Focus", q: "What are you saying no to?", green: "An explicit list of segments and channels you are not pursuing yet." },
];
