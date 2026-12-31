# Research behind the search experience

## Starting question

Would showing one row per registered name be enough for someone matching a company against a document? Grouping the supplied records gives a direct counterexample. Of 600 rows, 308 share a registered name, and even the same name, state and status can describe two companies.

| Evidence | Design response |
| --- | --- |
| 600 unique identifiers but 424 distinct current names | Use CIN as identity. Never merge name duplicates. |
| 90 populated former-name fields and 86 distinct former names | Preserve the current name and explain the alias underneath. |
| Two active Manthan Logistics Private Limited records in Telangana | Offer field comparison, including dates, former names and capital. |
| 261 companies are outside Active status | Start with all statuses and explain when a filter hides results. |
| All 600 rows fit in 61,117 bytes | Load one snapshot. Retain all matches for export while rendering a single page. |

The two-company example has four differing fields. The earlier business was incorporated on 23 Oct 1997 with ₹4,29,00,000 paid up. The second was incorporated on 5 Dec 2000 with ₹3,28,00,000 paid up. The difference is ₹1,01,00,000. Capital can help distinguish records, but it cannot establish legal identity.

## Reference trail

- [Original data](https://careers.filesure.in/public/data/companies.csv) and [local audit](./audit.mjs) support the counts. They describe fictional exercise data only.
- [Elastic fuzzy query reference](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-fuzzy-query) describes edit types. The four- and five-character cutoffs are local decisions, tested against this dataset.
- [Stanford IR text](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html) motivates distinguishing retrieval from ordering. The [benchmark](./BENCHMARKS.md) uses known source rows rather than human relevance judgements.
- [W3C reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), [status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) and [modal guidance](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) informed narrow layouts, live counts and keyboard recovery.
- [Shresth's portfolio](https://thisisshresth.vercel.app/) supplied the main visual reference after applicant review. [Vishal's portfolio](https://vishalojha628.vercel.app/) informed hierarchy. The original file illustration, lighter mobile header and restrained use of accents keep the query prominent.

These are source analysis, reference review and controlled experiments. No interviews or real-user traffic measurements were conducted.
