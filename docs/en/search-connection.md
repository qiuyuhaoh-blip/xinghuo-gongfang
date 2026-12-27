[简体中文](../搜索数据连接.md) · **English**

# Connect Google Search Console and review a site or page

[Handbook](README.md) · [Growth review](growth-review.md) · [Agent guide](agents.md) · [Compare two runs](compare.md)

**Start with a CSV export from Search Console.** You can open the ZIP without an API key. Use a site overview to pick a page to investigate. To review an edit, export that exact page separately and identify the day the change went live.

## Open a ZIP locally

1. Choose Web search in the Search Console performance report. Remove query filters and other extra filters. You can keep country and device filters consistent across both periods. Clear the page filter for the whole site or match one exact URL for a page review.
2. Select a date range and export as CSV. In **Growth review**, choose **Import search ZIP** and select one original archive. Leave it zipped. English and Simplified Chinese headers are supported. The app reads the archive locally without uploading or saving a copy. This also works offline.
3. Check the scope, dates, clicks and impressions. Choose **Download search overview** to keep a copy or **Clear search overview** to remove the current overview. Downloads contain URLs and search data. Keep them in a private folder outside the repository.

| Report | How to use it |
| --- | --- |
| Whole site | Clicks and impressions come from the daily chart. The page list shows up to 10 eligible HTTPS URLs ranked by impressions. It skips URLs with query strings, fragments or other unsuitable content. The source may contain more rows. Never add page rows to estimate site totals. After picking a page, export it separately in Search Console. |
| One page, fewer than 57 days | Read the overview. Extend the range or wait for complete data before comparing periods. Leave missing days unknown. |
| One page, at least 57 consecutive days | Check the URL, enter the effective date and choose **Preview selected dates**. To explore a trend, choose **Preview the latest 57 days**. The historical cutoff falls 28 days before the last date in the export. It does not establish that an edit occurred. |

For a cutoff of `2026-02-01`, include every day from `2026-01-04` through `2026-03-01`. The cutoff counts toward reconciliation but is excluded from the two 28-day windows. The app checks the exact page filter and the single matching page row, then reconciles daily clicks and impressions with page totals. Position is an estimate weighted by daily impressions and may reflect rounding. Check the preview before confirming. A change in these metrics alone cannot attribute orders to the edit.

If an import fails, check the archive, date continuity and exact URL. Both the ZIP and its total expanded contents are limited to 8 MB each, with a 4 MB limit per table. Try a shorter export. If you already extracted the files for one page, select `Filters.csv`, `Pages.csv` and `Chart.csv` together from the same export using the regular file picker. For two period totals, see `search.csv` at the end of this guide.

## Read a ZIP with a local agent

Run from the project root. The commands show an overview, preview the latest two windows for one page, and check one page against a specific cutoff, respectively. Replace `report.zip` with the path to your private file. All `desk.example` addresses are fictional.

```bash
node guild.mjs gsc --stdin --json < report.zip
node guild.mjs gsc --stdin --json --recent < report.zip
node guild.mjs gsc --stdin --json --changed-at 2026-02-01 --url https://desk.example/guides/lighting < report.zip
```

Choose at most one of `--recent` and `--changed-at`. Use the optional `--url` to check the expected page. Read `summary.kind` first to distinguish a site (`site`) from a page (`page`). A successful comparison includes review data in `input` and the result in `report`. A `cutoffSource` of `historical` marks an automatic cutoff and `provided` marks a caller-supplied date. Keep actual commands, terminal output, exports and credentials out of external models, public issues and the repository.

## Authorize Google temporarily in the local app

For repeat queries, use the Mac app or local server. The offline HTML file cannot start authorization. If the server already uses environment credentials, see the next section.

1. Enable the Search Console API in your Google Cloud project, configure OAuth consent, create a **Desktop app** client and download its JSON. Use an account with access to the property. Web client and service account files are unsupported.
2. In **Growth review**, expand **Connect Google account (read-only)** and click the button with the same label. On a Mac, choose **Open configuration folder** during setup. Rename the downloaded regular file to `google-desktop.json` and place it in the local data folder. When running from source, first point `GUILD_DATA` to a private directory outside the repository. Never import this JSON as a report or paste it into the browser.
3. Connect again and select **Continue to Google**. Check the account and the read-only scope `https://www.googleapis.com/auth/webmasters.readonly` on Google's page. Complete the flow within three minutes. It returns through a local loopback address. If it times out, close the old authorization page and retry.
4. Return to the app and wait for the site list or choose **Check authorization status**. The app requests the verified properties available to the account from Google. Under **Choose an authorized site**, check the domain or URL prefix, then select **Use selected site**. If the list is empty, check your account and property permissions. Use **Switch site** to change properties later.
5. When you request a performance sync or index inspection, Google receives the selected property and the URL, dates or filters required for that request. The connector cannot edit the site, request indexing or access orders. For offline work, use a ZIP.

The local service holds the access token in memory for less than an hour. It does not refresh the token or share it with separate CLI processes. Choose **Disconnect** when finished. Closing the tab may leave the service running. Authorize again after disconnecting, expiry or service shutdown. Disconnecting keeps the client configuration file and does not revoke the grant in your Google account.

## Supply a temporary token to a CLI or server process

1. For a process configured directly, use your OAuth client in a project with the Search Console API enabled. Follow [Google's authorization guide](https://developers.google.com/webmaster-tools/v1/how-tos/authorizing) to issue a short-lived token for an account with property access. Request only `https://www.googleapis.com/auth/webmasters.readonly`. Check the scope at issuance.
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

## Read an online sync result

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
