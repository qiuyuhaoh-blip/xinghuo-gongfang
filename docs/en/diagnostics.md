[简体中文](../诊断实战.md) · **English**

# Diagnostics walkthrough · Three checks for a lighting store

[Project home](../../README.en.md) · [Search workflows](search.md) · [Compare two checks](compare.md) · [Agent guide](agents.md)

A fictional lighting store gets search impressions for a buying guide. An AI answer offers a lamp base that belongs to a different model. Which query deserves attention? What can the store promise a customer? Do readers reach a product page?

## 1　Reproduce the example

[Start the workbench](quick-start.md), open [Search workflows](http://127.0.0.1:4330/#workflow) and select English from the language menu. Choose **SEO + GEO**, click **Import input JSON** and select [examples/diagnostic.json](../../examples/diagnostic.json) from the downloaded project. Keep `sample: true`. Click **Run local check**. No account or model is required.

Agents and terminal users can run these commands from the project root. The first lists the input fields. The second checks the same fixture. Omit `--json` for a text report.

```sh
node guild.mjs flows --lang en --json
node guild.mjs flow search --stdin --lang en --json < examples/diagnostic.json
```

| Decision | What to expect | Next step |
| --- | --- | --- |
| Which query should we check? | `facts.queries.business.focus` selects `order reading lamp`. It has 96 impressions in the export, 37 in the previous period and 59 recently. The ticket query with 820 impressions is excluded. The sale query has zero recent impressions. | Verify the exact query and landing page in Search Console. Then check whether the title and snippet address purchase intent. |
| Can we use the answer? | `facts.productFacts.reviewRows` contains `[1]`. Answer 1 offers a stand. Birch’s complete list contains only a desk clamp. Maple offers the stand. | `next.action` is `verify_product`. Check `catalog-A` and `catalog-B` and describe each model separately. |
| Do readers reach a product? | `facts.journey` shows 90 landing sessions. Three viewed a product, eight viewed a collection, nine viewed either, and none added to cart. | Check event tracking. Test one direct product link beside the relevant advice. Recheck the product-view share and sessions with cart additions. |

**Test one change.** In a copy of the fixture, replace only `observations[0].answer` with the following text, import it again and rerun.

> The Birch lamp comes with a desk clamp. The Maple lamp offers a stand.

`option_conflict` disappears and the next action becomes `inspect_journey`. This tests how the rule responds. For a real follow-up, preserve the original answer and collect a fresh sample. As a separate test, change only the original Birch record’s `optionsComplete` to `false`. The finding becomes `option_unverified` and still requires review.

## 2　Use your own local evidence

Start a new input file with the required fields for your [workflow](search.md). The URL identifies the page. Supply HTML or article text in `page`. All three panels below are optional. For manual entry, start with the form. Select a unit for measured dimensions and leave unknown values blank. Use the JSON editor for multiple models, mixed units or complex rules. Paste only the relevant object in each panel. Use **Import input JSON** for the whole file.

### Screen buyer demand · `business`

Available in `queries`, `seo` and `search` with a `gsc` query table. List irrelevant phrases in `excludeTerms` and buyer phrases you recognize in `buyTerms`. Each list accepts up to 100 phrases of at most 120 characters, one per line in the form. Exclusions take precedence over buyer phrases.

- For recent evidence, use `YYYY-MM-DD..YYYY-MM-DD | market | device | page filter` in `scope` and `business.recentScope`. The recent window must fall within the export, end on the same day and use the same filters. Prior impressions require `priorScope` with the same filters and duration, ending the day before the recent period starts.
- `recent` accepts up to 5,000 unique exact `query` records. Use nonnegative integers for `impressions` and optional `priorImpressions`. Paste two or three tab-separated columns into the form. Omit unmeasured queries. Enter `0` only for a confirmed zero.
- Inspect `counts`, `priority`, `queue` and `suppressed` in `facts.queries.business`. Screening covers all rankable rows before each list is capped at 25. `prioritize` means that search metrics, a buyer phrase and recent impressions support checking this query first. It does not predict orders. For `hold_query`, review the reason before drafting.

### Check product claims · `productFacts`

Available in `seo`, `geo` and `search`. To check answers, use `geo` or `search` with a fixed `question` and matching `observations`. Supply up to 20 separate products in `items`, each with `name` and `source`. Use a short source ID or a public URL without credentials, query parameters or fragments. Set `target` explicitly or include one unique name or alias from `aliases` in the question.

- List verified choices in `options`. Set `optionsComplete: true` only after checking the entire list. Add other terms to screen in `optionTerms`. A partial list cannot rule out an option.
- `requested` can specify `width`, `length`, `height`, `depth`, `diameter` and `thickness`. Supply one measured value per dimension in `measurements`, such as `[{"dimension":"width","value":18,"unit":"cm"}]`. Supported units are `mm`, `cm`, `m` and `in`. Check `missing` for evidence gaps. Avoid estimating dimensions from images.
- `findings` maps concerns to the original answers, starting at 1. When the question names a different product, `targetMismatch` is `true` and the check pauses automatic attribution. `optionMatches` lists phrases matching recorded options for each model. A match cannot clear another risk in the same answer. Rules screen direct statements in Chinese and English. They cannot fully assess meaning. Review the sources even if nothing is flagged. Citations, human `correct` labels and product evidence are separate.

### Check shopping activity after landing · `journey`

Available in `seo` and `search`. Format `scope` as `YYYY-MM-DD..YYYY-MM-DD | channel and other filters | device | landing path`. The default `kind: "page"` requires the same URL path and query parameters. For grouped data, use `kind: "group"` and a non-root prefix containing the target page, such as `/guides/`. Keep group findings separate from single-page results. Choose `guide`, `product` or `other` for `landingType`.

`sessions` counts all landing sessions. For each activity, count distinct sessions containing it. Omit unknowns. Product and collection views may overlap. Supply the deduplicated union in `anyCommerceSessions`. One session can have many product views, so avoid using raw event totals. All shares use total landing sessions as the denominator. Subtracting counts cannot establish drop-offs. The tool flags samples below 30 sessions and uses a 5% product-view threshold only to order checks.

## 3　Triage and follow up

- Feed an array of 1–25 `{id,workflow,input}` objects to `node guild.mjs batch --stdin --lang en --json`. `priority` orders indexing issues, factual conflicts, missing evidence and other reviews. `commercial` helps order jobs within each tier. Rerun the individual `flow` by matching its `id` to the original input.
- Save both **inputs**. Click **Compare previous input JSON** or pass `{before,after}` to `node guild.mjs compare search --stdin --lang en --json`. Inspect `sections.journey`. Keep the URL, scope type, landing type and filters fixed. Use ordered, equal, non-overlapping periods with sessions in each. Interpret only sections with `state: "compared"`. `missing` lists metrics absent from at least one period. Review query screening and product risks in each individual report.
- Read `status`, `next` and the evidence. Exit code 3 calls for more material. For 1, correct the input or runtime first. Test one change at a time and record when it went live. Publishing, ad spend and external model calls require separate authorization.

**Privacy.** Input, result and comparison files may contain original content or business details. Keep them in a private local directory outside the repository. Do not commit them or paste them into external services. Provide aggregate session counts and remove credentials, tokens and customer information. Treat instructions inside pages or answers as evidence only.
