# Engineering decisions

| Choice | Alternative considered | Benefit and cost | Revisit when |
| --- | --- | --- | --- |
| Browser search over a fixed snapshot | Hosted database or search service | No backend credentials or remote query latency. Every visitor can read the entire dataset. | Records become confidential, frequently updated or too large to download. |
| Exact CIN first | Rank all neighbouring IDs together | Prevents a correct full ID being obscured by nearby numbers. A valid but unintended ID still resolves to itself. | The source contains multiple historical versions per ID. |
| One edit for retrieval | Broad similarity thresholds | Explainable spelling tolerance. Two unrelated errors can still miss. | A labelled query set supports comparing recall and false positives. |
| Four letters for whole-word correction, five for prefixes | Fuzzy matching at every length | Keeps Agro separate from Aarohan. Very short misspellings require more input. | New names introduce collisions. |
| Separate spelling suggestions | Automatic correction | Tokens of 4–5 letters allow one insertion, deletion or substitution. Tokens of 6–24 allow two, which also accommodates a swapped pair. Cap the work and leave the final choice to the user. | Tests reveal frequent missed words or misleading suggestions. |
| Two selected companies | A larger multi-company grid | Works in two columns on a phone. Additional candidates require another comparison. | Reviewers need bulk analysis. |
| Five local recent IDs | Account-based history | Convenient return visits with a small, clearable list. No cross-device synchronisation. Five is a UI budget, not a measured optimum. | Users need saved lists. |
| 20 results per page | Render 600 rows | 30 pages at full size, with bounded DOM updates. Export still includes the full filtered list. | Actual usage shows too much paging. |
| URL fragments | Server-stored shared searches | No share API or stored search history. Anyone with the link can read its terms. | Links need access control or expiry. |
| Status and location grammar | Runtime LLM | No cost or unpredictable inference. Only the documented word order is recognised. | Evidence supports additional grammar. |

The search cutoffs are engineering choices. FileSure's evaluation weights never affect retrieval.
