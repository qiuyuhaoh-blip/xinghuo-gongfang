[简体中文](../README.md) · **English**

# Xinghuo Gongfang (星火工坊) user guide

[v8 data sources and trends](../数据源.en.md) · [Collect and verify AI citations](../GEO-collection.md)

The main navigation keeps the search workflow and method library in reach. More tools opens the camp, AI table, tasks and library. Dedicated checks cover page content, crawling and indexing signals, structured data, images, language links and product entities. Cards marked “Guide · General check” share a basic analysis. Follow the guide for the full task. Review external dependencies before use.

[Project home](../../README.en.md) · [Interface preview](../images/workflow-en.png) · [English sample report](../../examples/search-report.en.md) · [Troubleshooting](troubleshooting.md)

[Growth review](growth-review.md) · [Daily orders](daily-orders.md) · [Check indexing](inspection.md) · [Record answers](record-citations.md) · [Connect search data](search-connection.md) · [Local sampling](local-sample.md)

Start with the [bookshop walkthrough](bookshop.md) if you want to see how the app works before installing it. It follows one search query from a zero-click row to a proposed edit and a plan for checking the result.

**Already have a URL or a spreadsheet?** [Your first check](first-check.md) covers the two editions, public pages, import scope and a baseline for your next review.

## Choose your language

Use **简体中文** or **English** at the top of a chapter to read the same guide in the other language. To change the app itself, use the globe in the header or open **Settings (工作台设置)** → **Language (界面语言)**. The Chinese labels in parentheses help you follow the screenshots.

On first use, the app selects the first supported language in your browser preferences. Choices are 简体中文, 繁體中文, English, 日本語, 한국어, Español, Français, Deutsch and Português (Brasil). If none match, the app opens in Simplified Chinese. When local storage is available, your browser remembers your choice for this address.

The menus, skill descriptions, untouched bookshop example and search report explanations follow your selection. Your own text, imported files, existing model responses and individual skill quick-check reports keep their original language. All translations ship with the app. Switching languages makes no request to a translation service or AI model.

[Store diagnostics](diagnostics.md) covers unrelated queries, stale demand, options assigned to the wrong model and low product-view coverage.

## Follow the guide

| Chapter | What you will learn |
| --- | --- |
| 01 · [Download, start and stop](quick-start.md) | Check your Node.js installation and run the first report on your computer. |
| 02 · [Bookshop walkthrough](bookshop.md) | Interpret three numbers, change one input at a time and compare results. |
| 03 · [Workbench tour](workbench.md) | Find all six sections, run a quick check, build a sequence of cards and revisit a task. |
| 04 · [Check your own site](search.md) | Prepare query data, page text and AI responses. Decide what to change and when to recheck. |
| 05 · [Run checks with AI](agents.md) | Export inputs, give an agent a task and handle missing data or indexing concerns. |
| 06 · [Build a local library](library.md) | Load articles, queries, target pages and daily performance totals. |
| 07 · [Use the macOS app](macos.md) | Build a movable app bundle, locate saved files and manage the background process. |
| 08 · [Troubleshooting](troubleshooting.md) | Diagnose startup errors, rejected inputs, missing citations and interrupted jobs. |
| 09 · [Developer guide](development.md) | Trace one request through the code, extend a rule and test the result. |
| 10 · [Compare two checks](compare.md) | Compare before and after inputs for the same page and identify what still needs verification. |

## Choose how to work

**Run an English report in the terminal.** After [downloading the source](quick-start.md), run `node guild.mjs flow search --sample --lang en` in the project folder. The CLI defaults to Simplified Chinese independently of the browser. For a shorter summary of the [fictional English input](../../examples/search.en.json), run `node examples/english-summary.mjs`.

**Work in the browser.** Follow [chapter 1](quick-start.md), try [chapter 2](bookshop.md) and switch to your own materials in [chapter 4](search.md). You can do this without a model account.

**Use an existing AI agent.** Give the agent the [project instructions](../../AGENTS.en.md) and [chapter 5](agents.md). Start with a sample. For a real task, specify exactly which files it can read. The same agent can interpret the offline result in English.

**Let the app run several cards in sequence.** Start with the practice run in [chapter 3](workbench.md). Read the [privacy notes](../../SECURITY.en.md) before sending data to Codex. Check [chapter 5](agents.md) for the optional model setup and controls.

## Screen labels at a glance

| Chinese label | What it means |
| --- | --- |
| 搜索流程 · 运行书店示例 | Search workflows · Run the bookshop example |
| 回到我的材料 · 返回编辑 | Back to my materials leaves the example. Back to editing opens the current input. |
| 目标网址 · 页面材料 · 固定问题 | Target URL · Page source or text · The exact question to test |
| 添加 GSC 查询表 · 记录 AI 回答 | Add a Search Console query export · Record AI answers |
| 运行本地检查 · 复核方法 | Run local check · How to verify a finding |
| 零点击查询 · 页面待核 · 引用目标页 | Queries with zero clicks · Page checks to review · Answers citing the target page |
| 未测 · 待补充 · 待复核 | Unmeasured · Missing input · Needs review |
| 输入 JSON · 导入输入 JSON | Input JSON saves the original material. Import input JSON reopens it in the matching workflow. |
| 结果 JSON · 导出报告 | Result JSON for automation · Export report for a readable Markdown copy |
| 带到 AI 牌桌 · 确认出牌 | Prepare a draft at the AI table · Confirm a model task that uses your account |

## Terms you will see in reports

- **Query, impressions, clicks and CTR.** What a person searched for, how often a result appeared and how often it was clicked. Click-through rate is clicks divided by impressions. Missing values stay unknown.
- **Target URL, canonical and noindex.** The target is the page you are checking. The canonical is the preferred URL declared by the page. Check the site's intent if it points elsewhere or if `noindex` appears.
- **H1, description and alt.** The main heading, page summary and alternative text for an image. A body excerpt alone cannot establish what appears in the HTML head.
- **Mention, citation and accuracy.** Did the answer use the name, link to the target page, and accurately reflect its source? Check these separately. Accuracy comes from the reviewer's labels.

[Library samples](../../examples/library/) · [Review log template](../../examples/review-log.en.md) · [Agent skill](skill.md) · [Contributing](../../CONTRIBUTING.en.md)
