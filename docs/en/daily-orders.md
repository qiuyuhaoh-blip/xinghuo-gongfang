[简体中文](../每日订单.md) · **English**

# Compare daily orders before and after a change

Did the visitors who arrived after an update place more orders? Import daily attributed orders in [Growth review](growth-review.md). The app totals the 28 days on each side of the cutoff on your device. If you already have two complete period totals, use [orders.csv](growth-review.md).

**If you only have one file**, select it from a blank review. Use at least 57 calendar days for one URL and scope, with full coverage on either side of the divider. The last day minus 28 days becomes a historical cutoff. The cutoff day is excluded. Review the eight weekly totals, variation, missing evidence and next observation window. To assess a specific change, enter its actual effective date first. The CLI also accepts a dedicated directory containing only `daily-orders.csv`. Include `review.json` for multiple sources.

## Reimport and check anomalies

- In automatic mode each new daily file updates the cutoff from its own last day. Type a date to lock it or clear the date to resume automatic windows. If an automatic change would move existing search or citation evidence to a different period, review those sources before removing them or entering a fixed cutoff. The preview shows excluded dates. `followUp.decision.daily.excluded` separates earlier and later rows from the cutoff day.
- Daily files and order aggregates require completed days on the local calendar. Landing page reconciliation uses the report time zone. Use equal periods ending the day before and starting the day after the cutoff.
- A drop of at least 80% from five or more orders triggers `inspect_collapse`. Check tracking, payment and checkout, stock and attribution settings immediately. This is a diagnostic threshold. It cannot establish causality. The `low_sample` flag remains when applicable.
- Landing page reconciliation keeps GA4 sessions separate from order-file sessions and attributed revenue. Daily session differences trigger a warning even when the totals agree. Missing values stay unknown. Do not substitute one denominator for another.

## Start with your store report

1. Filter the report to **one exact landing page URL**. Keep the channel, device, market, currency and attribution model fixed. Group by calendar day in one reporting time zone. Use the same revenue definition, refund treatment and attribution window for both periods. Wait until both periods are complete.
2. Include 28 days before and 28 days after the cutoff. You can include or omit the cutoff day itself. It contributes nothing to either total. Use one row per day and one reporting scope across the entire file. The app validates extra days outside the comparison but excludes them from the totals.
3. Export a UTF-8 CSV or TSV. Keep only the aggregate columns listed below. Remove order IDs, names, email addresses, postal addresses, notes and credentials. Store real data and results in a private folder outside the repository.
4. In **Growth review**, enter the target URL and cutoff date, then select the daily file. Check both date ranges, the attribution model and the currency in the preview before confirming. Use one source of orders at a time.

| Column | Accepted example header | What to include |
| --- | --- | --- |
| `date` | Day | Required. One calendar day per row in `YYYY-MM-DD` format |
| `url` | Landing page URL | Required. Include the protocol and host. Remove query strings and fragments |
| `channel`, `device`, `market` | Channel, Device, Market | Required. Use `all` for a device only if the source covers all devices |
| `attribution` | Attribution model | Required. Use the model from the original report, such as `last_click` |
| `currency` | Currency code | Required. A three-letter code such as `USD` |
| `orders` | Attributed orders | Required. Count attributed orders. A session can contain multiple orders |
| `sessions` | Landing sessions | Optional. Count sessions in the same reporting scope |
| `revenue` | Attributed revenue | Optional. Use a decimal point and up to four decimal places. Refunds can be negative. Omit currency symbols and thousands separators |
| `convertingSessions` | Sessions with purchases | Optional. This count cannot exceed sessions or orders |

**Use 0 only for a verified zero.** If a day is missing, check the original report. Leave it unresolved if you cannot distinguish zero orders from missing data. When an optional metric is missing for one day, that metric stays unmeasured for the entire 28-day period. Orders can still be compared. Without comparable sessions, orders per 100 sessions and revenue per session remain unmeasured.

## Reproduce a fictional example

Set the cutoff to `2026-02-01`. Copy this header and first row into a spreadsheet. Fill column A with consecutive dates through `2026-03-01` for 57 data rows. Copy the other columns down without changing their values.

```csv
date,url,channel,device,market,attribution,sessions,orders,revenue,currency,convertingSessions
2026-01-04,https://desk.example/guides/lighting,organic,mobile,US,last_click,100,3,150.00,USD,2
```

For the 28 rows starting on `2026-02-02`, change each day to 200 sessions, 4 orders and 120.00 USD in revenue. Keep the other fields as they are. Export `daily-orders.csv` and run the review using the example URL and cutoff date.

| Metric | Jan 4–Jan 31 | Feb 2–Mar 1 |
| --- | ---: | ---: |
| Sessions | 2,800 | 5,600 |
| Attributed orders | 84 | 112 |
| Orders per 100 sessions | 3.00 | 2.00 |
| Attributed revenue | 4,200 USD | 3,360 USD |
| Revenue per session | 1.50 USD | 0.60 USD |
| Average attributed revenue per order | 50.00 USD | 30.00 USD |

Orders increased by 28 while total attributed revenue fell by 840 USD. Check payments received, refunds, discounts and product mix, then trace the new visitors’ path to checkout. For small samples, extend the observation period first.

**Average attributed revenue per order = attributed revenue ÷ attributed orders for the same period.** Here, 4,200 ÷ 84 = 50 and 3,360 ÷ 112 = 30, a drop of 20 USD per order. This metric lacks cost data and cannot establish profit. Both periods must have known revenue and positive order counts. If either period has missing revenue or zero orders, the app leaves this metric and its change unmeasured for both periods. This comparison alone cannot establish whether the page update caused the changes.

## Repeat the review with the CLI or an AI agent

Put the sample CSV and the following `review.json` in the same directory, such as `./data/review`. Use fictional data only in that folder. Omit `orders.csv` and any embedded `orders` field in the JSON.

```json
{"url":"https://desk.example/guides/lighting","changedAt":"2026-02-01","sample":true}
```

From the project root, run `node guild.mjs review --dir ./data/review --json`. Ask the agent to check the status, date ranges, denominators and warnings in `sections.orders` before suggesting one follow-up check. With real materials, switch to your private directory, URL and cutoff date, and remove `sample`. If a date is missing or duplicated, correct the source report. Never ask an agent to guess missing values.
