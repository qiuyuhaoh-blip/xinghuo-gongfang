[简体中文](../资料库.md) · **English**

# Build a local library

[Project home](../../README.en.md) · [User guide](README.md) · [Workbench tour](workbench.md) · [Sample files](../../examples/library/)

For a single check, paste your material into the form or import a file. If you often work with the same articles, queries or target pages, keep a copy of each dataset in the **Library (资料库)**. The globe menu changes the interface language. Articles, query text and field names stay in the original language.

To reopen a `search.input.json` export, go to [Search workflows](search.md) → **SEO + GEO** → **Import input JSON (导入输入 JSON)**. This file can stay outside the Library.

Remove sensitive information and save your files in `data/library/` under the project root. If you set `GUILD_DATA`, use the `library/` subfolder of that directory instead. In **Library (资料库)**, select **Reload (重新读取)**. You can supply the files independently. Missing files leave their corresponding lists empty.

## Try the fictional bookshop

On macOS or Linux, run this command from the project root. It copies the sample library into a separate temporary data directory. If you already have a server on the default port, stop it first or [choose a different port](troubleshooting.md).

```sh
demo_dir="$(mktemp -d)" && cp -R examples/library "$demo_dir/library" && GUILD_DATA="$demo_dir" node server.mjs
```

1. Open the local address shown in the terminal. In **Library (资料库)**, check for one article, three query rows, one target page topic and three complete days of data.
2. Open **Search queries (搜索查询)**. Compare the first row, which has zero clicks, with the third row, where the click count is unknown. In **Queries and target pages (搜索词与目标页)**, open the first card and check the proposed URL and the evidence for it.
3. Under **Article snapshots (文章快照)**, open the article with the key `reading-lamp`. Inspect the HTML that the app assembled. Select **Single-page audit (单页诊断)**, then **Local quick check (本地快检)**. Compare the reported title and body with the article. Keep a separate list of anything you still need to verify on the live page.
4. Press Control+C in the terminal to stop the foreground server. The next time you run `node server.mjs`, it will use the default directory unless you set `GUILD_DATA` separately.

![The Library shows a three-day sitewide summary above three individual query cards. The first query has zero clicks. The third has an unknown click count.](../images/library.png)

The chart shows **12 clicks and 285 impressions** across the whole site over three complete days. The cards come from the visible rows of a month-long query export. The date ranges and the level of detail differ. The first card here has **120 impressions**. The [bookshop walkthrough](bookshop.md) uses a separate sample with **240 impressions**. Reproduce each example with its own data.

The URLs and numbers in the [sample folder](../../examples/library/) are fictional. Keep that folder for demonstrations and store your own reports outside version control. Before requesting model analysis, review the material you intend to send. A model call can consume account usage even with sample data.

## File formats

Use regular UTF-8 files up to 10 MB each. Start each CSV with a header row and use commas as separators. Enclose fields containing commas or line breaks in double quotes. Double any quotation marks inside a quoted field. Each CSV can contain up to 25,000 data rows.

If a file fails validation, the app names the file and skips all its rows. Other valid files remain available.

| Sample file | Required fields | Optional fields and conventions |
| --- | --- | --- |
| [articles.jsonl](../../examples/library/articles.jsonl) | One JSON object per line. Supply a unique `key`, a `title` and an HTML fragment in `body`. | `url`, `summary`, `tags` (an array of strings), `updatedAt`, `seoTitle` and `seoDescription`. The app uses the title as the H1, so you can omit it from the body. |
| [queries.csv](../../examples/library/queries.csv) | `query,clicks,impressions` | `ctr,position`. You can also use the exported headers `Top queries,Clicks,Impressions,CTR,Position` or `热门查询,点击次数,展示次数,点击率,平均排名`. |
| [targets.csv](../../examples/library/targets.csv) | `topic` and the primary query in `keyword` | `intent,related,url,evidence,action,metric,range` for search intent, related terms, proposed landing page, supporting evidence, next step, success measure and reporting scope. |
| [daily.csv](../../examples/library/daily.csv) | `date,clicks,impressions,tz,status` | One sitewide row per complete day. Use `YYYY-MM-DD` dates and one reporting time zone. The chart uses the latest 28 dates marked `status=complete`. |
| [meta.json](../../examples/library/meta.json) | A JSON object | String fields `period` (query date range, optionally including market and device), `importedAt` (import time) and `edition` (article version). |

- **Metrics.** Use nonnegative whole numbers without thousands separators for clicks and impressions. Positions must be positive. Write a click-through rate as `3.75%` or `0.0375`. Leave missing values blank and enter `0` only for a confirmed zero. Track daily sitewide totals separately from the query rows you can see.
- **Target URLs.** Articles and topics can omit `url`. If supplied, use a full HTTP or HTTPS URL free of credentials and sensitive query parameters. Importing a URL does not fetch it. To verify a proposed target page, look for search data covering the same query and URL.
- **Article snapshots.** The app builds a simplified HTML page from the article title and body. It uses `seoTitle` for the HTML title when available and `seoDescription` for the optional meta description. To inspect canonical URLs, template markup, rendered content or navigation, supply separate evidence. Static HTML alone cannot establish live indexing, AI citations or conversions.

## Optionally fetch one public page

This single-card reader is off by default. The [public page check](first-check.md) in Search workflows has a separate entry point. If you have permission to read a site, set `GUILD_PAGE_HOST` before starting the server. Replace the example with one trusted hostname, without the scheme, port or path.

```sh
GUILD_PAGE_HOST=www.example.com node server.mjs
```

Open a single skill such as **Single-page audit (单页诊断)**. Enter a public HTTPS URL on the configured host and select **Read public page (读取公开页面)** to request it. The URL field in **Search workflows (搜索流程)** is only for comparison.

- The hostname must match exactly. The root domain and its `www` subdomain require separate settings.
- The request does not carry your browser session. URLs with credentials, query parameters or nonstandard ports are rejected. Redirects are not followed. Check the final URL and your permission before requesting it.
- The host must resolve to public IPv4 addresses. The server expects HTTP 200 and UTF-8 HTML within 18 seconds, up to 3 MB. If the page requires verification or JavaScript, or the URL is unavailable, paste the source you are authorized to use.

Run the service on a trusted, single-user computer. Keep private sites, links containing access tokens, customer details and unredacted reports out of the workbench. Unset `GUILD_PAGE_HOST` and restart the service to turn the single-card reader off again.

[Next · Run the macOS app](macos.md) · [User guide](README.md)
