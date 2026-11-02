# Testing plan: Deal economics

The economics page (`/economics`) feeds executive decisions, so a number on it is only right when the
model math, the formatting, and what the page shows all agree. This plan covers all three.

## Release gate

Run before every commit that touches `src/lib/economics.ts`, `src/lib/format.ts`, `src/lib/store.tsx`,
or `src/app/economics/`:

```sh
npm run check   # tsc --noEmit, eslint, unit tests
npm run build   # production build
```

Then do the manual QA in section 3 for any change to the page layout or copy.

## 1. Automated unit tests (`tests/economics.test.mts`)

They use Node's built-in test runner and native TypeScript, so there are no extra dependencies.

| Area | What is asserted |
| --- | --- |
| Penalty & limits | Penalty formula, floor at 0; stricter limit only from its start year; ignored if outside the analysis period; $214,400 stricter-limit relief at defaults |
| Scenario math | Year-1 savings; owner share + remainder = total at any capture; owner = whole building at 100% capture; payback = cost ÷ savings in the flat case; payback year = first year cumulative ≥ 0; NPV at 0% = lifetime − cost; NPV matches the annuity formula; NPV + cost independent of cost; IRR zeroes NPV; SIR; escalation/degradation compounding; replacement credit |
| Monotonicity | NPV rises with savings and capture, falls with cost and discount rate |
| Thresholds | NPV = 0 at max net cost, min savings %, min capture %; unreachable → NaN |
| Tornado | 7 drivers, sorted by swing, savings row matches the scenario engine |
| Financing | Amortization (zero rate, standard); off → levered = unlevered; 100% financed at the discount rate over the horizon → NPV unchanged; payments stop after the term; replacement credit lowers cash upfront |
| Deal cost | Tier boundaries, open-ended last tier, mobilization, program caps, net cost ≥ 0, custom price |
| Model checks | Warnings for no owner value, an out-of-horizon limit, out-of-order scenarios, implausible $/ft² |
| Formatting | `$999.6k → $1.00M`, no `-$0`, `—` for non-finite, years label |
| Fuzz | 500 seeded random cases: finite outputs, owner NPV ≤ whole-building NPV, cumulative columns reconcile to lifetime/NPV, penalty relief ≥ 0, payback within horizon or ∞ |

**Add a test when** you add an input, output, or check, or when you fix a bug: write a test that fails
before the fix.

## 2. Golden scenarios (regression reference)

Glass area is 60,000 ft² at the Whole-building tier ($26/ft² + $40k = **$1.60M** net, no incentives),
with the brand pack's default prices and glass-based savings. All other inputs are defaults unless
changed. Reset the workbench first; to start clean, clear `clearline-workbench-v1` in localStorage.

| # | Change from defaults | First cost | Owner Y1 | Payback | Owner NPV | Whole-bldg NPV | IRR | Break-even max cost / min savings / min capture |
| - | --- | --- | --- | --- | --- | --- | --- | --- |
| A | none | $1.60M | $0 (→ $94k under the stricter limit) | 21.0 yrs | −$793k | $2.15M | 1.4% | $807k / 17.4% / 27% |
| B | Owner capture 100% | $1.60M | $211k (→ $306k under the stricter limit) | 6.0 yrs | $2.15M | $2.15M | 17.8% | $3.75M / 3.8% / 27% |
| C | Windows due for replacement | −$8.60M | $0 | immediate | $9.41M | $12.35M | — | $11.01M / 0.0% / 0% |
| D | Both limits 5,000 t | $1.60M | $0 | > 25 yrs | −$1.60M | $1.34M | IRR < 0% | none / not reachable / 55% |

If one of these numbers moves without an intended model change, treat it as a bug.

## 3. Manual QA checklist (page)

**Headline and decision block**
- [ ] The four tiles match the golden row for each scenario A–D.
- [ ] The bottom-line sentence matches the case: positive NPV / owner-negative but whole-building-positive (A) / day-one ahead (C) / not viable even whole-building.
- [ ] Break-even values match the golden table; "none" and "not reachable" appear when expected.
- [ ] Warnings appear for A (penalty-only note, year-4 note) and D (no cash benefit warning).

**Inputs and draft/apply**
- [ ] Editing any input shows "Changes not applied", and the headline does **not** change until **Update model** is clicked.
- [ ] The energy OPEX bridge previews draft values and labels them "preview".
- [ ] After Update model, every section reflects the new values (headline, cash flow, sensitivity, tornado, financing, penalty, pricing).
- [ ] Number fields clamp to min/max (savings 0–100, capture 0–100, analysis period 1–50).
- [ ] Capture presets set 0 / 50 / 100 and highlight the active one.

**Tables and charts**
- [ ] The cash-flow table has one row per analysis year. The last cumulative cell equals lifetime benefit minus first cost, and the last discounted cell equals the headline NPV.
- [ ] The limit column steps down in the stricter-limit year.
- [ ] Sensitivity: an empty bar means no payback; the stress label matches the half-of-base row.
- [ ] Tornado: the solid line sits at base NPV, the dashed zero line appears only when the range crosses zero, and the largest swing is on top.
- [ ] Pricing table: percentages show "—" (not NaN) with 0 ft² glass.

**Financing**
- [ ] Off: the cash-flow table has no after-debt column.
- [ ] On, 100% financed at rate = discount rate, term = analysis period: levered NPV ≈ unlevered NPV.
- [ ] Negative years are counted and highlighted in the after-debt column.
- [ ] With windows due, cash upfront shows the replacement credit.

**Edge inputs**: no `NaN`, `Infinity`, or `-$0` anywhere on the page
- [ ] Glass 0 ft²; energy spend 0; savings 0%; savings 100%.
- [ ] Stricter-limit year 0, 1, and > analysis period.
- [ ] Discount rate 0%; negative escalation; analysis period 1 year.
- [ ] Incentives larger than gross cost (net cost floors at $0; warning shown).

**Persistence**
- [ ] Reload keeps applied inputs and open/closed sections.
- [ ] Old saved state (no `emissionsLimitLater`) loads with the stricter limit equal to the current limit, so no surprise penalty step appears.
- [ ] Reset returns to golden scenario A.

**Presentation**
- [ ] Light and dark themes are legible; warning colors are readable.
- [ ] At 375px width there's no horizontal page scroll (tables scroll inside their containers).
- [ ] Print preview: inputs controls hidden (`no-print`), headline and decision block on page 1.
- [ ] Keyboard: sections toggle with Enter/Space; charts have aria-labels.

**Cross-page consistency**
- [ ] `/plan` economics lines match the headline (payback, NPV, IRR).
- [ ] The `/tiers` payback column uses the same engine (cash-flow payback).

## 4. Known model limits (not bugs; disclose to executives)

- Emissions fall in proportion to whole-building energy savings; grid factors are static.
- The penalty rate is constant; LL97 2035+ limits, alternate compliance, and offsets are not modeled.
- The replacement baseline does not net out the energy gains of a conventional replacement.
- Taxes, depreciation, and the 179D deduction are not modeled unless entered as a verified incentive.
- The tornado varies one input at a time; it does not show combined downside.
