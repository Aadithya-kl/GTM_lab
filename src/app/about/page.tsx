import Link from "next/link";
import { BRAND } from "@/brand";
import { Card, PageHeader } from "@/components/ui";
import { FLOW } from "@/data/flow";
import { SITE } from "@/site";

const REAL = [
  "About 2,000 New York City buildings from public city records: 2024 LL84 energy benchmarking, MapPLUTO lot data and LL11 façade filings.",
  "Local Law 97 emission limits, coefficients and the $268-per-ton penalty, applied building by building.",
  "Category benchmarks for window inserts from GSA, PNNL, AERC and Con Edison, each linked to its source.",
  "The named competitors in the ICP section, each with a public source and an as-of date.",
];

const HIGHLIGHTS = [
  { title: "LL97 screening per building", body: "Emissions, 2024 and 2030 limits and fines for every listed building, graded by fit, deal size, exposure and façade signals, on a map." },
  { title: "Deal economics with uncertainty", body: "Owner and operator cash flows, payback, NPV and IRR, a tornado chart and a Monte Carlo range, with savings sized from the glass instead of a flat percentage." },
  { title: "An adversarial CFO review", body: "Deterministic red flags on the live numbers plus an AI review that must cite the facts it attacks; ungrounded objections are dropped." },
  { title: "An AI co-author for the plan", body: "A tool-calling agent that reads the plan and proposes edits the user accepts or ignores; it never changes anything on its own." },
  { title: "AI that can be left public", body: "Every call reserves its worst-case tokens against a daily budget in one Convex transaction, with per-visitor rate limits and a kill switch." },
  { title: "White-label by design", body: "Everything company-specific lives in one brand pack, and a test fails if the original client's name ever comes back." },
];

const STACK = [
  "Next.js 16 (App Router), React 19 and Tailwind CSS 4",
  "Convex for the shared pipeline, quotes, the AI ledger, rate limits and the nightly demo reset",
  "AI SDK 7 on Amazon Bedrock, with structured output and tool calls",
  "NYC Open Data, fetched by scripts into versioned snapshots",
  "Node's built-in test runner for the models, data checks and guardrails",
];

export default function AboutPage() {
  const author = SITE.author;
  return (
    <>
      <PageHeader kicker="About this demo" title="A go-to-market decision workbench, white-labeled">
        It takes a product from &ldquo;what can we prove?&rdquo; to &ldquo;should we do this, and how?&rdquo; in four steps. This copy runs on{" "}
        <strong className="text-ink">{BRAND.company}</strong>, a fictional company selling {BRAND.product.oneLiner} to New York City building owners.
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-green/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-green">Real, from public sources</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            {REAL.map((r) => (
              <li key={r}>· {r}</li>
            ))}
          </ul>
        </Card>
        <Card className="border-warn/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-warn">Fictional, for the demo</p>
          <p className="mt-2 text-sm">
            {BRAND.company} itself: its product, specifications, pilots, prices and claims. Its case studies are marked{" "}
            <em>illustrative</em> wherever they appear, and outreach drafts never quote them as results.
          </p>
          <p className="mt-2 text-sm text-muted">Every figure is a screening estimate, not engineering or investment advice.</p>
        </Card>
      </div>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">Four steps to a decision</h2>
        <ol className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {FLOW.map((stage) => (
            <li key={stage.id} className="rounded-xl border border-line bg-panel p-4">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent/15 tabular-nums">{stage.n}</span>
                {stage.label}
              </p>
              <p className="mt-1 text-sm font-medium">{stage.question}</p>
              <p className="mt-1 text-xs text-muted">{stage.deliverable}</p>
              <Link href={stage.pages[0].href} className="mt-2 inline-block text-xs text-accent hover:underline">
                Open {stage.pages[0].label} →
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">What&apos;s worth a look</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {HIGHLIGHTS.map((h) => (
            <Card key={h.title}>
              <h3 className="font-semibold">{h.title}</h3>
              <p className="mt-1.5 text-sm text-muted">{h.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-12 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">How it&apos;s built</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {STACK.map((s) => (
              <li key={s}>· {s}</li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="font-semibold">Rebranding it</h2>
          <p className="mt-2 text-sm text-muted">
            A brand pack in <code className="font-mono text-ink">src/brand</code> holds the company, product, claims, evidence, prices, competitors and accent colors. Add a pack, point{" "}
            <code className="font-mono text-ink">src/brand/index.ts</code> at it, and every page, prompt and export follows. The NYC data and the LL97, grading and economics logic stay the same.
          </p>
        </Card>
      </section>

      {author.name && (
        <Card className="mt-12">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Built by</p>
          <p className="mt-1 font-semibold">{author.name}</p>
          {author.role && <p className="text-sm text-muted">{author.role}</p>}
          {author.links.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {author.links.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                  {l.label} ↗
                </a>
              ))}
            </p>
          )}
        </Card>
      )}
    </>
  );
}
