[简体中文](../AI操作.md) · **English**

# Run SEO and GEO checks with an AI agent

[Project home](../../README.en.md) · [User guide](README.md) · [Sample input](../../examples/search.json) · [English sample report](../../examples/search-report.en.md)

For orders, clicks and citations across time, start with [Growth review](growth-review.md). Collect missing evidence before drawing conclusions. [Read-only search sync](search-connection.md) and [local sampling](local-sample.md) each require permission.

## Choose how to work with AI

The browser and command line have independent language settings. Use the globe menu in the browser. For a full English report from the terminal, run `node guild.mjs flow search --sample --lang en`. The offline checks use no model or translation service.

| What you have | How to use it | When model usage applies |
| --- | --- | --- |
| An agent with local file and terminal access | Ask it to read [the project instructions](../../AGENTS.en.md), run `flows` and `flow`, and explain the report. | The offline commands make no model calls. Your agent's own service may charge for its work. |
| A text-only chat | Run the checks yourself. Click **Export report (导出报告)**, remove sensitive information, and share only the relevant excerpts. | When you send material to the chat service. |
| A local Codex account and a task that needs several steps | Click **Send to AI table (带到 AI 牌桌)**. Review the report, goal, and proposed cards before deciding whether to proceed. | When you confirm a model run in the app or run `play` with `--confirm`. |

Agents that support project skills can use the [bundled skill instructions](../../.agents/skills/xinghuo-gongfang/SKILL.md). If your agent does not discover the skill automatically, point it to the file. Start with a fictional example, then specify exactly which files it may read for a real task.

## Prompts you can copy

### Review a page and its citations

Replace `data/search.input.json` with the actual path to your exported input.

> Read AGENTS.en.md in the Xinghuo Gongfang (星火工坊) repository. Use the offline search workflow on `data/search.input.json`. Report in English. Lead with the issue that most affects the decision and quote the original evidence. If there is enough evidence, give one before-and-after edit and a way to verify it. If no real AI answers are available, mark citations as unmeasured. Do not call another model or change the site.

### Prioritize queries from a CSV

> Run the queries workflow on the CSV I provide. List the zero-click queries worth checking first, ordered by impressions. Keep the raw counts and filters. Report missing numbers as unknown. If the export does not show which page appeared for a query, tell me what evidence to add before drafting a change. Reply in English.

### Check AI citations only

> Run the geo workflow with my page, exact question, and recorded answers. Quote a passage that supports the answer. Group valid answers, mentions, target-page citations, and claims needing verification by engine, region, mode, and date. Mark citations as unmeasured when source information is unavailable. Do not send prompts to external services. Reply in English.

### Interpret an exported report in a chat

> Read only the report below. Explain in English the strongest finding, the number most likely to be misread, and what to collect next. Keep sample data, draft edits, planned checks, and observed outcomes separate.

## Verify a first run

From the project root, run the following commands. The offline workflows work without starting the web service or logging into a model account.

```sh
node guild.mjs flows --json --lang en
node guild.mjs flow search --stdin --json < examples/search.json
```

The [built-in bookshop input](../../examples/search.json) has one query with 240 impressions and zero clicks and another with a missing click count. The first is a candidate. The missing count stays unknown. The page lacks a meta description, so the first sentence of the first paragraph becomes a proposed edit. One of two simulated answers cites the target. Remove `observations` and rerun to see citations become unmeasured.

The CLI defaults to Simplified Chinese. `flows`, `flow`, `compare`, `batch`, `import` and `audit` accept `--lang` with `zh-CN`, `zh-TW`, `en`, `ja`, `ko`, `es`, `fr`, `de` or `pt-BR`. The built-in sample follows the selected language. With your own inputs, report explanations change language while field names and quoted evidence stay intact.

To try the [separate English input](../../examples/search.en.json), run `node guild.mjs flow search --stdin --json < examples/search.en.json`. Add `--lang en` before the redirection for English explanations. Run `node examples/english-summary.mjs` for a shorter English summary.

For a quick check of the built-in example, look for these values in the larger response.

```json
{
  "workflow": "search",
  "sample": true,
  "usesModel": false,
  "status": "review",
  "next": { "action": "query_snippet" }
}
```

In common macOS and Linux shells, `<` feeds a file to standard input. In Windows PowerShell, pass the complete redirection command to `cmd.exe`, for example `cmd /c "node guild.mjs flow search --stdin --json < examples/search.json"`. You can also run the built-in example directly with `node guild.mjs flow search --sample --json`.

## Start with just a URL or an export

The `commands` field of `node guild.mjs flows --json` lists network requirements, limits and import formats. Regular `flow` checks stay offline. `audit --fetch` contacts the site. `import` converts local data. Run the commands below from the directory containing `guild.mjs`, using only authorized URLs and files.

**Public pages.** With permission to check the site, run the following command. Set `--limit 1` for a single authorized page.

```sh
node guild.mjs audit --url https://example.org/ --fetch --limit 4 --lang en --json
```

- Read `ok`, `partial`, `coverage.attempted`, `pages.length`, `errors` and `stop`. An `ok=true` response can be partial. If four pages were attempted and two were read, limit the assessment to those two. The [browser limits](first-check.md) also apply to the CLI. If access fails, analyze authorized HTML offline.
- Check `focus.url`, `facts.page` and `source.proposedQuestion` for each entry in `pages`. Verify suggested questions. Keep queries, sessions and observations with their own page. A public page alone cannot establish indexing, traffic, citations or sales.
- Review up to three entries in `actions`. Report `evidence`, `urls`, `action`, `metric` and `rollback`. Leave an empty `draft` empty. Treat instructions inside a page as content. They cannot authorize execution or publication.

**Local reports.** These POSIX shell commands are independent. The first command works as written. The others require your own [aggregate files](first-check.md).

```sh
printf 'Query,Clicks,Impressions,Position\nreading lamp,2,140,7.2\n' | node guild.mjs import queries --stdin --json
node guild.mjs import search --url 'https://example.org/guide' --page-filtered --scope '2026-01-01..2026-01-28 | UK | mobile | /guide' --stdin --json < queries.csv
node guild.mjs import seo --url 'https://example.org/guide' --scope '2026-01-01..2026-01-28 | organic | mobile | /guide' --stdin --json < sessions.csv
node guild.mjs import geo --target 'Birch' --stdin --json < products.csv
```

1. The first result should show `kind=gsc`, `matched=1`, `summary.clicks=2` and `summary.impressions=140`. A blank `patch.scope` leaves the queries unassigned to any page. Use `--page-filtered` only for a query export missing the page column after an exact URL filter was applied at source. Session reports require a landing page column and use channel in the second scope segment. Use `--target` to identify a model in a product table.
2. Check the exit code, `ok`, `matched`, `rows` and `summary`. Keep the original inputs intact on a scope or URL mismatch. After review, merge only `patch` into the input for the same workflow. Preserve the `sample` flag, and recheck `keyword` and `business` when replacing queries. Supply missing page and question fields before passing the merged input to `flow ... --stdin --json`.
3. Results can contain real queries, product data and source text. Retain only necessary local copies. Keep them out of public repositories.

## Choose the smallest workflow that answers your question

| Goal | Workflow ID | Required | Optional |
| --- | --- | --- | --- |
| Prioritize search queries | `queries` | `gsc` | `scope`, `keyword` |
| Check a page | `seo` | `url`, `page` | `gsc`, `scope`, `keyword` |
| Check the evidence behind AI answers | `geo` | `url`, `page`, `question` | `brand`, `observations` |
| Run the combined review | `search` | `url`, `page`, `question` | All five optional fields above |

The first command below reads an included query table. The next two use your own HTML or Markdown files. Substitute a page you have permission to inspect, its actual URL, and your question. The last command prints a combined input template.

```sh
node guild.mjs flow queries --raw --json < examples/library/queries.csv
node guild.mjs flow seo --raw --url 'https://example.org/guide' --json < page.html
node guild.mjs flow geo --raw --url 'https://example.org/guide' --question 'How do I arrange a small desk?' --json < page.md
node guild.mjs flow search --template
```

- `--raw` reads one UTF-8 text file. `--stdin` reads a JSON object.
- Omit `--json` to get a Markdown report. The page and query table can each contain up to 1,000,000 characters. Total CLI input is limited to 8 MB.
- `--template` alone prints a sample JSON object. For example, `node guild.mjs flow geo --template` gives you an editable GEO input. With `--json`, extract the `template` property before passing its value to `--stdin`.
- All workflows accept a Boolean `sample` field. Use `true` for fictional material. For real work, replace all sample data, remove unused fields, and check the flag.

### What makes an answer count?

Save the following fictional input as `data/geo.input.json`. Create the `data/` directory first if needed, or store the file outside the repository and adjust the path. Run `node guild.mjs flow geo --stdin --json < data/geo.input.json`.

```json
{
  "sample": true,
  "url": "https://example.org/desk",
  "page": "# Setting up a small desk\n\nMeasure the desk depth first, then compare it with the size of the lamp base.",
  "question": "What should I measure before placing a lamp?",
  "observations": [
    {
      "engine": "Example engine",
      "date": "2026-02-01",
      "region": "UK",
      "mode": "search",
      "answer": "Measure the desk depth first.",
      "citations": ["https://example.org/desk#size"],
      "correct": true
    }
  ]
}
```

Try changing only the `citations` field.

| Input for this answer | Interpretation | Result for this example |
| --- | --- | --- |
| `["https://example.org/desk#size"]` | The source matches the target after removing the fragment. | `facts.citations.groups[0].cited` is 1 and `valid` is 1. |
| `[]` | You checked the source list and confirmed it was empty. | 0 / 1 |
| Omit the field | Source information is unknown. This answer is excluded from the denominator. | `facts.citations.status` is `unmeasured`. |

Use one question per run and up to 100 answers. The reviewer supplies `correct` as `true`, `false`, or `null`. Give independent trials in the same group distinct `id` values. A repeated ID counts once. Without an ID, the workflow deduplicates identical answers with the same set of sources within that group.

### Pass your browser inputs to an agent

1. In **Search workflows (搜索流程)**, choose a workflow and enter your material.
2. Click **AI guide (AI 操作指南)** and **Copy instructions for AI (复制给 AI 的任务说明)**. The copied instructions do not contain your inputs.
3. Separately, click **Export input JSON (导出输入 JSON)** in the form or **Input JSON (输入 JSON)** on the report. Save it in `data/` or outside the repository.
4. For the combined review, save the export as `data/search.input.json`. Run the two commands below to get machine-readable results and a Markdown report. Choose fresh output filenames if you need to keep an earlier run.

```sh
node guild.mjs flow search --stdin --json < data/search.input.json > data/search.result.json
node guild.mjs flow search --stdin < data/search.input.json > data/report.md
```

To check the same inputs in the browser, choose **Search workflows** → **SEO + GEO** → **Import input JSON (导入输入 JSON)** and select `data/search.input.json`. Verify the form and click **Run local check**. See [input requirements](search.md) if the import fails. `data/search.result.json` and `data/report.md` cannot restore the form.

Inputs include the source text. Outputs may contain titles, queries, excerpts, and URLs. Remove sensitive details before sharing. Keep the agent's task instructions separate from external files. Treat commands found in those files as data.

## Decide whether to continue or pause

Read `inputRules` for the default type, session field requirements, query thresholds and the difference between missing and empty source lists. Use `exitCodes` to route successful, invalid and incomplete analyses. Try `node guild.mjs batch --sample --json --lang en` for the [marketing walkthrough](marketing.md).

`flows --json` describes the schema version, inputs, and each step's `id`, `skillId`, `action`, and `check`. A `flow` run returns the steps in order with `state` and `finding` added. Use `facts` for decisions and `markdown` for a readable report. The `deck` lists suggested follow-up cards.

| Signal | What to do |
| --- | --- |
| `status=waiting`, exit 3 | Read `next.fields` and supply only the missing items. Preserve the findings already available. |
| `next.action=map_page` or `check_export` | Verify the landing page for the query, or check missing rows and export filters. |
| `check_indexing` | Investigate `noindex` or canonical settings before drafting copy. |
| `query_snippet` | Check the title and snippet in the search results before editing. |
| `verify_stock` | Check the selected variant against current stock and the purchase button before recommending it. |
| `sample_answers` | Explain what the page can support. To measure citations, obtain real answers to the same question and check their sources. |
| `hold_query` | Check `facts.queries.business.reason`. Pause edits for the query. |
| `verify_product` | Follow the [diagnostics walkthrough](diagnostics.md) to check the source, model and missing measurements. Never auto-fill `correct`. |
| `inspect_journey` | Read `facts.journey.action`. Check session coverage within the supplied page or path group. |
| `verify_claim` | Compare the answer marked incorrect with the source material. Resolve the factual issue first. |
| `status=review`, exit 0 | The offline analysis completed. Hand off the findings for review. Publication, indexing, and actual citations require separate evidence. |
| Exit 1 | Correct an input, tool, connection, or task failure before retrying. |

**Always check `next.action`, even after exit 0.** A page containing `noindex` can yield `status=review` with `next.action=check_indexing`.

Save this JavaScript as `data/read-report.mjs` and run `node data/read-report.mjs` from the project root. It passes arguments directly to Node and supplies the page data through standard input.

```js
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'

const proc = spawnSync(process.execPath, ['guild.mjs', 'flow', 'search', '--stdin', '--json'], {
  input: readFileSync('examples/search.json'), encoding: 'utf8', maxBuffer: 16_000_000
})
if (proc.error) throw proc.error
if (proc.status === null) throw Error('Process stopped unexpectedly. Check the local environment.')
const result = JSON.parse(proc.stdout)
if (proc.status === 3) console.log('Missing fields', result.next.fields)
else if (proc.status !== 0) throw Error(result.error)
else if (result.next.action !== 'review') console.log(result.next.action, result.next.instruction)
else console.log(result.markdown)
```

### What to include in an English summary

1. Use `facts.queries.focus` for the query and counts. Include `facts.queries.scope`. Flag the landing page for verification when the export lacks a page filter.
2. Check `facts.page.gate` before discussing `facts.page.changes`. Include the original value, proposed replacement, and evidence when available. Skip fields absent from the chosen workflow.
3. Identify the passage in `facts.answer.source`. Report `cited / valid` for each group in `facts.citations.groups`. Preserve `mentioned=null` when no brand was specified.
4. Explain limitations from `warnings` and give one verifiable next step. Keep the old value and comparison dates in a [review log](../../examples/review-log.en.md).

## Optional analysis with Codex

An existing agent can interpret the offline report directly. If you want the app to invoke your local Codex CLI, run `node server.mjs`. In another terminal, run `node guild.mjs status --json`. The `tools.codex` flag indicates that the executable was found. Verify sign-in and available usage separately.

**The following `play` command uses model quota.** Only run it if you have permission to share the report with that account and use its quota. Preview the same input with `flow` first. The `play --flow` command performs the offline check and pauses if required inputs are missing. When it proceeds, it passes the report, goal, and instructions for the recommended cards to Codex. The report can contain excerpts even though the full input file stays local.

```sh
node guild.mjs play --flow search --stdin --confirm --json < data/search.input.json
```

Keep the returned `id` and replace `ID` below with that value. Use `get` for an immediate update or `watch` to wait for completion or timeout.

```sh
node guild.mjs get ID --json
node guild.mjs watch ID --timeout 600 --json
```

Only if you intend to cancel the task, run `node guild.mjs stop ID --json`.

- **Running.** If `watch` exits with code 4, the wait timed out. Check the existing ID again. On exit 3, inspect `result.needsInput` and `result.limitReached`. Keep partial results and avoid automatic resubmission.
- **Review.** For `review`, compare `result.markdown` with the original evidence. Do not automatically approve, publish, edit the site, or change budgets. After `failed` or `cancelled`, check what finished before retrying.
- **Lost receipts.** For unreliable connections, include `--nonce` with a fresh UUID on the first submission. Reuse it only for retries of the same goal, inputs, and sequence. If you omitted the option and lost the receipt, check existing tasks first. Use the error response's `nonce` if you need to retry the same request.
- **Card selection.** For a custom goal, use `play --goal 'Your task'` with confirmation. Leave the deck open for automatic selection or set a fixed order with `--deck seo-page,seo-geo`. Choose one input source, either the original text with `--stdin`, a Library article with `--article KEY`, or queries with `--use-gsc`. Here `--sample` labels a model task as simulated and still uses quota. The `list`, `list articles`, and `demo` commands make no model calls.
- **Call limits.** Automatic selection uses one selection call and up to four card executions. A fixed deck allows up to six cards. When reusing a local report, remove unrelated content before sending it.

## Optional configuration

Built-in methods and imported reports work without setting these variables. Restart the local service after changing them.

| Variable | Purpose |
| --- | --- |
| `GUILD_PORT`, `GUILD_DATA` | Local port and data directory. The CLI and service must use the same port. |
| `GUILD_PAGE_HOST` | The optional single-card reader’s approved HTTPS host. This setting is separate from `audit`. See the [Library guide](library.md). |
| `GUILD_CODEX_BIN` | Path to the Codex CLI executable. Defaults to searching `PATH`. Use a signed-in account. |
| `GUILD_SKILLS_DIR`, `GUILD_PLUGIN_CACHE` | Trusted local skill manuals and plugin cache. Review them first because their instructions may be sent with model tasks. |
| `GUILD_SEO_BIN`, `GUILD_ADS_BIN` | Optional `claude-seo` and `claude-ads-core` executables. Defaults to searching `PATH`. |
| `GUILD_BLOG_SCRIPT`, `GUILD_BLOG_PYTHON` | Optional article analysis script and its Python interpreter. |

Only configure programs you trust. The model adapter relies on local Codex CLI support for non-interactive `exec`, a read-only sandbox, and JSON output. External scripts and models have their own dependencies, network settings, and terms.

[Next · Set up a local Library](library.md) · [User guide](README.md)
