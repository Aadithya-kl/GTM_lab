"use client";

import Link from "next/link";
import { BRAND } from "@/brand";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { kickerFor } from "@/data/flow";
import { dealCost, scenario } from "@/lib/economics";
import { ADD_ONS, APPROVAL_DISCOUNT_PCT, CATEGORIES, hasAddOn, toggleAddOn, PRICE_SPLIT, TAX_MODES, defaultQuote, newLineId, normalizeQuote, quoteTotals, staleGlassLines, type Quote, type QuoteCategory, type QuoteFee, type QuoteLine, type TaxMode } from "@/lib/quote";
import { pricingOf, useWorkbench } from "@/lib/store";
import { usd, years } from "@/lib/format";
import { Card, PageHeader, TierBadge } from "@/components/ui";

const money = (x: number) => x.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const CATEGORY_COLOR: Record<QuoteCategory, string> = {
  materials: "bg-accent",
  labor: "bg-accent/50",
  equipment: "bg-ink/30",
  general: "bg-muted/45",
  reserve: "bg-ink/55",
};
const CUSTOMER_LABEL: Record<QuoteCategory, string> = {
  materials: "Materials",
  labor: "Labor",
  equipment: "Equipment & site conditions",
  general: "General conditions",
  reserve: "Allowances (spare units and contingency)",
};

type Totals = ReturnType<typeof quoteTotals>;
type SharedQuote = { quoteId: string; quote: Quote; updatedAt: number; updatedBy: string };
type QuoteConflict = SharedQuote | { noCurrent: true };

// List price → discounts → subtotal → tax → fees → out-the-door, shared by both views.
function TotalsBlock({ q, t, incentiveLines }: { q: Quote; t: Totals; incentiveLines: { name: string; amount: number }[] }) {
  const mode = TAX_MODES.find((m) => m.id === q.taxMode)!;
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm tabular-nums">
      <dt className="text-muted">List price</dt>
      <dd className="text-right">{usd(t.list)}</dd>
      <dt className="text-muted">Discounts ({t.discountPct.toFixed(1)}%)</dt>
      <dd className="text-right text-green">−{usd(t.discount)}</dd>
      <dt className="border-t border-line pt-1.5 font-semibold">Subtotal</dt>
      <dd className="border-t border-line pt-1.5 text-right font-semibold">{usd(t.contract)}</dd>
      <dt className="text-muted">
        Sales tax {q.taxMode === "exempt" ? "(exempt, Form ST-124)" : `${q.taxRatePct}% on ${q.taxMode === "materials" ? "materials" : "full charge"}`}
      </dt>
      <dd className="text-right">{usd(t.tax)}</dd>
      {q.taxMode !== "exempt" && <dd className="col-span-2 -mt-1 text-[11px] text-muted">{mode.note}; taxable amount {usd(t.taxBase)}</dd>}
      {t.fees.map(({ fee, amount }) => (
        <div key={fee.id} className="contents">
          <dt className="text-muted">{fee.description}</dt>
          <dd className="text-right">{usd(amount)}</dd>
        </div>
      ))}
      <dt className="border-t-2 border-ink pt-2 text-base font-semibold">Total, out the door</dt>
      <dd className="border-t-2 border-ink pt-2 text-right text-base font-semibold">{usd(t.outTheDoor)}</dd>
      {incentiveLines.length > 0 && (
        <>
          <dt className="col-span-2 mt-3 text-xs font-medium text-muted">Estimated incentives, paid to the owner after completion (not deducted from this invoice)</dt>
          {incentiveLines.map((x) => (
            <div key={x.name} className="contents">
              <dt className="text-muted">{x.name}</dt>
              <dd className="text-right text-green">−{usd(x.amount)}</dd>
            </div>
          ))}
          <dt className="border-t border-line pt-1.5 font-medium">Net cost after incentives</dt>
          <dd className="border-t border-line pt-1.5 text-right font-medium">{usd(t.netToCustomer)}</dd>
        </>
      )}
    </dl>
  );
}

const cellInput = "w-full rounded border border-transparent bg-transparent px-1.5 py-1 outline-none hover:border-line focus:border-accent focus:bg-bg";

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function QuotePage() {
  const { state, update } = useWorkbench();
  const router = useRouter();
  const i = state.econ;
  const deal = dealCost(i, pricingOf(state));
  const src = state.econSource;
  const preparedFor = src ? [src.owner, src.name].filter(Boolean).join(" · ") : "";
  const fresh = () => defaultQuote({ glassSqft: i.glassSqft, pricePerSqft: deal.pricePerSqft, mobilization: deal.mobilization, preparedFor, today: new Date() });
  const q: Quote = state.quote ? normalizeQuote(state.quote) : fresh();
  const t = quoteTotals(q, deal.incentiveTotal);
  // Same quote with every discount removed, so taxes and fees compare like for like.
  const tList = quoteTotals({ ...q, lines: q.lines.map((l) => ({ ...l, discountPct: 0 })) }, deal.incentiveTotal);
  const [view, setView] = useState<"edit" | "customer">("edit");
  const [sharedQuotes, setSharedQuotes] = useState<SharedQuote[]>([]);
  const [quoteVersion, setQuoteVersion] = useState<number | null>(null);
  const [quoteVersionId, setQuoteVersionId] = useState<string | null>(null);
  const [quoteSaveStatus, setQuoteSaveStatus] = useState("Loading team quotes…");
  const [quoteConflict, setQuoteConflict] = useState<QuoteConflict | null>(null);
  const stale = staleGlassLines(q, i.glassSqft);
  const activeIncentives = deal.lines.filter((l) => l.amount > 0);
  const incentiveLines = [
    ...activeIncentives.map(({ program, amount }) => ({ name: program.name, amount })),
    ...(i.incentives > 0 ? [{ name: "Other verified incentives", amount: i.incentives }] : []),
  ];
  const setFee = (id: string, patch: Partial<QuoteFee>) => save({ ...q, fees: q.fees.map((f) => (f.id === id ? { ...f, ...patch } : f)) });
  const addFee = () => save({ ...q, fees: [...q.fees, { id: newLineId(), description: "New fee", mode: "fixed", value: 0, on: true }] });
  const removeFee = (id: string) => save({ ...q, fees: q.fees.filter((f) => f.id !== id) });
  const printCustomer = () => {
    setView("customer");
    setTimeout(() => window.print(), 50);
  };

  const save = (next: Quote) => update((s) => ({ ...s, quote: next }));
  const setLine = (id: string, patch: Partial<QuoteLine>) => save({ ...q, lines: q.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const removeLine = (id: string) => save({ ...q, lines: q.lines.filter((l) => l.id !== id) });
  const addLine = (category: QuoteCategory) =>
    save({ ...q, lines: [...q.lines, { id: newLineId(), category, perGlassSqft: false, description: `New ${CATEGORIES.find((c) => c.id === category)!.label.toLowerCase()} item`, qty: 1, unit: "ea", listPrice: 0, discountPct: 0 }] });
  const discountAll = (pct: number) => save({ ...q, lines: q.lines.map((l) => ({ ...l, discountPct: pct })) });
  const syncGlass = () => save({ ...q, lines: q.lines.map((l) => (l.perGlassSqft ? { ...l, qty: i.glassSqft } : l)) });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/quotes").then(async (response) => {
      if (!response.ok) throw new Error("Could not load team quotes");
      return (await response.json()) as { quotes: SharedQuote[] };
    }).then(({ quotes }) => {
      if (!cancelled) {
        setSharedQuotes(quotes);
        setQuoteSaveStatus("Changes stay in this browser until saved to the team.");
      }
    }).catch(() => {
      if (!cancelled) setQuoteSaveStatus("Team quotes are unavailable right now.");
    });
    return () => { cancelled = true; };
  }, []);

  const saveToTeam = async (expectedUpdatedAt = q.number === quoteVersionId ? quoteVersion : null) => {
    setQuoteSaveStatus("Saving to team…");
    const response = await fetch("/api/quotes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ quote: q, expectedUpdatedAt }),
    }).catch(() => null);
    const result = await response?.json().catch(() => null);
    if (response?.status === 409) {
      setQuoteConflict(result?.current ?? { noCurrent: true });
      setQuoteSaveStatus("This quote changed in another session.");
      return;
    }
    if (!response?.ok) {
      setQuoteSaveStatus(result?.error ?? "Could not save the team quote.");
      return;
    }
    setQuoteVersion(result.updatedAt);
    setQuoteVersionId(q.number);
    setQuoteConflict(null);
    setQuoteSaveStatus(`Saved by you at ${new Date(result.updatedAt).toLocaleTimeString()}.`);
    const updated = { quoteId: q.number, quote: q, updatedAt: result.updatedAt, updatedBy: "You" };
    setSharedQuotes((list) => [updated, ...list.filter((item) => item.quoteId !== q.number)].slice(0, 100));
  };

  const loadSharedQuote = (item: SharedQuote) => {
    update((s) => ({ ...s, quote: normalizeQuote(item.quote) }));
    setQuoteVersion(item.updatedAt);
    setQuoteVersionId(item.quoteId);
    setQuoteConflict(null);
    setQuoteSaveStatus(`Loaded ${item.quoteId}, last saved by ${item.updatedBy}.`);
  };

  // Owner economics at list price vs this quote; incentives come off both.
  const listCase = scenario(i, i.savingsBase, tList.netToCustomer);
  const quoteCase = scenario(i, i.savingsBase, t.netToCustomer);
  const paybackText = (r: typeof listCase) => (r.incrementalCost <= 0 ? "immediate" : isFinite(r.paybackYears) ? years(r.paybackYears) : `> ${i.analysisYears} yrs`);

  const useInEconomics = () => {
    update((s) => ({
      ...s,
      useTierPricing: false,
      econ: { ...s.econ, productCostPerSqft: i.glassSqft > 0 ? Math.round((t.outTheDoor / i.glassSqft) * 100) / 100 : s.econ.productCostPerSqft },
    }));
    router.push("/economics");
  };

  const num = (v: string) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  return (
    <>
      <PageHeader kicker={kickerFor("/quote")} title="Build the quote, line by line">
        Starts from the deal in Economics: glass area, price tier and mobilization. Your draft saves in this browser; save it to the team to share it. Change any quantity, price or discount to see the effect on owner payback. <TierBadge tier="modeled" />
      </PageHeader>

      {!src && (
        <Card className="mb-4 border-warn/40">
          <p className="text-sm">
            <span className="font-semibold text-warn">No building loaded.</span> This quote uses the illustrative Economics inputs.{" "}
            <Link href="/accounts" className="text-accent hover:underline">Pick a real NYC building →</Link>
          </p>
        </Card>
      )}

      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-line bg-bg p-0.5" role="tablist" aria-label="Quote view">
          {(["edit", "customer"] as const).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded-md px-3 py-1 text-sm font-medium ${view === v ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}
            >
              {v === "edit" ? "Edit quote" : "Customer view"}
            </button>
          ))}
        </div>
        {view === "edit" && <span className="text-xs text-muted">Discount every line:</span>}
        {view === "edit" && [0, 5, 10, 15].map((p) => (
          <button key={p} onClick={() => discountAll(p)} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:border-accent hover:text-accent">{p}%</button>
        ))}
        <span className="ml-auto flex flex-wrap gap-2">
          <button
            onClick={() => {
              if (window.confirm("Rebuild the quote from the current Economics inputs? Your line edits will be lost.")) save(fresh());
            }}
            className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:text-ink"
          >
            Rebuild from Economics
          </button>
          <button onClick={printCustomer} className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent hover:text-accent">Print customer quote</button>
          <button onClick={useInEconomics} className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-accent-ink hover:opacity-90">Use quoted price in Economics →</button>
        </span>
      </div>

      <section className="no-print mb-5 rounded-xl border border-line bg-panel px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-48 flex-1">
            <p className="text-sm font-semibold">Team quotes</p>
            <p className="text-xs text-muted">{quoteSaveStatus}</p>
          </div>
          <button onClick={() => void saveToTeam()} className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-accent-ink hover:opacity-90">Save to team</button>
          <select aria-label="Load a team quote" defaultValue="" onChange={(event) => {
            const selected = sharedQuotes.find((item) => item.quoteId === event.target.value);
            if (selected && window.confirm(`Load ${selected.quoteId}? This replaces the current browser draft.`)) loadSharedQuote(selected);
            event.target.value = "";
          }} className="max-w-72 rounded-md border border-line bg-bg px-2 py-1.5 text-sm">
            <option value="">Load a saved quote…</option>
            {sharedQuotes.map((item) => <option key={item.quoteId} value={item.quoteId}>{item.quoteId} · {item.quote.preparedFor || "No customer"} · {item.updatedBy}</option>)}
          </select>
        </div>
        {quoteConflict && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
            {"noCurrent" in quoteConflict ? (
              <>
                <span className="mr-auto">The shared quote was removed before your save.</span>
                <button onClick={() => void saveToTeam(null)} className="rounded-md border border-warn/40 px-3 py-1.5 text-warn hover:border-warn">Save as new team quote</button>
              </>
            ) : (
              <>
                <span className="mr-auto">Latest saved version is from {quoteConflict.updatedBy}.</span>
                <button onClick={() => loadSharedQuote(quoteConflict)} className="rounded-md border border-line px-3 py-1.5 hover:border-accent">Load latest</button>
                <button onClick={() => void saveToTeam(quoteConflict.updatedAt)} className="rounded-md border border-warn/40 px-3 py-1.5 text-warn hover:border-warn">Replace with my draft</button>
              </>
            )}
          </div>
        )}
      </section>

      {stale.length > 0 && (
        <p className="no-print mb-4 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm">
          Glass quantity on the quote ({stale[0].qty.toLocaleString()} ft²) differs from Economics ({i.glassSqft.toLocaleString()} ft²).{" "}
          <button onClick={syncGlass} className="font-medium text-accent hover:underline">Match Economics</button>
        </p>
      )}

      {view === "customer" && (
        <section className="rounded-2xl border border-line bg-panel p-6 sm:p-8 print:border-0 print:p-0">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-2xl font-semibold tracking-tight">{BRAND.company}</p>
              <p className="text-sm text-muted">Glass-only window retrofit</p>
            </div>
            <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-sm">
              <dt className="text-muted">Quote</dt>
              <dd className="font-medium">{q.number}</dd>
              <dt className="text-muted">Issued</dt>
              <dd>{q.issuedOn}</dd>
              <dt className="text-muted">Valid until</dt>
              <dd>{addDays(q.issuedOn, q.validDays)}</dd>
            </dl>
          </div>
          <div className="grid gap-4 border-b border-line py-5 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Prepared for</p>
              <p className="mt-1 font-medium">{q.preparedFor || "—"}</p>
            </div>
            {src?.address && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Project site</p>
                <p className="mt-1">{src.address}</p>
                <p className="text-xs text-muted">BBL {src.bbl}</p>
              </div>
            )}
          </div>
          <table className="mt-4 w-full table-fixed text-sm">
            <colgroup>
              <col />
              <col className="w-[110px]" />
              <col className="w-[96px]" />
              <col className="w-[84px]" />
              <col className="w-[120px]" />
            </colgroup>
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th className="py-2 font-medium">Description</th>
                <th className="py-2 text-right font-medium">Quantity</th>
                <th className="py-2 text-right font-medium">Unit price</th>
                <th className="py-2 text-right font-medium">Discount</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            {CATEGORIES.filter((c) => t.byCategory[c.id].count > 0).map((c) => (
              <tbody key={c.id} className="tabular-nums">
                <tr>
                  <td colSpan={5} className="pt-3 pb-1 text-xs font-semibold uppercase tracking-wide">{CUSTOMER_LABEL[c.id]}</td>
                </tr>
                {t.lines
                  .filter((x) => x.line.category === c.id)
                  .map(({ line: l, list, discount, net }) => (
                    <tr key={l.id} className="border-b border-line/60 align-top">
                      <td className="py-1.5 pr-2">{l.description}</td>
                      <td className="py-1.5 text-right">{l.qty.toLocaleString()} {l.unit}</td>
                      <td className="py-1.5 text-right">{money(l.listPrice)}</td>
                      <td className="py-1.5 text-right text-green">{discount > 0 ? `−${l.discountPct}%` : ""}</td>
                      <td className="py-1.5 text-right">
                        {discount > 0 && <span className="block text-[11px] text-muted line-through">{usd(list)}</span>}
                        {usd(net)}
                      </td>
                    </tr>
                  ))}
                <tr>
                  <td colSpan={4} className="py-1.5 text-right text-xs text-muted">{CUSTOMER_LABEL[c.id]} subtotal</td>
                  <td className="py-1.5 text-right font-medium">{usd(t.byCategory[c.id].net)}</td>
                </tr>
              </tbody>
            ))}
          </table>
          <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_minmax(300px,380px)]">
            <div className="text-sm">
              {q.notes && (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Notes and terms</p>
                  <p className="mt-1 whitespace-pre-line">{q.notes}</p>
                </>
              )}
            </div>
            <TotalsBlock q={q} t={t} incentiveLines={incentiveLines} />
          </div>
          <p className="mt-6 border-t border-line pt-3 text-[11px] text-muted">
            Permit and street-use fees are estimates passed through at cost. Sales tax follows the job&apos;s classification; provide Form ST-124 if this is a capital improvement. Incentive amounts are estimates and depend on program approval.
          </p>
        </section>
      )}

      {view === "edit" && (
      <section className="rounded-2xl border border-line bg-panel">
        <div className="grid gap-4 border-b border-line p-5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs text-muted">
            Quote number
            <input value={q.number} onChange={(e) => save({ ...q, number: e.target.value })} className="mt-1 w-full rounded-md border border-line bg-bg px-2 py-1.5 text-sm text-ink" />
          </label>
          <label className="block text-xs text-muted">
            Issued
            <input type="date" value={q.issuedOn} onChange={(e) => save({ ...q, issuedOn: e.target.value })} className="mt-1 w-full rounded-md border border-line bg-bg px-2 py-1.5 text-sm text-ink" />
          </label>
          <label className="block text-xs text-muted">
            Valid for (days) · until {addDays(q.issuedOn, q.validDays)}
            <input type="number" min={1} value={q.validDays} onChange={(e) => save({ ...q, validDays: Math.max(1, num(e.target.value)) })} className="mt-1 w-full rounded-md border border-line bg-bg px-2 py-1.5 text-sm tabular-nums text-ink" />
          </label>
          <label className="block text-xs text-muted">
            Prepared for
            <input value={q.preparedFor} placeholder="Owner · building" onChange={(e) => save({ ...q, preparedFor: e.target.value })} className="mt-1 w-full rounded-md border border-line bg-bg px-2 py-1.5 text-sm text-ink" />
          </label>
          {src?.address && <p className="text-xs text-muted sm:col-span-2 lg:col-span-4">Site: {src.address} · BBL {src.bbl}</p>}
        </div>

        <div className="border-b border-line px-5 py-4">
          <div className="flex h-2.5 overflow-hidden rounded-full bg-panel-2" role="img" aria-label={CATEGORIES.map((c) => `${c.label} ${usd(t.byCategory[c.id].net)}`).join(", ")}>
            {CATEGORIES.map((c) => (
              <div key={c.id} className={CATEGORY_COLOR[c.id]} style={{ width: `${t.contract > 0 ? (t.byCategory[c.id].net / t.contract) * 100 : 0}%` }} />
            ))}
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORIES.map((c) => (
              <div key={c.id}>
                <dt className="flex items-center gap-1.5 text-xs text-muted">
                  <span className={`inline-block h-2 w-2 rounded-full ${CATEGORY_COLOR[c.id]}`} />
                  {c.label}
                </dt>
                <dd className="font-semibold tabular-nums">{usd(t.byCategory[c.id].net)}</dd>
                <dd className="text-xs text-muted tabular-nums">
                  {t.contract > 0 ? `${Math.round((t.byCategory[c.id].net / t.contract) * 100)}% of contract` : "—"}
                  {i.glassSqft > 0 && ` · ${money(t.byCategory[c.id].net / i.glassSqft)}/ft²`}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* The line-item table is wider than a phone; it scrolls inside the card. */}
        <div className="overflow-x-auto p-2 sm:p-3">
          <table className="w-full min-w-[600px] table-fixed text-sm">
            <colgroup>
              <col />
              <col className="w-[110px]" />
              <col className="w-[64px]" />
              <col className="w-[104px]" />
              <col className="w-[84px]" />
              <col className="w-[96px]" />
              <col className="w-[120px]" />
              <col className="no-print w-[32px]" />
            </colgroup>
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th className="px-2 py-2 font-medium">Line item</th>
                <th className="px-2 py-2 text-right font-medium">Qty</th>
                <th className="px-2 py-2 font-medium">Unit</th>
                <th className="px-2 py-2 text-right font-medium">List price</th>
                <th className="px-2 py-2 text-right font-medium">Discount</th>
                <th className="px-2 py-2 text-right font-medium">Net price</th>
                <th className="px-2 py-2 text-right font-medium">Amount</th>
                <th className="no-print" />
              </tr>
            </thead>
            {CATEGORIES.map((c) => {
              const rows = t.lines.filter((x) => x.line.category === c.id);
              const sub = t.byCategory[c.id];
              return (
                <tbody key={c.id} className="tabular-nums">
                  <tr className="bg-panel-2/60">
                    <td colSpan={8} className="px-2 py-1.5">
                      <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                        <span className={`inline-block h-2 w-2 rounded-full ${CATEGORY_COLOR[c.id]}`} />
                        {c.label}
                        <span className="font-normal normal-case tracking-normal text-muted">{c.hint}</span>
                      </span>
                    </td>
                  </tr>
                  {rows.map(({ line: l, list, net, netUnit }) => {
                const flagged = l.discountPct > APPROVAL_DISCOUNT_PCT;
                return (
                  <tr key={l.id} className="border-b border-line align-top">
                    <td className="px-1 py-1.5">
                      <input aria-label="Line item" value={l.description} onChange={(e) => setLine(l.id, { description: e.target.value })} className={cellInput} />
                    </td>
                    <td className="px-1 py-1.5">
                      <input aria-label="Quantity" type="number" min={0} value={l.qty} onChange={(e) => setLine(l.id, { qty: Math.max(0, num(e.target.value)) })} className={`${cellInput} text-right`} />
                    </td>
                    <td className="px-1 py-1.5">
                      <input aria-label="Unit" value={l.unit} onChange={(e) => setLine(l.id, { unit: e.target.value })} className={cellInput} />
                    </td>
                    <td className="px-1 py-1.5">
                      <input aria-label="List price" type="number" min={0} step={0.01} value={l.listPrice} onChange={(e) => setLine(l.id, { listPrice: Math.max(0, num(e.target.value)) })} className={`${cellInput} text-right`} />
                    </td>
                    <td className="px-1 py-1.5">
                      <span className={`flex items-center rounded border ${flagged ? "border-warn bg-warn/10" : "border-transparent"}`}>
                        <input
                          aria-label="Discount percent"
                          type="number"
                          min={0}
                          max={100}
                          step={0.5}
                          value={l.discountPct}
                          onChange={(e) => setLine(l.id, { discountPct: Math.min(100, Math.max(0, num(e.target.value))) })}
                          className={`${cellInput} text-right`}
                        />
                        <span className="pr-1.5 text-xs text-muted">%</span>
                      </span>
                      {flagged && <span className="mt-0.5 block text-right text-[11px] text-warn">needs approval</span>}
                    </td>
                    <td className="px-2 py-2.5 text-right">{money(netUnit)}</td>
                    <td className="px-2 py-2.5 text-right">
                      <span className="font-medium">{usd(net)}</span>
                      {net !== list && <span className="block text-[11px] text-muted line-through">{usd(list)}</span>}
                    </td>
                    <td className="no-print px-1 py-2 text-right">
                      <button onClick={() => removeLine(l.id)} aria-label={`Remove ${l.description}`} className="rounded px-1 text-muted hover:text-red">×</button>
                    </td>
                  </tr>
                );
                  })}
                  <tr className="no-print">
                    <td colSpan={8} className="px-2 py-1">
                      <button onClick={() => addLine(c.id)} className="text-xs text-accent hover:underline">+ Add {c.label.toLowerCase()} line</button>
                    </td>
                  </tr>
                  {sub.count > 0 && (
                    <tr className="border-b border-line text-sm">
                      <td colSpan={6} className="px-2 py-1.5 text-right text-xs text-muted">
                        {c.label} subtotal{sub.discount > 0 && <> · {usd(sub.discount)} discount</>}
                      </td>
                      <td className="px-2 py-1.5 text-right font-semibold">{usd(sub.net)}</td>
                      <td className="no-print" />
                    </tr>
                  )}
                </tbody>
              );
            })}
          </table>
        </div>

        <div className="border-t border-line p-5">
          <p className="text-sm font-semibold">Equipment, inspections and special conditions</p>
          <p className="mt-0.5 text-xs text-muted">Tick what this site needs; each adds an editable line under Equipment &amp; site conditions. Rates are placeholders to confirm with vendors.</p>
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            {(["Equipment rental", "Inspections and testing", "Extra labor and conditions"] as const).map((group) => (
              <div key={group}>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{group}</p>
                <ul className="mt-1.5 space-y-1">
                  {ADD_ONS.filter((a) => a.group === group).map((a) => {
                    const on = hasAddOn(q, a.id);
                    return (
                      <li key={a.id}>
                        <label className={`flex cursor-pointer items-start gap-2 rounded-md border px-2.5 py-1.5 text-sm ${on ? "border-accent bg-accent/5" : "border-line hover:border-accent/50"}`}>
                          <input type="checkbox" className="mt-1" checked={on} onChange={() => save(toggleAddOn(q, a.id))} />
                          <span className="min-w-0 flex-1">
                            <span className="block">{a.description}</span>
                            <span className="block text-[11px] text-muted">
                              {a.qty.toLocaleString()} {a.unit} × {usd(a.listPrice)} · {a.when}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-line p-5">
          <p className="text-sm font-semibold">Taxes and fees</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,320px)_120px]">
            <label className="block text-xs text-muted">
              Sales tax treatment
              <select value={q.taxMode} onChange={(e) => save({ ...q, taxMode: e.target.value as TaxMode })} className="mt-1 w-full rounded-md border border-line bg-bg px-2 py-1.5 text-sm text-ink">
                {TAX_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </label>
            <label className="block text-xs text-muted">
              Tax rate (NYC)
              <span className="mt-1 flex items-center rounded-md border border-line bg-bg">
                <input type="number" min={0} step={0.001} value={q.taxRatePct} disabled={q.taxMode === "exempt"} onChange={(e) => save({ ...q, taxRatePct: Math.max(0, num(e.target.value)) })} className="w-full bg-transparent px-2 py-1.5 text-sm tabular-nums text-ink outline-none disabled:opacity-50" />
                <span className="pr-2 text-xs">%</span>
              </span>
            </label>
          </div>
          <table className="mt-4 w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="w-8 pb-1 font-medium">On</th>
                <th className="pb-1 font-medium">Fee (passed through, not discounted or taxed)</th>
                <th className="w-[96px] pb-1 font-medium">Basis</th>
                <th className="w-[110px] pb-1 text-right font-medium">Value</th>
                <th className="w-[110px] pb-1 text-right font-medium">Amount</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {q.fees.map((f) => {
                const amount = f.mode === "pct" ? t.contract * (f.value / 100) : f.value;
                return (
                  <tr key={f.id} className={`border-t border-line ${f.on ? "" : "text-muted"}`}>
                    <td className="py-1"><input type="checkbox" aria-label={`Include ${f.description}`} checked={f.on} onChange={(e) => setFee(f.id, { on: e.target.checked })} /></td>
                    <td className="py-1"><input aria-label="Fee description" value={f.description} onChange={(e) => setFee(f.id, { description: e.target.value })} className={cellInput} /></td>
                    <td className="py-1">
                      <select aria-label="Fee basis" value={f.mode} onChange={(e) => setFee(f.id, { mode: e.target.value as QuoteFee["mode"] })} className="rounded border border-line bg-bg px-1 py-1 text-xs">
                        <option value="fixed">$ fixed</option>
                        <option value="pct">% of subtotal</option>
                      </select>
                    </td>
                    <td className="py-1"><input aria-label="Fee value" type="number" min={0} step={f.mode === "pct" ? 0.1 : 100} value={f.value} onChange={(e) => setFee(f.id, { value: Math.max(0, num(e.target.value)) })} className={`${cellInput} text-right`} /></td>
                    <td className="py-1 text-right">{f.on ? usd(amount) : "—"}</td>
                    <td className="py-1 text-right"><button onClick={() => removeFee(f.id)} aria-label={`Remove ${f.description}`} className="rounded px-1 text-muted hover:text-red">×</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <button onClick={addFee} className="mt-2 text-xs text-accent hover:underline">+ Add fee</button>
        </div>

        <div className="grid gap-6 border-t border-line p-5 lg:grid-cols-[1fr_minmax(300px,400px)]">
          <div className="text-xs text-muted">
            <label className="block">
              Notes and terms
              <textarea
                rows={4}
                value={q.notes}
                placeholder="Scope, exclusions, payment terms, warranty…"
                onChange={(e) => save({ ...q, notes: e.target.value })}
                className="mt-1 w-full rounded-md border border-line bg-bg p-2 text-sm text-ink"
              />
            </label>
            <p className="mt-2">
              Default lines split the {state.useTierPricing ? `${deal.tier.name} tier` : "custom"} price of ${deal.pricePerSqft}/ft² into materials {Math.round(PRICE_SPLIT.filter((x) => x.category === "materials").reduce((a, x) => a + x.share, 0) * 100)}%, labor {Math.round(PRICE_SPLIT.filter((x) => x.category === "labor").reduce((a, x) => a + x.share, 0) * 100)}% and reserve {Math.round(PRICE_SPLIT.filter((x) => x.category === "reserve").reduce((a, x) => a + x.share, 0) * 100)}% (placeholder shares), plus mobilization. Discounts over {APPROVAL_DISCOUNT_PCT}% are flagged for approval.
            </p>
          </div>

          <TotalsBlock q={q} t={t} incentiveLines={incentiveLines} />
        </div>
      </section>
      )}

      {view === "edit" && t.needsApproval.length > 0 && (
        <p className="mt-3 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm">
          {t.needsApproval.length} line{t.needsApproval.length > 1 ? "s" : ""} discounted over {APPROVAL_DISCOUNT_PCT}%: {t.needsApproval.map((l) => l.description).join(", ")}. Get sign-off before sending.
        </p>
      )}

      {view === "edit" && (
      <Card className="no-print mt-6">
        <h2 className="font-semibold">What this quote does to the owner&apos;s case</h2>
        <p className="mt-1 text-xs text-muted">Base savings ({i.savingsBase}%), owner capture {i.ownerEnergyCapturePct}%, {i.analysisYears} yrs at {i.discountRatePct}%. Both columns include tax and fees; incentives come off both.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm tabular-nums">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="pb-2 font-medium" />
                <th className="pb-2 text-right font-medium">At list price</th>
                <th className="pb-2 text-right font-medium">This quote</th>
                <th className="pb-2 text-right font-medium">Change</th>
              </tr>
            </thead>
            <tbody>
              {[
                { label: "Out-the-door total", a: tList.outTheDoor, b: t.outTheDoor, fmt: usd, better: "lower" },
                { label: "Net after incentives", a: tList.netToCustomer, b: t.netToCustomer, fmt: usd, better: "lower" },
                { label: "Owner first cost", a: listCase.incrementalCost, b: quoteCase.incrementalCost, fmt: usd, better: "lower" },
                { label: "Owner lifecycle NPV", a: listCase.npv, b: quoteCase.npv, fmt: usd, better: "higher" },
                { label: "Whole-building NPV", a: listCase.wholeBuildingNpv, b: quoteCase.wholeBuildingNpv, fmt: usd, better: "higher" },
              ].map((row) => {
                const delta = row.b - row.a;
                const good = row.better === "higher" ? delta > 0 : delta < 0;
                return (
                  <tr key={row.label} className="border-t border-line">
                    <td className="py-2">{row.label}</td>
                    <td className="py-2 text-right text-muted">{row.fmt(row.a)}</td>
                    <td className="py-2 text-right font-medium">{row.fmt(row.b)}</td>
                    <td className={`py-2 text-right ${delta === 0 ? "text-muted" : good ? "text-green" : "text-warn"}`}>{delta === 0 ? "—" : `${delta > 0 ? "+" : "−"}${usd(Math.abs(delta))}`}</td>
                  </tr>
                );
              })}
              <tr className="border-t border-line">
                <td className="py-2">Owner payback</td>
                <td className="py-2 text-right text-muted">{paybackText(listCase)}</td>
                <td className="py-2 text-right font-medium">{paybackText(quoteCase)}</td>
                <td className="py-2" />
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          &ldquo;Use quoted price in Economics&rdquo; switches Economics to a custom price of {i.glassSqft > 0 ? money(t.outTheDoor / i.glassSqft) : "—"}/ft² (out-the-door: mobilization, tax and fees included) so every chart there reflects this quote.
        </p>
      </Card>
      )}
    </>
  );
}
