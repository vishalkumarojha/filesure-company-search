# FileSure · Find a company

[Search the directory](https://vishalkumarojha.github.io/filesure-company-search/) · [Download the CSV](./companies.csv) · [Run browser checks](https://vishalkumarojha.github.io/filesure-company-search/checks.html) · [Inspect the tests](./test.mjs)

**Can you identify a company from an old invoice?** Enter **Everline Foods**. The directory shows **Quillon Agro India Private Limited**, its former name, and the reason it matched. Open the record to verify the CIN and see its paid-up capital. All records in this exercise are fictional.

## Compare two companies

[Open the two Telangana matches](https://vishalkumarojha.github.io/filesure-company-search/#q=Manthan+Logistics&state=Telangana&status=Active&page=1) or type **Active Manthan Logistics in Telangana**. Tick both records, then choose **Compare**. The companies share a name, state and status. The comparison highlights their different identifiers, former names, incorporation dates and paid-up capital.

- **Copy link** restores the current query, filters and page. **Export results** downloads every match. **Download CSV** gets the original file.
- **Recent** keeps the last five opened records on this device. Clear history removes them.
- Press **/** to focus search, **↓** or **↑** to navigate results, **Enter** to open a record and **Escape** to close it.

### Project documentation

[Read the AI audit conversation](./ai-chats/filesure-project.md) · [AI steering](./AI-STEERING.md) · [Architecture diagram](./ARCHITECTURE.md) · [Research](./RESEARCH.md) · [Decision record](./DECISIONS.md) · [Benchmarks](./BENCHMARKS.md) · [Testing and CI](./TESTING.md)

## A one-minute product review

| Try this | Expected behaviour | What it demonstrates |
| --- | --- | --- |
| Open the directory without typing | 600 records, 20 per page | Browse before searching |
| Search for Manthan Logistics | Seven results | The prefix includes two other legal forms |
| Add Private Limited | Five results with the same registered name | Matching names are kept separate |
| Choose Telangana and Active | Two records, incorporated in 1997 and 2000 | Dates and CINs distinguish even the closest pairs |
| Switch to Strike Off | Clear filters restores the five matches | A filter conflict preserves the query |
| Reset, then enter U63241UP2023PTC100000 | One exact record | Identifiers take precedence |
| Try Chandkia, Logistcis or Everline Foods Ptv Ltd | Possible matches show which field to check | Transposed letters in names, interior words and suffixes |
| Paste 10,000 x characters | A hint to shorten the query and a clear button | Very long input stays within the control |

## When the remembered name is incomplete

Search **Logistics Manthan** to recover all seven candidates even when the word order changes. Try **Kaveriya Trading Private Limited** to see why exact matches can still be ambiguous. A separate **Similar registered names** group preserves the company with India in its name. The primary count excludes this group. Export includes both groups.

[Expanded retrieval tests](./relevance.mjs) · [Independent audit follow-up](./BENCHMARKS.md#expanded-retrieval-audit) · [Search state](./state.mjs)

Try **Logistics Manthan Private Limited**. Five direct records appear before the separately marked India alternative. For **Active Logistcis in Telangana**, accept the spelling suggestion and verify that four results remain. See [combined regression results](./BENCHMARKS.md#combined-regression-results).

## Review criteria

The point values come from the FileSure candidate brief. They sum to 100, so each point is one percentage point of the available score. They describe the evaluation rubric. No rubric weight participates in result ordering, and no score is claimed.

| Area | Points | Evidence in this project |
| --- | ---: | --- |
| AI steering | 35 | Decision log below, rejection of the first UI, failure cases and commit history. [Audit conversation](./ai-chats/filesure-project.md) with all three requests and responses. |
| System architecture | 20 | Data flow, module boundaries, ranking, performance and alternatives |
| Functionality | 20 | [Deterministic tests](./test.mjs), [retrieval experiment](./audit.mjs), [browser checks](./checks.html) |
| Presentation | 15 | Reproducible examples and an end-to-end trace. A personal walkthrough is required separately. |
| Design | 10 | Responsive layouts, match evidence, accessible controls and recovery states |

## AI steering and decision history

The applicant set the brief, selected references and reviewed the output. The AI assistant implemented the code, generated tests and ran checks. Search itself runs without an AI service. The following is a summary of design and implementation decisions, not a conversation export.

| Direction or observation | Decision and reason | Checkable evidence |
| --- | --- | --- |
| The applicant requested free infrastructure and a public repository. | Bundle the supplied snapshot and use a static site. A database and an inference service would add credentials, latency and failure modes for a small fixed list. | [Source data](./companies.csv) and [browser entry point](./app.mjs) |
| The applicant questioned whether the app still used prototype data. | Compare the published file to the original download. Make the CSV visible to users. The six-record exploratory prototype is excluded from this site. | 61,117 matching bytes and 600 unique IDs, with the digest below |
| The first version looked generic. The applicant prioritised Shresth's portfolio over Dayflow. | Adopt paper tones, strong outlines, a highlighted heading, offset shadows and monospace labels. Keep the search accessible immediately, without a portfolio boot animation. | [Redesign commit](https://github.com/vishalkumarojha/filesure-company-search/commit/2d1b614b96eb836f5ed78ef553a13b3e125b4e76) |
| The applicant asked for every field and a clear comparison experience. | Put identifiers, dates, states and status in rows. Move capital and the complete field list into a native dialog. A long card for every record made comparison harder. | Select a row and check the six labelled values plus the registered name. |
| The assistant's first Reset implementation cleared the controls but rendered stale results in the browser. | Replace native reset timing assumptions with explicit changes to the query and both filters before rendering. | [Reset fix](https://github.com/vishalkumarojha/filesure-company-search/commit/a294a6e4310bcb2af47393e7f440857d52c1d192) and the browser regression check |
| The assistant initially expected five matches for the shorter Manthan query. | Inspect the CSV before changing the algorithm. Seven was correct. The missing distinctions were Limited and India Private Limited. | [Separate assertions for seven and five](./test.mjs) |
| Testing exposed missing internal-word and abbreviation typos. | Precompute whole words and both expanded and abbreviated legal forms so a single error remains a single edit. | [Suffix and word fix](https://github.com/vishalkumarojha/filesure-company-search/commit/2646aac5438ea1cb5d77d85db27df235b77076eb) |
| The applicant requested evidence for numerical choices. | Measure ambiguity and retrieval on the supplied file. Report misses, the top result and first-page inclusion separately. | [Reproducible audit](./audit.mjs) and the tables below |

## System architecture

```mermaid
flowchart TD
    CSV["companies.csv"] --> Load["Fetch and validate"]
    Load -->|Invalid or missing| Retry["Show retry"]
    Retry --> Load
    Load --> Index["Prepare search keys"]
    Input["User input or shared link"] --> Parse["Read status and state"]
  Parse --> Normalize["Normalise query"]
    Normalize --> Rank["Match and rank"]
    Index --> Rank
    Rank --> Filter["Apply state and status"]
    Filter -->|No hits| Recover["Explain and offer recovery"]
    Filter -->|Hits| Page["Render one page"]
    Filter --> Export["Export filtered CSV"]
  Page --> Detail["Open company record"]
  Page --> Pair["Compare two CINs"]
  Detail --> Recent["Local recent records"]
```

| Boundary | Responsibility | Why it is separate |
| --- | --- | --- |
| [index.html](./index.html) | Semantic form, template, help and detail dialog, original inline illustration | Layout changes do not require changes to ranking. |
| [styles.css](./styles.css) | Desktop columns, compact phone rows, focus and motion preferences | The same content works across widths without duplicate markup. |
| [search.mjs](./search.mjs) | Validate the snapshot, prepare keys, search, rank and filter | Pure functions can run against all 600 records in Node without a browser. |
| [discovery.mjs](./discovery.mjs) | Query interpretation, suggestions, field comparison, highlights and exports | Separates assistance from the deterministic result order. |
| [app.mjs](./app.mjs) | Fetch once, handle inputs, format dates and rupees, manage pages and dialog | DOM work is limited to the current page. Data values use textContent. |
| [test.mjs](./test.mjs), [audit.mjs](./audit.mjs), [checks.html](./checks.html) | Regression assertions, controlled retrieval experiment and browser behaviour | Each answers a different question about correctness, quality or presentation. |

**Trace one lookup.** Everline Foods becomes everlinefoods. The former name Everline Foods Pvt Ltd becomes everlinefoodsprivatelimited. Its prefix matches, so the record is retrieved with the former-name explanation. West Bengal and Active keep it. The CIN is U91543WB1991PTC100411. The date is rendered in UTC to avoid shifting the calendar day. The source amount 47400000 appears as ₹4,74,00,000 using Indian digit grouping.

### How the ranking works

1. Empty or whitespace input returns the original order. Punctuation alone returns no records, avoiding an accidental match against every field.
2. Lowercase, remove separators and expand whole-word Pvt and Ltd, and recognise a terminal P Ltd pair. Preserve the original strings for display. Check for a unique CIN first. Case, formatting and unexpected-character recovery are explicitly labelled. Exact identifiers are exclusive because all 600 are unique.
3. Compute the best match per record across current name, previous name and CIN. **0** is normalised equality, **1** is a prefix, **2** is a reordered set of complete words from one field, **3** is a substring, **4** is a possible typo and **5** is a separately labelled legal-name alternative. These are ordered categories. No probability or confidence percentage is implied. A row matching twice appears once.
4. Prefer complete reordered names over partial reordered fragments. Within each category, use current name, former name, then number. Prefer literal equality within each field before alphabetical name and CIN. Full CIN equality already took precedence. A previous name that matches exactly can outrank a current-name prefix.
5. Intersect state and status after retrieval. This preserves the distinction between no text matches and a filter eliminating the remaining matches. Changing the query or filters returns to page one.

### Numerical choices and trade-offs

| Choice | Evidence and benefit | Limit |
| --- | --- | --- |
| One edit | A single insertion, deletion, substitution or adjacent swap covers the brief's single-error examples. Adjacent swaps count as one operation. [Elastic's description](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-fuzzy-query) explains the operations. | Multiple unrelated typos can fail. The code implements a bounded comparison, without Elasticsearch. |
| Below four characters | Sample the first 1, 2 and 3 normalised characters of each current name. The median counts of literal matches across all fields are 470, 59 and 31. Already broad queries get literal matches only. | A three-letter typo may need another character. These are dataset measurements, not user traffic. |
| Four versus five characters | A four-character fuzzy prefix treated Agro like Aaro in Aarohan. Of 74 results, 15 were unrelated to Agro, or 20.27%. Requiring a whole word for a four-character correction keeps the same 59 records for Agro and Agor. Fuzzy prefixes start at five characters. | This boundary solves a measured collision. It is not a universal optimum. Literal substrings remain available at every length. |
| 100 normalised characters | The longest primary key is 40 characters. A cap of 100 is a conservative safeguard with 2.5 times that length. It avoids scanning for enormous pasted strings after normalisation. | It is an implementation choice. The cap should be revisited if the source changes. |
| 20 rows per page | 600 ÷ 20 gives 30 full pages. At most 20 results enter the DOM at once, 96.67% fewer rows than rendering 600. Browser search and filtering still cover the entire list. | This measures row count, not a speedup. More pages mean more clicks for browsing. |
| 600 expected records | The brief fixes the snapshot size. Validate the seven-field header, row shape, non-empty names and unique non-empty CINs. Fail visibly for damaged data. | The parser is deliberately limited to this unquoted file. Adopt a general CSV parser before accepting arbitrary uploads. |
| Static hosting | The CSV is 61,117 bytes. Three primary fields per row mean at most 1,800 primary field scores for a non-empty search, plus variant checks and tie sorting. No query goes to a search API. | The public file is appropriate for fictional records. Confidential data would require a different access model. |

The implementation scans records, then sorts the matching subset. For bounded key lengths and a bounded number of variants, the cost is O(n + k log k), where n is the row count and k is the hit count. A hosted search index could help a much larger, frequently changing directory. The next decision should be based on measured input latency and update frequency.

## Data profile

[Original FileSure CSV](https://careers.filesure.in/public/data/companies.csv) · [Bundled copy](./companies.csv)

SHA-256 of the original snapshot is `fad7d590ec092e0fd3c67a2cd499b39f7e7a84906cfc5357fde6277b1a572e09`.

| Measure | Calculation | Consequence |
| --- | --- | --- |
| Unique company numbers | 600 / 600 = 100% | The CIN identifies the record. |
| Repeated name groups | 132 / 424 distinct names = 31.13% | More than one record can legitimately share an exact name. |
| Rows with shared names | 308 / 600 = 51.33% | A name-only list hides important differences for over half the rows. |
| Former names | 90 / 600 = 15.00%, with 86 distinct former names | Search aliases independently and display the current identity. |
| Geographic coverage | 10 states in this file | Derive options from the data instead of showing unavailable states. |
| Active | 339 / 600 = 56.50% | Show all statuses initially, as a default Active filter would hide 261 records. |
| Amalgamated | 91 / 600 = 15.17% | Keep the supplied status visible. |
| Strike Off | 85 / 600 = 14.17% | Preserve FileSure's wording for exact filtering. |
| Under Liquidation | 85 / 600 = 14.17% | Use text alongside colour for each status. |

Percentages are rounded independently to two decimals. The status counts total 600. An identical name group counts once in the second row and contributes each of its companies to the third.

## Retrieval experiment

Run `node audit.mjs`. For each supplied current name, populated former name and CIN, insert, delete, substitute and swap adjacent characters at the midpoint of the lowercased value. This gives (600 + 90 + 600) × 4 = 5,160 attempts. Remove 440 cases (8.53%) whose normalised key did not change, such as deleting a space. The remaining 4,720 are record-query pairs. Duplicated names are counted per source record.

| Field | Changed inputs | Target ranked first | Target on first page | Target absent |
| --- | ---: | ---: | ---: | ---: |
| Current name | 2,088 | 1,460 (69.92%) | 2,088 (100%) | 0 |
| Former name | 327 | 126 (38.53%) | 327 (100%) | 0 |
| Company number | 2,305 | 2,305 (100%) | 2,305 (100%) | 0 |
| **Total** | **4,720** | **3,891 (82.44%)** | **4,720 (100%)** | **0** |

**Interpretation.** An exact-normalised substring baseline found the source row in zero of these deliberately altered midpoint cases. This experiment is deliberately hard for literal retrieval. It does not estimate typical user behaviour. The lower former-name first-place rate reflects ambiguity and tied approximate matches. Returning the intended row somewhere on the first page does not establish that every other row is relevant. The figures are neither precision nor a prediction of the hiring score. See the [Stanford IR text on ranked evaluation](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-ranked-retrieval-results-1.html) for why position matters.

## Implementation and verification workflow

```mermaid
flowchart TD
    A["Inspect file and brief"] --> B["Prototype and review"]
    B --> C["Set expected results from CSV"]
    C --> D["Implement and run tests"]
    D --> E{"Expected behaviour?"}
    E -->|No| F["Isolate failing example"]
    F --> D
    E -->|Yes| G["Publish through GitHub Pages"]
    G --> H["Verify public page and layouts"]
    H -->|Regression| F
```

The app and Node search tests need no install, build, key or paid service. The optional [cross-browser suite](./TESTING.md) uses Playwright. From the repository root, use Node 20 or later and Python 3.

```sh
node test.mjs
node audit.mjs
node relevance.mjs
node benchmark.mjs
python3 -m http.server 8182 --bind 127.0.0.1
```

Open [the local app](http://127.0.0.1:8182/) and [the browser checks](http://127.0.0.1:8182/checks.html). HTTP is required to fetch ES modules and the CSV. GitHub Pages publishes the main branch root.

- **Regression suite** — Every CIN round-trips to its original row. Every current and populated former name retains its source record. A deletion variant is checked for each name. All 10 × 4 state/status combinations are compared with a direct scan. Additional tests cover malformed data, long input, typos and collisions.
- **Browser suite** — Each width tests overflow, initial count, next page, detail dialog, prefix, exact twins, state and reset. Eight assertions × five widths = 40. The 320 CSS pixel case follows [W3C reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). 390 represents a wider phone, 768 tests the desktop side of the 760 breakpoint, 1024 checks a compact laptop and 1440 a wide screen. These are viewport simulations, not five physical devices.
- **Manual checks** — Tab through controls, close the record with Escape, verify the former-name explanation, try a failed search and compare the reset state. Screen reader announcements and full WCAG conformance require separate evaluation.

## Interface references

[Shresth's portfolio](https://thisisshresth.vercel.app/) was the primary visual reference. [Vishal's portfolio](https://vishalojha628.vercel.app/) informed the spacing and hierarchy. The original folder illustration reinforces lookup without obscuring the form. The labels and strong borders remain visible without motion. The mobile layout removes the illustration to give search and results more space.

[W3C guidance on status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) informed the polite result count. The [modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) informed the named record dialog and visible close action. Search results can be opened with native buttons. Status names remain readable without colour.
