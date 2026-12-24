# ValueLens

How much should I ask for a used bag when listings disagree? ValueLens lets you review comparable sales, see which records influence the estimate, and compare a quick sale with a higher asking price.

This is a browser demo built with Next.js, React, TypeScript, Tailwind and Recharts. It uses a simulated handbag market with a fixed reference date of July 22, 2026. The prices, identification and fee assumptions are examples. Photos stay in browser memory. No account or API keys are required.

![A sample handbag valuation with simulated sales, price ranges and fee scenarios.](docs/preview.png)

_A sample handbag valuation with simulated sales, price ranges and fee scenarios._

## Run locally

Use Node 24 and npm from the repository root.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [the local app](http://127.0.0.1:3000).

## Try a comparison

1. Choose **Load sample details**. You can skip photos.
2. Keep the sample model, confirm the condition and open comparable sales.
3. Search for **Neverfull**. The engine excludes this different model even when its switch is on. Clear the search and switch off an eligible Speedy sale to see how the evidence count and range change.
4. Review the charts, generate a listing and export the result as JSON. Save, reload and reopen it in the dashboard to check the exclusions.

The dashboard stores up to 20 valuations in local browser storage. Anyone with the same browser profile can see them. Avoid private details and inspect exported reports before sharing.

## How the estimate works

- [Eligibility and valuation](src/lib/valuation/engine.ts) normalize sale price plus buyer shipping, reject incompatible records and flag outliers using the interquartile range or median absolute deviation. Missing exchange rates exclude foreign sales.
- [Matching](src/lib/valuation/match-score.ts) scores identifiers and attributes. Weight also depends on condition, sale age, source reliability and verification.
- [Statistics](src/lib/valuation/math.ts) use a weighted median for the center. Dispersion and effective sample size affect the range. The confidence score summarizes evidence quality. It has no calibrated probability interpretation.
- [The review flow](src/features/valuation/value-lens-app.tsx) runs the engine in the browser. The condition grade affects calculation. Detail checkboxes record observations.

## Tests

```sh
npm run verify
npx playwright install chromium
npm run test:e2e
npm run build
```

Vitest exercises valuation and service boundaries. Playwright runs a desktop and a mobile Chromium flow, including search, persistence across reload and checking the downloaded JSON.

## Scope and next experiment

The repository also contains experimental CSV and manual adapters, a model-response parser and a Supabase schema. These are separate from the demo. There is no live sales feed, remote photo analysis, hosted account or cloud storage in this version.

To evaluate the pricing rules, hold out a sale, use only earlier comparable sales, and compare absolute errors against a plain median. Report missing estimates separately. That evaluation has yet to be run.
