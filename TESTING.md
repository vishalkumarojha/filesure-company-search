# Verification guide

[GitHub Actions](https://github.com/vishalkumarojha/filesure-company-search/actions/workflows/verify.yml) · [First successful cross-browser run](https://github.com/vishalkumarojha/filesure-company-search/actions/runs/52980934939) · [Live width checks](https://vishalkumarojha.github.io/filesure-company-search/checks.html)

## Reproduce locally

The app needs no build. Use Node 24 for the scripts. Browser automation is a development dependency only.

```sh
node test.mjs
node audit.mjs
node benchmark.mjs
python3 -m http.server 8182 --bind 127.0.0.1
```

In another terminal from the same directory:

```sh
npm install --no-save --no-package-lock playwright@1.66.1
npx playwright install chromium firefox webkit
node browser-test.mjs
```

On Linux, the workflow uses Playwright's system dependency installer. Set ENGINE to chromium, firefox or webkit to isolate one engine.

## Coverage

| Layer | Checks |
| --- | --- |
| Snapshot | SHA-256 equality, 600 rows, unique IDs, expected header and malformed input |
| Retrieval | Every current name, populated former name, identifier, spelling variants, punctuation, long strings and ambiguity |
| Filters | 10 states × 4 statuses compared with a direct scan, plus combined text queries |
| Comparison | Verify the four differing fields, the December date, INR formatting, and selection across pages |
| Interface | 8 checks × 5 widths, spelling suggestions, arrow and Enter keys, Escape, recent history, page restoration and multi-page CSV export |
| Automation | Runs on pushes, pull requests and manual dispatch. The workflow has read-only repository permission. |

The local interaction suite passed on Chromium 158, Firefox 162 and WebKit 27.2. These are browser engines, not physical phones. A native screen reader and physical device evaluation remain separate work.

## Manual acceptance checks

1. Enter **Active Manthan Logistics in Telangana**. Select both records. Verify that only the CIN, former name, incorporation date and capital differ.
2. Copy the link and open it in a fresh tab. Confirm the two filtered records are restored and the selection is empty.
3. Enter **Chandkia** after Reset. Accept the spelling suggestion. Confirm that the query changes only after acceptance.
4. Search **Everline Foods**, inspect the highlighted alias, open the record and close it with Escape. Verify Recent and Clear history.
5. Export a result set larger than 20. Compare file rows excluding the header with the total across pages. The header download still provides the entire source CSV.
6. Test an unknown string, then remove only filters on a known company with a conflicting status. Distinguish these from a network failure by blocking the CSV locally and checking Retry.

## Audit regression checks

Run `node relevance.mjs` in addition to the original suites. Assertions cover source identity, sort order, duplicate suppression, all 132 repeated raw-name groups and field isolation. A two-error query and short fragments are diagnostic cases. They are reported separately from required single-edit retrieval.

The browser suite delays CSV delivery, simulates a failed response and Retry, types over a shared link, verifies accessible names using the full CIN, and tests manual choices after temporary location inference. It checks five exact Manthan buttons plus one distinct India alternative. Each dialog must retain the record identity. Screen reader task completion still needs human evaluation.

## Combined conditions

Run `node relevance.mjs` to check the leading full token set, retained target, India qualification, literal spelling precedence, terminal P Ltd, four CIN representations and absence of cross-field leakage. The malformed-CIN sweep checks the same explanation function the interface uses. The browser suite checks the rendered example, correction with inferred and manual filters, restoration after phrase deletion, and focus inside the reused Recent dialog. These cases complement the midpoint benchmark. They do not exhaust every possible combination of edits.
