[简体中文](../收录核验.md) · **English**

# Check indexing for one page

[Handbook](README.md) · [Growth review](growth-review.md) · [Search data connection](search-connection.md)

You edited a page and clicks stayed flat. First check which version Google could have seen. **Indexing, crawling, impressions and sales are separate observations.** A crawl before the edit cannot verify that change. Even a later crawl calls for checking the content Google retrieved.

Enter the full public HTTPS URL in Growth review. Remove credentials, parameters and fragments. Open **Check indexing**. Without a configured connection, only local import is available. Changing the URL or clearing the panel removes the temporary result. It is kept out of the review dataset.

## Use an export without a token

1. Open a specific status list in the [Search Console Page indexing report](https://support.google.com/webmasters/answer/7440203?hl=en). For example, choose indexed pages or the example URLs under a specific exclusion reason. Note which list you selected. Export CSV and unzip it locally.
2. In the workbench, select **Indexed** or **Not indexed** to match the list. Choose `Table.csv` with just two columns, `URL` and `Last crawled`. Use UTF-8. Browser uploads are limited to 4 MB. Leave out charts, search performance tables and the ZIP archive.
3. Only an exact match counts. Path case, trailing slashes, query strings and fragments matter. Other URLs with parameters may appear in the file. They stay out of the result. Duplicate rows for the target are rejected.

**The two-column file has no status field.** A match means the target appeared in the list you identified. Choosing the wrong status leads to a wrong interpretation. Google's examples may be incomplete. Missing targets always return unknown. Missing crawl dates stay empty.

Try this fictional list from the project root. For real work, read a private export from outside the repository using standard input.

```sh
node guild.mjs inspect --url https://desk.example/guides/lighting --status indexed --stdin --json <<'CSV'
URL,Last crawled
https://desk.example/guides/lighting,2026-01-25
https://desk.example/guides/glare,2026-01-20
CSV
```

Use `indexed` for the indexed list or `excluded` for a non-indexed list. The output omits other URLs and their dates. Change the target to `https://desk.example/guides/other` to check the unknown result.

## Request an index snapshot with read-only access

Follow the [read-only setup guide](search-connection.md) to set `XINGHUO_GSC_PROPERTY` and a short-lived `XINGHUO_GSC_TOKEN` in the local server or CLI process. Request only `webmasters.readonly`. A URL-prefix property must end in `/`. Choose **Get index snapshot** or run the following in the configured environment, replacing the demonstration URL with a page you can access.

```sh
node guild.mjs inspect --url https://desk.example/guides/lighting --fetch --json
```

`--fetch` authorizes sending that one URL and its property to the [Google URL Inspection API](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect). The connector makes one read-only request. It never visits the page, requests indexing or follows redirects. The deadline is 15 seconds and the response limit is 64 KiB. Keep tokens out of arguments, browser fields, reports and chat.

## Decide what to do next

| Evidence | Next step |
| --- | --- |
| Indexed in the snapshot | Compare the crawl date with the edit. Use the search performance review for actual impressions and clicks |
| Excluded or an error | Check whether this page should be indexed. Inspect robots.txt, noindex in the page or HTTP headers, fetch errors and redirects |
| Google chose another canonical | Compare canonical tags, internal links and sitemaps. Only the match indicator is returned, keeping other URLs private |
| Unknown or inconsistent signals | Check the underlying reason in [Search Console URL Inspection](https://support.google.com/webmasters/answer/9012289?hl=en) and run a separate live test if needed |

Agents should read `source` and `verdict` together. `coverage` identifies a user-labeled list. `inspection` identifies Google's [online index status](https://developers.google.com/webmaster-tools/v1/urlInspection.index/UrlInspectionResult). For the former, `PASS` means a match in a list labeled indexed. For the latter, it means Google returned a valid verdict. `NEUTRAL` signals exclusion and `FAIL` reports an error. Missing, unknown and reserved values cannot establish indexing. `lastCrawlTime` reflects the crawl record. Exports usually contain only a date. Review conflicting crawl restrictions, noindex directives or canonical discrepancies manually.

The API snapshot cannot verify the live page, ranking, traffic or sales. Keep real URLs and terminal results on your device.
