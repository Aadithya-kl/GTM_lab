import Link from "next/link";
import { BRAND } from "@/brand";
import { BETS } from "@/data/bets";
import { FLOW } from "@/data/flow";
import { AiBadge } from "@/components/nav";
import { TIERS, type Tier } from "@/data/evidence";
import { Card, PageHeader, TierBadge } from "@/components/ui";

export default function Home() {
  return (
    <>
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

      {BRAND.demo && (
        <section className="mb-12 grid gap-4 lg:grid-cols-3">
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">What it is</p>
            <p className="mt-2 text-sm">
              GTM Lab is an open-source workbench for go-to-market decisions. It takes a product from &ldquo;what can we prove?&rdquo; to
              &ldquo;should we do this, and how?&rdquo; in four steps (validate, define, build, decide) on real public data instead of a blank
              slide deck. This demo runs it for {BRAND.company}, a fictional company selling to New York City buildings that face Local Law 97 fines.
            </p>
          </Card>
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Why use it</p>
            <p className="mt-2 text-sm">
              Most GTM plans are opinions in a spreadsheet. Here every claim carries an evidence tier, every market number traces back to a
              building in city records, and deal economics come with payback, NPV and an uncertainty range. An AI CFO attacks the plan, but
              only with facts it can cite, so you find the weak spots before a buyer does.
            </p>
          </Card>
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Who it&apos;s for</p>
            <p className="mt-2 text-sm">
              Founders and product leaders picking a first market. Sales and marketing leads who need an ICP, a target list and a talk track
              they can defend. Analysts and investors stress-testing a thesis. And developers who want a forkable, MIT-licensed starting
              point: swap one brand file and it&apos;s yours.
            </p>
            <p className="mt-3 text-sm">
              <a href="https://github.com/leonardosor/GTM_lab" target="_blank" rel="noreferrer" className="text-accent hover:underline">
                View the source on GitHub ↗
              </a>
            </p>
          </Card>
        </section>
      )}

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
