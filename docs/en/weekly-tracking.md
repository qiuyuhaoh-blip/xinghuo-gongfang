[简体中文](../每周跟踪.md) · **English**

# Track AI citations and conversion each week

Open **Growth review**, expand the weekly tracking panel, run the demo and download the sample template. Replace all sample rows and settings, then set `sample` to `false`. Keep the file and supporting evidence in a private directory outside the project.

1. Fix one site, buyer question set, engine, region, language and mode. Pick the same seven-day interval each week in the reporting time zone.
2. Inspect the actual answer and full source list. Save the evidence locally with a unique ID. Use `null` for unavailable or incomplete sources. Use `[]` only after verifying that there were no citations. Record direct, query-free URLs. Never credit a redirect to a guessed destination.
3. Obtain human sessions and completed checkout sessions for that week. Separately record attributed orders and net sales. Use the dedicated AI referral dimension where available. Leave unverifiable metrics as `null`.
4. Append one entry to `rounds`, update `asOf`, then import the file (up to 2 MiB). Reimport after navigating or switching languages. Keep the input. The summary contains business figures and cannot be used to restore observations. The viewer runs locally without scheduling or contacting a provider.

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
