import sample from "@/data/nyc-ll84-sample.json";
import { gradeBuilding, type DealBand } from "@/lib/grade";
import { buildingView, segmentIdFor, type Ll84Building } from "@/lib/ll97";
import { rankSegments } from "@/lib/scoring";
import type { WorkbenchState } from "@/lib/store";

export const DEFAULT_DEAL_BAND: DealBand = { minGlass: 5_000, maxGlass: 60_000 };

// NYC sample buildings graded against the current ICP, best first.
export function gradedProspects(state: WorkbenchState, opts: { use?: string; band?: DealBand } = {}) {
  const fit = Object.fromEntries(rankSegments(state).map((x) => [x.seg.id, x.score]));
  const band = opts.band ?? DEFAULT_DEAL_BAND;
  return (sample.buildings as Ll84Building[])
    .filter((b) => !opts.use || b.type.toLowerCase().includes(opts.use.toLowerCase()))
    .map((b) => {
      const v = buildingView(b);
      return { b, v, g: gradeBuilding(b, v, fit[segmentIdFor(b)] ?? 0, band) };
    })
    .sort((x, y) => y.g.score - x.g.score);
}
