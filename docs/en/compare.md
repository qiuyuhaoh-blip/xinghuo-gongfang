[简体中文](../复查对比.md) · **English**

# Compare two checks

Starting with 8.3, new baselines also compare H2–H6, link destinations and parsed JSON-LD offer price and availability. Raw markup is not saved on the shelf. Older snapshots lack some fields. Refresh the baseline before treating them as comparable. Confirm the selected variant and current stock on the actual page. A matching signature only describes the fields examined.

**Comparison scope**　For the same page, full HTML allows comparison of the title, meta description, canonical URL, robots directives, body paragraphs, H1 and image alt text. A saved baseline detects changes. Supply both raw inputs to see the actual edits. Keep exported excerpts private. Check rendering, HTTP headers, styles and image pixels separately. Page-level query comparisons require a verifiable period, market, device and page filter.

[User guide](README.md) · [Prepare inputs](search.md) · [Agent instructions](agents.md)

You added a meta description. Did it appear in the page source? Did the same query receive more clicks? Did AI answers cite your page more often? Xinghuo Gongfang recomputes both sets of inputs locally and evaluates each question separately.

## Try the bookshop example

Open **Search workflows**, choose **SEO + GEO** and click **Run the bookshop example**. The report shows a draft description and its source. In **Follow-up comparison**, select **Try a before-and-after comparison**. This uses a separate, fictional pair of inputs to illustrate one edit and two observation periods.

| Check | Previous | Current | What the evidence shows |
| --- | --- | --- | --- |
| Meta description | Missing | Present | The supplied page source changed |
| Same query | 240 impressions, 0 clicks | 250 impressions, 3 clicks | CTR moved from 0% to 1.2% |
| Answers citing the page | 1/2 | 1/2 | One answer in each sample cited the page |
| Reading list requests by session | 3 / 100 (3%) | 3 / 150 (2%) | More landing sessions, with the same number of sessions that requested the list. Check the mobile form and event tracking |

![Sample comparison highlighting a new description and changes in search metrics.](../images/compare-en.png)

The numbers are fictional. Two observations like these cannot establish whether the edit caused the extra clicks. Check citations, name mentions, factual accuracy and sales separately.

## Keep a short baseline

For a completed **Single-page SEO** or **SEO + GEO** report with an eligible real URL, choose **Save baseline**. The browser retains up to eight summaries. Saving the same workflow and URL again replaces its earlier entry. Review the comparison first. Sample reports cannot be saved as baselines.

Open **Review baselines** in the same workflow, select **Use URL**, supply current evidence and rerun. Open the comparison to review page counts, field changes and any comparable focus-query or shopping-session metrics. Suggested dates are 14 and 28 days after saving. There are no scheduled checks. Use **Delete baseline** to remove an entry.

**Read tag changes.** Save a baseline from HTML with a complete head. Change only the title and rerun. The title row should say **Changed**. Inserting or removing a meta description gives **Added** or **Removed**. **Tag absent** means that no such tag was found on that side. **Not recorded** means the earlier baseline predates tag fingerprints, so the edit is unknown. Existing metrics remain available. Review them before saving a replacement. For early count-only baselines, save a new baseline to track body text as well.

Summaries may include the URL, date, workflow, page counts, focus query, filters, metrics and field fingerprints. Fingerprints detect changes without storing excerpts. They do not encrypt data. Summaries omit page and answer text. Use caution on shared computers. Export the input if browser storage is disabled. For exact copy, AI answers and conversion goals, keep both input JSON files and follow the steps below.

## Compare your own work

1. **Save the baseline.** Return to your materials and choose a workflow. Supply the original URL and content. For traffic checks, filter the export to the page at the source, add a query table and specify the exact query. Run the check and select **Input JSON**. Save it in a trusted local folder.
2. **Record the edit.** Keep the previous and new values, approval, effective date and rollback procedure in a [review log](../../examples/review-log.en.md). When comparing drafts, limit your conclusions to the supplied text.
3. **Collect the second sample.** Use the same workflow, URL and question. You can start with **Import input JSON** and replace the page, export, answers and dates. Confirm that every field describes the new observation, then select **Run local check**.
4. **Compare.** In the current report, choose **Compare previous input JSON** and select the file from step 1. Your current form stays intact. Select **Export comparison JSON** for a separate result. Save the current input for your next check before refreshing.
5. **Review omissions.** A different target URL, a mix of demo and personal data, or missing required material blocks the comparison. Other mismatches apply to individual sections. Read the reason for each omission and correct the source data if appropriate.

## Keep conditions consistent

- **Page.** Use the same URL and type of source. Keep full page heads and fragments separate. Review titles, descriptions, canonical URLs, robots directives and H1 counts. Verify live responses, rendering and indexing separately.
- **Queries.** Match one exact query with one row per input. Enter the dates, market, device and page filter in **Data scope** as shown below. Each range includes both endpoints. Use equal lengths and non-overlapping windows in chronological order. The last three fields must match exactly. Check the actual filters in the source platform yourself.
- **Citations.** Keep the question and brand term identical. Each sample must contain one group with the same engine, region, mode and date. Fill in region and mode. The second date must be later. The table shows each denominator separately, so sample sizes can differ. Leave unchecked sources unknown.

```text
2026-01-01..2026-01-28 | US | mobile | /guide
2026-01-29..2026-02-25 | US | mobile | /guide
```

For on-site goals, keep the goal, channel, device and landing page fixed. Use equal, consecutive or separated windows in chronological order with no overlap. Zero sessions in either window prevents a rate comparison. The denominator is landing sessions. Query clicks and AI answers have their own counts. See the [class booking walkthrough](marketing.md).

With [purchase journey data](diagnostics.md), check `sections.journey`. Match the page or path group, landing type and filters. Each rate uses that period’s landing sessions. Only metrics present in both periods are compared. See `missing` for omissions.

## CLI and agents

The CLI `compare --sample` shows page, search and citation checks. The browser demo adds fictional reading list requests. To compare bookings from the terminal, run this pair of inputs.

```sh
node -e "const [before,after]=['before','after'].map(x=>require('./examples/marketing/'+x+'.json')); console.log(JSON.stringify({before,after}))" | node guild.mjs compare search --stdin --lang en
```

These examples run offline without starting a server.

```sh
node guild.mjs compare search --sample --lang en
node guild.mjs compare search --sample --json
```

For your own run, place the two exported inputs in the ignored `data/` folder as `before.input.json` and `after.input.json`. Run this command at the repository root to stream one object containing `before` and `after` without saving another copy.

```sh
node -e "const read=k=>JSON.parse(require('node:fs').readFileSync('data/'+k+'.input.json','utf8')); console.log(JSON.stringify({before:read('before'),after:read('after')}))" | node guild.mjs compare search --stdin --json
```

Replace `search` with the same workflow ID used for both checks. Each input can contain up to 8 MB, with a 16 MB combined limit. Read each `state` under `sections`. Compare `rows` for `compared` sections and report the `reason` for every `skipped` section. The `ctr` value is a fraction from 0 to 1. Citation denominators are `context.beforeN` and `context.afterN`. Exit 0 may include skipped sections, 3 means no sections are comparable and 1 indicates a command or input error. Redact URLs, queries, page text and sampling details before sharing results.
