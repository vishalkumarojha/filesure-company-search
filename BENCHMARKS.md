# Measurements and limitations

## Query processing

Run `node benchmark.mjs` using Node 24. A local Linux x64 run on Node 24.24.0 measured a **0.614 ms median and 3.110 ms p95**. The superseded initial p95 budget was 100 ms for search computation. This is a local CPU measurement and does not measure typing-to-paint latency.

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

## Expanded retrieval audit

Baseline commit 62fa9ad missed every reversed and omitted-India source row in a local reproduction. Run `node relevance.mjs` for the revised results. Each row is an intended CIN even when several companies can legitimately answer a query. Recall@20 measures the share of cases containing that CIN within the first 20. Mean reciprocal rank (MRR) averages 1 / position with zero for misses.

| Transformation | Cases | First | In first 20 | MRR | Empty | Largest set |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Exact CIN | 600 | 600 | 600 | 1.0000 | 0 | 1 |
| Registered name | 600 | 424 | 600 | 0.8391 | 0 | 6 |
| Former name | 90 | 36 | 90 | 0.6556 | 0 | 6 |
| First two words | 600 | 260 | 600 | 0.6610 | 0 | 7 |
| Three-letter second-word prefix | 600 | 260 | 600 | 0.6610 | 0 | 10 |
| Third letter removed from second word | 600 | 260 | 600 | 0.6610 | 0 | 7 |
| Reverse first two words | 600 | 260 | 600 | 0.6610 | 0 | 7 |
| Omit India | 191 | 52 | 191 | 0.5442 | 0 | 6 |
| Omit (India) | 20 | 8 | 20 | 0.6433 | 0 | 5 |
| Initial character replaced | 600 | 417 | 600 | 0.8330 | 0 | 5 |
| Final character replaced | 600 | 417 | 600 | 0.8330 | 0 | 5 |
| Initial and final characters replaced | 600 | 0 | 0 | 0 | 600 | 0 |

In the omission suites a first result may itself be a labelled alternative. It never becomes an exact legal-name hit. The two-error test deliberately exceeds the one-edit budget. Suggested corrections are not counted. The original 4,720 changed midpoint tests retain their previous results.

**Short-query stress test.** Define relevance narrowly as Agro being the second registered word. Of those 54 records, Agro, Gro and Agr retain 54 each, Aro retains three and Ago retains zero. Precision@10 is 1.0, 1.0, 1.0, 0.3 and 0 respectively, counting empty slots as misses. The label intentionally excludes historical matches and is not general relevance evidence. Keep short fuzzy matching conservative pending broader labels.

**Latency.** A local 1,000-operation run of the expanded ranking measured 0.513 ms median and 2.821 ms p95. The new browser test times input, synchronous rendering and forced layout with ten warmups and 100 measured samples per engine. Local p95 values were 14.6 ms in Chromium, 13 ms in Firefox and 19 ms in WebKit. These exclude final paint. Budgets of 10 ms for search and 50 ms for the browser are engineering targets, not hiring criteria.

**Repeat mobile lab checks after the audit fixes.** Three local Lighthouse runs scored 88, 78 and 90 for performance (median 88, below the proposed 90 budget), 100 for accessibility and zero layout shift in all three. Blocking times were 470, 1,010 and 400 ms. The earlier measurements above are historical. Shared CPU availability varied, so these results alone cannot isolate the effect of the ranking changes.

## Combined regression results

Current local release measurements below supersede the earlier performance budgets. Retain the earlier runs as historical evidence of variability. Browser times include the synchronous handler and forced layout, excluding final paint.

| Metric | Current budget | Latest local measurement |
| --- | ---: | ---: |
| Node search p95 | ≤10 ms | 4.090 ms, median 1.016 ms |
| Browser p95 | ≤50 ms | Chromium 17.7 ms, Firefox 18 ms, WebKit 15 ms |
| Mobile Lighthouse performance median | ≥90 | 90 from 90, 99, 82 |
| Layout shift | ≤0.1 | 0 in each run |

All three mobile runs scored 100 on automated accessibility. Blocking times were 420, 130 and 760 ms. A separate Node run concurrent with other tests recorded 7.110 ms p95. These observations are local lab data, not service guarantees.

| Check | Outcome |
| --- | --- |
| Reversed full names | 600/600 source rows within 20. The first row had an equivalent complete registered token set in all 600 cases. |
| Reverse and omit India | 211/211 source rows retained as alternatives, zero promoted to direct matches |
| Literal registered name | First row preserves the original spelling in 600/600 cases. Multiple CINs can still tie. |
| Terminal P Ltd | 506/506 intended rows retained within 20 |
| Unexpected !? inserted after character nine | 600/600 retrieved, zero exact labels |
| Cross-field synthetic names | Zero source-row leaks in 758 attempts |
| Active Logistcis in Telangana | Four results before and after accepting the correction |

The same controlled midpoint experiment still returns 3,891 intended rows first out of 4,720. The distinct full-name top-one numbers above changed because the tie-break now favours literal punctuation.
