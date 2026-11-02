import sample from "@/data/nyc-ll84-sample.json";
import history from "@/data/nyc-savings-history.json";
import SavingsCalculator from "@/components/savings/SavingsCalculator";
import { PageHeader } from "@/components/ui";
import { kickerFor } from "@/data/flow";
import type { Ll84Building } from "@/lib/ll97";

const buildings = sample.buildings as Ll84Building[];
// Monthly usage history covers only part of the prospect list.
const withHistory = new Set(history.usage.records.map((r) => r.propertyId));

export default function SavingsPage() {
  const prospects = buildings
    .filter((b) => withHistory.has(b.id))
    .map(({ id, name, address, borough, zip, type, yearBuilt, gfa, owner }) => ({
      id, name, address, borough, zip, type, yearBuilt, gfa, owner,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader kicker={kickerFor("/savings")} title="Seasonal savings calculator">
        See how a prospect’s actual seasonal energy profile performs when priced against historical New York commercial electricity and natural gas rates.
      </PageHeader>
      <SavingsCalculator prospects={prospects} />
    </>
  );
}
