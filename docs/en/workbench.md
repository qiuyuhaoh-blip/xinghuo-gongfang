[简体中文](../工作台导览.md) · **English**

# A tour of the workbench

[Project home](../../README.en.md) · [User guide](README.md)

Xinghuo Gongfang (星火工坊) opens on **Search workflows (搜索流程)**. To learn how an individual skill works, follow the reading lamp exercise below. You’ll locate an image with missing alternative text, check the original HTML, and reopen the saved task. You can do all three offline without signing in.

## Start with the search workflow

The home screen keeps Search workflow and the skill catalog visible. Open More tools for the other four destinations. In the catalog, filter for [local specialist checks](specialists.md). Method guides, file checks and external tools have separate labels.

The table follows the navigation bar from left to right. Use the globe in the header to select **English**. The Chinese names match the screenshots.

| Tab | When to use it | First action |
| --- | --- | --- |
| Home (营地) | You want to explore available methods | Pick a category or open **All workflows (全部路线)** to see a sequence of steps. |
| Search workflows (搜索流程) | You have a query export, page, or AI answer | Click **Run the bookshop example (运行书店示例)**, then [use your own materials](search.md). |
| AI table (AI 牌桌) | You want to combine several skills | Click **Try a sequence (试玩连招)** before deciding whether to use Codex. |
| Skills (技能图鉴) | You know what to check | Search for **Single-page audit (单页诊断)** or **Article quality review (文章质量评估)**. Click the star to save a favorite. |
| Tasks (任务日志) | You want to resume a draft, inspect inputs, or check progress | Search by task name or filter by **In review (待复核)** or **Waiting (待继续)**. |
| Library (资料库) | You reuse the same pages or reports | Choose an article, search query, or target page to load it into a skill’s form. |

![Camp shows three categories for search, writing, and advertising. Common skills appear on the left and routes on the right.](../images/camp.png)

On the Home tab, **Choose an area (选择职业)** takes you to search, writing, or advertising. The catalog has 119 built-in methods and 8 report analysis cards. Each **skill card** describes a method, the inputs it needs, and what you can expect it to produce. Which checks you can run depends on your materials and installed tools.

A **deck** is a set of cards in the order they run. A **route** gives you a preset sequence. Use manual mode if you want to review each result before starting the next step.

## Choose the interface and task languages

Open the gear in the top right for **Settings (工作台设置)**. **Language (界面语言)** and the globe menu both switch between [nine interface languages](README.md). Menus, skills, presets and search report explanations update in place. The AI table keeps your typed goal, attached material and selected cards. Changing the language keeps individual quick-check reports and existing model output in their original language. It never reruns a task or sends material out for translation.

**Brand (品牌)** and **Market and language (市场与语言)** supply context for new tasks. For a specific deliverable, write the language into the goal, such as “Summarize this page in English and keep the source quotations in Spanish.” You can also check local tools in Settings. **File found (已找到文件)** means the program was detected. Check sign-in and usage limits separately.

## Audit one page without a model

1. Open **Skills (技能图鉴)**. Search for **Single-page audit (单页诊断)** and open the card. Check **Inputs (需要)** and **Deliverable (交付)**, then click **Use on its own (单独使用)**.
2. Choose **Load example (载入示例)**. Find both `<img` tags under **Input materials (输入材料)**. Keep the HTML intact and click **Local quick check (本地快检)**. **Extract text (提取正文)** would remove the image attributes you need.
3. At the top of the report, look for **2 images (图片 2)** and **1 missing alt attribute (缺 alt 1)**. Expand **Original input and sources (原始输入与来源)**. The first image has alternative text. The second tag reads `<img src="/back.jpg">`.
4. Inspect the actual image before writing alternative text. Describe what readers need to know if the image conveys information. A purely decorative image can use `alt=""`. For this exercise, record that the second image needs visual review. The filename alone tells you too little to write a description.
5. Click **Export Markdown (导出 Markdown)** to save the report, then **Complete review (复核完成)**. Open the sample entry in **Tasks (任务日志)** and click **Reload original materials (载入原材料)** to repeat the check. Sample tasks earn no experience points.

**Try another skill.** For **Article quality review (文章质量评估)**, load the example and run a local quick check to review headings, paragraphs, and statements to verify. For **Meta ads audit (Meta 广告诊断)**, load the example and choose **Report quick check (报表快检)** to inspect a sample table. Quick checks cover the parts of each task that the app can assess from that type of input.

## Combine skills

![The AI table holds a draft from Search workflows and three suggested skill cards. The user can review the materials before confirming.](../images/table.png)

### Try the offline demo

With the **AI table (AI 牌桌)** idle, click **Try a sequence (试玩连招)**. Under **Demo results (试玩结果)**, switch between the single-page audit, article quality review, and Meta ads audit to inspect all three sample reports. The demo makes no model calls and creates no task log entries.

### Review a route one step at a time

On **Home (营地)**, open **All workflows (全部路线)** and find **Store SEO checkup (店铺搜索体检)**. Select **View steps and manual mode (查看步骤与手动模式)** → **Start first step (开始第一步)**.

Repeat the quick check above and complete the review. When **Next · Technical SEO (下一步 · 技术 SEO)** appears, open it and check the original input and previous result carried over from step one. Choose the tools you need for each subsequent skill. **Create task brief (生成任务单)** organizes the requirements and materials. You still need to run and review the skill to advance.

### Ask Codex to continue

From a search report, **Send to AI table (带到 AI 牌桌)** prepares a draft. On an empty table, you can also click **Add materials (添加材料)** → **Paste or import (粘贴或导入)** → **Place on table (放上牌桌)**. Give the model a specific goal, for example the following.

> Check the page source. Identify one missing detail that would most affect a reader’s choice of lamp. Quote the relevant text and propose one edit. List any decisions that require seeing the original images.

- **Choose the order yourself.** Select a route under **Preset decks (预设牌组)** or start with one card and click **Add skill (追加技能)**. A fixed deck holds up to six cards. Each card executed uses one model call.
- **Let AI choose.** Leave the deck empty or select **Let AI choose cards (改为 AI 选牌)**. The model selects cards, then uses each result to continue, switch skills, finish, or ask for more information. A run allows up to one selection call and four execution calls.
- **Check what will be sent.** Review all inputs, especially anything matched automatically. You can still go back after clicking **Run with AI (AI 出牌)**. Clicking **Confirm (确认出牌)** sends the goal, selected materials, and skill instructions through the signed-in Codex account. This consumes model usage even with sample data. A single card’s **Send to Codex (交给 Codex)** action also requires confirmation.

The [agent guide](agents.md) explains how to have an existing agent read an offline report and how to configure optional tools. **HTML analysis (HTML 专项检查)**, **Article analysis (文章专项检查)**, and **Calculate locally (本机测算)** each need a separate program. The extension cards’ **Snapshot quick check (快照快检)** and **Report quick check (报表快检)** analyze imported Firecrawl snapshots and Semrush tables offline without connecting to those accounts.

## Find inputs and past work

![Library showing daily site totals above three individual query cards from the example export.](../images/library.png)

**Use the Library for recurring inputs.** Prepare files using the [import guide](library.md) and click **Reload (重新读取)**. In **Search queries (搜索查询)** the chart shows daily totals across the site, while the cards come from the query table. Click a card to use that row, or **Analyze all queries (分析全部查询)** to use the whole table. Both open the material or form for review first.

**Find saved work in Tasks.** From a single card, choose **Save draft (保存草稿)**. For a sequence, open **View and review (查看与复核)** on the AI table to see the full record.

| Status | What to do |
| --- | --- |
| Running (运行中) | You can close the panel. To cancel, click **Stop (停止施法)** on the AI table or **Stop task (停止任务)** for an individual task. |
| Needs input (待补材料) or Run limit reached (已达本局上限) | Review the partial results. Select **Add inputs (补充材料)** or **Continue with results (带回成果继续)**. Check inputs and usage before submitting another run. |
| In review (待复核) | Check **Original input and sources (原始输入与来源)** and verify the facts before choosing **Complete review (复核完成)**. **Use another skill (交给其他技能)** carries over both the input and the result. |
| Reviewed (已确认) | Choose **Reopen review (重新复核)** if needed. Confirmation updates the local record. Experience points track work completed and tell you nothing about rankings or ad performance. |
| Interrupted (中断) or Archive (归档) | Use the interrupted filter to find out why a task stopped before you retry. Archived entries retain their original inputs. Click **Restore (恢复存档)** to bring one back. |

Standalone search forms and reports live in the current tab until you refresh. Export what you need first. Task records and exports may contain original source material. Remove private data before sharing.

[Next · Check your own website](search.md) · [User guide](README.md) · [Project home](../../README.en.md)
