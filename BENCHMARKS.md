# Measurements and limitations

## Query processing

Run `node benchmark.mjs` using Node 24. A local Linux x64 run on Node 24.24.0 measured a **0.614 ms median and 3.110 ms p95**. The proposed p95 budget was 100 ms for search computation. This is a local CPU measurement and does not measure typing-to-paint latency.

The benchmark loads and indexes once. It cycles through ten queries covering empty, broad, prefix, transposition, internal word, former name, combined filters, exact CIN, altered CIN and no match. It warms up with 100 calls, then times 1,000 calls, or 100 per query. Sorted observations 500 and 950 are the nearest-rank median and p95. Parsing, ranking and filtering are included. Network access, spelling hints, DOM creation and rendering are excluded. Hardware, load and query mix affect these results.

## Retrieval quality

Run `node audit.mjs`. The 4,720 changed test cases retain the intended record on the first page in every case. The first result is the intended record in 3,891 cases, or 82.44%. That leaves 829 cases where the user needs to inspect additional rows. See [the full method and field-level table](./README.md#retrieval-experiment) for the denominator, omitted unchanged edits and limitations.

These cases use one fixed edit position per value. They do not cover arbitrary phrasing or prove all returned matches are relevant. The results support keeping the CIN, date and comparison action visible instead of automatically opening the first hit.

## Mobile Lighthouse lab runs

Local HTTP server, Lighthouse 13.9.1, headless Chromium 158, mobile defaults. These runs measure the initial directory view without saved history. They are not field data from GitHub Pages.

| Run | Performance / 100 | Accessibility / 100 | Layout shift | Total blocking time |
| --- | ---: | ---: | ---: | ---: |
| Before reserving results space and preloading | 72 | 100 | 0.497 | 300 ms |
| After, first | 94 | 100 | 0 | 280 ms |
| After, second | 75 | 100 | 0 | 1,330 ms |
| After, third | 93 | 100 | 0 | 310 ms |

Median performance was **93**, below the aspirational 95 goal. Lighthouse flagged a slower CPU in the second and third post-change runs. The shift disappeared in all three. No claim of equivalent production speed or complete accessibility compliance follows from these scores. The next useful measurement is a trace of long tasks on a stable mobile test device.

With the server running, use a locally installed Chrome and the following command. Browser version and machine load will change the result.

```sh
npx --yes lighthouse@13.9.1 http://127.0.0.1:8182/ --only-categories=performance,accessibility --chrome-flags="--headless"
```
