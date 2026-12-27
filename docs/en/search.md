[简体中文](../搜索流程.md) · **English**

# Check one page for SEO and AI citations

[Project home](../../README.en.md) · [User guide](README.md) · [Bookshop walkthrough](bookshop.md) · [Marketing walkthrough](marketing.md) · [Agent guide](agents.md)

## Choose a page and a question

Pick one URL and write down a question a reader would expect that page to answer. If all you have is a query export, use it to identify a query and check which page appeared for it. If you already have the page and the question, **SEO + GEO** combines all five steps in one report.

Start the [local service](quick-start.md) and open [Search workflows (搜索流程)](http://127.0.0.1:4330/#workflow). Choose **English** from the globe menu. Each workflow tab has its own inputs. To carry them forward, choose **Continue to single-page SEO** in a query report, then **Continue to SEO + GEO** in the page report. Export any draft you want to keep in the destination workflow first.

| What you have | Select | What you need to enter |
| --- | --- | --- |
| A search performance export | Query screening (查询筛选) | A Google Search Console query table |
| A live page or a draft | Single-page SEO (单页 SEO) | Target URL and page content |
| A question to check against AI answers | GEO citations (GEO 引用) | URL, content, and the exact question |
| Enough material to review the page and propose one change | SEO + GEO | URL, content, and question. Optionally add queries, answers, and sources. |

To explore without using your own data, click **Run the bookshop example (运行书店示例)** and **Back to editing (返回编辑)**. Click **Back to my materials (回到我的材料)** to exit the example. The app keeps your inputs separate from the example.

**Have a report?** Both editions offer blank templates, a CSV or TSV preview and a scope check under **Import report**. See [three worked examples](first-check.md).

## Reopen a saved input

1. Match the workflow to the file. Use **SEO + GEO** for `search.input.json`, **Single-page SEO** for `seo.input.json`, **GEO citations** for `geo.input.json` and **Query screening** for `queries.input.json`.
2. Click **Import input JSON (导入输入 JSON)** at the top of the input form or below the report. To try it in English, open **SEO + GEO** and load [examples/search.json](../../examples/search.json) from the downloaded project. The report explanations will be in English. The original page, queries and answers stay in Chinese.
3. If the selected workflow contains different edited inputs, the app asks before replacing them. Cancel to keep them, export a copy, then import again. Recognized examples open separately from personal material.
4. Import fills the form locally. It does not run checks, fetch the URL or call a model. Verify the target URL, question, query table and source records. Fill missing required fields and click **Run local check (运行本地检查)**.

Use a UTF-8 `.json` file up to 8,000,000 bytes containing one input object. A nonempty draft can be incomplete. Keep field names unchanged and remove duplicate, unknown or unrelated fields. Page content and the query table can each contain up to 1,000,000 characters. Supply up to 100 answers with at most 100 source URLs per answer. Use full HTTP(S) URLs without credentials and valid `YYYY-MM-DD` sampling dates.

**Choose the right file.** A `*.result.json` file, comparison output or Markdown report cannot restore the original form. For a single HTML, text, CSV or TSV file, use **Import file (导入文件)** beside its field. To compare two runs, keep the current report open and follow [Compare two checks](compare.md) to load the earlier input.

## 1. Find a query worth investigating

If you lack access to Google Search Console (GSC), skip to step 2 and leave search performance unknown. Otherwise, prepare a query export you can trace to a page.

1. In the search results performance report for a property you can access, set the dates, country or region, device, and search type. Include clicks, impressions, and average position if available.
2. For a single URL, apply a page filter before opening **Queries**. For a site-wide review, choose a query in **Queries**, filter by that query, then open **Pages** to see which URLs actually appeared.
3. Export the query table with its header row. If you get several files, choose the one with one search query per row. Keep daily totals, page-level rows, and different date ranges separate.
4. Compare a zero-click row with the original report. As [Google's performance report guide](https://support.google.com/webmasters/answer/7576553?hl=en) explains, values displayed as `~` or `-` can appear as zero in a download. If the original value is unknown, leave it blank in your working copy and retain the original export.

**Query screening (查询筛选)** skips rows with missing queries or invalid counts, including negative numbers and clicks greater than impressions. Only rows with positive impressions enter the queue. Expand **Filter rules** to adjust the minimum impressions (default 50) and maximum click-through rate (default 1%). CTR is clicks divided by impressions. Enter `1` for a 1% cap. These rules help decide what to inspect first. They cannot predict traffic gains.

| Order | Group | Default criteria and next check |
| --- | --- | --- |
| 1 | Review the search snippet | Average position ≤ 10, CTR ≤ 1%. Compare the search result with the page. |
| 2 | Fill a content gap | Position > 10 and ≤ 20. Check for unanswered questions. |
| 3 | Check position first | Position is missing. Verify the position and page filter. |
| 4 | Check indexing and search intent | Position > 20. Check indexability and relevance. |
| 5 | Monitor performance | Position ≤ 10, CTR > 1%. Track clicks and conversions. |
| 6 | Small sample | Below the impression threshold. Collect more observations. |
| 7 | Check duplicate rows before merging | Same query appears more than once. Separate devices, markets or date ranges. |

Duplicate checks run first, followed by the impression threshold. Only unique queries meeting the threshold enter groups 1–5. Within each group, more impressions come first, followed by lower CTR for ties. Zero-click rows are counted separately. The report lists up to 25 candidates. Click **Select this query** to change the focus or return to editing and enter an exact **Target query** to put it first. If that query has no valid impressions, its performance stays unknown.

Paste CSV or TSV into **GSC query table (GSC 查询表)** or click **Import file (导入文件)**. In the combined workflow, expand **Add GSC query table (添加 GSC 查询表)** first. Try this practice CSV in **Query screening (查询筛选)**.

```csv
Top queries,Clicks,Impressions,Position
where to put a reading lamp at night,0,240,6.2
glare on book pages,6,150,5.1
lamp base size,,42,
```

Enter `模拟 · Jan 1–28 · mobile · target page filter applied` in **Data scope (数据范围)**. The Chinese word `模拟` marks the practice data as simulated. Leave **Target query (目标查询词)** blank and click **Run local check (运行本地检查)**. Look for the first row with 240 impressions and zero clicks. Check the warnings at the end of the report for the skipped row with a missing click count.

For a comparison, use a scope such as `2026-01-01..2026-01-28 | US | mobile | /guide`. The four parts are the date range, market, device and page filter. Verify the actual landing page and resolve any mismatch before proposing an edit. Replace the practice data and scope before using a real export. Preserve the original query text. If you only have a page or date table, try a local check in the [Skills (技能图鉴)](workbench.md).

## 2. Inspect the target page

In **Single-page SEO (单页 SEO)** or **SEO + GEO**, enter the full **Target URL (目标网址)** and paste the HTML into **Page content (页面材料)**. Markdown works for a content review. To check the title, meta description, or canonical URL, you also need the page head.

Use the browser's page source view on a site you are allowed to inspect. Copy the HTML, including the `<head>` and body, or use **Import file (导入文件)** to load an `.html` file. Copying selected text from a rendered page loses the markup. Remove personal content, access tokens, and hidden fields before pasting. The standard edition contacts the site when you select **Check public pages**. See [scope and limits](first-check.md).

1. Compare the page's canonical URL with the target. If there is a `noindex` directive or the canonical points elsewhere, preserve the existing values and find out whether the site owner intended that behavior.
2. Check the title, H1, and body against the reader's question. An exact phrase can be missing even when the page answers the question well. Keep natural wording when it works.
3. If a complete head lacks a meta description and the first sentence is suitable, the report offers that sentence as a draft. Check whether it represents the page accurately and retains important conditions. Look at the actual images before writing alternative text.
4. Static analysis does not run the page's scripts. Test readability, links, checkout, or contact forms on real devices. Verify crawling and indexing separately using the site's webmaster tools.

## 3. Check whether the page supports an answer

In **GEO citations (GEO 引用)** or **SEO + GEO**, enter one precise question in **Fixed question (固定问题)**. Xinghuo Gongfang (星火工坊) looks for matching words and points to a candidate paragraph. Short labels are skipped. When no words match, the source stays empty until you can check the original passage.

Read the passage in context. Does it actually support the answer, including any numbers, dates, geographic limits, and exceptions? For background, see [Google's guidance on AI search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

## 4. Check citations against real answers

Expand **Record AI answers (记录 AI 回答)** and click **Add answer (添加回答)**. Run different questions separately. For repeated trials, use independent sessions and keep the question and conditions consistent.

| Field | What to record |
| --- | --- |
| Engine (引擎), sampling date (采样日期) | The AI service and date of the answer |
| Region (地区), mode (模式) | Optional context, such as the country and whether search was enabled |
| Answer text (回答原文) | The actual reply to the fixed question |
| Source URLs, one per line (来源网址，每行一条) | One URL per line, taken from the sources shown with that reply |
| Fact check (事实核对) | After checking the evidence, select Correct (正确), Incorrect (有误), or Unverified (未核实) |

For **Brand term (品牌词)**, enter the name you want to find in the answer text. Matching ignores case and excludes names in explicit URLs. Check aliases manually. A brand mention, a link to the target page, and factual accuracy are three separate observations.

- **Sources listed.** A citation counts when the full URL matches the target, ignoring the fragment after `#`. Review other pages, differing query parameters, and redirect links separately.
- **Sources checked and none listed.** Tick **I checked the sources panel and found no citations (已核对来源面板，确认没有引用)**. An answer with a confirmed empty source list can count toward the denominator.
- **Sources unchecked.** Leave the source field empty and the box unchecked. That record stays out of the denominator.
- **Review by row.** Use answer numbers to revisit mentions without a target citation, errors, unverified facts and excluded records. Other URLs on the same hostname are counted separately from outside hosts. An answer may cite several types of sources. Each group shows up to five leading external domains, counting each domain once per answer. A cited source may have no commercial interest in the topic.
- **Repeated answers.** Identical answers with the same sources in a group are deduplicated by default. To preserve independent repeats, give each record a distinct `id` in the input JSON. Resolve inconsistent records with the same ID or conflicting accuracy labels on duplicate anonymous records. If a record includes `question`, it must match the main question.
- **Comparing results.** The denominator is the number of answers with text and confirmed source information for the same engine, region, mode, and date. Unsampled engines remain unmeasured. Check site analytics separately for referral visits and conversions.

## Optional · Check conversions on the landing page

In **Single-page SEO** or **SEO + GEO**, expand **Add on-site conversions**. Supply all four fields together or leave all four blank. Use one analytics report with the same date, channel, device and landing page filters for both counts.

- Use `goal` for the conversion goal, such as `booking_complete`. Supply `sessions` for sessions that began on this page, such as `"100"`. Use `convertingSessions` for sessions that met the goal at least once, such as `"3"`. Counting each session once gives a conversion rate of 3%.
- For `outcomeScope`, use a value like `2026-01-01..2026-01-28 | Organic Search | mobile | /guide`. The second part is a channel. The final part must match the target path or full URL, including query parameters.
- Write the counts as strings of nonnegative whole numbers. Converting sessions cannot exceed landing sessions. Zero landing sessions leave the rate unmeasured. Search clicks and event counts cannot substitute for sessions. These figures cannot establish that a query or citation caused a conversion.

[Try two periods of booking data](marketing.md) to see how clicks can rise while the number of converting sessions stays flat.

## 5. Save the evidence and plan a follow-up

Click **Run local check (运行本地检查)**. Read the priority recommendation at the top of the report and expand **How to verify (复核方法)** for each step. The combined workflow offers three downloads.

| Button | File | Use |
| --- | --- | --- |
| Export report (导出报告) | `search.md` | Share a readable record of the evidence and proposed change. |
| Result JSON (结果 JSON) | `search.result.json` | Read the steps, findings, counts, and next action in software. |
| Input JSON (输入 JSON) | `search.input.json` | Save the original material securely to reopen the form or [rerun with an agent](agents.md). |

For the other workflows, file names begin with `seo`, `geo`, or `queries`. If you take the report to the **AI table (AI 牌桌)**, review what would be sent before confirming a model call.

Start counting time only after an approved change is verified live. One practical plan is to record a 28-day baseline, look for early trends on day 14, and compare equal windows on day 28. These dates are suggestions. The app creates no scheduled jobs.

Copy the [review log](../../examples/review-log.en.md) for each URL and question.

| Record | What to keep |
| --- | --- |
| Question and evidence | Exact query, URL, market, device, time period, and reader's goal |
| Edit and rollback | Old value, proposed text, supporting passage, time the change went live, and how to restore the old value |
| Search performance | Impressions, clicks, and on-site actions separately. Note promotions, stock changes, or holidays. |
| AI citations | Original question, numerator and denominator for each group, exact quotes, errors, and retest date |
| Decision | Keep, revert, or retest based on the evidence. Allow more time for small samples. Address factual errors or broken user journeys promptly. |

[Next · Let an agent run the checks](agents.md) · [User guide](README.md)
