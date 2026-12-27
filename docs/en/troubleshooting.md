[简体中文](../常见问题.md) · **English**

# Troubleshooting and common questions

**v8 navigation**　Open More tools for the AI table, saved tasks and library. On Windows with Node.js 22.15 or newer, extract the full source and double-click `start-windows.cmd`. The Mac and Windows launchers try ports 4330 through 4334 if unrelated software uses the default port. Save your work and stop an older edition first to avoid simultaneous access to the same store.

[Project home](../../README.en.md) · [User guide](README.md) · [Quick start](quick-start.md) · [Agent guide](agents.md)

## Find the failing step

Open a terminal in the folder containing `guild.mjs` and run the built-in example.

```sh
node guild.mjs flow search --sample
```

- **No report appears.** Check Node.js, your working directory, and whether the ZIP extracted completely.
- **The example works but the browser can’t connect.** Check the server and port. The command above prints a report and exits without starting a web server.
- **The browser example works but your data fails.** Check the selected workflow and compare your field names with the [example input](../../examples/search.json).
- **Local checks work but the AI table (AI 牌桌) won’t run.** Check the local tools in the settings panel. The offline workflows run without Codex.

## Download and startup

### Can I run it on GitHub? Where is the installer?

Download `xinghuo-offline.html` from [Releases](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/releases) and double-click it to process local files. For public page checks or the full workbench, [download the source](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/archive/refs/heads/main.zip) and run it locally.

### Do I need to install Node.js on a Mac?

The [bundled DMG](macos.md) includes Node.js. Drag the whole app to Applications, eject the image and open the installed copy. The source launcher and lightweight bundle require a separate Node.js installation. If macOS blocks the app, keep your security settings enabled and use a trusted local build or the standalone HTML file. The build script uses an ad hoc signature. It has no Developer ID signature or Apple notarization.

### The ZIP extraction stops or Chinese filenames look garbled on a Mac

Check free disk space first. If `unzip` stops in `docs/` and only Chinese filenames look garbled, follow the [quick start](quick-start.md) to extract the original ZIP into a new directory with `ditto`. Verify that you can see both `docs/AI操作.md` and `启动星火工坊.command`. Start the app from that same extraction. You can also clone the repository with Git.

### My terminal can’t find Node.js, a script, or SQLite

| Symptom | What to check |
| --- | --- |
| Command `node` not found | Install Node.js 22.15 or later with SQLite support. Open a new terminal and run `node --version`. |
| Missing `server.mjs` or `guild.mjs` | Go to the extracted folder containing both files. Run `node -p "require('node:fs').existsSync('server.mjs')"` and check that it prints `true`. |
| Cannot load `node:sqlite` | Check which Node.js version your terminal uses and whether that build supports SQLite. Run the two checks in the [quick start](quick-start.md). |
| SQLite experimental warning | Look for the ready message (`星火工坊已就绪`) further down the terminal. If it appears, open the address shown there. |

### The browser can’t connect, or I see EADDRINUSE

Run `node server.mjs` and open the local address printed in the terminal. Keep that terminal open. If another process is listening on the port, visit the [default health endpoint](http://127.0.0.1:4330/health) and look for `"name": "xinghuo-gongfang"`. If it is your existing instance, you can reuse it. Leave unidentified processes running.

To start a separate test instance, choose a free port and a fresh data directory. The following examples use port `4331`. Pick the command for your shell.

**macOS or Linux**

```sh
GUILD_PORT=4331 GUILD_DATA=data/tryout node server.mjs
```

**Windows PowerShell**

```powershell
$env:GUILD_PORT = "4331"
$env:GUILD_DATA = "data/tryout"
node server.mjs
```

Open the [workbench on port 4331](http://127.0.0.1:4331/#workflow). Set the same `GUILD_PORT` in any other terminal you use for server commands such as `status` or `list`. PowerShell retains the variables for that session. Open a new session to return to your usual settings.

## Language settings

### Why do I still see another language in my report?

Use the globe in the header or **Settings (工作台设置)** → **Language (界面语言)** to switch between [nine languages](README.md). The first visit uses your browser preferences. Your choice is stored locally when the browser allows it. You may need to select it again if you switch ports, use another browser or clear site data.

Search report explanations follow the interface. Edited examples, imported material, individual skill quick-check reports and past model responses keep their original language. For a fresh localized example, export your edits, use **Clear inputs** in the demo, confirm and select **Run the bookshop example** again. No material is sent to a translation service or model during a language change. The CLI defaults to Simplified Chinese. For English, try `node guild.mjs flow search --sample --lang en`.

## Pages and reports

### Why was my JSON rejected, or why did no report appear?

Match the workflow to the input. For `search.input.json`, choose **SEO + GEO** → **Import input JSON (导入输入 JSON)**. Use a UTF-8 `.json` file up to 8,000,000 bytes. Result files, duplicate keys, invalid dates and fields belonging to a different workflow are rejected. See the [input requirements](search.md).

Import only restores the form. A nonempty draft may still have missing fields. Review the inputs, complete the required fields and click **Run local check**. Recognized samples open in the demo area. Click **Back to my materials** to return to your own inputs.

### Why does the app need page content after I entered a URL?

**Search workflows (搜索流程)** uses the URL to check canonical links, other links, and citations. Supply HTML source or Markdown body text. With body text alone, you’ll still need to check the document head, script-rendered content, and live HTTP response separately. If you have permission to read a public site, you can [configure its host](library.md) and request a page from an individual skill.

### My CSV loaded but there are no candidate queries

1. Check that the first row contains query, click, and impression headers. For example, `Top queries,Clicks,Impressions,CTR,Position` is supported. Keep page, date, and device reports separate. Export spreadsheets to UTF-8 CSV or TSV first.
2. Clear **Target query (目标查询词)** and run again. If specified, the query must match exactly. Check that the row has impressions and that clicks are present and do not exceed impressions.
3. Each file loaded via **Import file** beside the page or query field must meet both limits of 4,000,000 bytes and 1,000,000 decoded characters. Split larger reports by market, device, or date range. Keep the header row and record the filters for each file.

### Why does the bookshop report show 240 impressions while the Library shows 120?

These fictional datasets cover different queries and time frames. The [search example](../../examples/search.json) asks how to position a reading lamp at night (`夜读阅读灯怎么摆`). The [Library export](../../examples/library/queries.csv) asks how to choose one (`夜读阅读灯怎么选`). The page filters also differ. Comparing them as a before-and-after test would be misleading.

### Why is there no suggested rewrite?

Read the priority message at the top. If you see `noindex`, `none`, or a canonical URL issue, first check the intended purpose of the page. A body fragment can’t establish which tags are in the document head. The app also leaves existing titles and descriptions in place. Try the [bookshop experiments](bookshop.md) to see when it proposes a draft.

## AI citations and model use

### What do “Unmeasured,” 0 / 1, and 1 / 1 mean?

| Result | What it tells you |
| --- | --- |
| Unmeasured (未测) | No eligible answer was recorded. Check the engine, date, original answer, and source records. |
| 0 / 1 | One eligible answer was recorded, but it did not cite the target URL. Another page, a homepage on the same domain, or a URL with different query parameters does not count as a match. |
| 1 / 1 | One eligible answer cited the target page. Verify its wording and whether the cited page actually supports the claim. |
| By group (按组查看) | The date, engine, region, or mode differs across records. Check the numerator and denominator for each group under **Citation check (引用核对)**. |

If you haven’t checked the source panel, leave the sources blank. Select **I checked the sources panel and found no citations (已核对来源面板，确认没有引用)** only after verifying that the panel lists none. The optional brand name is used for text matching.

### Can I use the app without Codex? Why didn’t my agent receive the inputs?

The four offline search workflows and built-in quick checks work without Codex. **Copy instructions for AI (复制给 AI 的任务说明)** copies instructions only. Give a terminal-capable agent the path to **Input JSON (输入 JSON)**, or share a redacted Markdown report with a chat assistant. **Result JSON (结果 JSON)** uses a different set of fields and will fail validation if supplied as input.

### The AI table hasn’t returned anything. Should I submit again?

Open the original task in **Tasks (任务日志)** first. With the server running, use `node guild.mjs status --json` to inspect active jobs and `tools.codex`. A task may still be running after your wait times out. Keep its ID and [check the task status](agents.md) before retrying to avoid duplicate model usage.

## Storage and feedback

### I refreshed the browser and my inputs are gone. Can I recover them?

Search forms and full reports clear on reload by default. If you opted in, return to the same workflow and select Restore draft. Tab session storage holds validated input, including source text. It excludes results, the separate data panel and invalid edits. The app discards drafts older than 12 hours on read. Uncheck the box or choose Delete draft to discard it. Closing the tab can lose the draft. Manually saved [baselines](compare.md) are summaries and cannot restore the original text. After a refresh, check your downloads for `*.input.json`. Choose the same workflow and click **Import input JSON** to restore that form. `*.result.json` and `*.md` preserve results but cannot reconstruct the form. You can find saved card drafts and past tasks under **Tasks (任务日志)**, including entries in **Archive (归档)**.

Running from source uses `data/` by default. The Mac app bundle has its own [storage location](macos.md). Stop the corresponding server before backing up the entire data directory. Keep databases and exports containing real inputs out of public repositories.

### How do I report a problem?

Open a [GitHub issue](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/issues) with your operating system, Node.js version, the tab or command you used, the shortest steps that reproduce the issue, and the expected and actual results. Use the bookshop example if possible. Remove real domains, local paths, account details, and private data. For security concerns, read the [security guidance](../../SECURITY.en.md) before sharing details.
