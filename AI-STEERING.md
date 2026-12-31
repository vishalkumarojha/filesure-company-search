# AI steering and review

This account of the work distinguishes the applicant's instructions from the assistant's implementation and checks. It is a decision log. FileSure also requests original conversations.

## Who made which decisions?

The applicant selected a public repository and free infrastructure, requested research before implementation, challenged the generic first design, questioned the placeholder data, selected Shresth's portfolio as the main visual direction, and asked for reproducible evidence behind each number. The assistant proposed implementation options, wrote and tested code, and published revisions. The applicant then approved the comparison, search, quality and documentation upgrades.

## Evidence of corrections

| Observation | Verification | Change |
| --- | --- | --- |
| A six-row exploration made neighbouring numbers look like matches even with a complete identifier. | Search each of the 600 supplied CINs and require exactly the same row. | Give exact CIN equality exclusive precedence. |
| A native reset left the browser showing a stale count. | Search for Manthan Logistics and filter to Telangana, then reset. | [Write all three controls before rendering](https://github.com/vishalkumarojha/filesure-company-search/commit/a294a6e4310bcb2af47393e7f440857d52c1d192). |
| The original UI lacked a clear visual identity. | Compare the portfolios, then inspect the mobile layout at phone widths. | [Use file artwork, paper tones, strong type and compact mobile results](https://github.com/vishalkumarojha/filesure-company-search/commit/2d1b614b96eb836f5ed78ef553a13b3e125b4e76). |
| An automated assertion expected five results for the short Manthan query. | Check the CSV. Two additional companies have different legal suffixes. | Keep seven for the prefix and five for the full name. Fix the test instead of suppressing results. |
| Agro matched Aarohan through the prefix Aaro. | Count the original 74 rows and inspect the 15 unrelated ones. | [Restrict four-letter typo correction to whole words](https://github.com/vishalkumarojha/filesure-company-search/commit/96070704a17f8aebc036cd161ba251d7b250a10e). |
| The assistant misread 2000-12-05 as a May date in a proposed comparison. | Look up CIN U98736TG2000PTC157129 in the source. | Render 5 Dec 2000 from UTC. Assert both the raw date and the displayed value in separate tests. |
| The first expanded layout scored 72 for mobile performance in a local lab run. | Inspect the layout-shift report and loading state, then rerun three times. | Reserve results space, preload local dependencies and shorten the loading label. See [measurements](./BENCHMARKS.md). |

The app uses deterministic search. No user query is sent to an AI model. Using AI during development does not require adding an inference service to a registry lookup.

## Responding to the independent review

The applicant supplied an external audit and asked for corrections. Its reversed-word and missing-India tests challenged the original midpoint benchmark. Both failures reproduced. A separate key for alternatives preserved exact-match precedence. We also identified 20 parenthesised India cases in addition to the original 191. The expanded browser suite caught an initial six-result count for five direct matches and one alternative. The revised interface separates the two counts. See [audit results](./BENCHMARKS.md#expanded-retrieval-audit).

## Second independent review

The applicant supplied a second audit showing that a successful retrieval could still mislead a user. Reordering the first two words after omitting India returned all 211 intended companies, yet none were classified as alternatives. The new checks assert label and position separately from retrieval. The spelling correction now preserves inferred constraints, and identifier explanations distinguish recovery from literal equality. The review also prompted a focus check inside Recent. The team retained the single-edit limit and existing static architecture.
