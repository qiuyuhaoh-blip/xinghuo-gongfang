[简体中文](search-report.md) · **English**

# Xinghuo Gongfang · SEO + GEO · Bookshop example

[User guide](../docs/en/README.md) · [Walkthrough](../docs/en/bookshop.md) · [Original input](search.json)

This is an English translation of the [built-in sample report](search-report.md). The app checked the supplied material offline. All data is fictional. No website was accessed or changed.

| Input | Value |
| --- | --- |
| Page | `https://bookshop.example/guides/reading-lamp` |
| Query | Where to put a reading lamp at night (夜读阅读灯怎么摆) |
| Question | How can I check for glare on the page when reading at night? |
| Scope | January 1–28, 2026 · Mobile · Filtered to the target page |

**First decision.** Compare the suggested description with the passage below. Confirm that it describes what readers will actually find on the page.

## 1. Screen the queries

Three rows were supplied. One query has impressions and zero clicks. That row meets the default filter of at least 50 impressions, average position 10 or better and CTR at or below 1%. Confirm the landing page and review the search snippet. Use these thresholds to triage work, never to forecast clicks.

| Query, translated | Clicks | Impressions | CTR | Average position |
| --- | ---: | ---: | ---: | ---: |
| Where to put a reading lamp at night | 0 | 240 | 0.00% | 6.2 |
| Glare on book pages | 6 | 150 | 4.00% | 5.1 |

The third row has 42 impressions and no click value. It was excluded from the ranking. Record the original query, period, market and device. Check attribution using an exact page filter.

## 2. Inspect the page

The HTML contains one H1, one image missing its `alt` attribute and one same-origin or relative link. Four findings need review.

| Field | Observation |
| --- | --- |
| Title | A guide to reading lamps · Pinewood Books |
| Meta description | Missing |
| Canonical | `https://bookshop.example/guides/reading-lamp` |
| Indexing directives | None seen in the supplied excerpt |
| H1 | Positioning a reading lamp at night |
| JSON-LD | No types detected and no parse errors |

1. Check that the proposed meta description represents the page.
2. Inspect the image before deciding on alternative text. Decorative images may have an empty `alt` value.
3. Consider whether structured data fits the page type and visible content.
4. The exact query wording is absent. Check whether the page addresses the intent in natural language.

### Proposed change for review

**Original description** · Empty

**Candidate** · Place the book where you normally read, then turn the lamp head and look for bright spots on the page.

**Evidence** · The first sentence of paragraph 1.

Check the rendered page, HTTP response headers and the canonical URL selected for the site.

## 3. Check the passage against the question

Paragraph 1 matched the wording of the question. Review the evidence and any conditions on the advice.

> Place the book where you normally read, then turn the lamp head and look for bright spots on the page. If you see glare, try moving the lamp to one side and check again from your usual seat.

Read each sentence against the question. Leave unsupported claims out.

## 4. Verify the citations

Two answers had enough information to compare. They belong to one group. The name being checked was 松林书屋 (Pinewood Books). The question did not include the name.

| Engine · date · region label · mode | Cited target | Mentioned name | Correct | Incorrect | Unverified |
| --- | ---: | ---: | ---: | ---: | ---: |
| Example engine · Jan 29, 2026 · 中文 · Search | 1/2 | 1/2 | 1 | 0 | 1 |

Answer 1 cited the target page. Answer 2 cited `other.example` and still needs a fact check. No answer cited another page on the same host or had a confirmed empty source list. One answer may contain several kinds of sources.

The URL comparison ignores the fragment after `#`. Accuracy reflects the labels supplied by the reviewer. Check each answer and its source panel to confirm that the citation supports the claim.

## 5. Plan the follow-up

If an edit is approved, keep the old value and record when the change went live. Check the direction after 14 days and compare equal windows after 28 days. Use the same query, page and filters for impressions, clicks and on-site behavior. Repeat the same question with the same engine, mode and region. Record citations, factual errors and referral visits separately.

## Limits

One incomplete query row was excluded. The export covers only visible rows. Check which page appeared and whether a visit or sale followed using separate evidence. Static HTML cannot confirm the live response, rendering, indexing or ranking. Check structured data against visible facts even if it parses. A matched passage gives you something to review. Actual citation behavior stays unmeasured until you collect real answers with source records.

To run a separate example with English source text, use `node examples/english-summary.mjs` from the project folder. It reads [search.en.json](search.en.json), which uses the same counts and a different language and region label.
