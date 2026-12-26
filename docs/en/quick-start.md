[简体中文](../快速开始.md) · **English**

# Your first report in Xinghuo Gongfang (星火工坊)

[Project home](../../README.en.md) · [User guide](README.md) · [Troubleshooting](troubleshooting.md)

Try the built-in bookshop example without a website, an account, or a paid AI service. When it works, you’ll see **1 query with zero clicks, 4 page checks to review, and 1 of 2 answers citing the target page**.

The app and its built-in report are in Chinese. This guide pairs each action with its on-screen label. You can also [read the example report in English](../../examples/search-report.en.md) before installing anything.

## 1. Check Node.js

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
- **Windows** — Open a terminal in the extracted project folder and use the Node.js command in step 3.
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

From the project folder, run `node examples/english-summary.mjs`. It uses a separate [English sample](../../examples/search.en.json) with the same counts. You can also pass the path to a combined workflow's exported input, for example `node examples/english-summary.mjs data/search.input.json`. The reader summarizes selected fields and keeps quoted evidence in the source language. The browser walkthrough below uses the original Chinese bookshop example.

## 3. Start the server

```sh
node server.mjs
```

Wait for the ready message (`星火工坊已就绪`). Leave the terminal open and visit [http://127.0.0.1:4330/#workflow](http://127.0.0.1:4330/#workflow). This address points to your computer. Opening `public/index.html` directly skips the server the app needs.

![Search workflows with the yellow bookshop example button near the top, the input form on the left, and a list of steps on the right.](../images/workflow.png)

## 4. Run and save the example

1. Leave **SEO + GEO** selected. Click the yellow **Run the bookshop example (运行书店示例)** button near the top. Check the three figures below.
2. In **Progress (检查进度)**, expand **How to verify (复核方法)** under any step. Click **Back to editing (返回编辑)** to see the page, query table, and two sample answers.
3. Click **Run local check (运行本地检查)** to return to the report. Choose **Export report (导出报告)** to save `search.md`. Open it in any text editor. To let an agent repeat the analysis, also download **Input JSON (输入 JSON)**.
4. Click **Back to my materials (回到我的材料)** to leave the example. The app keeps your inputs and sample data separate in the current tab. Export anything you need before refreshing.

| On-screen label | What it counts | Expected result |
| --- | --- | --- |
| 零点击查询 | Queries with impressions and zero clicks | 1 行 |
| 页面待核 | Page findings to review | 4 项 |
| 引用目标页 | Answers that cite this page out of all answers with checked sources | 1 / 2 |

If you only want the text report, skip the server in step 3 and run this command from the project folder.

```sh
node guild.mjs flow search --sample
```

## 5. Stop and restart

- **Foreground server** — Press Ctrl+C in the terminal running `node server.mjs`. Run the same command in the same directory to start it again.
- **Mac launcher** — Closing the browser leaves the background server running. Double-click the launcher again to reuse a compatible server. The [macOS guide](macos.md) explains how to identify and stop the process or build an app bundle.
- **One-off command** — `node guild.mjs flow …` exits after printing its result. It leaves no background server running.

**Next** · [Change one input at a time in the bookshop walkthrough →](bookshop.md)
