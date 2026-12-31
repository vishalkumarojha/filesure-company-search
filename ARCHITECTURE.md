# Architecture and data flow

[Application](./app.mjs) · [Search](./search.mjs) · [Discovery helpers](./discovery.mjs) · [Tests](./TESTING.md)

## Two separate paths

The initial request downloads a fixed dataset. The browser handles all subsequent search, filtering, comparison and CSV creation locally. Browser history entries and copied URLs never serve as executable instructions. Fields are rendered with text nodes.

```mermaid
flowchart TD
  File["Bundled CSV"] --> Validate["Check header, IDs and row count"]
  Validate -->|Invalid| Retry["Retry loading"]
  Retry --> Validate
  Validate -->|Valid| Keys["Normalised keys and word dictionary"]
  Fields["Text and explicit filters"] --> Parse["Extract status and state"]
  Link["URL fragment"] --> Restore["Restore query, filters and page"]
  Parse --> Search["Rank matches"]
  Restore --> Search
  Keys --> Search
  Search --> Narrow["Intersect filters"]
  Search -->|Weak or absent| Hint["Optional spelling suggestion"]
  Hint -->|User accepts| Fields
  Narrow --> Export["Export all filtered rows"]
  Narrow --> Page["Render 20 results"]
  Page --> Detail["Open one company"]
  Detail --> Recent["Five local CINs"]
  Page --> Pair["Select two CINs"]
  Pair --> Diff["Compare seven fields"]
```

## Boundaries and invariants

- **Source.** The CSV parser targets this seven-column unquoted snapshot. Reject malformed headers, mismatched field counts, empty names and invalid duplicate keys. The test suite checks the complete file digest. The digest is a regression guard, not a browser-side verification of authenticity.
- **Parser.** Leading status and trailing “in [state]” must match options derived from the file. For example, “Active logistics companies in Telangana” becomes Logistics, Telangana and Active. The visible selects show what was inferred. A manual filter change keeps the remaining search text and lets the selection take precedence. The grammar does not attempt arbitrary language understanding.
- **Ranking.** A record contributes only its strongest match. Complete CIN equality wins exclusively. Otherwise use normalised equality, prefix, reordered words, substring, bounded edits and finally the separately labelled India alternatives. See the [ranking rationale](./README.md#how-the-ranking-works).
- **Hints.** A separate dynamic programming pass compares unknown alphabetic tokens with dataset vocabulary only when there is no stronger match. It skips numbers and long input. It never changes the result set until the user accepts a suggestion. Its cost is proportional to vocabulary size times the product of token lengths.
- **Selection.** A Map keyed by CIN retains up to two records across pages and searches. The user can explicitly clear it. Comparing raw values before formatting means display rounding cannot hide differences.
- **Persistence.** Store only the last five opened CINs. Ignore unknown entries. Clear history deletes the saved list. If storage is unavailable the feature falls back to the current session.
- **Portability.** Copy link encodes the query, state, status and one-based page in a URL fragment. The fragment is readable to recipients. It excludes recent history and selected companies. CSV export includes all filtered rows, in result order, with the original seven fields.

## Failure handling

A network or parsing failure offers retry. A successful search eliminated by filters gives an unfiltered count and a clear-filters action. A genuinely empty search suggests shorter text. An invalid shared filter is discarded, and page numbers are bounded. A denied clipboard operation displays a manually copyable URL.

## Deployment

GitHub Pages publishes the repository root. The [verification workflow](./.github/workflows/verify.yml) runs independently with read-only repository access. It reports failures but does not gate Pages publication. A production rollout should require successful checks before promotion.

## Interaction state and legal identity

[Search state](./state.mjs) stores manual filters separately from the query. Typing a leading status or a trailing location temporarily overrides the matching control. Removing that phrase restores the manual choice. Explicitly changing a select removes only the corresponding phrase. Both “Active in Telangana” and “Active companies in Telangana” describe the same request.

A pending edit wins over the initial fragment when data loads, including after Retry. Without an edit, the fragment supplies the starting query, filters and page.

The parser keeps complete word arrays for each name independently. Reordering must use each word at most once per occurrence and must change the order. Tokens never cross the registered/former boundary. The additional legal key drops only a standalone India token from the registered name, including a parenthesised token. It is used only for equality with the remaining full key. The primary key is unchanged. Distinct CINs never merge. Duplicate messages group the displayed direct registered hits by original spelling, with separate counts for different raw names that normalise alike.

## Combined search transitions

```mermaid
flowchart TD
  Loading["CSV load or retry"] --> Edited{"Input edited?"}
  Edited -->|Yes| Text["Latest text"]
  Edited -->|No| Restore["Restore shared search"]
  Restore --> Text
  Restore --> Manual["Manual selections"]
  Suggest["Accept spelling hint"] --> Replace["Replace only company words"]
  Replace --> Text
  Text --> Parsed["Extract temporary overrides"]
  Parsed --> Effective["Apply overrides where present"]
  Manual --> Effective
  Effective --> Match["Rank each field independently"]
  Match --> Direct["Direct results"]
  Match --> Similar["Qualified India alternatives"]
  Direct --> View["Page and export"]
  Similar --> View
```

Removing an inferred phrase reveals the saved manual value. Accepting a suggestion keeps both inferred phrases in the input. Opening a record from Recent reuses the dialog and moves keyboard focus to Close.

Reordered fragments can match a subset within one field. When a query contains the complete legal ending Limited, a direct reordered match must also consume all tokens. A separate comparison removes only the registered India token and tests the remaining complete words in either order. A Set of used positions prevents reuse without a 32-bit mask.
