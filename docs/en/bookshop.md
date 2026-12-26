[简体中文](../书店实战.md) · **English**

# Bookshop walkthrough · What should we change first?

[Project home](../../README.en.md) · [User guide](README.md) · [Quick start](quick-start.md)

A fictional bookshop has a guide to reading lamps. One search query brought it 240 impressions and no clicks. Should the editor change the title? And when someone asks an AI how to check for glare, does the answer cite the guide?

Use the same evidence for both questions. Then change one input at a time to see which conclusions hold.

## Open the built-in example

Select **English** from the globe menu. In **Search workflows (搜索流程)**, choose **SEO + GEO** and click **Run the bookshop example (运行书店示例)**. An untouched example follows the selected language. Once you edit it, the app keeps your wording.

If you want the exact Chinese text shown in the screenshots, choose **简体中文** before starting, or click **Import input JSON (导入输入 JSON)**, select [examples/search.json](../../examples/search.json) from the downloaded project and click **Run local check (运行本地检查)**. You can read the [English report](../../examples/search-report.en.md) on GitHub.

For the English example in a terminal, run `node guild.mjs flow search --sample --lang en`. The original Chinese example uses the default language.

```sh
node guild.mjs flow search --sample
```

![The sample report shows one query with zero clicks, four page checks to review, and one citation in two answers.](../images/report.png)

<details>
<summary>See the inputs and both answers under Back to editing (返回编辑)</summary>

![The editor shows the target URL, question, page source, three queries, and two answers with their source URLs.](../images/form.png)

</details>

## Read the report in five steps

### 1. Which query deserves a closer look?

| Query in the sample | Impressions | Clicks | What to check |
| --- | ---: | ---: | --- |
| 夜读阅读灯怎么摆 · Where to put a reading lamp at night | 240 | 0 | Start here. Check the search results and the page that appeared. |
| 书页反光 · Glare on book pages | 150 | 6 | The click-through rate is 4%. Keep this query separate. |
| 灯座尺寸 · Lamp base size | 42 | Blank | Clicks are unknown. Leave this row out of the zero-click count. |

That explains **Zero-click queries (零点击查询) — 1 row**. This sample specifies mobile devices, a date range, and a filter for the target page. When using a site-wide export, check which page actually appeared for the query. The impression count alone cannot tell you whether the title or description caused the lack of clicks.

### 2. Do four findings call for four edits?

Under **Page diagnostics (页面诊断)**, expand **How to verify (复核方法)**. The four findings are a missing meta description, one image without an `alt` attribute, no JSON-LD detected, and no exact match for the query wording.

Look at the image before describing it. Check which structured data fits the page. Natural wording may already answer the query. For this experiment, choose the **meta description**. We can verify that it is missing, and the first paragraph gives us a candidate.

| Field | What the example shows |
| --- | --- |
| Before | The HTML head has no meta description. |
| Suggested text in English | Place the book where you normally read, then turn the lamp head and look for bright spots on the page. |
| Evidence | The first sentence of the first paragraph. |
| Editorial decision | Does that sentence describe the whole guide? Read the next sentence if the description should also explain how to reduce glare. |

### 3. Which passage answers the reader's question?

The question is “How can I check for glare on the page when reading at night?” Read the suggested passage in the English example.

> Place the book where you normally read, then turn the lamp head and look for bright spots on the page. If you see glare, try moving the lamp to one side and check again from your usual seat.

The first sentence explains the check. The second describes what to try next. The passage gives no fixed angle or distance, so ask for evidence if a model suggests a specific number. Xinghuo Gongfang (星火工坊) looks for overlapping words to locate a passage. You still need to check what it means.

### 4. Where does “Target page cited (引用目标页) — 1 / 2” come from?

| Simulated answer to the same question | Mentions the shop | Cites the target | Human assessment in the input |
| --- | --- | --- | --- |
| A names Pinewood Books (松林书屋) and links to the guide with `#desk` at the end | Yes | Yes. The fragment is ignored. | Correct |
| B suggests adjusting the lamp and links to another site | No | No | Unverified |

Both answers have source records. One cites the guide. The mention count also happens to be 1 / 2. A mention comes from the answer text, while a citation comes from its source URLs. **These two simulated answers tell us nothing about the overall citation rate across AI services.**

### 5. How would we decide whether to keep an edit?

Export the inputs and report, and record the original value. For a real site, start the comparison period only after the change has been approved and verified live. You might look for an early trend on day 14 and compare equal time windows with the same filters on day 28. Ask the original question again and keep the sources and sample sizes. Copy the [review log](../../examples/review-log.en.md) to record the results.

## Try three controlled changes

For each trial, start from the original demo report. Click **Back to editing (返回编辑)**, make one change, and click **Run local check (运行本地检查)**. To reset between trials, click **Back to my materials (回到我的材料)** and then **Run the bookshop example (运行书店示例)**. All changes stay in the example.

| Trial | What to do | Expected result |
| --- | --- | --- |
| Add the description | In **Page content (页面材料)**, insert the description for your sample language just before `</head>`. | **Page items to review (页面待核)** drops from **4 to 3**. Queries and citations stay the same. The effect on ranking and clicks remains unknown. |
| Remove the answer records | Expand **Record AI answers (记录 AI 回答)**. Click **Remove this entry (移除此条)** on each answer. | **Target page cited (引用目标页)** changes to **Unmeasured (未测)**. You can still check the passage against the question. |
| Add an indexing directive | In the original HTML, paste only the `noindex` line below before `</head>`. | The report asks you to verify why indexing is blocked. It pauses copy suggestions until you know whether the page should be indexed. |

For the English example, use `<meta name="description" content="Place the book where you normally read, then turn the lamp head and look for bright spots on the page.">` for the first trial.

The first line below matches the original Simplified Chinese sample. The second line works in every language for the third trial.

```html
<meta name="description" content="将书放在日常阅读的位置，转动灯头，观察书页上是否出现亮斑。">
<meta name="robots" content="noindex">
```

## Share a decision with a colleague or an agent

> The simulated mobile query about positioning a reading lamp had 240 impressions and zero clicks. We still need to investigate why. Review the first sentence as a possible meta description and record the previous value and rollout date. One of two simulated answers cited the page. The other still needs a fact check. Compare the local versions before proposing a live edit.

**Next** · [Check your own site](search.md) · [Have an agent reproduce the analysis](agents.md) · [Explore Skills and the AI table](workbench.md)
