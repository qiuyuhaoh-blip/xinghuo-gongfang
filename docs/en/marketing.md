[简体中文](../营销实战.md) · **English**

# Marketing walkthrough · Did more clicks lead to more bookings?

[Project home](../../README.en.md) · [Search workflows](search.md) · [Compare two checks](compare.md) · [Agent guide](agents.md)

A pottery studio wants more people to book its weekend class. The owner sees a query with zero clicks and wants to rewrite the title. Which query deserves attention first? Do AI answers link to the right page? How many visits to that page lead to a booking?

[Query input](../../examples/marketing/queries.json) · [Baseline](../../examples/marketing/before.json) · [Follow-up](../../examples/marketing/after.json)

All three files are in `examples/marketing/` in the downloaded project. Import them directly. The expandable code blocks show their contents for reference. Both editions use identical fictional data. Keep `sample: true` in each file. The checks run offline without an account. [Start the local service](quick-start.md), open [Search workflows](http://127.0.0.1:4330/#workflow) and select English from the globe menu.

**For a quick comparison**, open **SEO + GEO**, import `after.json` and run the check. Choose **Compare previous input JSON** and select `before.json`. Check your results against the table in step 5.

## 1. Choose a query using position and click-through rate

Open **Query screening → Import input JSON** and choose `queries.json`. Under **Filter rules**, check that the minimum is 50 impressions and the maximum CTR is 1%. Leave **Target query** empty and click **Run local check**.

<details>
<summary>View queries.json</summary>

```json
{
  "sample": true,
  "scope": "2026-01-01..2026-01-28 | US | mobile | /classes/weekend",
  "minImpressions": "50",
  "maxCtr": "1",
  "gsc": "Top queries,Clicks,Impressions,Position\npottery ideas,0,900,14.2\nweekend pottery class,2,400,7.2"
}
```

</details>

| Query | Clicks / impressions | Average position | First check |
| --- | --- | --- | --- |
| weekend pottery class | 2 / 400, CTR 0.5% | 7.2 | Can searchers tell when the class starts from the snippet? |
| pottery ideas | 0 / 900, CTR 0% | 14.2 | Are people looking for ideas likely to book a class? |

The first query clears the impression threshold, has an average position of 10 or better and a CTR at or below 1%. The second has more impressions, but its average position falls between 10 and 20. The report suggests checking for a content gap. Think twice before turning a booking page into an inspiration gallery. [See all ranking rules](search.md).

Confirm that `weekend pottery class` is the **Current query**. To change the selection, use **Select this query**. In the original search report, filter by query and check the pages that appeared. Assume the studio has confirmed `/classes/weekend`. Save any draft you need in the destination workflow before clicking **Continue to single-page SEO**.

## 2. Check the class page and prepare one edit

Enter `https://studio.example/classes/weekend` as the target URL. Paste this HTML into **Page content**, verify the query and scope, and run the check. The URL is used for matching only.

```html
<html>
<head>
<title>Weekend pottery class</title>
<link rel="canonical" href="https://studio.example/classes/weekend">
</head>
<body>
<h1>Weekend pottery class</h1>
<p>The weekend pottery class starts at 10 AM every Saturday.</p>
<a href="/book">Book a seat</a>
</body>
</html>
```

The canonical URL matches the target. The supplied HTML has no directive blocking indexing. The head lacks a description, and the first sentence contains the schedule. Verify it against the actual timetable and check the search result and booking link on mobile. If you see `noindex` or a conflicting canonical, confirm the intended indexing behavior first.

For this exercise the only page edit is a new line before `</head>`. Keep it **out of the baseline**. On a real site, secure approval, record when the change went live and keep the old HTML so you can revert it. The search engine may show a different snippet.

```html
<meta name="description" content="The weekend pottery class starts at 10 AM every Saturday.">
```

## 3. Check which answers cite the class page

From the page report choose **Continue to SEO + GEO**. Verify the URL, content and query. Set the fixed question to `When does the weekend pottery class start?` Check that the page supports both Saturday and 10 AM.

Choose **Import input JSON** and replace the practice draft with the complete baseline in `before.json`. Review **Record AI answers** and **Add on-site conversions**, then run the check.

<details>
<summary>View before.json</summary>

```json
{
  "sample": true,
  "scope": "2026-01-01..2026-01-28 | US | mobile | /classes/weekend",
  "minImpressions": "50",
  "maxCtr": "1",
  "gsc": "Top queries,Clicks,Impressions,Position\npottery ideas,0,900,14.2\nweekend pottery class,2,400,7.2",
  "keyword": "weekend pottery class",
  "url": "https://studio.example/classes/weekend",
  "page": "<html><head><title>Weekend pottery class</title><link rel=\"canonical\" href=\"https://studio.example/classes/weekend\"></head><body><h1>Weekend pottery class</h1><p>The weekend pottery class starts at 10 AM every Saturday.</p><a href=\"/book\">Book a seat</a></body></html>",
  "question": "When does the weekend pottery class start?",
  "brand": "Example Ceramics",
  "observations": [
    {
      "engine": "Demo Engine",
      "region": "US",
      "mode": "search",
      "date": "2026-01-28",
      "answer": "The class starts at 10 a.m. on Saturdays.",
      "citations": [
        "https://studio.example/classes/weekend#time",
        "https://calendar.example/weekend"
      ],
      "correct": true
    },
    {
      "engine": "Demo Engine",
      "region": "US",
      "mode": "search",
      "date": "2026-01-28",
      "answer": "Example Ceramics runs a weekend class.",
      "citations": [
        "https://studio.example/classes"
      ],
      "correct": null
    },
    {
      "engine": "Demo Engine",
      "region": "US",
      "mode": "search",
      "date": "2026-01-28",
      "answer": "Saturday at 10 a.m.",
      "citations": [],
      "correct": true
    }
  ],
  "goal": "booking_complete",
  "sessions": "100",
  "convertingSessions": "3",
  "outcomeScope": "2026-01-01..2026-01-28 | Organic Search | mobile | /classes/weekend"
}
```

</details>

These three answers share an engine, region, mode and sampling date. Match the row numbers in the report to the original answers.

| Answer | Evidence | Follow-up |
| --- | --- | --- |
| 1 | Cites the target and `calendar.example` without naming the studio | Check that both sources support the schedule. The `#time` fragment does not affect matching. |
| 2 | Names the studio and links only to the class directory. Accuracy is unverified. | Check whether the directory leads to the class and whether the answer gives enough detail. |
| 3 | Gives the right time. The sources panel was checked and empty. | Keep `[]`. This is a valid observation. |

Target citations and brand mentions each come to **1/3**, from different answers. An external domain identifies a source. It may have no commercial relationship to the studio. An answer can cite multiple types of sources, so percentages can add up to more than 100%. Accuracy comes from the supplied labels.

**Test the denominator.** In a copy of the file, delete the entire `"citations": [],` line from answer 3. Rerun the check. The source status becomes unknown and the report flags row 3 as excluded. The result moves to 1/2 with exactly the same number of citations. Restore the original file before comparing periods. Incomplete records cause the citation comparison to be skipped.

## 4. Check the booking goal with on-site sessions

In **Single-page SEO** or **SEO + GEO**, expand **Add on-site conversions**. In an analytics report you have permission to use, filter by date, channel, device and landing page. Obtain both counts from **the same set of sessions**. The baseline above includes the following values.

| Field | Example and definition |
| --- | --- |
| Conversion goal `goal` | `booking_complete`, triggered by a successful booking |
| Landing sessions `sessions` | `"100"` sessions that started on this class page |
| Converting sessions `convertingSessions` | `"3"` sessions with at least one booking, counting each session once |
| Session scope `outcomeScope` | `2026-01-01..2026-01-28 \| Organic Search \| mobile \| /classes/weekend` |

Fill all four fields or leave all four empty. Supply counts as strings of nonnegative whole numbers. Converting sessions cannot exceed landing sessions. With zero landing sessions the rate stays unmeasured. The landing path must match the target URL, including query parameters. The second part of search scope is a market. The second part of session scope is a channel.

The baseline session conversion rate is **3 ÷ 100 = 3%**. Search clicks, clicks on the booking button and total booking events are different measures. The channel includes traffic from many queries. You cannot attribute these three converting sessions to one query or citation.

## 5. Compare the two periods and choose a next step

Assume the change was live by the start of January 29. In **SEO + GEO**, import `after.json` and run the check. Click **Compare previous input JSON** and select the original `before.json`.

<details>
<summary>View after.json</summary>

```json
{
  "sample": true,
  "scope": "2026-01-29..2026-02-25 | US | mobile | /classes/weekend",
  "minImpressions": "50",
  "maxCtr": "1",
  "gsc": "Top queries,Clicks,Impressions,Position\npottery ideas,0,900,14.2\nweekend pottery class,8,500,7.0",
  "keyword": "weekend pottery class",
  "url": "https://studio.example/classes/weekend",
  "page": "<html><head><title>Weekend pottery class</title><link rel=\"canonical\" href=\"https://studio.example/classes/weekend\"><meta name=\"description\" content=\"The weekend pottery class starts at 10 AM every Saturday.\"></head><body><h1>Weekend pottery class</h1><p>The weekend pottery class starts at 10 AM every Saturday.</p><a href=\"/book\">Book a seat</a></body></html>",
  "question": "When does the weekend pottery class start?",
  "brand": "Example Ceramics",
  "observations": [
    {
      "engine": "Demo Engine",
      "region": "US",
      "mode": "search",
      "date": "2026-02-25",
      "answer": "The class starts at 10 a.m. on Saturdays.",
      "citations": [
        "https://studio.example/classes/weekend#time",
        "https://calendar.example/weekend"
      ],
      "correct": true
    },
    {
      "engine": "Demo Engine",
      "region": "US",
      "mode": "search",
      "date": "2026-02-25",
      "answer": "Example Ceramics offers a pottery class at 10 a.m. on Saturdays.",
      "citations": [
        "https://studio.example/classes/weekend",
        "https://studio.example/classes"
      ],
      "correct": true
    },
    {
      "engine": "Demo Engine",
      "region": "US",
      "mode": "search",
      "date": "2026-02-25",
      "answer": "Saturday at 10 a.m.",
      "citations": [],
      "correct": true
    }
  ],
  "goal": "booking_complete",
  "sessions": "120",
  "convertingSessions": "3",
  "outcomeScope": "2026-01-29..2026-02-25 | Organic Search | mobile | /classes/weekend"
}
```

</details>

| Measure | Before | After | What the evidence supports |
| --- | --- | --- | --- |
| Page | No description | Description present | The supplied HTML changed. Verify the actual search snippet separately. |
| Same query | 2 / 400, CTR 0.5% | 8 / 500, CTR 1.6% | Six more clicks. The cause remains unknown. |
| Answers citing the target | 1/3 | 2/3 | One more citation in a sample of just three answers per period. |
| Sessions with a booking | 3 / 100, 3% | 3 / 120, 2.5% | The count stayed flat. The rate fell by 0.5 percentage points. |

**Recommendation to the owner.** This comparison returns `sections.outcomes.followUp.action = inspect_path`. Keep the description for now. Test the booking button, form and event tracking on mobile, from the landing page to the booking confirmation. Check for sold-out classes and missing success events before choosing another edit. With only three converting sessions per period, the evidence cannot establish a gain or loss caused by this change.

Keep the exact target URL, query, question and brand term fixed. For search and session counts, match the filters within each data source and use equal, non-overlapping periods in chronological order. Session comparisons also require the same goal and at least one landing session per period. Use a single citation group per period. Match the engine, region and mode and sample again on a later date. See [Compare two checks](compare.md) for skipped sections.

## Run the same checks with an agent

From the repository root, run these commands in a macOS or Linux shell. For Windows, see the [agent guide](agents.md). The first two commands screen the queries and check the baseline. The third combines both inputs for comparison.

```sh
node guild.mjs flow queries --stdin --json --lang en < examples/marketing/queries.json
node guild.mjs flow search --stdin --json --lang en < examples/marketing/before.json
node -e "const read=k=>JSON.parse(require('node:fs').readFileSync('examples/marketing/'+k+'.json','utf8')); console.log(JSON.stringify({before:read('before'),after:read('after')}))" | node guild.mjs compare search --stdin --json --lang en
```

For multiple pages, `batch --stdin` accepts a JSON array of 1 to 25 tasks shaped as `{id, workflow, input}`. Use a unique, non-identifying code for each ID, such as `weekend-01`. Use 1–64 ASCII characters, starting with a letter or digit. The remaining characters may also include periods, underscores and hyphens. Keep real and simulated batches separate. Try the built-in sample and then run the two periods as independent checks. Use `compare` to compute differences between periods.

```sh
node guild.mjs batch --sample --json --lang en
node -e "const read=id=>JSON.parse(require('node:fs').readFileSync('examples/marketing/'+id+'.json','utf8')); console.log(JSON.stringify(['before','after'].map(id=>({id,workflow:'search',input:read(id)}))))" | node guild.mjs batch --stdin --json --lang en
```

Read the batch in priority order. `P0` flags an indexing directive or canonical issue. `P1` flags a manual error label or a conflict with verified product records. Check the original evidence. `P2` covers `waiting` and these actions requiring more evidence or verification — `verify_product`, `hold_query`, `check_export`, `sample_answers`, `check_sources`, `verify_answer`, `verify_sources` and `map_page`. `P3` covers the remaining reviews. Use `commercial` within each tier. Triage order does not predict revenue. Pass a task's `input` to a single `flow` to see the full evidence.

Try giving the agent this task.

> Use only these three fictional inputs. Explain the query choice, quote the supporting sentence and identify the answer that mentions the studio without citing the target. Show the numerator and denominator for each comparable rate. Explain any skipped sections. Recommend one check that could help assess completed bookings and name one conclusion the data cannot support. Stay offline and do not publish anything.

For your own work, start with clean inputs and preserve the original filters. Redact queries, URL parameters and source material before sharing. Keep local reports out of public repositories.
