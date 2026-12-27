[简体中文](README.md) · **English**

# Xinghuo Gongfang (星火工坊)

**New in 8.3**　Search all eligible page links in a ZIP. A fresh report updates automatic comparison dates while a manually chosen launch date stays fixed. Check total observations alongside distinct answer texts. Reopen the original ZIP to recover coverage warnings missing from older exports.

**v8.3 · Merchant workspace**　[Four data sources](docs/数据源.en.md) · [Collect and verify AI citations](docs/GEO-collection.md) · [Compare edits](docs/en/compare.md)

**First run**　Open your local `xinghuo-offline.html` without an account. Use **Import search ZIP** to preview the original Search Console web search archive. Check the scope before applying it. You can also start with [one daily orders file](docs/en/daily-orders.md) or [one week of AI observations](docs/en/weekly-tracking.md).

1. In the standard app, enter an authorized public page, choose a page count and check the site. In the offline edition, paste the page and enter a fixed question.
2. Review the evidence, success measure and rollback for the first action. Use site-wide queries for research. Verify the period and exact landing page before editing copy.
3. Open the search, sessions and orders panel. Import two comparable periods from GSC, GA4, Shopify or Bing. Use Growth review to inspect orders and citations separately. The app leaves the live site untouched.

**Review search and sales together.** In the standard edition, configure a source and approve each read. File imports also work offline. Try the bookshop example in the landing page review, then compare GSC and GA4 reports with a de-identified daily order table for the same page. Clicks, sessions, purchase events and attributed orders remain distinct. To inspect the page itself, filter the catalog for [local specialist checks](docs/en/specialists.md).

**A local workbench for search engine optimization (SEO) and generative engine optimization (GEO).** Prioritize search queries, inspect a landing page, check citations in AI answers and see how many sessions led to a booking or sale. You and your AI agent can review the same evidence.

[User guide](docs/en/README.md) · [Quick start](docs/en/quick-start.md) · [Bookshop walkthrough](docs/en/bookshop.md) · [Marketing walkthrough](docs/en/marketing.md) · [Store diagnostics](docs/en/diagnostics.md) · [Compare two checks](docs/en/compare.md) · [AI agents](docs/en/agents.md) · [Troubleshooting](docs/en/troubleshooting.md) · [Developer guide](docs/en/development.md)

[Weekly citations and conversion](docs/en/weekly-tracking.md)

## Start with your own search data

The [self-contained Mac build](docs/en/macos.md) runs on Apple silicon with macOS 13.5 or later. Drag the app to Applications. Node.js is included. This local build uses an ad hoc signature and has no Apple notarization. The offline HTML also works on its own.

In **Growth review → Import search ZIP**, choose the original CSV archive exported by Search Console. Start with the site overview to pick a page. Export that exact page to compare 28 days on either side of a known change. Shorter exports still show the available measurements. [Walkthrough and optional read-only Google connection](docs/en/search-connection.md)

## Orders went up. Should you spend more?

Open **Growth review** → **View sample review**. In this fictional bookshop, attributed orders rose from 12 to 18 while sessions doubled. Orders per 100 sessions fell from 3.00 to 2.25. Expand the order breakdown, then check search clicks and AI citations. If a comparison is incomplete, the report explains which evidence to collect.

**Pick up where you left off.** Enter a page and cutoff date to see both collection periods. Select **Add to review list** after running the review. Return in the same browser, load the URL and date, and choose updated reports. The list stays on this device.

[Daily orders and revenue per order](docs/en/daily-orders.md) · [Check indexing](docs/en/inspection.md) · [Record AI answers and sources](docs/en/record-citations.md)

[Review your own store](docs/en/growth-review.md) · [Import a Search Console ZIP or connect read-only](docs/en/search-connection.md) · [Test answers on this computer](docs/en/local-sample.md)

![Sample review showing orders and orders per 100 sessions separately](docs/images/review-en.png)

## Choose a starting point

| What you have | First step | What you get |
| --- | --- | --- |
| A local file, or just a few minutes to try the app | Download `xinghuo-offline.html` from [Releases](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/releases), double-click it and run the bookshop example | A standalone report in one of nine languages, with file import and export. The offline edition has no network or model access. |
| A public URL | Start the [standard edition](docs/en/quick-start.md), enter the HTTPS URL in Search workflows and select **Check public pages** | See the pages actually read and up to three priorities with evidence, metrics and rollback steps. |
| Search or store data | Choose **Import report**, select a CSV or TSV and review the dates and matched rows | Fill in query, landing-session or product evidence without writing JSON. |

[Run your first check](docs/en/first-check.md) · [Give an agent a task](docs/en/agents.md) · [Understand data handling](SECURITY.en.md)

## Try it in English

A bookshop's guide to reading lamps appeared **240 times** for one query and received **zero clicks**. Should the editor rewrite the title? [Read the example report](examples/search-report.en.md) to see what the page actually says and which questions remain open.

To print the English example in a terminal, use [Node.js](https://nodejs.org/) 22.15 or later with `node:sqlite` support. No npm install, model account or server is needed for this example.

```sh
git clone https://github.com/qiuyuhaoh-blip/xinghuo-gongfang.git
cd xinghuo-gongfang
node examples/english-summary.mjs
```

You can also [download the source ZIP](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/archive/refs/heads/main.zip), extract it, and run the last command from the folder containing `guild.mjs`.

The [English example](examples/search.en.json) uses fictional data. You should see these lines in the [summary](examples/english-summary.mjs).

```text
Query "where to put a reading lamp at night" — 240 impressions, 0 clicks.
Page checks to review — 4
Answers citing the target page — 1/2
```

For the full report and a comparison of two fictional snapshots, run these commands.

```sh
node guild.mjs flow search --sample --lang en
node guild.mjs compare search --sample --lang en
```

## More clicks. More bookings?

[Try the marketing walkthrough](docs/en/marketing.md) with a query table and two ready-to-import snapshots for a fictional pottery studio. A query with 400 impressions and two clicks outranks one with 900 impressions and no clicks. The first appears closer to the top of search results and has a click-through rate of just 0.5%. Choose it in **Query screening**, select **Continue to single-page SEO**, check the landing page and then select **Continue to SEO + GEO**.

In the second period, clicks rise from 2 to 8 and AI citations from 1/3 to 2/3. Expand **Add on-site conversions** and check the booking goal. Exactly three sessions led to bookings in each period. The walkthrough explains how to decide between another copy edit and a check of the booking process.

## Which queries, product claims and shopping steps deserve attention?

Import the [fictional lamp example](examples/diagnostic.json) into **SEO + GEO** or run this command from the project folder.

```sh
node guild.mjs flow search --stdin --json --lang en < examples/diagnostic.json
```

- Screen out unrelated demand and queries with a confirmed zero in the recent period. Supply your own buying phrases. Unmeasured demand stays unknown.
- Answer 1 assigns a stand from a different lamp to the model in question. Check the product record before promising an option.
- Only 3 of 90 landing sessions included a product view. Verify tracking, then test one relevant link. Session counts can overlap.

[Follow the diagnostic walkthrough](docs/en/diagnostics.md) to reproduce the findings in the app or with an agent. Store your own evidence outside the project directory.

## Choose a language

Use the globe in the header or open **Settings → Language**. The app supports English, 简体中文, 繁體中文, 日本語, 한국어, Español, Français, Deutsch and Português (Brasil). Your browser stores your choice locally. The interface, skills, unedited demo and search report explanations follow the selection. Source text, existing tasks, model answers and individual skill quick checks keep their original wording. The [English guide](docs/en/README.md) and [Chinese guide](docs/README.md) link to one another chapter by chapter.

## Run the standard edition in a browser

In the project folder, start the local server.

```sh
node server.mjs
```

Open [Search workflows (搜索流程)](http://127.0.0.1:4330/#workflow). Keep **SEO + GEO** selected and click **Run the bookshop example (运行书店示例)**. The built-in example follows your language. Click **Back to my materials (回到我的材料)** to start your own check. Press Ctrl+C in the terminal to stop the foreground server. On a Mac you can also [use the launcher or build the app](docs/en/macos.md).

[![A bookshop report. One zero-click query, four page checks and one citation in two answers. The column on the right shows how to verify each step.](docs/images/report-en.png)](docs/en/bookshop.md)

| What the report tells you | What to do next |
| --- | --- |
| **SEO** · The sample is missing a meta description. The first sentence is a candidate. | Check which page appeared for the query. Look at reader intent and search results before attributing zero clicks to the missing description. |
| **GEO** · One of two simulated answers cites the guide. | Compare the source URL with the target and read the answer against the original passage. Missing observations leave citations unmeasured. |
| **Follow-up** · A local check can identify an edit worth testing. | Save the old value and effective date. Compare equivalent periods and repeat the same question under the same conditions. Use the [review log](examples/review-log.en.md). |

Select **Try a before-and-after comparison** in the sample report. The second page has a description, clicks rise from 0 to 3 and citations stay at 1/2. Landing sessions rise from 100 to 150, but only three sessions in each period request a reading list. These numbers are fictional. [Compare two checks](docs/en/compare.md) explains why a change in clicks alone cannot prove that your edit worked.

## Match your evidence to a workflow

| Your goal | Open | Bring |
| --- | --- | --- |
| Find queries worth investigating | [Query screening (查询筛选)](docs/en/search.md) | A Google Search Console (GSC) query export in CSV or TSV |
| Review a page for search | [Single-page SEO (单页 SEO)](docs/en/search.md) | Full URL and HTML, or Markdown for a text-only review |
| Separate name mentions, citations and factual accuracy | [GEO citations (GEO 引用)](docs/en/bookshop.md) | URL, page text and a fixed question. Add answers and their sources to measure citations. |
| Work through all five steps | [SEO + GEO](docs/en/search.md) | URL, page and question. Query data and recorded answers are optional. |
| Measure conversions on a landing page | [Single-page SEO or SEO + GEO](docs/en/marketing.md) | Conversion goal, landing sessions, converting sessions and the scope of those counts |
| Recheck an edit | [Follow-up comparison](docs/en/compare.md) | Previous and current input JSON from the same workflow |
| Review drafts, analyze ad exports or combine tasks | [Skills (技能图鉴) and AI table (AI 牌桌)](docs/en/workbench.md) | A draft, a report or the output of a previous check |
| Reuse articles and exports | [Library (资料库)](docs/en/library.md) | Redacted local files in the [sample formats](examples/library/) |

## Give an AI agent a task

An agent with terminal access can run the offline workflow directly. Try this prompt from the repository root.

> Read AGENTS.en.md and run `node guild.mjs flows --json --lang en`. Use the search workflow with examples/search.en.json. Explain in English which query to check first, quote the supporting passage, count answers that cite the target page, and propose one reversible edit. List what remains unknown and how to recheck it. This is a simulation. Stay offline and do not publish anything.

To inspect the structured result yourself in a macOS or Linux shell, run the following command.

```sh
node guild.mjs flow search --stdin --lang en --json < examples/search.en.json
node guild.mjs batch --sample --json --lang en
```

The second command runs a fictional batch. For your own batch, send 1 to 25 jobs through standard input. Keep real and simulated jobs in separate batches. See the [worked example](docs/en/marketing.md).

The agent can start with the priorities in `actions`, follow `steps`, cite `facts` and read `next.action` to decide when to pause. See the [agent guide](docs/en/agents.md) for input formats, PowerShell instructions and exit codes, the [agent instructions](AGENTS.en.md) for operating rules and the [skill reference](docs/en/skill.md) for command examples.

## Accounts, data and publishing

- **Local by default.** The four workflows, built-in quick checks, exports and practice run work without an account. Entering a URL does not fetch the page.
- **Optional model calls.** The catalog contains 127 methods for search, writing and ad analysis. Sending a report to the AI table prepares a draft. Confirming a Codex task requires a separate Codex CLI installation and login and consumes account usage. Some specialist tools require their own setup.
- **Your data.** Forms and full reports clear on reload by default. Opt in to keep validated inputs as a tab draft for up to 12 hours. Export important results separately. The browser retains up to eight manually saved baselines until you remove them or newer entries replace them. Saved tasks and drafts use local SQLite storage. Redact sensitive material before sharing. The app does not automatically change your site, publish content or launch ads.

[Workbench tour](docs/en/workbench.md) · [Small-screen preview](docs/images/mobile.png) · [Privacy and security](SECURITY.en.md)

## Contribute

The browser and CLI share the [workflow engine](public/workflow.mjs). Run `node --test tests/*.test.mjs` from the repository root. Tests use synthetic inputs and mock models. The [developer guide](docs/en/development.md) traces an example through the code.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.en.md) · [Contributing](CONTRIBUTING.en.md) · [Automated tests](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/actions/workflows/test.yml)
