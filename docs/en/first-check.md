[简体中文](../首次检查.md) · **English**

# Run your first check with a URL or report

[User guide](README.md) · [Download and start](quick-start.md) · [AI agents](agents.md) · [Privacy](../../SECURITY.en.md)

Start with one question, such as “How many visits to this guide included a product view?” The HTML tells you where product links appear. A landing-page session report tells you how many sessions included a product view. To see whether AI answers cited the guide, collect answers and sources for one consistent question. Leave missing evidence unmeasured.

## Start with a public URL

1. In the standard edition, open **Search workflows → SEO + GEO**. If the sample is open, choose **Back to my materials**. In the standalone edition, paste authorized HTML instead and skip the network steps.
2. Enter a public HTTPS URL without credentials, a query string or a fragment. Enter your customer's exact question if you have one. Set **Pages to check** to 1 for your first run. **Check public pages** sends requests to the target site. Typing a URL alone keeps the form local.
3. To look across pages, choose 1–6 pages. The default is 4. The reader checks `robots.txt`, then reads the first page and directly linked pages from the same origin. It uses the HTML returned by the server without running site scripts. Limits are 1 MB per page, 3 MB total and 35 seconds per check.
4. Compare pages checked with pages attempted. Limit conclusions to pages actually read. Use **View** to select a page and verify its URL and text. The overview groups similar actions. Queries, sessions and answers supplied for the entry page stay with that page. Select **Export multi-page report** to keep a copy of the results.

If the app suggests a question, replace it with a customer's actual wording before interpreting the answer check. For sign-in screens, cross-site redirects or pages that render through JavaScript, use authorized HTML. For `noindex` or a conflicting canonical, check whether this page should be indexed first. Reading a page successfully gives no proof of indexing.

## Start with a CSV or TSV

Both editions offer blank templates under **Import report**. Keep the header row. Use UTF-8 and one file at a time, up to 4 MB, 1 million characters and 25,000 rows. Remove names, emails, customer IDs, order details, credentials and extra columns. Automated checks cannot detect every kind of personal data.

Quoted search terms may contain line breaks or zero-width spaces. The preview counts affected rows, replaces line breaks with spaces and removes zero-width spaces. If this makes two queries identical, both rows stay separate. Verify their scopes before making decisions. Split repeated source keys before importing.

**Practice offline.** Run the bookshop example and choose **Back to editing**. Save the three blocks below as separate `.csv` files. Keep the `Sample` column set to `true`. Choose **Import report → Import file**, select one file, supply missing filters and choose **Preview report**. A self-contained file previews automatically. Verify the matched rows and target page, then choose **Confirm import**. You’ll be asked before replacing existing fields. Run a local check after reviewing the form. The example URLs are fictional.

### Search queries

```csv
Query,Clicks,Impressions,Position,Page,Start date,End date,Market,Device,Sample
reading lamp,2,140,7.2,/guides/reading-lamp,2026-01-01,2026-01-28,UK,mobile,true
desk space,4,180,5.1,/guides/desk,2026-01-01,2026-01-28,UK,mobile,true
```

The bookshop example uses `/guides/reading-lamp`. Only the first row matches, giving 2 clicks from 140 impressions. The second row belongs to a different page. Replacing a query report can clear the previous target query and business filters. Review these again with the new data.

- If the file lacks a page column, confirm the exact URL filter only if you applied it in the original report. For sitewide query totals, use **Query screening**.
- Use the export’s dates, market and device. Format dates as `YYYY-MM-DD`. Page checks require an exact path and query string match. Consolidate repeated queries in the source report using one consistent scope.

### Sessions by landing page

```csv
Landing page path,Sessions,Sessions with product views,Sessions with cart additions,Start date,End date,Channel,Device,Sample
/guides/reading-lamp,90,3,0,2026-01-01,2026-01-28,organic,mobile,true
```

Use **Single-page SEO** or **SEO + GEO**. The preview should show 90 landing sessions, 3 sessions with a product view and 0 with a cart addition. Checkout and purchase are unmeasured. Count each session once per behavior. Product-view events and order counts cannot substitute for session counts. Keep one row per landing page in the same scope. The stages can overlap.

### Product facts

```csv
Name,Source,Options,Options complete,Width,Unit,Sample
Birch,catalog-A,desk clamp|wall mount,true,18,cm,true
```

Use one row per model, up to 20. Supply a traceable source ID or a public URL for each model. Separate options with a vertical bar. Set `Options complete` to `true` only after verifying the entire list. Otherwise use `false`. Leave unmeasured dimensions blank. Supported units are `mm`, `cm`, `m` and `in`. The 18 cm measurement here applies to the width of Birch alone. For an answer that mixes up two models, try [Store diagnostics](diagnostics.md).

**Switching to your own data.** Leave the sample, download blank templates and enter actual totals. Import one report at a time into the same workflow, checking the target URL each time. Confirming the import updates the form. Review the inputs before running the check. Export the input JSON first if you need to keep earlier edits.

## Test one change

Open the first of up to three priority actions. Verify its evidence, URLs, estimated effort, metric and rollback instructions. In the session example, 3 of 90 sessions included a product view. Check tracking first, then try one relevant product link. Save the original link and effective date. Compare two non-overlapping 28-day windows for the same landing page, channel and device. Report both numerator and denominator.

For eligible real pages, you can [save a baseline](compare.md) manually. For full copy, citation or goal comparisons, also export **Input JSON**. The app leaves your website unchanged. Suggested review dates create no scheduled tasks.
