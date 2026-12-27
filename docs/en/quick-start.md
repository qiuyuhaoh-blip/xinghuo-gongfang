[简体中文](../快速开始.md) · **English**

# Your first report in Xinghuo Gongfang (星火工坊)

[Project home](../../README.en.md) · [User guide](README.md) · [Troubleshooting](troubleshooting.md)

Try the built-in bookshop example without a website, an account, or a paid AI service. When it works, you’ll see **1 query with zero clicks, 4 page checks to review, and 1 of 2 answers citing the target page**.

You can [read the example report in English](../../examples/search-report.en.md) before installing anything. The labels in parentheses match the Simplified Chinese screenshots.

## Try the standalone edition

Open [GitHub Releases](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/releases), expand **Assets**, download `xinghuo-offline.html` and double-click it to open it in a recent browser. Skip to step 4. This edition runs the search workflows without installation, network access or model calls. Continue with your own HTML, CSV or TSV in [Your first check](first-check.md). Close the tab to exit.

**On a Mac**, if you have a DMG with Node.js included, follow the [Mac installation guide](macos.md) to drag the app to Applications. Open it and skip to step 4.

To run public page checks, the library or the AI table from source, follow the setup below. The source file `public/index.html` requires a local server. To build a standalone copy from source, run `node tools/build-offline.mjs` at the project root and open `dist/xinghuo-offline.html`.

## 1. Check Node.js for the standard edition

The app runs a small server on your computer and opens in a browser. Install [Node.js](https://nodejs.org/) 22.15 or later with support for `node:sqlite`. Reopen your terminal and run these commands one at a time.

```sh
node --version
node -p "typeof require('node:sqlite').DatabaseSync"
```

Check the version on the first line. The second command should print `function`. Some versions also show an experimental SQLite warning. If you see `Unknown built-in module` or your terminal can’t find `node`, see [Troubleshooting](troubleshooting.md).

## 2. Get the source and open the project folder

Choose one of these two methods.

### Download a ZIP

[Download the main branch](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/archive/refs/heads/main.zip) and extract the archive into a folder where you have write access. Open the folder that contains `server.mjs`, `guild.mjs`, and the `public` directory. Extract the files before running any of them.

- **Mac** — Double-click `启动星火工坊.command` to start the server in the background. If the browser opens, skip to step 4. To run in the foreground instead, open Terminal, type `cd` and a space, drag the extracted project folder into the window, then press Return.
- **Windows** — Once Node.js is installed, double-click `start-windows.cmd` in the extracted folder or run the Node.js command in step 3.
- **Linux** — Use the file manager to open a terminal in the project folder, or use `cd` to navigate there.

**If macOS garbles Chinese filenames or `unzip` stops partway through**, open Terminal in the folder containing the original ZIP and run the following commands. Use a fresh destination folder to keep partial extractions separate. Adjust the ZIP filename if your browser saved it under a different name.

```sh
ditto -x -k "xinghuo-gongfang-main.zip" "xinghuo-source"
cd "xinghuo-source/xinghuo-gongfang-main"
```

### Clone with Git

```sh
git clone https://github.com/qiuyuhaoh-blip/xinghuo-gongfang.git
cd xinghuo-gongfang
```

You only need to clone once. For later sessions, open a terminal in the same folder.

### Prefer an English summary?

From the project folder, run `node examples/english-summary.mjs`. It uses a separate [English sample](../../examples/search.en.json) with the same counts. You can also pass the path to a combined workflow's exported input, for example `node examples/english-summary.mjs data/search.input.json`. The reader summarizes selected fields and keeps quoted evidence in the source language. For the full English report, use the bookshop example in step 4.

## 3. Start the server

```sh
node server.mjs
```

Wait for the ready message (`星火工坊已就绪`). Leave the terminal open and visit [http://127.0.0.1:4330/#workflow](http://127.0.0.1:4330/#workflow). This address points to your computer. Opening `public/index.html` directly skips the server the app needs.

![Search workflows with the yellow bookshop example button near the top, the input form on the left, and a list of steps on the right.](../images/workflow.png)

## 4. Run and save the example

Use the globe in the header to select **English**. The app initially follows your browser preferences and offers [nine languages](README.md). Switching uses built-in translations and keeps your own material and existing task results in their original language.

1. Leave **SEO + GEO** selected. Click the yellow **Run the bookshop example (运行书店示例)** button near the top. Check the three figures below.
2. In **Check progress (检查进度)**, expand **How to verify (复核方法)** under any step. Click **Back to editing (返回编辑)** to see the page, query table, and two sample answers.
3. Click **Run local check (运行本地检查)** to return to the report. Choose **Export report (导出报告)** to save `search.md`. Open it in any text editor. To let an agent repeat the analysis, also download **Input JSON (输入 JSON)**.
4. Click **Back to my materials (回到我的材料)** to leave the example. The app keeps your inputs and sample data separate in the current tab. Export anything you need before refreshing. To resume, open **SEO + GEO** → **Import input JSON (导入输入 JSON)**, select `search.input.json` and check the form. Click **Run local check** when ready. See the [import requirements](search.md).

| On-screen label | What it counts | Expected result |
| --- | --- | --- |
| Zero-click queries (零点击查询) | Queries with impressions and zero clicks | 1 |
| Page items to review (页面待核) | Page findings to review | 4 |
| Target page cited (引用目标页) | Answers that cite this page out of all answers with checked sources | 1 / 2 |

To print the full English report without starting the server, run `node guild.mjs flow search --sample --lang en` in the project folder. The CLI defaults to Simplified Chinese regardless of your browser setting. To reproduce the original Chinese example, omit the language option.

```sh
node guild.mjs flow search --sample
```

## 5. Stop and restart

- **Foreground server** — Press Ctrl+C in the terminal running `node server.mjs`. Run the same command in the same directory to start it again.
- **Mac launcher** — Closing the browser leaves the background server running. Double-click the launcher again to reuse a compatible server. The [macOS guide](macos.md) explains how to identify and stop the process or build an app bundle.
- **One-off command** — `node guild.mjs flow …` exits after printing its result. It leaves no background server running.

**Next** · [Change one input at a time in the bookshop walkthrough →](bookshop.md)
