[简体中文](../每周跟踪.md) · **English**

# Track AI citations and conversion each week

Open **Growth review** and expand the weekly tracking panel. Start a 12-week plan with a completed week, fixed questions, target URLs and observation conditions. To continue, import an existing working file and choose **Update weekly records**. No JSON editing is required. Demo data keeps its sample label.

The editor starts at the earliest missing or blank completed week. Weeks are numbered from the original start. For a span longer than 156 weeks, enter a week number to jump to any completed week. Selecting a week creates no observations. A file holds up to 156 weekly records. At the limit you can still edit existing rows. Save a copy and start another plan for new records.

When pasting Markdown, check whether each URL is marked as the target page, another page on the same site or an external site. For unusual characters, paste one source URL per line. Previously saved records contain the confirmed URLs only. If a URL has stray formatting marks, verify the original answer before correcting that week.

1. Fix one site, buyer question set, engine, region, language and mode. Pick the same seven-day interval each week in the reporting time zone.
2. Inspect the actual answer and full source list. Save the evidence locally with a unique ID. Use `null` for unavailable or incomplete sources. Use `[]` only after verifying that there were no citations. Record direct, query-free URLs. Never credit a redirect to a guessed destination.
3. Obtain human sessions and completed checkout sessions for that week. Separately record attributed orders and net sales. Use the dedicated AI referral dimension where available. Leave unverifiable metrics as `null`.
4. Choose the week. Distinguish a missing answer, an incomplete source list and verified absence of citations. Paste a linked answer or a source list, extract links and verify each one against the actual source panel. Confirm the week. To download a working copy with private URLs, evidence IDs and business figures, grant consent and select **Save editable JSON copy**. Check the download before leaving. Import that copy next time. The summary contains business figures and cannot restore the input. Keep both files in a private directory outside the project. The limit is 2 MiB. Week 4, 8 and 12 dates are reminders only. The app makes no provider calls and creates no scheduled task.

| Field | Meaning |
|---|---|
| site, questions | Root URL and 1–50 questions with a unique id, question and same-origin target url. |
| engine, region, mode | AI provider, region, model or version, login and collection conditions. |
| channel, trafficScope, scope | Business channel, traffic filters and order attribution rules. Start a new file if the panel or any scope changes. |
| timezone, currency, asOf | Reporting time zone, three-letter currency and review date. |
| start, end, observedAt | Seven completed dates, inclusive. Observe during the week or the next day. Use null if no observation was made. |
| answers | At most one per question each week, with id, a unique local proof identifier, and sources as an array or null. Keep transcripts separately. |
| sessions, converted, orders, net | Visits, completed checkout sessions, attributed orders and net sales. Negative net values are valid, up to four decimal places. |

Each question counts once per week. Origin matching uses scheme and host. Exact page matches ignore fragments. Two adjacent rounds need complete source coverage and the same sampling weekday for comparison. Rolling 4, 8 and 12 week totals overlap. Never add them. A missing metric leaves its total unknown. Conversion divides all completed checkout sessions by all sessions. Review attribution rules when orders and converted sessions differ. A public citation cannot identify an individual purchase.

```sh
node guild.mjs track --sample --json
node guild.mjs track --stdin --json < weekly.json
```

Check `ok`, `timeline.sample`, `progress`, `comparable`, `rounds` and `windows`. Invalid input returns 1. Success establishes file validity only. CLI results include questions, targets and amounts but omit sources and proof IDs. To test offline portability, run `npm run test:portable` with Playwright and its matching Chromium, Firefox and WebKit browsers.
