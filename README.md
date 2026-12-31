# FileSure · Company search

[Open the live directory](https://vishalkumarojha.github.io/filesure-company-search/)

Find a fictional company from an old invoice, a slightly misspelled name or a company identification number (CIN). All search and filtering happens inside the browser.

## Why identity comes first

The [supplied dataset](https://careers.filesure.in/public/data/companies.csv) contains 600 unique CINs and just 424 distinct current names. **308 records share their name with at least one other company.** There are 90 records with a former name, ten states and four statuses. These counts come from grouping the CSV by the original field values.

Try **Manthan Logistics Private Limited**. Five records have this exact name. Even after selecting Telangana and Active, two remain. The 1997 and 2000 incorporation dates and the distinct CINs distinguish them. That is why each row exposes both fields. On a narrow screen the same fields stack under the name.

| Try | What to check |
| --- | --- |
| Everline Foods | Quillon Agro India Private Limited appears with evidence of its former name. |
| Chandkia | The swapped letters still find Chandika. Approximate results are labelled. |
| U63241UP2023PTC100000 | Only the exact CIN appears. |
| Manthan Logistics Pvt Ltd → Telangana → Strike Off | Clear filters to recover results without retyping. |
| A long string of question marks | An empty state offers a fresh search. |

## How a query becomes a result

1. **Load once.** app.mjs fetches the bundled CSV. search.mjs checks the header, record shape and unique CINs and prepares three keys per record. The UI checks the expected size. Failure exposes a retry action.
2. **Normalise.** Fold case, expand Pvt and Ltd, then remove separators. Display the original values. Keep the current and former names separate so the user can see which matched.
3. **Rank.** A complete CIN has an exclusive match. Otherwise order exact, prefix, substring and approximate matches. Break ties by field, name and CIN. A single record appears once, even when multiple fields match.
4. **Limit mistakes.** For queries of four characters or more, compare prefixes within one insertion, deletion, substitution or adjacent swap. Show a possible-match label. Avoid fuzzy expansion of short fragments. Inputs longer than 100 normalised characters produce no results.
5. **Filter and render.** Intersect state and status with ranked hits. Distinguish no textual match from a filter conflict. Announce counts through a polite live region. Insert values as text and append 20 results at a time.

## Design and engineering decisions

- A centred autocomplete hid distinguishing evidence. A card grid made CINs difficult to compare. A directory with aligned columns keeps the relevant evidence together. [Directory studies](https://dribbble.com/search/company-directory) and [Karina Lapko’s search and filter flow](https://dribbble.com/shots/27925465-Senior-Care-Directory-Search-Filters-Agency-Profiles) informed the layout and recovery states.
- [Elastic’s fuzzy query reference](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-fuzzy-query) describes the four edit operations. The local implementation compares strings directly. It requires no Elasticsearch instance, API key or paid service.
- [W3C status message guidance](https://www.w3.org/WAI/WCAG21/Understanding/status-messages) informed the count announcement. This is not a claim of full accessibility conformance.
- The first prototype allowed near matches alongside a complete number. With six sequential sample IDs, one correct identifier could bring back all six. The exact-CIN shortcut fixes that. The regression suite checks every supplied CIN.
- The current scan visits three keys per row and sorts matching records. For this snapshot the source file is about 61 KB. For a much larger directory, measure input latency and consider indexed server-side lookup.
- Scope limits include one edit at the beginning of a field or within its matched prefix, Latin alphanumeric keys, and the supplied unquoted CSV format. A quoted CSV requires a general parser. Paid-up capital is retained in the source but omitted from the comparison view.

## Run and test

No package install or build is required. From this directory run:

```sh
node test.mjs
python3 -m http.server 8000
```

Visit http://localhost:8000/ over HTTP so the browser can load modules and fetch the CSV. Tests use the Node standard library and check every CIN, current and former name, deletion variants, ambiguous records, filter conflicts, four typo types and edge inputs.

GitHub Pages publishes the main branch root. The data is fictional and unsuitable for legal verification.
