[简体中文](../搜索数据连接.md) · **English**

# Check one page with Google Search Console

[Handbook](README.md) · [Growth review](growth-review.md) · [Agent guide](agents.md) · [Compare two runs](compare.md)

Did clicks increase after an edit? Fix the page, effective date, country and device first. Then compare two equal periods. The connector contacts Google only when you request a sync. It cannot crawl or change the page, request indexing or access orders.

## Choose a source

| Method | What to prepare | When to use it |
| --- | --- | --- |
| Original export | Filters, Pages and Chart CSV files from one export | Review one page in the browser without an API token |
| Local files | One page total for each period with the same filters | Offline work, private exports or no API access |
| Read-only connection | A property and a short-lived access token in the local process | Repeatable queries with the same filters |

All `desk.example` addresses and numbers below are fictional. Substitute real values only on your device. Reports, files and terminal output may contain private URLs or business metrics. Keep them outside the repository and out of public issues and chats.

## Import the original export in the browser

1. In Search Console's performance report, choose web search and filter to one exact page. Remove query filters. Set a custom range covering 28 days before the change, the change day itself and 28 days after it. This requires 57 consecutive calendar days. For a change on February 1, 2026, use January 4 through March 1, 2026.
2. Export CSV and unzip it locally. Open the growth review in the workbench, enter the same page and change date, then select `Filters.csv`, `Pages.csv` and `Chart.csv` together in one file picker. English and Simplified Chinese column headings are supported. Use the original three tables from a single export. Keep the ZIP and unrelated tables out of the selection.
3. The importer checks the page filter, daily coverage, total clicks and total impressions. It uses the change day to reconcile totals, then excludes it from both periods. Each period's mean position is estimated by weighting daily positions by impressions. Rounding in the export can introduce a small difference. If days are missing, totals disagree or a query filter remains, check the settings and export again. Leave missing dates unfilled.

A successful import needs no token. The following connection is an alternative way to collect data.

## Connect with read-only access

1. Use an account with access to the property and a project with the Search Console API enabled. Follow [Google's authorization guide](https://developers.google.com/webmaster-tools/v1/how-tos/authorizing) with your OAuth client to issue a short-lived access token. Request only `https://www.googleapis.com/auth/webmasters.readonly`. Verify the granted scope at issuance. The connector does not sign you in, inspect scopes or refresh tokens.
2. Set `XINGHUO_GSC_PROPERTY` to the property identifier. `sc-domain:desk.example` covers subdomains. `https://desk.example/guides/` covers only that directory on the same origin. Use a public HTTPS page in the property without credentials, query parameters or fragments.
3. Run the following in **Bash** from the project root. Replace the property, page and effective date first. At the silent prompt, paste only the short-lived token without `Bearer`. Keep it out of arguments, scripts, config files and browser fields. The subshell leaves the parent environment unchanged.

```bash
(
  set +x
  export XINGHUO_GSC_PROPERTY='sc-domain:desk.example'
  read -r -s -p 'Access token: ' XINGHUO_GSC_TOKEN || exit 1
  printf '\n'
  export XINGHUO_GSC_TOKEN
  node guild.mjs sync --url https://desk.example/guides/lighting \
    --changed-at 2026-02-01 --days 28 --market USA --device MOBILE --fetch --json
)
```

For the browser workbench, replace the entire `node guild.mjs sync` command in the subshell with `node server.mjs`. Open the local address it prints. Stop the server when done. Running processes do not pick up new environment variables. Use a trusted machine because the process and its children can read the token.

`--fetch` authorizes sending the property, dates, page and chosen filters to Google. The token travels only in the authorization header. Leave out `--market` or `--device` to include all values of that dimension. Use a three-letter country code and `MOBILE`, `DESKTOP` or `TABLET`.

## Read the result

Use the effective date in US Pacific time. Each period defaults to 28 days, accepts 1–90 days, includes both endpoints and excludes the change day. For a change on February 1, 2026, compare January 4–31 against February 2–March 1.

First, the connector requests only [date keys](https://developers.google.com/webmaster-tools/v1/how-tos/performance) for finalized property data. An absent date could simply mean no property impressions. To avoid showing a partial period as a decline, it queries web search totals only for periods with complete date coverage. Each uses one exact page filter and optional country and device filters. It never sums query rows. [Google documents limits on returned data](https://developers.google.com/webmaster-tools/v1/searchanalytics/query). Complete property dates cannot guarantee complete page data.

- In `windows`, `coveredDays` counts dates present for the property. `observed` means Google returned a page total. An explicit zero clicks is retained.
- `unmeasured` means a value is missing. `coverage` signals missing dates and `no_rows` means the page filters returned no aggregate. Wait for data to settle or check Google's canonical URL, country and device. Leave gaps empty.
- Use `patch.search` from CLI JSON as `search` in a local review. Check concurrent promotions, changes in search demand, order channels and conversions before attributing any difference to the edit.

## Recover or use a local export

For `not_configured` check the process environment. For `unauthorized` get a fresh token. For `forbidden` check API enablement, read scope, property permissions and quota. For `property_mismatch` verify the property boundary. If `retryable` is true, wait before trying again. Each sync allows up to three requests in 20 seconds with a 64 KiB response limit per request. Redirects are blocked and errors omit raw upstream content.

Without authorization, save `review.json` and `search.csv` together in a private directory. Run `node guild.mjs review --dir FOLDER --json` with that directory path. Use page totals, skip missing rows and keep keyword breakdowns separate.

```json
{"url":"https://desk.example/guides/lighting","changedAt":"2026-02-01"}
```

```csv
start,end,url,market,device,clicks,impressions,position
2026-01-04,2026-01-31,https://desk.example/guides/lighting,USA,MOBILE,4,200,12.5
2026-02-02,2026-03-01,https://desk.example/guides/lighting,USA,MOBILE,6,210,11.7
```
