# FileSure Company Search — Original independent audit conversation

> This Markdown transcript preserves the chronological visible user and assistant message text from the original ChatGPT conversation. Only bracketed privacy redactions replace passwords, personal details, private links or paths. The underlying text was copied, not rewritten or summarized. Tool activity and non-text attachments are not reproduced; attachment-only messages are noted. Timestamps are UTC.

> Text messages: 6 (3 user, 3 assistant).

## User 1

*2026-12-31T14:32:19.083314Z UTC*

I am building a company search application for FileSure using a dataset of 600 fictional Indian companies.
Repository: https://github.com/vishalkumarojha/filesure-company-search⁠�
Live application: https://vishalkumarojha.github.io/filesure-company-search/⁠�
Act as a senior software architect and critical engineering reviewer. Independently audit my existing implementation against the assignment requirements.
Examine search relevance, typo tolerance, duplicate company identification, accessibility, performance, system architecture and design decisions.
Challenge my assumptions. Identify measurable weaknesses, compare alternative approaches, explain engineering trade-offs and establish reproducible benchmarks before recommending changes. Use only free infrastructure and avoid unnecessary complexity.
Do not implement changes until we have established the problems, evidence and acceptance criteria.

---

## Assistant 1

*2026-12-31T14:35:49.815388Z UTC*

# FileSure Company Search — Independent Engineering Audit

**Review verdict: Strong foundation, with several measurable weaknesses in search relevance and user interaction.**

I reviewed the implementation, inspected the dataset, reproduced the existing benchmarks, conducted additional retrieval experiments, and tested browser interactions.

- **Repository:** [filesure-company-search](https://github.com/vishalkumarojha/filesure-company-search)
- **Live application:** [FileSure Company Search](https://vishalkumarojha.github.io/filesure-company-search/)
- **Audited commit:** [`62fa9ad`](https://github.com/vishalkumarojha/filesure-company-search/commit/62fa9ada4eb49446bd5ca4d8929b61c36c2d6699)
- **Infrastructure cost:** ₹0
- **Implementation changes:** None

I also verified that all six deployed application assets matched the audited repository files byte for byte.

**Review limitation:** I verified the assignment invitation and submission requirements through FileSure's emails. Automatic approval review blocked access to the private, tokenized assessment page because it requires separate authorization. Consequently, I used the evaluation rubric documented in your repository and cannot independently certify every original requirement.

---

## 1. Executive assessment

| Engineering area | Assessment | Priority |
|---|---|---|
| Exact company search | Excellent | Maintain |
| Former-name search | Good, with significant ambiguity | High |
| Typo tolerance | Strong under controlled conditions | High |
| Search relevance | Incomplete | Critical |
| Duplicate identification | Strong | Medium |
| Accessibility | Good foundation, identifiable gaps | High |
| Performance | Excellent computational performance | Maintain |
| System architecture | Appropriate for the workload | Maintain |
| Testing methodology | Reproducible but insufficiently diverse | High |
| Documentation | Comprehensive | Maintain |
| AI steering evidence | Well documented, original conversations required separately | High |

The most important engineering question is whether the application reliably helps someone **identify the intended legal entity when the information they possess is incomplete or inaccurate**.

Your application performs well when users know how the company name is structured. It becomes considerably less reliable when they remember the correct words in a different order or omit a meaningful word.

That distinction should drive the next engineering iteration.

---

## 2. Dataset analysis

I independently reconstructed the dataset profile.

| Metric | Verified result |
|---|---:|
| Total companies | 600 |
| Unique CINs | 600 |
| Unique registered names | 424 |
| Repeated registered names | 132 |
| Records sharing a registered name | 308 |
| Companies with former names | 90 |
| Unique former names | 86 |
| States | 10 |
| Company statuses | 4 |
| CSV size | 61,117 bytes |

### Company status distribution

| Status | Companies | Percentage |
|---|---:|---:|
| Active | 339 | 56.50% |
| Amalgamated | 91 | 15.17% |
| Under Liquidation | 85 | 14.17% |
| Strike Off | 85 | 14.17% |

### The most important discovery

**51.33% of records share their registered name with at least one other company.**

This means a company name alone is frequently insufficient to establish identity.

I also found the following.

- Eight groups containing 16 companies share the same registered name, state and status.
- No companies share the same combination of registered name, state, status and incorporation date in this snapshot.
- Seven normalized-name groups contain 15 records whose original names differ despite becoming equivalent after normalization.
- 53 of the 90 records with former names have a former name that also exists as another company's current normalized name.

These findings substantiate your decision to retain separate companies and expose CINs, incorporation dates and comparison functionality.

They also reveal why straightforward relevance scoring can produce misleading results.

---

## 3. Search relevance audit

### 3.1 Existing ranking architecture

The implementation in [search.mjs](https://github.com/vishalkumarojha/filesure-company-search/blob/62fa9ad/search.mjs) applies the following ranking hierarchy.

| Rank | Matching strategy |
|---:|---|
| 0 | Exact normalized match |
| 1 | Prefix match |
| 2 | Substring match |
| 3 | Single-edit fuzzy match |

Within each rank, registered names receive precedence over former names, followed by CINs. Remaining ties are resolved alphabetically and then by CIN.

Exact CIN matches receive exclusive precedence.

This is deterministic, explainable and computationally inexpensive. It also avoids arbitrary percentage-based confidence scores.

### 3.2 Independent retrieval experiments

I generated additional queries against the original dataset, using each source company as the intended target.

| Experiment | Cases | Target retrieved | Recall |
|---|---:|---:|---:|
| Exact CIN | 600 | 600 | 100% |
| Exact registered name | 600 | 600 | 100% |
| Exact former name | 90 | 90 | 100% |
| First two company words | 600 | 600 | 100% |
| First word and three letters of second word | 600 | 600 | 100% |
| Delete third character of second word | 600 | 600 | 100% |
| Reverse first two words | 600 | 0 | **0%** |
| Remove standalone `India` from full name | 191 | 0 | **0%** |

These are synthetic stress tests. Their frequencies should not be interpreted as actual customer behaviour.

Nevertheless, they identify two clear boundaries in the current retrieval system.

### Finding A — Word-order dependency

**Severity: High**

| Query | Results |
|---|---:|
| `Manthan Logistics` | 7 |
| `Logistics Manthan` | 0 |

Both queries contain the same meaningful words.

The current normalization process removes spaces and creates a contiguous string. Reversing the words changes that string sufficiently to defeat prefix, substring and single-edit matching.

I independently evaluated a simple alternative that requires both complete query tokens to occur within the same registered or former name, regardless of order.

| Strategy | Reversed-query recall | Largest candidate set |
|---|---:|---:|
| Existing implementation | 0/600 | 0 |
| Exact unordered token matching | 600/600 | 7 |

This experiment demonstrates that the problem can be addressed without embeddings, external search services or machine learning.

**Proposed acceptance criteria**

- Retrieve the intended company for all 600 reversed two-word queries.
- Preserve existing exact CIN behaviour.
- Preserve exact and ordered matches above unordered matches.
- Prevent tokens from being combined across unrelated current and former names.
- Preserve all existing regression tests.

### Finding B — Missing words can direct users to another company

**Severity: Critical for company identification**

Consider this actual dataset example.

| Attribute | Intended company | Alternative company |
|---|---|---|
| Name | Kaveriya Trading India Private Limited | Kaveriya Trading Private Limited |
| CIN | `U63583TN2003PTC100274` | `U34950MH2019PTC101370` |

A user who forgets the word `India` receives results for the alternative registered name.

Across the 191 companies containing a standalone `India` token:

- **126 queries** returned an exact match belonging to another registered name.
- **65 queries** returned no results.
- **Zero queries** retained the original intended company.

This is particularly important because an apparently successful search can still lead to incorrect identification.

### Engineering trade-off

Removing `India` globally during normalization would introduce new collisions between genuinely distinct companies.

A safer design would preserve exact registered-name matches and present additional candidates under a separately labelled **Similar registered names** section.

**Proposed acceptance criteria**

- Preserve all exact legal-name matches at the highest relevance level.
- Retain the intended entity as an explicitly qualified alternative in all 191 omission tests.
- Never describe a non-exact legal-name match as exact.
- Never consolidate distinct CINs.

---

## 4. Typo tolerance audit

Your implementation supports:

- Character insertion
- Character deletion
- Character substitution
- Adjacent-character transposition
- Common legal suffix abbreviations

The bounded single-edit implementation is appropriate for the dataset.

### 4.1 Reproduction of the existing benchmark

I reran `node audit.mjs`.

| Search field | Changed queries | Target first | Target on first page |
|---|---:|---:|---:|
| Registered name | 2,088 | 1,460 | 2,088 |
| Former name | 327 | 126 | 327 |
| CIN | 2,305 | 2,305 | 2,305 |
| **Total** | **4,720** | **3,891** | **4,720** |

The existing reported results are reproducible.

- **Top-1 accuracy:** 82.44%
- **First-page recall:** 100%
- **Cases requiring inspection beyond the first result:** 829

### 4.2 Why the existing benchmark is insufficient

The benchmark introduces errors at one predetermined internal position in each value.

It does not adequately cover:

- Errors at the beginning or end of a name.
- Missing words.
- Reordered words.
- Multiple independent spelling errors.
- Short search terms.
- Queries with legitimate but misleading matches.
- Precision of returned candidate sets.

A system can achieve excellent recall while returning unnecessary candidates.

### 4.3 Short-word sensitivity

I tested deletion of individual characters from `Agro`.

There are 54 companies with `Agro` as the second registered-name word.

| Query | Total results | Intended Agro companies retained |
|---|---:|---:|
| `Agro` | 59 | 54/54 |
| `Gro` | 59 | 54/54 |
| `Agr` | 59 | 54/54 |
| `Aro` | 19 | 3/54 |
| `Ago` | 0 | 0/54 |

The four-character fuzzy threshold protects against irrelevant short matches. It also creates substantial differences depending on which character the user mistypes.

I would retain the conservative threshold until a broader experiment demonstrates that relaxing it improves precision and recall together.

### 4.4 Former-name ambiguity

This is the area where the existing aggregate accuracy figure conceals the most information.

| Metric | Registered name | Former name | CIN |
|---|---:|---:|---:|
| Top-1 accuracy | 69.92% | 38.53% | 100% |
| First-page recall | 100% | 100% | 100% |
| Top-1 accuracy where source value is unique within that field | 100% | 43.06% | 100% |

The former-name problem is largely explained by overlapping current and former names.

For example, searching for `Harbourly Electricals Private Limited` produces:

1. Harbourly Electricals Private Limited — registered name.
2. Manthan Logistics Private Limited — former name.
3. Vasundhra Healthcare Private Limited — former name.

All three are defensible results. The application cannot determine the user's intended company from that query alone.

**Recommendation:** Evaluate former-name retrieval separately and make historical matches visually distinguishable. Avoid artificially promoting former names above current registered names merely to improve a benchmark.

---

## 5. Duplicate company identification

### What the implementation gets right

This is one of the strongest aspects of your application.

- Companies are identified by CIN.
- Identical registered names remain separate.
- Users can compare two records.
- Differences are explicitly labelled.
- Comparison selections persist across result pages.
- Incorporation dates and paid-up capital provide supporting evidence.

### Verified example

Searching for `Manthan Logistics Private Limited` returns five companies.

Applying Telangana and Active leaves two.

| Attribute | Company A | Company B |
|---|---|---|
| CIN | `U16488TG1997PTC100685` | `U98736TG2000PTC157129` |
| Registered name | Manthan Logistics Private Limited | Manthan Logistics Private Limited |
| State | Telangana | Telangana |
| Status | Active | Active |
| Incorporated | 23 Oct 1997 | 5 Dec 2000 |
| Former name | Harbourly Electricals Private Limited | Harbourly Trading Pvt Ltd |

This is a convincing demonstration of why entity identification matters.

### Remaining weakness

The interface requires users to recognize when multiple records share the same legal name.

A contextual message would reduce uncertainty.

> Five companies share this registered name. Compare their CINs and incorporation dates before selecting a record.

The count should be calculated from the actual data and distinguish exact registered-name collisions from broader search matches.

**Acceptance criteria**

- Correctly identify all 132 repeated registered-name groups.
- Preserve all 600 CINs.
- Distinguish exact-name collisions from normalized-name similarities.
- Show a disambiguation message whenever multiple exact registered-name matches exist.

---

## 6. Accessibility and interaction audit

I performed browser-level testing using headless Firefox 162 at a 320-pixel viewport with the verified application assets.

### Verified strengths

| Interaction | Result |
|---|---|
| Keyboard navigation to search results | Pass |
| Enter opens a company | Pass |
| Escape closes company details | Pass |
| Focus returns to the originating result | Pass |
| Result count uses a live region | Pass |
| Comparison checkboxes include CIN in accessible names | Pass |
| Horizontal page overflow at 320px | None observed |
| Comparison dialog overflow at 320px | None observed |
| Reduced-motion styling | Present |

### Finding C — Duplicate accessible button names

**Severity: High**

Searching for `Manthan Logistics Private Limited` exposes five buttons with the identical accessible name.

A screen-reader user navigating through a list of buttons may encounter five indistinguishable options.

The associated CIN exists elsewhere in the row, and comparison checkboxes already provide more descriptive labels.

**Acceptance criteria**

- Every company-opening button receives a distinguishable accessible name.
- Accessible names retain the visible company name.
- The CIN or another reliable distinguishing attribute is included.
- All five Manthan buttons can be independently identified using accessibility-tree inspection.

### Finding D — Search input is lost during loading

**Severity: High**

I reproduced this by delaying the CSV response.

| Step | Observed behaviour |
|---|---|
| Start application | Loading… |
| Type `Chandika` before CSV finishes | Input contains Chandika |
| Complete CSV loading | Input becomes empty |
| Displayed results | All 600 companies |

The `restore()` function overwrites the user's input after data loading completes.

This is a genuine interaction defect, particularly on slower connections.

**Acceptance criteria**

- Preserve input entered while loading.
- Apply the latest user query when data becomes available.
- Restore shared URL parameters when the user has not entered newer input.
- Cover delayed loading and retry scenarios with automated tests.

### Finding E — Inferred filters overwrite explicit selections

**Severity: Medium**

I reproduced this sequence:

1. Manually select Telangana.
2. Enter `Manthan in Rajasthan`.
3. Remove `in Rajasthan`.
4. Observe the state selection.

The application clears the state entirely, losing the earlier explicit Telangana selection.

The underlying issue is that manually selected filters and inferred filters share mutable state.

I also tested the following natural-language expressions.

| Query | Result |
|---|---:|
| `Active companies in Telangana` | 24 companies |
| `Active in Telangana` | 0 companies |

The latter leaves `in Telangana` as the search term after removing the status.

**Acceptance criteria**

- Maintain explicit and inferred filter state independently.
- Restore the previous explicit filter when an inferred override disappears.
- Support both tested expressions consistently, or clearly document the supported grammar.

### Accessibility limitation

A complete WCAG conformance assessment would additionally require assistive-technology testing, contrast verification across all states, zoom testing and broader browser coverage. I would not claim full accessibility compliance from the existing Lighthouse score.

---

## 7. Performance audit

### 7.1 Independent computational benchmark

I executed the existing benchmark on Linux x64 using Node.js 24.24.0.

| Metric | Repository benchmark | Independent run |
|---|---:|---:|
| Warm-up operations | 100 | 100 |
| Measured operations | 1,000 | 1,000 |
| Median | 0.614 ms | **0.421 ms** |
| P95 | 3.110 ms | **1.881 ms** |

These results confirm that the current search engine is computationally inexpensive.

Hardware differences and machine load prevent interpreting the difference as an implementation improvement.

### 7.2 Browser-side interaction benchmark

I independently measured the synchronous input handler, search execution, DOM updates and forced layout across 100 measured operations after ten warm-up operations.

| Metric | Firefox result |
|---|---:|
| Median | 7 ms |
| P95 | 18 ms |
| Maximum | 26 ms |

These measurements exclude network loading and final screen presentation. They are laboratory measurements using local application assets.

### 7.3 Existing Lighthouse results

The repository documents the following post-optimization mobile performance scores.

| Run | Performance | Accessibility | CLS |
|---|---:|---:|---:|
| 1 | 94 | 100 | 0 |
| 2 | 75 | 100 | 0 |
| 3 | 93 | 100 | 0 |

The median performance score is 93. The second run's reported total blocking time of 1,330 ms warrants investigation.

I could not independently reproduce Lighthouse because the available Chromium installation lacked its executable.

### Performance conclusion

There is currently insufficient evidence to justify introducing:

- A backend search service.
- Redis caching.
- Elasticsearch.
- A Web Worker.
- Virtualized results.
- Mandatory search debouncing.

The current dataset is approximately 61 KB, and computational search latency is already very low.

Adding a 200 ms debounce, for example, would impose a deliberate delay over a workload that completed in under 2 ms at P95 in the computational benchmark.

### Proposed performance budgets

These are engineering targets for regression detection, not FileSure-mandated thresholds.

| Metric | Proposed target | Current evidence |
|---|---:|---:|
| Search computation P95 | ≤10 ms | 1.881 ms |
| Synchronous browser update P95 | ≤50 ms | 18 ms |
| Cumulative layout shift | ≤0.1 | 0 reported |
| Mobile Lighthouse median | ≥90 | 93 reported |
| Lost input during loading | 0 | Failed |
| Additional paid infrastructure | ₹0 | ₹0 |

The computational budget allows approximately five times the measured P95 for additional relevance logic while retaining substantial responsiveness.

---

## 8. System architecture review

### Existing architecture

```mermaid
flowchart TD
    A["User query"] --> B["Request parser"]
    B --> C["Name normalization"]
    D["600-company CSV"] --> E["Validation and indexing"]
    E --> F["In-memory search"]
    C --> F
    F --> G{"Exact CIN?"}
    G -->|Yes| H["Single verified record"]
    G -->|No| I["Rank candidate records"]
    I --> J["State and status filters"]
    H --> J
    J --> K["Paginated results"]
    K --> L["Company details"]
    K --> M["Comparison"]
    K --> N["CSV export"]
```

### Architectural strengths

The separation between `search.mjs`, `discovery.mjs` and `app.mjs` is sensible.

| Module | Responsibility | Assessment |
|---|---|---|
| `search.mjs` | Parsing, normalization, retrieval and filtering | Appropriate |
| `discovery.mjs` | Query interpretation, suggestions, comparison and export | Appropriate |
| `app.mjs` | DOM rendering, interaction and application state | Becoming overloaded |
| `companies.csv` | Fixed authoritative dataset | Appropriate |
| `test.mjs` | Regression tests | Useful |
| `audit.mjs` | Retrieval experiments | Needs broader coverage |
| `benchmark.mjs` | Computational latency | Good baseline |

The application has no runtime dependency on third-party search APIs or AI models.

That is a defensible architectural decision.

### Principal architectural weakness

`app.mjs` currently coordinates search state, filter inference, rendering, history, comparison, URL restoration, loading and exports.

The loading and filter defects demonstrate that state ownership is already becoming difficult to reason about.

A small explicit state model would improve reliability.

```mermaid
flowchart TD
    A["User actions"] --> B["Application state"]
    C["Shared URL"] --> B
    D["Dataset loading"] --> B
    B --> E["Derive effective filters"]
    E --> F["Retrieve and rank"]
    F --> G["Render results"]
    B --> H["Selection and history"]
    H --> I["Details and comparison"]
```

I would preserve vanilla JavaScript and introduce clearer state transitions only after agreeing on the expected behaviour.

A framework migration would be disproportionate to the demonstrated problem.

---

## 9. Alternative search approaches

| Approach | Advantages | Disadvantages | Recommendation |
|---|---|---|---|
| Current bounded matching | Fast, deterministic, explainable | Order-sensitive | Retain |
| Unordered token matching | Solves reversed queries, inexpensive | Requires careful ranking | Adopt after validation |
| Optional-token candidates | Recovers omitted words | Can confuse legal entities | Separate alternative results |
| Full edit-distance matching | Broader typo coverage | More irrelevant candidates | Benchmark first |
| Fuse.js | Established fuzzy-search library | Additional dependency and configuration | Optional comparison |
| Inverted index | Efficient token retrieval at scale | Additional indexing complexity | Unnecessary currently |
| Elasticsearch | Extensive search capabilities | Infrastructure and operational overhead | Reject |
| Vector embeddings | Semantic similarity | Weak fit for exact legal identity | Reject |
| LLM-powered search | Flexible language interpretation | Nondeterminism, latency and operational cost | Reject |

### Recommended future ranking hierarchy

If the proposed changes satisfy the acceptance criteria, I would evaluate the following hierarchy.

| Priority | Match type |
|---:|---|
| 1 | Exact CIN |
| 2 | Exact registered name |
| 3 | Exact former name |
| 4 | Ordered prefix match |
| 5 | Complete unordered token match |
| 6 | Contiguous substring match |
| 7 | Single-edit fuzzy match |
| 8 | Clearly labelled alternative legal names |

This is a proposed ordering requiring validation.

I would avoid assigning arbitrary relevance percentages such as 95%, 85% or 70%. Without independently labelled relevance data, those values would imply a degree of statistical confidence the application has not established.

---

## 10. Reproducible benchmark plan

Anyone reviewing the current implementation can reproduce the original computational tests using the following commands.

```bash
git clone https://github.com/vishalkumarojha/filesure-company-search.git

cd filesure-company-search

git checkout 62fa9ada4eb49446bd5ca4d8929b61c36c2d6699

node test.mjs

node audit.mjs

node benchmark.mjs
```

### Additional benchmark definitions

The next evaluation should freeze the original dataset and use deterministic transformations.

| Test suite | Generation method | Cases |
|---|---|---:|
| Exact identifiers | Every CIN | 600 |
| Exact registered names | Every registered name | 600 |
| Former names | Every non-empty former name | 90 |
| Existing typo experiment | Current midpoint mutations | 4,720 |
| Word-order variation | Reverse first two registered-name tokens | 600 |
| Partial second token | First word and first three letters of second | 600 |
| Second-token deletion | Remove third character of second token | 600 |
| Missing India | Remove standalone `India` | 191 |
| Duplicate-name identification | Every repeated raw-name group | 132 groups |
| Filter combinations | Ten states × four statuses | 40 combinations |

### Metrics that should be reported

**Recall@20**

\[
\text{Recall@20} =
\frac{\text{Queries with intended record in first 20}}
{\text{Total evaluated queries}}
\]

**Mean reciprocal rank**

\[
MRR=\frac{1}{N}\sum_{i=1}^{N}\frac{1}{rank_i}
\]

A missing target contributes zero.

**Precision@K**

\[
P@K=\frac{\text{Relevant results among first K}}
{\text{K}}
\]

Precision requires explicit relevance labels. For genuinely ambiguous company names, multiple records may be relevant.

**Additional operational metrics**

- Incorrect exact-match labels.
- Duplicate CIN suppression.
- Zero-result rate.
- Median and P95 search latency.
- Browser interaction latency.
- Loading-state input preservation.
- Keyboard and screen-reader task completion.

The existing 4,720-query benchmark should remain available as a regression suite. New experiments should be reported separately so improvements cannot conceal regressions.

---

## 11. Prioritized engineering decisions

| Priority | Problem | Evidence | Acceptance criterion |
|---|---|---|---|
| P0 | Missing legal-name token | 0/191 intended records retained | Recover 191/191 as qualified alternatives |
| P0 | Word-order dependency | 0/600 reversed queries retrieved | Recover 600/600 |
| P1 | Input lost during loading | Reproduced in Firefox | Zero lost queries |
| P1 | Ambiguous accessible names | Five identical company buttons | Every button distinguishable |
| P1 | Former-name ambiguity | 53 overlapping former-name records | Clearly explain historical matches |
| P1 | Explicit filter lost | Reproduced in Firefox | Restore prior manual selection |
| P2 | Short-term typo sensitivity | `Ago` retrieves 0/54 intended records | Evaluate against precision-labelled tests |
| P2 | Performance variability | Lighthouse scores 75–94 | Repeat controlled mobile measurements |
| P2 | Application state complexity | Two verified state defects | Explicit and testable state ownership |

Every proposed improvement can be evaluated and implemented using free, local tooling and the existing GitHub Pages deployment.

---

## 12. Assessment against the documented FileSure rubric

Your repository documents the following evaluation weights.

| Evaluation area | Weight | Independent assessment |
|---|---:|---|
| AI steering | 35% | Strong decision documentation. Original AI conversations remain essential evidence. |
| System architecture | 20% | Appropriate architecture with opportunities to improve state management. |
| Functionality | 20% | Strong core functionality with measurable retrieval gaps. |
| Presentation | 15% | Good demonstration scenarios. Personal walkthrough remains independently assessable. |
| Design | 10% | Distinctive interface with accessibility improvements required. |

I would avoid assigning an overall recruitment score. The original assessment page, complete AI conversations and final presentation have not all been independently evaluated.

### What would genuinely distinguish this submission

The strongest engineering story would demonstrate that you:

1. Investigated the dataset before choosing an architecture.
2. Discovered that 51.33% of companies share registered names.
3. Distinguished search retrieval from legal-entity identification.
4. Challenged the apparently reassuring 100% first-page recall benchmark.
5. Identified two additional retrieval scenarios with 0% recall.
6. Evaluated a free, deterministic alternative against the same dataset.
7. Established measurable acceptance criteria before changing the implementation.
8. Preserved the working architecture wherever the evidence supported it.

That demonstrates engineering judgment, critical evaluation of AI-generated work and ownership of technical decisions.

## Final recommendation

**Keep the existing architecture. Improve retrieval quality, entity disambiguation, accessibility and state reliability before introducing additional features.**

The application already has sufficient computational performance. Its most significant opportunity is improving the reliability of company identification under imperfect search conditions.

No application code, repository files, deployment settings or production data were changed during this audit. The working tree remains clean.

The evidence and proposed acceptance criteria are now established for the next engineering review.

---

## User 2

*2026-12-31T14:49:23.803531Z UTC*

I have implemented a new engineering iteration based on your previous independent audit of my FileSure Company Search application.

Please conduct a SECOND independent engineering audit.

Repository:
https://github.com/vishalkumarojha/filesure-company-search

Live application:
https://vishalkumarojha.github.io/filesure-company-search/

Previous audited commit:
62fa9ada4eb49446bd5ca4d8929b61c36c2d6699

New implementation commit:
fe6899da8e30b08d05768c75207381623fdd0158

IMPORTANT INSTRUCTIONS

Do not assume any previously identified issue has been fixed. Independently verify every claim using the actual source code, original CSV, deployed application and reproducible experiments.

Do not modify any files or implement changes during this audit.

Act as a strict senior software architect, search relevance engineer, accessibility specialist and technical hiring evaluator.

1. REGRESSION AUDIT

Revisit every finding from your previous audit.

For each finding, classify it as:
- Fully resolved
- Partially resolved
- Unresolved
- Regressed
- New issue introduced

Provide actual evidence, reproduction steps and measured results.

2. SEARCH RELEVANCE

Independently verify:

- All 600 exact CIN searches
- All 600 registered-name searches
- All 90 populated former-name searches
- All 600 reversed two-word queries
- All 191 standalone India omission cases
- All 20 parenthesised India omission cases
- All 132 duplicate registered-name groups
- All 40 state and status combinations
- The original 4,720 controlled typo experiments

Confirm that unordered matching never combines unrelated registered-name and former-name tokens.

Verify that omitted legal-name tokens produce clearly qualified alternatives without incorrectly labelling them as exact matches.

3. ADVERSARIAL FUNCTIONAL TESTING

Generate additional independent test cases covering:

- Multiple spelling mistakes
- Incorrect word order
- Missing meaningful words
- Excessive whitespace
- Punctuation
- Partial and malformed CINs
- Short ambiguous company names
- Legal suffix variations
- Conflicting state and status filters
- Extremely long inputs
- Empty and malformed queries
- Incorrect but plausible company identities

Measure Recall@20, MRR, Precision@K where defensible relevance labels exist, zero-result rate, false positives and incorrect exact-match labels.

4. APPLICATION STATE AND ACCESSIBILITY

Test through actual browser interactions:

- Input preservation during delayed CSV loading
- Failed loading and retry scenarios
- Manual versus inferred filter precedence
- Restoration of previous manual selections
- Shared URL restoration
- Keyboard navigation
- Unique accessible names for identical companies
- Dialog focus management
- Comparison across multiple pages
- Responsive layouts
- Filtered CSV exports
- Recently viewed company history

Verify both expressions return equivalent results:

Active companies in Telangana
Active in Telangana

5. PERFORMANCE AND ARCHITECTURE

Run the existing test and benchmark scripts.

node test.mjs
node audit.mjs
node relevance.mjs
node benchmark.mjs

Inspect browser-test.mjs and execute it where supported.

Evaluate:

- Search computation median and P95
- Browser interaction latency
- Mobile Lighthouse performance
- Accessibility
- Cumulative layout shift
- Memory usage
- Rendering efficiency
- Algorithmic complexity
- Application state ownership
- Maintainability and separation of concerns

Investigate why the latest mobile Lighthouse median fell below 90 and identify evidence-backed optimisation opportunities.

6. DOCUMENTATION AND AI STEERING

Critically review:

README.md
AI-STEERING.md
ARCHITECTURE.md
RESEARCH.md
BENCHMARKS.md
DECISIONS.md
TESTING.md

Check whether every numerical claim is reproducible, every architectural decision is justified and every diagram accurately reflects the implementation.

Identify exaggerated claims, unsupported conclusions, inconsistent documentation and missing evidence.

Distinguish AI steering documentation from the separately required authentic AI conversation exports.

7. FILESURE HIRING EVALUATION

Evaluate the project against the documented assessment criteria:

AI Steering — 35 points
System Architecture — 20 points
Functionality — 20 points
Presentation — 15 points
Design — 10 points

Give a provisional evidence-based assessment for each category. Clearly identify anything that cannot be evaluated without the original conversations or personal video.

Do not invent a recruitment probability, guarantee a shortlist or award unsupported marks.

8. FINAL REPORT

Provide:

A. Executive verdict
B. Previous versus current implementation comparison
C. Verified improvements with actual measurements
D. Remaining P0, P1 and P2 issues
E. Newly introduced regressions
F. Architecture quality assessment
G. Search relevance assessment
H. Accessibility and performance assessment
I. Documentation credibility assessment
J. Submission readiness checklist
K. Five highest-impact remaining improvements
L. Final recommendation on whether additional engineering work is justified before submission

Be brutally honest, technically rigorous and independent.

Prioritise genuine customer usefulness, legal-entity identification, reliability and engineering judgement.

Use only free infrastructure and avoid unnecessary complexity.

Do not implement anything until the complete audit has been presented.

---

## Assistant 2

*2026-12-31T14:53:46.503468Z UTC*

# FileSure Company Search — Second Independent Engineering Audit

**Audit verdict: Substantial engineering improvement, with two significant new regressions and one important identity-verification weakness.**

The second implementation is considerably stronger than the first. The improvements are measurable, the expanded test suite is credible, and the architectural decisions remain appropriate for the workload.

However, the implementation has become particularly good at passing its documented benchmarks. When the same transformations are combined in previously untested ways, new weaknesses emerge.

That distinction is important for a company-identification product.

---

## A. Executive verdict

### Audit scope

| Item | Verification |
|---|---|
| Repository | [FileSure Company Search](https://github.com/vishalkumarojha/filesure-company-search) |
| Live application | [GitHub Pages deployment](https://vishalkumarojha.github.io/filesure-company-search/) |
| Previous implementation | [`62fa9ad`](https://github.com/vishalkumarojha/filesure-company-search/tree/62fa9ada4eb49446bd5ca4d8929b61c36c2d6699) |
| Current implementation | [`fe6899d`](https://github.com/vishalkumarojha/filesure-company-search/tree/fe6899da8e30b08d05768c75207381623fdd0158) |
| Original dataset | [FileSure's supplied CSV](https://careers.filesure.in/public/data/companies.csv) |
| Source files changed between commits | 16 |
| Lines added | 366 |
| Lines removed | 55 |
| Infrastructure expenditure | ₹0 |
| Application modifications during audit | None |

I independently checked both commits, retrieved the original CSV, compared the deployed assets, executed the existing test suites, generated additional adversarial queries, inspected browser behaviour and conducted three fresh mobile Lighthouse runs.

### Overall assessment

| Engineering dimension | Previous assessment | Current assessment |
|---|---|---|
| Exact identifier retrieval | Excellent | Excellent |
| Registered-name retrieval | Excellent | Excellent |
| Former-name discovery | Good | Very good |
| Reordered search | Failed | Strong, with a qualification defect |
| Missing India recovery | Failed | Excellent for documented cases |
| Typo tolerance | Good | Good |
| Duplicate identification | Strong | Excellent |
| Application state | Weak | Improved, with a new regression |
| Accessibility | Good foundation | Very good foundation |
| Computational performance | Excellent | Excellent |
| Mobile performance | Variable | Improved in independent reruns |
| Architecture | Appropriate | Strong |
| Documentation | Comprehensive | Strong, with inconsistencies |
| Testing methodology | Too narrow | Substantially improved |

**My recommendation is to complete one final, tightly scoped correction cycle before submission.** I would avoid further feature expansion.

---

# B. Previous versus current implementation

## 1. Dataset integrity and deployment verification

The original FileSure CSV, previous repository CSV, current repository CSV and deployed CSV produced the same SHA-256 digest.

```text
fad7d590ec092e0fd3c67a2cd499b39f7e7a84906cfc5357fde6277b1a572e09
```

I also independently compared the following deployed files against the current commit.

| Deployed asset | Result |
|---|---|
| `index.html` | Identical |
| `app.mjs?v=6` | Identical |
| `search.mjs?v=6` | Identical |
| `discovery.mjs?v=6` | Identical |
| `state.mjs?v=6` | Identical |
| `styles.css?v=6` | Identical |
| `companies.csv` | Identical |
| `checks.html` | Identical |

There is no observed discrepancy between the audited application assets and the deployment.

### Independently verified dataset profile

| Metric | Result |
|---|---:|
| Records | 600 |
| Unique CINs | 600 |
| Unique registered names | 424 |
| Repeated registered-name groups | 132 |
| Companies sharing registered names | 308 |
| Populated former names | 90 |
| Distinct former names | 86 |
| States | 10 |
| Statuses | 4 |
| Standalone India cases | 191 |
| Parenthesised India cases | 20 |
| Dataset size | 61,117 bytes |

All these documented dataset figures were reproducible.

---

## 2. Regression audit of previous findings

| Previous finding | Previous evidence | Current evidence | Classification |
|---|---|---|---|
| Reversed two-word queries | 0/600 | 600/600 | ✅ Fully resolved |
| Standalone India omission | 0/191 | 191/191 | ✅ Fully resolved for original test |
| Parenthesised India omission | 0/20 in independent baseline rerun | 20/20 | ✅ Fully resolved |
| Identical accessible button names | Five indistinguishable buttons | Distinct CIN-based names | ✅ Fully resolved |
| Input lost during delayed loading | Reproduced | Preserved | ✅ Fully resolved |
| Input lost during failed loading and retry | Previously insufficient coverage | Preserved | ✅ Fully resolved |
| Manual filters lost after temporary inference | Reproduced | Restored correctly | ✅ Fully resolved |
| `Active in Telangana` | Zero results | 24 results | ✅ Fully resolved |
| Duplicate-name warnings | Missing | Verified across 308 affected records | ✅ Fully resolved |
| Historical-name ambiguity | Weak differentiation | Explicit historical styling and explanations | 🟡 Partially resolved |
| Short-query typo sensitivity | `Ago` returned zero | Still zero | 🔴 Unresolved |
| Limited retrieval benchmarks | Midpoint errors only | Substantially broader experiments | 🟡 Partially resolved |
| Application state ownership | Coupled implementation | Separate state module | 🟡 Partially resolved |
| Mobile performance variability | 75–94 | Documented 78–90, independent 92–97 | 🟡 Partially resolved |
| Inferred filters after spelling correction | Preserved in previous implementation | Both filters disappear | 🔴 Regressed |
| Reordered legal-name alternatives | Unsupported previously | Extra legal tokens treated as direct matches | 🔴 New issue introduced |
| Malformed CIN labelled exact | Previously untested | 600/600 misleading exact labels | 🔴 Newly identified existing weakness |

The documented remediation work is genuine. The remaining problems are primarily interactions between independently implemented features.

---

# C. Verified improvements and measurements

## 3. Existing test suite execution

I executed all four requested Node scripts successfully.

```bash
node test.mjs
node audit.mjs
node relevance.mjs
node benchmark.mjs
```

| Test suite | Result |
|---|---|
| Dataset integrity | Passed |
| Exact CIN retrieval | Passed |
| Current and former names | Passed |
| Invalid CSV rejection cases | Passed |
| State and status combinations | Passed |
| Duplicate-name handling | Passed |
| Controlled typing errors | Passed |
| Reordered queries | Passed |
| Missing India variants | Passed |
| Filter restoration | Passed |
| Comparison and export assertions | Passed |
| Benchmark execution | Passed |

I also executed the repository's browser-test source through the available Playwright installation against a local HTTP server serving the audited commit.

| Browser engine | Version | Result |
|---|---|---|
| Chromium | 158.0.8127.0 | Passed |
| Firefox | 162.0.1 | Passed |
| WebKit | 27.2 | Passed |

The responsive suite passed all 40 checks per browser engine.

That gives **120 successful browser-layout assertions**, alongside the additional interaction tests.

---

## 4. Independent retrieval benchmark

The following results were reproduced from the current implementation.

| Query transformation | Cases | Top-1 | Recall@20 | MRR | Empty results |
|---|---:|---:|---:|---:|---:|
| Exact CIN | 600 | 600 | 100% | 1.0000 | 0 |
| Registered name | 600 | 417 | 100% | 0.8330 | 0 |
| Former name | 90 | 35 | 100% | 0.6463 | 0 |
| First two words | 600 | 260 | 100% | 0.6610 | 0 |
| Partial second word | 600 | 260 | 100% | 0.6610 | 0 |
| Second-word deletion | 600 | 260 | 100% | 0.6610 | 0 |
| Reversed first two words | 600 | 260 | 100% | 0.6610 | 0 |
| Omit India | 191 | 52 | 100% | 0.5442 | 0 |
| Omit `(India)` | 20 | 8 | 100% | 0.6433 | 0 |
| Initial-character typo | 600 | 417 | 100% | 0.8330 | 0 |
| Final-character typo | 600 | 417 | 100% | 0.8330 | 0 |
| Initial and final typo | 600 | 0 | 0% | 0.0000 | 600 |

The figures in [BENCHMARKS.md](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/BENCHMARKS.md) match these experiments.

### Interpretation

The most meaningful improvement is the additional recovery of **811 previously missed source-company cases** across:

- 600 reversed-word transformations.
- 191 standalone India omissions.
- 20 parenthesised India omissions.

All 811 intended entities are now discoverable within the first page.

These are transformed test cases. They do not represent 811 distinct companies or measured customer searches.

---

## 5. Original 4,720 controlled typo experiments

I independently regenerated the midpoint insertion, deletion, substitution and adjacent-transposition mutations.

| Field | Changed queries | Target first | Target within 20 |
|---|---:|---:|---:|
| Registered name | 2,088 | 1,460 | 2,088 |
| Former name | 327 | 126 | 327 |
| CIN | 2,305 | 2,305 | 2,305 |
| **Total** | **4,720** | **3,891** | **4,720** |

### Independently measured aggregate metrics

| Metric | Result |
|---|---:|
| Top-1 accuracy | 82.44% |
| Recall@20 | 100% |
| Mean reciprocal rank | 0.9028 |
| Zero-result rate | 0% |
| Total candidate appearances | 6,967 |

**No regression was detected in the original controlled typo benchmark.**

The addition of unordered matching and legal-name alternatives has preserved the previous controlled retrieval performance.

---

## 6. Unordered matching and field isolation

The new implementation preserves separate token arrays for registered and former names.

This is important because a company formerly called Harbourly Electricals should not become searchable through a fabricated hybrid name assembled from its current and former identities.

I independently generated **758 cross-field adversarial cases** using tokens exclusive to one normalized field and tokens exclusive to the other, in both orders.

| Test | Result |
|---|---:|
| Cross-field queries generated | 758 |
| Incorrect intended-record retrievals | 0 |
| Incorrect unordered matches | 0 |

I also constructed an independent relevance set for each distinct reversed two-word query, requiring both complete tokens to occur within a single name field.

| Metric | Result |
|---|---:|
| Distinct reversed two-word queries | 260 |
| Candidate-set discrepancies | 0 |
| Incorrect candidate appearances under this label | 0 |
| Source-company Recall@20 | 100% |

This is strong evidence that the unordered algorithm respects field boundaries for the supplied dataset.

The implementation's token multiplicity check is also appropriate. Repeating a query word cannot reuse a single occurrence in a registered name.

**Verdict: Fully resolved for the evaluated dataset and query class.**

---

# D. Remaining P0, P1 and P2 issues

## 7. P0 — Reordered full legal names can promote the wrong company

This is the most important new finding.

### Reproduction

Search the live application for:

```text
Manthan Logistics Private Limited
```

The application correctly displays:

- Five direct companies.
- One separately qualified India alternative.

Now search for:

```text
Logistics Manthan Private Limited
```

The application displays six direct companies.

The first company is:

```text
Manthan Logistics India Private Limited
U42931RJ2008PTC175761
```

All six results receive the same explanation.

> Words in a different order · registered name

The India company has acquired a stronger match classification simply because the user reversed two words.

### Why it happens

The reordered-token implementation verifies that every query token occurs in the candidate name.

It does not require the candidate and query to contain the same number of meaningful tokens.

Consequently, the following are both considered equivalent reordered matches:

- Manthan Logistics Private Limited
- Manthan Logistics **India** Private Limited

The second candidate contains an additional legal-name token. Alphabetical sorting then places the India variant first.

### Independent measurement

I reversed the first two words of every complete registered name while retaining the remaining words and legal suffix.

| Metric | Result |
|---|---:|
| Queries | 600 |
| Intended entity retained | 600 |
| Target Top-1 | 300 |
| Recall@20 | 100% |
| MRR | 0.7106 |
| Additional India candidate appearances promoted to direct matches | 207 |
| Queries with an India alternative incorrectly ranked first relative to the source name | **164** |
| Distinct affected query strings | 100 |

That represents **27.33% of the 600 transformed source-record cases**.

I additionally combined word reversal with India omission across all 211 relevant source companies.

| Combined transformation | Result |
|---|---:|
| Intended India companies retrieved | 211/211 |
| Correctly qualified as India alternatives | **0/211** |
| Classified as reordered direct matches | 211/211 |

The retrieval rate remains excellent. The explanation and ordering are unreliable.

This is a particularly good example of why Recall@20 alone cannot establish company-identification quality.

### Required acceptance criteria

- Preserve 600/600 reversed two-word retrieval.
- Preserve 600/600 reversed full-name retrieval.
- Preserve all 211 India omission recoveries.
- Distinguish complete-token equality from partial-token containment.
- Prevent an extra India token from receiving the same qualification as an otherwise complete legal-name match.
- Reduce the 164 measured India-first cases to zero where an exact token-multiset candidate exists.

I would treat this as a release priority for the intended identification workflow.

---

## 8. P1 — Accepting spelling suggestions silently removes filters

This is a confirmed regression against the previous commit.

### Reproduction

Enter:

```text
Active Logistcis in Telangana
```

The application identifies four companies.

Accept the suggested correction:

```text
Logistics
```

### Observed behaviour

| Property | Before correction | After correction |
|---|---|---|
| Query | Logistcis | Logistics |
| State | Telangana | All states |
| Status | Active | All statuses |
| Companies | 4 | 42 |

I repeated this interaction against the previous implementation.

| Version | Results after correction | Filters preserved |
|---|---:|---|
| Previous commit | 4 | Yes |
| Current commit | 42 | No |

The current implementation expanded the result set by **10.5 times** without the user requesting broader filters.

### Root cause

The new state model correctly distinguishes manual filters from inferred ones.

However, the suggestion handler replaces the complete input with the corrected company text. This discards the phrases that supplied the inferred state and status.

The subsequent state derivation therefore removes both inferred filters.

### Acceptance criteria

- Correcting company spelling must preserve unrelated search constraints.
- `Active Logistcis in Telangana` must remain restricted to four results after correction.
- Explicitly selected filters must also survive correction.
- Removing the corresponding phrase intentionally should restore the previous manual selection.

This defect should be resolved before submission.

---

## 9. P1 — Malformed company numbers are described as exact CIN matches

The current normalization removes non-alphanumeric characters from company numbers.

Consider the valid identifier:

```text
U63241UP2023PTC100000
```

Now enter:

```text
U63241UP2!?023PTC100000
```

The live application returns the same company and displays:

> Exact CIN

I inserted `!?` after the ninth character of every company number and tested the results in the deployed browser.

| Metric | Result |
|---|---:|
| Malformed identifiers generated | 600 |
| Intended companies recovered | 600 |
| Displayed as Exact CIN | **600** |
| Strict literal exact matches | 0 |

The recovery behaviour is useful. The qualification is misleading under a strict identifier policy.

### Why this matters

A user may paste a company number copied from an invoice, OCR system or damaged document.

The application should distinguish between:

- The supplied identifier being valid and exact.
- A recoverable formatting difference.
- A possible typographical correction.
- An invalid identifier.

The existing implementation collapses some of these categories.

This weakness also existed in the underlying normalization strategy of the previous version.

### Acceptance criteria

- All 600 valid CINs retain exclusive exact retrieval.
- Lowercase and approved formatting variants follow a documented normalization policy.
- Unexpected punctuation cannot receive an unqualified exact-CIN explanation.
- All 600 malformed test cases receive accurate qualification.

---

## 10. P1 — Common legal suffix variation retrieves misleading alternatives

I tested another plausible user abbreviation.

```text
Manthan Logistics P Ltd
```

The application returns:

```text
Manthan Logistics Limited
```

The five Manthan Logistics Private Limited entities are absent.

I replaced `Private Limited` with `P Ltd` across all 506 applicable records.

| Metric | Result |
|---|---:|
| Source records | 506 |
| Intended companies retrieved | 0 |
| Queries returning other companies | 86 |
| Empty queries | 420 |
| Recall@20 | 0% |
| Zero-result rate | 83.00% |

`P Ltd` is a deliberately tested abbreviation and has not been independently established as an assignment requirement.

Nevertheless, the 86 cases returning other companies justify attention.

The engineering decision should be whether to support this abbreviation explicitly, present a suggested expansion, or reject it conservatively.

Globally treating single-letter `P` as `Private` would introduce unnecessary ambiguity.

---

## 11. P2 — Missing meaningful words remain unsupported

I removed the second word of every registered company name while retaining its remaining legal-name components.

For example:

```text
Chandika Textiles Private Limited
```

became:

```text
Chandika Private Limited
```

| Metric | Result |
|---|---:|
| Cases | 600 |
| Intended records recovered | 0 |
| Zero-result rate | 100% |
| MRR | 0 |

This follows from the algorithm's design.

Its unordered matcher requires an actual change in word order. An ordered subsequence with a missing meaningful word does not qualify.

I would **defer broad missing-word recovery**.

A query such as `Chandika Private Limited` could correspond to several industries and companies. Returning a large collection of weak candidates would introduce ambiguity.

A future approach could offer an explicit broader-search action, with qualified results.

---

## 12. P2 — Multiple spelling errors remain unsupported

I independently tested two genuine substitutions by replacing the initial character of the first and second registered-name words with `z`, excluding rows where either character was already `z`.

| Metric | Result |
|---|---:|
| Genuine two-substitution cases | 578 |
| Intended companies retrieved | 0 |
| Zero-result rate | 100% |
| MRR | 0 |

The repository's separate first-and-last-character test also yielded zero recoveries across 600 cases.

This is consistent with the explicitly documented single-edit budget.

I would retain that budget unless a proposed alternative demonstrates an acceptable false-positive rate.

Unlimited fuzzy matching is particularly risky when the product's purpose is distinguishing related legal entities.

---

# E. Newly introduced regressions

The following findings deserve separate treatment because they arise from the new implementation.

| Regression | Mechanism | User consequence | Priority |
|---|---|---|---|
| Reordered India alternatives promoted | Token-subset matching receives direct rank | Wrong company can appear first | P0 |
| Spelling correction clears inferred filters | Correction replaces complete query text | Four results silently become 42 | P1 |
| Reversed omission loses qualification | Reordered matching bypasses India-specific handling | All 211 combined cases lose the alternative label | P0, same underlying defect |
| Alternative rows included in CSV with no match explanation | Original seven-column export format | Exported direct and similar candidates cannot be distinguished by match type | P2 |

The CSV issue is a design trade-off. The existing export intentionally preserves the original seven fields, and its button clearly indicates that all results are included.

However, a user exporting qualified alternatives loses the distinction that was visible in the application.

I would consider an optional match-reason column or separate direct-results export only after the higher-priority issues are resolved.

---

# F. Architecture quality assessment

## 13. Current system architecture

The application follows an appropriate browser-side architecture for a public, immutable 61 KB dataset.

```mermaid
flowchart TD
    A["CSV snapshot"] --> B["Validate and prepare keys"]
    B --> C["In-memory records"]
    D["Search input"] --> E["Parse query and filters"]
    F["Manual filter state"] --> E
    G["Shared URL"] --> E
    E --> H["Retrieve candidates"]
    C --> H
    H --> I{"Exact CIN?"}
    I -->|Yes| J["Exclusive record"]
    I -->|No| K["Rank name and CIN matches"]
    K --> L["Apply state and status"]
    J --> L
    L --> M["Direct and similar results"]
    M --> N["Paginated interface"]
    M --> O["CSV export"]
    N --> P["Details and comparison"]
    P --> Q["Recent CINs"]
```

### Module assessment

| Module | Responsibility | Assessment |
|---|---|---|
| [search.mjs](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/search.mjs) | Normalization, indexing, matching, ranking | Strong, but ranking semantics need refinement |
| [discovery.mjs](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/discovery.mjs) | Parsing, suggestions, comparison, export | Appropriate |
| [state.mjs](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/state.mjs) | Manual filter state and inferred values | Valuable improvement, incomplete ownership |
| [app.mjs](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/app.mjs) | Browser interaction and rendering | Still carries substantial coordination logic |
| `test.mjs` | Functional regression tests | Strong |
| `audit.mjs` | Controlled typing-error measurements | Useful and reproducible |
| `relevance.mjs` | Expanded retrieval measurements | Strong addition |
| `browser-test.mjs` | Browser integration tests | Strong addition |

### Architecture strengths

- No backend infrastructure is required.
- There are no search API credentials to expose.
- Search logic is independently executable.
- The dataset is loaded once during successful initialization.
- Search, filtering and export remain local.
- Application assets are versioned.
- Details are rendered through text-based DOM operations.
- A successful search does not require a remote AI service.

The architecture is proportionate to the task.

---

## 14. Algorithmic complexity

Let:

- \(N\) represent the number of companies.
- \(H\) represent the number of retrieved candidates.
- \(T\) represent tokens per company name.
- \(Q\) represent query token count.
- \(V\) represent vocabulary size.
- \(L\) represent typical string length.

| Operation | Approximate complexity |
|---|---|
| Initial CSV preparation | \(O(NL)\), with bounded name variants |
| Exact CIN lookup | \(O(N)\) |
| Candidate scoring | Linear scan with bounded per-record string comparisons |
| Reordered-token matching | \(O(NQT)\) |
| Candidate sorting | \(O(H\log H)\), excluding string comparison cost |
| State and status filtering | \(O(H)\) |
| Duplicate grouping | \(O(H)\) expected |
| Result rendering | At most 20 records per page |
| Spelling suggestions | Vocabulary scan with dynamic-programming edit comparisons |

### Important technical observation

The exact CIN lookup uses a linear `find()`.

A `Map` keyed by CIN could reduce expected lookup complexity to constant time.

I would not introduce it solely for performance at 600 records. The measured latency does not justify the additional indexing structure.

### Reordered-token implementation limitation

The implementation tracks used token positions using JavaScript bitwise operations.

Those operations have a 32-bit representation, which can cause token-position collisions when candidate names grow beyond the supported bit positions.

The supplied dataset is comfortably within the practical limit. This is a future maintainability consideration.

---

## 15. Application state ownership

Extracting `createSearchState()` was justified.

The new module correctly preserves separate manual filters and derives temporary inferred values.

However, the complete effective state remains distributed across:

- Search input text.
- Manual filter values.
- Select elements.
- `typedQuery`.
- Page index.
- Selected comparison records.
- URL fragments.
- The model's edited flag.

The spelling-correction regression demonstrates the remaining ownership problem. A correction changes the raw input, which unintentionally changes filter semantics.

The next architectural improvement should make the distinction between **correcting company text** and **replacing the entire search request** explicit.

I would retain vanilla JavaScript. Introducing React, Redux, a backend or a dedicated state-machine library would add unnecessary complexity.

---

# G. Search relevance assessment

## 16. Independent adversarial test matrix

| Experiment | Cases | Recall@20 | MRR | Empty queries |
|---|---:|---:|---:|---:|
| Excessive whitespace | 600 | 100% | 0.8330 | 0 |
| Punctuation between name words | 600 | 100% | 0.8330 | 0 |
| Pvt. and Ltd. substitutions | 600 | 100% | 0.8330 | 0 |
| Reverse complete name's first two words | 600 | 100% | 0.7106 | 0 |
| Eight-character CIN prefix | 600 | 100% | 1.0000 | 0 |
| Replace final CIN digit | 600 | 100% | 1.0000 | 0 |
| Insert malformed CIN punctuation | 600 | 100% | 1.0000 | 0 |
| Remove meaningful second word | 600 | 0% | 0 | 600 |
| Two independent substitutions | 578 | 0% | 0 | 578 |
| Replace Private Limited with P Ltd | 506 | 0% | 0 | 420 |
| Combined India omission and reversal | 211 | 100% | 0.8934 | 0 |

The final row illustrates an important evaluation issue.

The combination of omitted India and word reversal achieved a higher MRR than ordinary India omission, yet the algorithm lost the intended alternative qualification in every case.

**A better ranking metric can coexist with a worse identity-verification experience.**

That is why the assessment needs separate checks for retrieval, ordering and explanation correctness.

---

## 17. Precision and false positives

Precision requires an independently defined relevance condition.

I used narrow deterministic labels where the original CSV supports them.

### Reversed two-word queries

A relevant candidate must contain both complete words within one name field.

| Metric | Result |
|---|---:|
| Candidate appearances | 1,949 |
| Incorrect candidate appearances | 0 |
| Candidate precision | 100% |

### Eight-character CIN prefixes

A relevant literal candidate must begin with the supplied eight characters.

| Metric | Result |
|---|---:|
| Queries | 600 |
| Candidate appearances | 618 |
| Literal prefix matches | 600 |
| Additional fuzzy candidates | 18 |
| Precision under strict prefix label | 97.09% |
| Precision@1 | 100% |

For example, `U26441RJ` can additionally retrieve an identifier beginning with `U26741RJ` through fuzzy matching.

The extra candidate is qualified as possible, which reduces the risk. Identifier-prefix searches could nevertheless benefit from a more conservative policy.

### Short-term ambiguity

Using the documented narrow label that `Agro` must be the second registered-name word:

| Query | Relevant retained | Total hits | Precision@10 |
|---|---:|---:|---:|
| Agro | 54/54 | 59 | 100% |
| Gro | 54/54 | 59 | 100% |
| Agr | 54/54 | 59 | 100% |
| Aro | 3/54 | 19 | 30% |
| Ago | 0/54 | 0 | 0% |

The narrow precision calculation excludes otherwise legitimate historical-name matches. It should not be generalized beyond this diagnostic task.

The conservative short-query policy remains defensible.

---

## 18. Duplicate and historical identity

I verified all 132 repeated raw registered-name groups against their underlying CINs.

All source entities were preserved.

I also conducted an automated live-browser sweep.

| Live UI verification | Result |
|---|---:|
| Registered names with correct source exact-name explanation | 600/600 |
| Populated former names with correct source exact-former-name explanation | 90/90 |
| India alternatives correctly qualified in ordinary omission tests | 211/211 |
| Shared-name source records receiving duplicate warnings | 308/308 |
| Non-identical registered names incorrectly given literal exact-name labels in this sweep | 0 |

### Remaining ranking nuance

Eight source-record queries produced a different raw registered name in first position despite a literal registered-name match existing.

The cause is normalized-name equivalence.

For example:

```text
Indrayani Packaging India Private Limited
```

can rank the following company first:

```text
Indrayani Packaging (India) Private Limited
```

Both normalize identically.

The new interface correctly distinguishes literal equality from normalized equality. The sorting algorithm still treats both as equal before applying alphabetical tie-breaking.

A literal raw-name tie-break would improve this behaviour at very little computational cost.

### Historical names

| Metric | Result |
|---|---:|
| Populated former names | 90 |
| Former names overlapping current normalized names | 53 |
| Intended former company appearing first | 35 |
| Intended former company appearing within 20 | 90 |

Promoting every former name above current registered names would be inappropriate.

The existing historical styling and explanation are better decisions for this ambiguous workload.

---

# H. Accessibility and performance assessment

## 19. Browser interaction verification

I tested the deployed application through Chromium in addition to running the three-engine local test suite.

| Interaction | Result |
|---|---|
| Delayed CSV loading preserves typed input | ✅ Pass |
| Failed loading shows retry | ✅ Pass |
| Edited input survives retry | ✅ Pass |
| Temporary state inference restores manual selection | ✅ Pass |
| Temporary status inference restores manual selection | ✅ Pass |
| Both Telangana expressions return 24 companies | ✅ Pass |
| Shared query restoration | ✅ Pass |
| Shared state, status and page restoration | ✅ Pass |
| Keyboard navigation | ✅ Pass |
| Enter opens company details | ✅ Pass |
| Escape returns to originating company | ✅ Pass |
| Accessible names distinguish identical companies | ✅ Pass |
| Two-company comparison across pages | ✅ Pass |
| Filter conflict recovery | ✅ Pass |
| Filtered CSV export | ✅ Pass |
| Recent-company persistence | ✅ Pass |
| Recent history limited to five records | ✅ Pass |
| Clear history | ✅ Pass |
| Copy-link fallback | ✅ Pass |
| 320-pixel page overflow | ✅ Pass |
| Correct spelling while retaining inferred filters | ❌ Fail |
| Focus after opening a company from Recent | ⚠️ Partial failure |

### Shared URL and filtered export

I tested the following shared state:

```text
#q=&state=Telangana&status=Active&page=2
```

The application restored:

- Telangana.
- Active.
- Page 2 of 2.
- 24 companies.
- Four visible records on the second page.

The downloaded CSV contained all 24 records in the same order as an independent direct scan of the original CSV.

It did not export only the visible page.

### Empty and malformed inputs

| Input | Observed behaviour |
|---|---|
| Empty query | 600 companies |
| Whitespace only | 600 companies |
| `!!!` | Zero results |
| `भारत` | Zero results |
| `Ag` | 110 results |
| `Ltd` | 600 results |
| `Pvt Ltd` | 506 results |
| 10,000 repeated x characters | Zero results and recovery guidance |
| 100,000 repeated x characters in search engine | Zero results |

The application supports the supplied Latin-script dataset. It does not provide multilingual or transliterated retrieval, which has not been established as a requirement.

---

## 20. Accessibility findings

### Verified improvements

The five identical Manthan company buttons now expose unique accessible names, including the CIN.

For example:

> Manthan Logistics Private Limited, CIN U16488TG1997PTC100685

This resolves the earlier ambiguity.

Other positive findings include:

- Semantic headings and search controls.
- Visible focus indications.
- A live result count.
- A duplicate-name status message.
- A modal close button with an accessible name.
- Explicit comparison checkbox names.
- Keyboard recovery after closing record details.
- Reduced-motion handling.

### Remaining focus-management defect

I opened six companies, reloaded the page, opened Recent and selected a previously viewed company.

The application replaced the contents of the existing dialog.

The browser's active element became `BODY`.

When the dialog was closed, focus correctly returned to Recent.

The intermediate loss of focus is still undesirable for keyboard and screen-reader users.

**Acceptance criterion:** Whenever an existing dialog changes from recent-company selection to record details, move focus to an appropriate element within that dialog.

### Accessibility conclusion

The application has a strong automated accessibility foundation.

I would not claim complete WCAG compliance. A physical device, native screen reader and manual assistive-technology testing remain outstanding.

---

## 21. Search performance

### Computational benchmark

| Measurement | Previous independent audit | Current independent audit |
|---|---:|---:|
| Node version | 24.24.0 | 24.24.0 |
| Warm-up operations | 100 | 100 |
| Measured operations | 1,000 | 1,000 |
| Median | 0.421 ms | 0.523 ms |
| P95 | 1.881 ms | 3.158 ms |
| Proposed P95 budget | 10 ms | 10 ms |

The current P95 remains approximately **68.42% below the proposed 10 ms budget**.

The expanded ranking introduces additional work, but the difference between isolated runs cannot establish how much of the measured increase comes from the algorithm versus machine load.

No performance-driven backend migration is justified.

### Browser interaction latency

The repository's browser benchmark executes ten warm-ups and 100 measured operations per engine, including synchronous rendering and forced layout.

| Browser | Median | P95 | 50 ms budget |
|---|---:|---:|---|
| Chromium | 4.5 ms | 8.5 ms | Pass |
| Firefox | 5 ms | 10 ms | Pass |
| WebKit | 12 ms | 23 ms | Pass |

These results are strong.

They exclude final presentation to the screen, mobile hardware constraints and real-world network delay.

---

## 22. Mobile Lighthouse investigation

This is where the second audit produced a materially different conclusion from the documented performance concern.

I inspected the existing historical Lighthouse reports and conducted three additional independent runs using Lighthouse 13.9.1 and Chromium 158 with local mobile defaults.

### Performance comparison

| Run | Historical original | Documented current | Independent current |
|---|---:|---:|---:|
| 1 | 94 | 88 | 97 |
| 2 | 75 | 78 | 92 |
| 3 | 93 | 90 | 95 |
| **Median** | **93** | **88** | **95** |

### Fresh independent reports

| Metric | Run 1 | Run 2 | Run 3 |
|---|---:|---:|---:|
| Performance | 97 | 92 | 95 |
| Accessibility | 100 | 100 | 100 |
| Total blocking time | 202 ms | 360 ms | 256 ms |
| Cumulative layout shift | 0 | 0 | 0 |
| Largest contentful paint | 763 ms | 756 ms | 759 ms |
| Speed index | 763 ms | 756 ms | 831 ms |

### Why did the documented median fall below 90?

The historical reports contain useful evidence.

| Documented run | Performance | Blocking time | Lighthouse CPU benchmark index |
|---|---:|---:|---:|
| 1 | 88 | 473 ms | 631.5 |
| 2 | 78 | 1,014 ms | 682.5 |
| 3 | 90 | 397 ms | 1,170 |

The first two reports explicitly contain Lighthouse warnings about slower-than-expected CPU availability.

The lowest-scoring run also recorded:

| Main-thread activity | Approximate duration |
|---|---:|
| Other work | 1,040 ms |
| Style and layout | 988 ms |
| Script evaluation | 609 ms |
| Painting and compositing | 117 ms |
| HTML parsing | 74 ms |

Meanwhile, its layout shift remained zero, and largest contentful paint remained around 771 ms.

### Engineering conclusion

The documented decline is primarily associated with increased main-thread blocking in those particular lab runs.

There is insufficient evidence to attribute the entire decline to the new ranking logic. The fresh independent median of 95 demonstrates that the current implementation can exceed the proposed performance budget without further changes.

### Evidence-backed optimization priorities

1. Profile initialization and first-page layout separately.
2. Inspect long tasks attributed to rendering and style calculation.
3. Repeat measurements under comparable CPU conditions.
4. Avoid unnecessary synchronous layout measurements in production.
5. Preserve the current result-space reservation.

I would **not postpone submission solely to improve Lighthouse scores**.

---

## 23. Memory and rendering efficiency

I used Chromium's development protocol to measure JavaScript heap usage after forced garbage collection during repeated searches on the deployed application.

| Measurement | Used JavaScript heap | DOM nodes | Event listeners |
|---|---:|---:|---:|
| Initial stabilized state | 2.98 MB | 841 | 87 |
| After 100 search updates | 3.04 MB | 841 | 87 |
| After 200 search updates | 3.04 MB | 841 | 87 |

The measured increase between the final two checkpoints was approximately 5 KB.

No sustained accumulation of DOM nodes or event listeners was observed.

This is evidence against an obvious short-run rendering leak. It is not a long-duration memory certification.

The decision to render at most 20 company records remains appropriate.

---

# I. Documentation credibility assessment

I reviewed all seven requested documents alongside the implementation.

| Document | Assessment | Main observation |
|---|---|---|
| [README.md](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/README.md) | Strong | Accurate overview, but navigation and ranking claims need qualification |
| [AI-STEERING.md](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/AI-STEERING.md) | Strong decision record | Cannot substitute for authentic conversations |
| [ARCHITECTURE.md](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/ARCHITECTURE.md) | Strong | Diagram omits important state transitions |
| [RESEARCH.md](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/RESEARCH.md) | Credible | Dataset-driven reasoning with appropriate limitations |
| [BENCHMARKS.md](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/BENCHMARKS.md) | Very good | Retrieval figures reproduced, performance history needs clearer separation |
| [DECISIONS.md](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/DECISIONS.md) | Good | New ranking and state decisions deserve dedicated entries |
| [TESTING.md](https://github.com/vishalkumarojha/filesure-company-search/blob/fe6899d/TESTING.md) | Good | Strong execution instructions with remaining coverage gaps |

## 24. Numerical claims verified

I independently confirmed the following.

| Claim | Verification |
|---|---|
| 61,117-byte original snapshot | Confirmed |
| 600 unique identifiers | Confirmed |
| 424 registered names | Confirmed |
| 132 duplicate-name groups | Confirmed |
| 308 shared-name records | Confirmed |
| 90 populated and 86 distinct former names | Confirmed |
| 261 non-active companies | Confirmed |
| 4,720 changed midpoint cases | Confirmed |
| 3,891 target-first results | Confirmed |
| 829 remaining target-not-first cases | Confirmed |
| 600 reversed-query recoveries | Confirmed |
| 191 standalone India recoveries | Confirmed |
| 20 parenthesised India recoveries | Confirmed |
| Original Agro search returning 74 with 15 unrelated rows | Confirmed against historical implementation |
| 40 responsive checks | Confirmed per engine |
| 20 rendered rows versus 600 | Confirmed |
| 96.67% reduction in rendered row count | Arithmetically correct |
| Two Manthan companies differing in four fields | Confirmed |
| ₹1,01,00,000 capital difference | Confirmed |
| Historical layout shift of approximately 0.497 | Confirmed from available report |
| Historical and current Lighthouse scores | Confirmed from available reports |

The numerical credibility is substantially better than many assignment repositories.

### Documentation weaknesses

#### 1. Ranking description is incomplete

The documents describe India variants as separately qualified alternatives.

The current implementation provides that distinction for ordinary omission queries. It fails to preserve the distinction when omission and reordered matching interact.

This qualification should be documented until corrected.

#### 2. Two different search performance budgets appear

`BENCHMARKS.md` retains the historical 100 ms computational budget and later introduces a 10 ms budget.

Both have contextual explanations, but a reviewer scanning the document can easily confuse them.

A consolidated table should identify the current target, historical measurements and latest measurements separately.

#### 3. Architecture diagram understates state complexity

The diagram correctly represents the major retrieval stages.

It does not show:

- Temporary inferred filter overrides.
- Restoration of previous manual values.
- Loading-time edits.
- Correction-driven state changes.
- Direct versus qualified alternative rendering.

These omissions matter because a newly identified regression occurs precisely in one of those transitions.

#### 4. Decision record lags behind implementation

The original decisions are generally justified.

New decisions deserving their own entries include:

- Token-subset versus complete-token equality.
- The conditions for classifying an India alternative.
- Literal versus normalized exact-name precedence.
- Whether spelling corrections preserve inferred filters.
- The distinction between malformed and exact CINs.

#### 5. Test coverage description is broader than some assertions

The test suite genuinely verifies many important properties.

However, most relevance assertions focus on target retention, rank monotonicity and individual transformations.

They do not establish correctness for every combination of transformations.

The audit's strongest new finding occurred despite every repository test passing.

That is a testing-design limitation worth acknowledging explicitly.

---

## 25. AI steering assessment

The existing decision record contains several valuable examples of engineering supervision.

- Challenging placeholder data.
- Rejecting the initial visual direction.
- Requiring research before implementation.
- Correcting inaccurate date interpretation.
- Investigating irrelevant short-query matches.
- Challenging a misleading benchmark.
- Introducing a second independent audit.

This is convincing evidence of iterative engineering judgment.

However, the following distinction remains essential.

| Evidence | What it establishes |
|---|---|
| `AI-STEERING.md` | Retrospective explanation of decisions |
| Git commit history | Evolution of the implementation |
| Reproducible benchmarks | Evidence supporting technical decisions |
| Independent audit conversation | Evidence of challenge and critical evaluation |
| Authentic development conversation exports | Actual instructions, responses, corrections and collaboration |
| Personal walkthrough | Your ability to understand and defend the implementation |

The Markdown decision record does not independently establish the full history of AI collaboration.

The original AI conversations remain a separate deliverable. They should accurately represent the work performed. This audit can serve as supplementary authentic evidence of review and iteration.

---

# J. FileSure hiring evaluation

I am using the documented assessment weights supplied in your request and repository.

The private assessment page was not independently verified during this review. These are provisional engineering-review marks, not predictions of FileSure's actual scoring.

## 26. Evidence-based provisional assessment

| Category | Maximum | Provisional assessment | Confidence |
|---|---:|---:|---|
| AI steering | 35 | Insufficient evidence for a complete numerical score | Limited |
| System architecture | 20 | **17/20** | High |
| Functionality | 20 | **16/20** | High |
| Presentation | 15 | Personal walkthrough unavailable for assessment | Limited |
| Design | 10 | **8/10** | Moderate |

### System architecture — 17/20

**Strengths**

- Correctly scoped client-side architecture.
- No unnecessary backend or paid infrastructure.
- Deterministic and explainable retrieval.
- Separate testable modules.
- Strong dataset integrity checks.
- Automated browser verification.

**Deductions**

- State ownership remains distributed.
- Matching categories have overlapping semantics.
- Combined transformation behaviour is insufficiently specified.

### Functionality — 16/20

**Strengths**

- Exact identifier retrieval across the entire dataset.
- Complete controlled single-edit retrieval.
- Duplicate identification and comparison.
- Historical-name discovery.
- Functional export and sharing.
- Strong recovery and retry behaviour.

**Deductions**

- Reordered full-name searches can promote an unintended legal entity.
- Spelling correction loses inferred filters.
- Malformed identifiers receive misleading exact labels.
- Some plausible legal suffix variants retrieve different companies.

### Design — 8/10

**Strengths**

- Distinctive visual identity.
- Clear company-search purpose.
- Useful comparison workflow.
- Responsive five-width validation.
- Improved accessible naming.
- Clear distinction between ordinary India alternatives and direct results.

**Deductions**

- Remaining modal focus issue.
- Some search explanations do not accurately represent the candidate relationship.
- Assisted correction can visibly change the intended search scope.

### AI steering — 35 points available

The written evidence is strong and the audit process demonstrates meaningful iteration.

I would withhold a numerical score until authentic development conversations are evaluated against the employer's expectations.

### Presentation — 15 points available

The repository supports a good demonstration, particularly the duplicate-company example and before-versus-after retrieval experiments.

A personal video is necessary to assess explanation quality, independence, confidence and technical understanding.

### Assessable subtotal

**41/50 points across architecture, functionality and design.**

The remaining 50 points depend materially on evidence outside the implementation reviewed here.

I would not extrapolate this subtotal into a score out of 100 or a hiring probability.

---

## 27. Submission readiness checklist

### Application and deployment

- [x] Live application accessible.
- [x] Deployment matches audited implementation.
- [x] Original dataset preserved.
- [x] All 600 CINs searchable.
- [x] All registered names searchable.
- [x] All populated former names searchable.
- [x] Duplicate company identities preserved.
- [x] All 40 state/status combinations verified.
- [x] All controlled typo cases retained.
- [x] Original reversed-word and India-omission failures addressed.
- [x] Responsive browser checks passed.
- [x] Delayed loading and retry tested.
- [x] Filtered exports independently verified.
- [x] Cross-page comparison verified.
- [x] No paid search infrastructure required.

### Engineering corrections

- [ ] Preserve India qualification when words are reordered.
- [ ] Preserve inferred filters after spelling correction.
- [ ] Distinguish malformed CINs from exact CINs.
- [ ] Prefer literal registered-name equality in normalized ties.
- [ ] Restore dialog focus after opening a recent company.
- [ ] Add regression coverage for combined transformations.

### Documentation and submission evidence

- [x] Architecture documentation available.
- [x] Dataset research available.
- [x] Decision record available.
- [x] AI steering summary available.
- [x] Reproducible computational benchmarks available.
- [x] Cross-browser test source available.
- [ ] Document remaining combined-query limitations.
- [ ] Authenticate and review original AI conversation exports.
- [ ] Verify personal walkthrough video.
- [ ] Confirm final submission package against the original assessment page.

---

# K. Five highest-impact remaining improvements

I would restrict the next engineering iteration to the following five work items.

| Priority | Improvement | Measured justification | Acceptance target |
|---:|---|---|---|
| 1 | Correct reordered legal-name ranking | 164/600 affected source cases | Zero unintended India-first cases when a complete token-equivalent match exists |
| 2 | Preserve search context during spelling correction | Four results unexpectedly become 42 | Preserve both inferred filters and original four-result scope |
| 3 | Introduce explicit identifier qualification | 600/600 malformed CINs labelled exact | Zero misleading exact labels while preserving recovery |
| 4 | Refine literal-name tie-breaking and recent-dialog focus | Eight raw-name precedence failures and observed focus loss | Literal matches first and focus retained inside the dialog |
| 5 | Expand combined-transformation regression tests | Existing suites pass despite newly observed defects | Cover ordering, omissions, correction, filters and identity qualification together |

### Technical scope I would explicitly avoid

- Elasticsearch.
- Vector databases.
- Embedding-based search.
- Runtime LLM integration.
- A backend migration.
- React or Next.js migration.
- Authentication.
- Additional dashboards.
- Analytics infrastructure.
- A large visual redesign.
- Broad unrestricted fuzzy matching.

None of these additions addresses the most consequential defects discovered during this audit.

---

# L. Final recommendation

## Is additional engineering work justified?

**Yes, but only a focused final correction cycle.**

The first audit uncovered fundamental retrieval failures. The current implementation has successfully addressed those individual failures and established a much stronger engineering foundation.

The second audit demonstrates a more sophisticated problem. Individually correct features can interact in ways that produce misleading results.

The most valuable remaining work is ensuring that a company cannot acquire stronger apparent relevance merely because:

- The user reordered words.
- The user omitted part of a legal name.
- The user supplied a malformed identifier.
- The user accepted a spelling correction.

These are directly relevant to a company-identification product.

### What I would consider a successful final engineering review

| Acceptance criterion | Target |
|---|---:|
| Exact CIN retrieval | 600/600 |
| Registered-name retrieval | 600/600 |
| Former-name retrieval | 90/90 |
| Controlled typo retention | 4,720/4,720 |
| Reversed two-word retrieval | 600/600 |
| Ordinary India alternatives | 211/211 |
| Combined reversal and India qualification | 211/211 |
| Incorrect India-first promotion | 0 |
| Cross-field token leakage | 0 |
| Malformed CIN exact-label errors | 0 |
| Spelling-induced filter loss | 0 |
| Search P95 | ≤10 ms |
| Browser handler and layout P95 | ≤50 ms |
| Mobile Lighthouse median | ≥90 |
| Additional infrastructure cost | ₹0 |

These are proposed engineering acceptance criteria, not independently verified FileSure requirements.

---

## Final engineering judgment

Your strongest achievement is the decision to treat this assignment as a **legal-entity identification problem**.

The dataset itself supports that decision. More than half the records share a registered name, and historical names overlap with current companies. That makes preserving identity, explaining uncertainty and enabling comparison considerably more important than adding sophisticated search infrastructure.

The architecture is appropriate. Performance is sufficient. The visual design is established. The benchmarking is credible within its documented scope.

The remaining engineering work should concentrate on the accuracy of the application's explanations and the preservation of user intent.

**I would correct the two demonstrated regressions and the CIN qualification weakness, rerun the acceptance suite, freeze the implementation, and prioritize the authentic AI conversations and personal walkthrough.**

No repository files, application code, deployment configuration or production data were modified during this audit. The audited working tree remains clean.

---

## User 3

*2026-12-31T15:05:30.330924Z UTC*

Now give me a script which I needed to do for explaining the whole project for the five-minute into a video screening process. So give me a two-word script for that purpose.

---

## Assistant 3

*2026-12-31T15:05:34.645145Z UTC*

# FileSure — Five-Minute Video Presentation Script

**Duration:** Approximately 5 minutes  
**Speaking pace:** 125–130 words per minute  
**Style:** Natural, confident, conversational and technically sound.

This is a **word-for-word script** you can speak while recording your screen. The instructions in brackets are for your screen recording and should not be spoken.

---

## 0:00–0:30 — Introduction

*[Open the live application and keep the homepage visible.]*

Hi, I'm [REDACTED NAME], and this is my submission for the FileSure AI Builder assessment.

The assignment was to build a company search application using a dataset of 600 fictional Indian companies.

Before starting development, I wanted to understand one fundamental question. If someone comes across an old invoice, a partially remembered company name, or an incorrect company number, how confidently can they identify the right company?

That question became the foundation of my entire implementation.

Let me walk you through the product, the engineering decisions behind it, and how I worked with AI throughout the development process.

---

## 0:30–1:10 — Understanding the problem

*[Open the original CSV or the dataset analysis section of your GitHub README.]*

I started by analysing the supplied dataset before deciding on the architecture.

What I found was particularly interesting.

Although there are 600 companies, there are only 424 unique registered names. In fact, 308 records share their registered name with another company.

That's more than 51 percent of the entire dataset.

Additionally, 90 companies have former names, and some of those former names overlap with currently registered companies.

This changed how I approached the problem.

I decided that the application needed to support accurate company identification, where users could understand why a company appeared in their results and distinguish between companies with similar identities.

That's why I used the CIN as the primary identifier throughout the application.

---

## 1:10–2:05 — Product demonstration

*[Return to the application. Search for `Manthan Logistics Private Limited`.]*

Let me demonstrate this with an actual example from the dataset.

When I search for Manthan Logistics Private Limited, the application identifies five companies sharing this registered name.

Each company remains a separate record because it has a different CIN.

*[Select Telangana and Active.]*

Even after narrowing the search to Telangana and Active companies, I still have two companies with identical registered names, states and statuses.

*[Select both companies and click Compare.]*

This is where the comparison functionality becomes useful.

The application highlights differences between the two companies, including their identification numbers, former names, incorporation dates and paid-up capital.

One was incorporated in 1997, while the other was incorporated in 2000.

For someone verifying a company against a document, these additional details can help them make a more informed decision.

I also made sure that selected companies can be compared across different result pages.

---

## 2:05–2:55 — Search intelligence and relevance

*[Close the comparison, clear the selection and reset the search. Type `Everline Foods`.]*

Another scenario I considered was searching for a company using its previous identity.

For example, searching for Everline Foods retrieves Quillon Agro India Private Limited because Everline Foods was its former name.

The interface explains that relationship directly within the results.

*[Search for `Logistics Manthan`.]*

The search also supports reordered words, common legal abbreviations, punctuation differences and single-character spelling mistakes.

*[Search for `Chandkia`.]*

Here, I've intentionally swapped two characters. The application still identifies possible matches and provides a spelling suggestion without automatically changing my query.

*[Search for `Kaveriya Trading Private Limited`.]*

I also considered situations where a user forgets a word such as India.

The application preserves the direct matches while presenting additional India variants separately in this example, so the user can investigate similar registered names without losing the original results.

---

## 2:55–3:35 — System architecture and engineering decisions

*[Open `ARCHITECTURE.md` and display the architecture diagram.]*

Coming to the technical architecture, I intentionally kept the system lightweight.

The entire dataset is approximately 61 kilobytes, so introducing a database, external search engine or runtime AI service would have added unnecessary complexity for this workload.

I used HTML, CSS and modular JavaScript, with the application hosted on GitHub Pages.

The dataset is fetched and validated during initialization. Search keys and name variants are then prepared in memory.

The search engine evaluates exact matches, prefixes, reordered words, substrings and bounded spelling corrections.

I separated search logic, query interpretation, application state and interface rendering into different modules so that they could be tested independently.

The application runs entirely within the browser, with zero additional infrastructure cost.

---

## 3:35–4:25 — AI steering and independent validation

*[Open `AI-STEERING.md`, followed by `BENCHMARKS.md`.]*

An important part of this project was how I collaborated with AI.

I used AI to explore implementation approaches, generate code, investigate edge cases and develop automated tests.

However, I also challenged its assumptions and independently reviewed the resulting implementation.

For example, an early benchmark showed that all 4,720 controlled typing-error cases retained the intended company within the first page.

That initially looked excellent.

But when I requested an independent engineering audit, we discovered that reversing the first two company words failed across all 600 test cases.

The original benchmark simply hadn't covered that behaviour.

I then directed a second engineering iteration to address reordered queries, missing India tokens, accessibility and application state management.

The revised implementation recovered all 600 reversed-word cases and all 211 tested India omissions.

A subsequent audit also exposed interactions between these features that required further attention.

This process taught me the importance of questioning what a benchmark actually measures, particularly when AI is involved in both implementation and testing.

---

## 4:25–4:50 — Performance and accessibility

*[Display the benchmark results and browser verification section.]*

I also evaluated performance and accessibility.

In an independent benchmark, search computation completed in approximately half a millisecond at the median and around three milliseconds at the 95th percentile.

The application passed automated browser checks across Chromium, Firefox and WebKit.

I incorporated keyboard navigation, descriptive accessible labels, responsive layouts, loading recovery and filtered CSV exports.

I also documented the limitations of these measurements because automated tests alone cannot establish the complete user experience.

---

## 4:50–5:00 — Closing

*[Return to the application homepage. Look into the camera if you are recording with facecam.]*

Overall, this project reflects how I approach engineering problems, by understanding the data, challenging assumptions, using AI responsibly and validating decisions through measurable evidence.

Thank you for reviewing my submission. I look forward to the opportunity to contribute to FileSure.

---

# Screen recording preparation

Keep these tabs open before starting your recording.

| Tab | Page | Purpose |
|---|---|---|
| 1 | [Live application](https://vishalkumarojha.github.io/filesure-company-search/) | Product demonstration |
| 2 | [GitHub README](https://github.com/vishalkumarojha/filesure-company-search) | Dataset research |
| 3 | [Architecture](https://github.com/vishalkumarojha/filesure-company-search/blob/main/ARCHITECTURE.md) | Technical explanation |
| 4 | [AI Steering](https://github.com/vishalkumarojha/filesure-company-search/blob/main/AI-STEERING.md) | AI collaboration |
| 5 | [Benchmarks](https://github.com/vishalkumarojha/filesure-company-search/blob/main/BENCHMARKS.md) | Measurable results |
| 6 | [GitHub Actions](https://github.com/vishalkumarojha/filesure-company-search/actions) | Automated verification |

## Search queries to keep ready

Use these in sequence during the demonstration.

```text
Manthan Logistics Private Limited
```

```text
Everline Foods
```

```text
Logistics Manthan
```

```text
Chandkia
```

```text
Kaveriya Trading Private Limited
```

## Recording recommendations

- Record at **1080p, 30 FPS**.
- Use a clean browser window with unnecessary tabs and bookmarks hidden.
- Keep your facecam in the bottom-right corner if it does not obscure the application.
- Disable notifications.
- Speak naturally and pause briefly while demonstrating results.
- Rehearse once with a timer and trim the narration if necessary.
- Avoid claiming that every possible search case has been solved.

**My strongest recommendation:** Give particular emphasis to the AI steering and independent validation section. It carries 35% of the documented assessment weight and demonstrates something considerably more valuable than simply generating an application with AI — your ability to question its output, identify its limitations and direct measurable engineering improvements.
