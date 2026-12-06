import Link from "next/link";
import { BRAND } from "@/brand";
import { BETS } from "@/data/bets";
import { FLOW } from "@/data/flow";
import { AiBadge } from "@/components/nav";
import { TIERS, type Tier } from "@/data/evidence";
import { Card, PageHeader, TierBadge } from "@/components/ui";

const REPO = "https://github.com/leonardosor/GTM_lab";

const ABOUT = [
  {
    title: "What it does",
    body: `Validate what you can prove, size the market from real New York City building records, model deal economics, then decide go or no-go. This demo runs it for ${BRAND.company}, a fictional company selling to buildings that face Local Law 97 fines.`,
    cta: "How it works",
    href: "/about",
  },
  {
    title: "Why use it",
    body: "Most GTM plans are opinions in a spreadsheet. Here every claim has an evidence tier, every market number traces back to a real building, and an AI CFO attacks the plan using only facts it can cite.",
    cta: "See the CFO review",
    href: "/red-team",
  },
  {
    title: "Who it's for",
    body: "Founders picking a first market, sales and marketing leads who need a plan they can defend, analysts stress-testing a thesis, and developers who want an MIT-licensed project to fork and rebrand.",
    cta: "Fork it on GitHub",
    href: REPO,
  },
];

export default function Home() {
  return (
    <>
      {BRAND.demo && (
        <section aria-labelledby="about-gtm-lab" className="mb-14 rounded-2xl border border-accent/30 bg-panel px-6 py-10 text-center sm:px-10 sm:py-14">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Open source · MIT licensed</p>
          <h2 id="about-gtm-lab" className="mx-auto mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Make go-to-market decisions on evidence, not opinions
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted text-pretty">
            GTM Lab takes a product from &ldquo;what can we prove?&rdquo; to &ldquo;should we do this, and how?&rdquo; in four steps, on real public data.
          </p>

          <div className="mx-auto mt-10 grid max-w-5xl gap-4 text-left md:grid-cols-3">
            {ABOUT.map((a) => (
              <div key={a.title} className="flex flex-col rounded-xl border border-line bg-bg p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">{a.title}</p>
                <p className="mt-2 flex-1 text-sm text-pretty">{a.body}</p>
                {a.href.startsWith("http") ? (
                  <a href={a.href} target="_blank" rel="noreferrer" className="mt-4 text-sm font-medium text-accent hover:underline">
                    {a.cta} ↗
                  </a>
                ) : (
                  <Link href={a.href} className="mt-4 text-sm font-medium text-accent hover:underline">
                    {a.cta} →
                  </Link>
                )}
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link href={FLOW[0].pages[0].href} className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:opacity-90">
              Start with step 1: {FLOW[0].label} →
            </Link>
            <Link href="/about" className="rounded-lg border border-line bg-bg px-5 py-2.5 text-sm font-semibold hover:border-accent">
              About this demo
            </Link>
            <a href={REPO} target="_blank" rel="noreferrer" className="rounded-lg border border-line bg-bg px-5 py-2.5 text-sm font-semibold hover:border-accent">
              View on GitHub ↗
            </a>
          </div>
        </section>
      )}

      <PageHeader kicker={`${BRAND.company} · B2B ICP & GTM`} title="Pick a first market and test it">
        Thesis: <strong className="text-ink">{BRAND.home.thesis}</strong>{" "}
        Use this workbench to pick target segments, map who buys, model deal economics, and list what still needs proof.
        {BRAND.demo && (
          <>
            {" "}
            <Link href="/about" className="text-accent hover:underline">
              What this demo is and how it was built →
            </Link>
          </>
        )}
      </PageHeader>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(TIERS) as Tier[]).map((t) => (
          <Card key={t} className="p-4">
            <TierBadge tier={t} />
            <p className="mt-2 text-sm text-muted">{TIERS[t].blurb}</p>
          </Card>
        ))}
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">Four bets to test</h2>
        <p className="mt-1 text-sm text-muted">Each bet has a test. None is proven yet, and the inputs are not verified pipeline data.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {BETS.map((b, i) => (
            <Card key={b.title}>
              <p className="text-xs font-semibold text-accent">BET {i + 1}</p>
              <h3 className="mt-1 font-semibold">{b.title}</h3>
              <p className="mt-2 text-sm text-muted">{b.body}</p>
              <p className="mt-3 border-t border-line pt-3 text-sm">
                <span className="font-medium">Test: </span>
                {b.test}
              </p>
            </Card>
          ))}
          <Card className="border-red/40">
            <p className="text-xs font-semibold text-red">WHAT COULD SINK IT</p>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              {BRAND.home.risks.map((k) => (
                <li key={k}>— {k}</li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">How to work through it</h2>
        <p className="mt-1 text-sm text-muted">
          Four steps from market opportunity to a GTM decision. Each answers one question and ends with a deliverable; the nav follows the same steps. Pages marked <AiBadge /> use AI.
        </p>
        <ol className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {FLOW.map((stage) => (
            <li key={stage.id} className="flex flex-col rounded-xl border border-line bg-panel p-4">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent/15 tabular-nums">{stage.n}</span>
                {stage.label}
              </p>
              <p className="mt-1 text-sm font-medium">{stage.question}</p>
              <p className="mt-1 text-xs text-muted">
                <span className="font-medium text-ink">You leave with: </span>
                {stage.deliverable}
              </p>
              <div className="mt-3 flex flex-1 flex-col gap-2">
                {stage.pages.map((pg) => (
                  <Link key={pg.href} href={pg.href} className="group rounded-lg border border-line bg-bg p-3 hover:border-accent">
                    <p className="flex items-center gap-1 text-sm font-semibold group-hover:text-accent">{pg.title}{pg.ai && <AiBadge />} →</p>
                    <p className="mt-0.5 text-xs text-muted">{pg.blurb}</p>
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
