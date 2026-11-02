# Rebranding the workbench

Everything company-specific lives in a **brand pack** under `src/brand/`. The vertical logic (NYC
building data, LL97 screening, grading, deal economics, market sizing) reads the pack and stays the
same for every brand.

## What a brand pack holds

| Field | Where it shows up |
| --- | --- |
| `id` | Prefix for browser storage keys and download file names |
| `appName`, `company` | Page title, header, plan export, AI prompts |
| `product` (`name`, `category`, `oneLiner`, `mechanism`, `valueLine`, `offer`) | Positioning statements, outreach drafts, the CFO red-team prompt, quote lines |
| `demo` | The banner and footer disclaimer; `null` for a private client deployment |
| `home` | The thesis and "what could sink it" list on the home page |
| `research` | Positioning, message pillars, buyer messages, sourced claims, open questions and sources (ICP page, AI co-author) |
| `evidence` | Case studies (with `benchmark` and `illustrative` flags), safe and unsafe claims, model variances (Evidence page, outreach, plan) |
| `pricing`, `quoteSplit` | Default price tiers by deal size and how a quote splits into line items |
| `strategy` | Alternatives with named, sourced vendors; positioning by buyer; the offer ladder; the talk track |
| `flagship` | The project named in pressure-test question p2 |
| `theme` | Accent colors for the light and dark themes |

## Add a brand

1. Copy `src/brand/clearline.ts` to `src/brand/<your-id>.ts` and rewrite the content. Keep ids that
   other data points at: the alternative ids (`do-nothing`, `full-replacement`, `igu-swap`,
   `secondary-glazing`, `film`, `hvac-first`), and the case-study ids segments cite in
   `src/data/segments.ts` (`references`).
2. Point `src/brand/index.ts` at the new pack.
3. Run `npm test`. `tests/brand.test.mts` checks that every claim has an evidence tier, that real
   case studies and named competitors carry public sources and dates, that illustrative ones don't,
   that prices step down with deal size, and that the accent colors pass WCAG AA in both themes.
4. If the new brand replaces a real client, put that client's names in the `BANNED` list in
   `tests/white-label.test.mts` so they can't creep back in.

## Mark what is real

- `benchmark: true` on a case study means public evidence about the category, usually another
  vendor's product. It needs a source URL.
- `illustrative: true` means invented demo data. It has no source, its caveat says so, the Evidence
  page labels it, and outreach drafts, the plan and the CFO review never count it as evidence.

## Change the vertical

Segments, personas, motions, bets, incentives and the LL97 logic live in `src/data/` and `src/lib/`.
They describe NYC building retrofits, not one company. A different vertical means editing those
files and the data snapshots in `src/data/*.json` (refreshed by `scripts/fetch-*.mjs`).
