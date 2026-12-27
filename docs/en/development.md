[简体中文](../开发指南.md) · **English**

# Developer guide

[Project home](../../README.en.md) · [User guide](README.md) · [Contributing](../../CONTRIBUTING.en.md)

To change an SEO rule in Xinghuo Gongfang (星火工坊), start with the offline workflow. To change how a sequence of skills runs, trace an **AI table (AI 牌桌)** job. The two paths share some analysis code, but they run in different places and store results differently.

```mermaid
flowchart TD
  A["Search workflows in the browser"] --> C["runWorkflow runs offline"]
  B["CLI flow command"] --> C
  C --> D["Steps, evidence, next action and report"]
  D --> E["Read or export"]
  D --> F["Optional handoff prepares cards and material"]
  F -->|User confirms| G["Local server receives a job"]
  H["Quick check for one skill"] --> G
  G --> I["Local analysis"]
  G -->|Confirmed model job| J["One Codex call or a sequence of steps"]
  I --> K["SQLite job history"]
  J --> K
```

## Trace a report through the code

From the project root, use Node.js 22.15 or later to run the commands below. The first lists each workflow's inputs, steps and verification instructions. The second reads the [bookshop fixture](../../examples/search.json). Both work without a server or model configuration.

```sh
node guild.mjs flows --json --lang en
node guild.mjs flow search --stdin --json < examples/search.json
```

1. **Read the input.** The [CLI](../../guild.mjs) reads standard input in `execute`. The local server delivers the [web form](../../public/workflow-ui.mjs) for **Search workflows (搜索流程)**. The browser runs the analysis and holds the input and results in the current tab's memory. Both entry points call `runWorkflow` from [workflow.mjs](../../public/workflow.mjs).
2. **Run the checks.** `workflows.search` defines the order of query selection, page checks, answer evidence, citation review and follow-up. [lab.mjs](../../public/lab.mjs) parses pages and query tables. In [opportunities.mjs](../../public/opportunities.mjs), `searchEvidence` screens by impressions, position and CTR. In the workflow module, `pageEvidence` checks indexing directives and canonical URLs, `answerEvidence` looks for matching words in paragraphs and [citationEvidence](../../public/citation-evidence.mjs) groups the supplied observations. [outcomes.mjs](../../public/outcomes.mjs) validates session denominators and comparison windows separately. The URL field is used for comparison. Entering a URL here does not fetch a page.
3. **Choose the next action.** `steps[].state` describes each step. `status` describes the report as a whole. If required inputs are missing, `status` is `waiting` and `facts` still contains completed checks. Once the inputs are complete, inspect `next.action` before drafting an edit. `renderReport` produces the default Markdown. Use structured fields for program logic so it works in every language.

The CLI uses [batch.mjs](../../public/batch.mjs) to run each task through the same input checks and workflow. The queue keeps task IDs, summary metrics, row numbers and next steps. With Playwright and Chrome available, run `node tools/marketing-check.mjs` to exercise the browser journey from query selection to conversion follow-up in an isolated directory.

## Follow evidence from import to recheck

| Boundary | Modules | Regression checks |
| --- | --- | --- |
| Site to page | [site/audit.mjs](../../site/audit.mjs) limits requests and same-origin links. [desk/audit.mjs](../../public/desk/audit.mjs) hands each page to `runWorkflow`. | Inject synthetic DNS and HTTP responses. Check denied requests, timeouts, cancellation, partial coverage and page isolation. |
| Table to input | [imports/index.mjs](../../public/imports/index.mjs) maps columns and scope to `patch`. [ui.mjs](../../public/imports/ui.mjs) handles preview and confirmation. | Changing the URL, schema or scope must invalidate a stale preview. Event counts must stay out of session fields. |
| Report to priorities | [plan/index.mjs](../../public/plan/index.mjs) ranks evidence and blockers and groups similar actions into up to three priorities. | Check page-specific blockers. A group spanning several URLs cannot apply one draft to all pages. |
| Report to baseline | [desk/history.mjs](../../public/desk/history.mjs) stores selected fields on request and validates on read and write. | Test unavailable or corrupt storage, replacement, limits, deletion and mismatched scopes. |

Public page checks start with an explicit action in the standard edition or `audit --fetch`. The `runWorkflow` function makes no requests. The [offline builder](../../tools/build-offline.mjs) packages modules and a content security policy into one file. Run `node tools/build-offline.mjs` and open `dist/xinghuo-offline.html` directly in a browser.

## Extend growth review

- [Browser file import](../../public/review/files.mjs) and the [directory reader](../../connectors/commands.mjs) validate inputs and reject overlapping sources. [Daily orders](../../public/review/daily-orders.mjs) and [search exports](../../public/review/gsc-export.mjs) produce standard rows for the [review engine](../../public/review/index.mjs).
- The [review calendar](../../public/review/follow-up.mjs) projects public URLs, dates and check states. Tests inject storage and dates. The [view](../../public/review/follow-panel.mjs) handles interaction.
- The [index connector](../../connectors/inspect.mjs) bounds the request and response. Its [projection](../../public/review/inspection.mjs) exposes only necessary fields. Never forward arbitrary upstream text or credentials. The offline build excludes connectors.
- Use `node tools/return-check.mjs` to verify reload behavior, compact layouts, nine languages and source handling. Update the runtime list and isolated tests for new modules.

## Trace input import and language changes

- **Import input JSON** calls `readWorkflowInput` in [workflow-input.mjs](../../public/workflow-input.mjs) to validate the file. `parseWorkflowInput` checks for duplicate fields, workflow compatibility, types, lengths and observation records. Import just restores the form. Clicking **Run local check** runs `runWorkflow` on that input.
- [i18n.mjs](../../public/i18n.mjs) reads the saved language preference, falling back to the browser’s language list. Simplified Chinese strings serve as keys. The other eight translations follow the order in `languages`. Preserve placeholders and pass user content as values to keep it out of dictionary lookups.
- In [workflow-report.mjs](../../public/workflow-report.mjs), `localizedSample` supplies a fresh example in the selected language and `localReport` localizes explanations. The CLI defaults to Simplified Chinese. Run `node guild.mjs flow search --sample --lang en` for the English example. When switching languages with the same imported material, check that the source text, counts, `status` and `next.action` stay the same.

## Test which rule takes priority

Suppose a page has no recorded AI answers and its HTML tells crawlers to exclude it from the index. Which action should come first?

Run this experiment in a macOS or Linux terminal. It changes only an in-memory copy of the sample and throws an error if any assertion fails.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { runWorkflow, sampleInput } from './public/workflow.mjs'

const input = sampleInput('search')
delete input.observations
const missing = runWorkflow('search', input)
assert.equal(missing.facts.citations.status, 'unmeasured')
assert.equal(missing.next.action, 'sample_answers')

input.page = input.page.replace('</head>', '<meta name="robots" content="noindex"></head>')
const blocked = runWorkflow('search', input)
assert.equal(blocked.next.action, 'check_indexing')
assert.deepEqual(blocked.facts.page.changes, [])
console.log(missing.next.action, '→', blocked.next.action)
JS
```

Expect `sample_answers → check_indexing`. Citations remain unmeasured in both runs. With `noindex` present, the workflow asks you to verify the indexing intent first and withholds copy suggestions. This experiment tests how the app reads the supplied HTML. Verify live indexing separately.

## Follow a report to the AI table

Select **Send to AI table (带到 AI 牌桌)** to call `localHandoff`. It builds on `handoff` to prepare a draft in the interface language with the report, goal, URL and query, and suggests a sequence of cards. You can still review the material before sending it. The CLI command `play --flow` also checks the input offline first and returns early if required material is missing. Model tasks require explicit confirmation and can consume account usage. Review excerpts in the report for sensitive information before you confirm.

- The [local server](../../server.mjs) receives jobs at `POST /api/jobs`. It checks the requested skills, input and confirmation, and uses `nonce` to recognize duplicate submissions. Reuse a nonce only to retry the same request. Drafts, input and results go into `guild.sqlite`. A single skill's **Local quick check (本地快检)** also creates a record in **Tasks (任务日志)**.
- `dispatch` routes a single action to `execute` and a multi-step job to [autoPlay](../../autoplay.mjs). The latter follows the chosen sequence or asks the model to select cards if none were specified. It saves progress through `checkpoint`. [runner.mjs](../../runner.mjs) assembles instructions, invokes the local Codex CLI in a temporary directory and handles timeouts and cancellation. When the service restarts, it marks interrupted jobs as failed to prevent automatic repeat calls.
- The source version listens on `127.0.0.1:4330` and stores data under `data/` by default. Set `GUILD_PORT` and `GUILD_DATA` to change those defaults. The [library module](../../sources.mjs) handles single-card page requests when `GUILD_PAGE_HOST` is configured. See [agent configuration](agents.md) and [security and privacy](../../SECURITY.en.md).

## Decide whether to edit a skill or a rule

For a reminder to review image descriptions, find `seo-page` in the [skill catalog](../../catalog.mjs). Check its inputs, outputs and review instructions. `getCatalog` includes the [report analysis cards](../../plugin-cards.mjs) and selects handbooks according to configuration. The `available` flag means a skill can be selected. Login status and the presence of usable evidence require separate checks.

To change how missing image descriptions are counted, trace `inspectPage` → `pageEvidence` → `facts.page.missingAlt`. This count includes images that lack the `alt` attribute. A decorative image with an explicit `alt=""` contributes zero. Editing the card's wording leaves the calculation unchanged.

## Add a check and verify it

1. Extract an observable signal in [lab.mjs](../../public/lab.mjs) and evaluate it in `pageEvidence`. Test cases where the condition holds, where it does not and where the evidence is insufficient. Keep missing data unknown.
2. In [workflow tests](../../tests/workflow.test.mjs), assert the structured result, next action and report text. For new input fields, update `workflows`, the examples, the web form and the [agent guide](agents.md) together. For model jobs, follow the [backend tests](../../tests/backend.test.mjs) and give `makeApp` a temporary directory and a mock model.
3. Record new runtime files in [runtime.json](../../runtime.json). Paths in `browser` are relative to `public/`. Paths in `server` are relative to the project root. Check the local service, standalone build and Mac package. On macOS, run `python3 tools/build-macos.py --check` as described in the [macOS guide](macos.md). For bundled runtime changes, use a verified official Node.js directory and run `python3 tests/macos-package.py --node-dir "$NODE_DIR"` to check mounting, copying, launching after ejection and the bundle inventory.

```sh
node --test tests/lab.test.mjs tests/workflow.test.mjs
node --test tests/*.test.mjs
node guild.mjs flow search --sample --json
```

If you change the fixture or report, run `node guild.mjs flow search --sample` and review the output. Update the generated body of [the Chinese report](../../examples/search-report.md) while preserving its language switch. Keep the [English report](../../examples/search-report.en.md), [walkthrough](bookshop.md) and [documentation tests](../../tests/docs.test.mjs) in sync. These tests reproduce the report, exercise the CSV and JSON examples and verify three changes to the sample.

Finally, click **Run the bookshop example (运行书店示例)** in the browser. Select **Result JSON (结果 JSON)** and compare `facts`, `steps` and `next` with the CLI output. Account for the extra `ok` field that the CLI adds.

[User guide](README.md) · [Contributing](../../CONTRIBUTING.en.md)
