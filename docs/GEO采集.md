**简体中文** · [English](GEO-collection.md)

# GEO 采集与引用复核

[使用手册](README.md) · [手动记录引用](记录引用.md) · [增长复盘](增长复盘.md)

**先用已有回答检查目标页。** 先填原问题，再展开「记录 AI 回答」。可在本机导入 JSON，也可展开「粘贴回答或 JSON」，选择 Google AI Overviews、ChatGPT、Perplexity、Gemini 或 Copilot，填写采样日期、地区、模式及原文。逐条对照来源面板，未核实的来源保留「尚未核对来源」。点「导入预览」查看目标页、同站页与外部来源。预览不会访问来源链接或发送问题。

## 用一条虚构回答走通流程

把下面的模拟响应保存为仓库外的 `response.json`。示例只演示格式和计数，不代表线上品牌表现。

1. 在「GEO 引用」或「SEO + GEO」里回到个人材料，输入固定问题 `How should I position a reading lamp to reduce glare on a page?`，目标网址填 `https://desk.example/lighting`，页面材料填 `# Reading lamp` 和正文 `Place the lamp beside the page.`
2. 展开「记录 AI 回答」，点「导入回答 JSON」或将文件拖到该区域。检查每条原文、网址、日期和采样模式。只有点击「确认导入」才会合并。取消会保留原有材料，已存在的回答会跳过，编号冲突和跨题记录会阻止整批合并。
3. 运行本地检查。这条回答引用目标页 1 次，`guide.example` 与目标页共同出现 1 次。即使显示 1/1，也只能说明这次采样。核对原回答和页面后，再手动标注事实是否正确。

```json
{
  "object": "response",
  "id": "resp_demo_lamp",
  "model": "gpt-5-mini",
  "created_at": 1767376800,
  "status": "completed",
  "output": [
    {"type": "web_search_call", "status": "completed"},
    {
      "type": "message",
      "role": "assistant",
      "status": "completed",
      "content": [{
        "type": "output_text",
        "text": "Try placing the light beside the page.",
        "annotations": [
          {"type": "url_citation", "url": "https://desk.example/lighting?utm_source=demo#angle"},
          {"type": "url_citation", "url": "https://guide.example/light"}
        ]
      }]
    }
  ]
}
```

## 从本地命令行导入

从项目根目录运行命令。先将 `PRIVATE_DIR` 设为存放上述文件的本机私人目录。

```bash
node connectors/geo-collect.mjs --list
node connectors/geo-collect.mjs --file "$PRIVATE_DIR/response.json" --prompt lamp-glare > "$PRIVATE_DIR/geo.input.json"
```

第一条命令只列出可选问题。第二条命令把原始响应转为 `question` 和 `observations`。请先确认目标文件名尚未使用，重定向会覆盖旧文件。已知原问题时也可以使用标准输入，以下命令仅在终端输出结果。

```bash
node connectors/geo-collect.mjs --stdin --question "How should I position a reading lamp to reduce glare on a page?" < "$PRIVATE_DIR/response.json"
```

选择「导入回答 JSON」后也能读取转换后的 `geo.input.json`。多次采样时，按原问题分组，合并相同问题下的 `observations` 数组，每批最多 100 条。保留独立请求的原始编号，避免把重复导入当成新实验。若目标是改动前后复盘，请在本机把这些记录放入[增长复盘](增长复盘.md)的 `geo` 数组，并补齐 `url`、`question`、`changedAt`。确认本机日期正确。采样日不能晚于本机今天。

### 同一轮的两个分母

- `cited / valid` 按回答采集次数计。相同条件下，同日同编号的记录只计一次。独立在线采集须保留不同的原始编号。没有编号时，相同正文和相同来源的副本只计一次。不要给同一次回答编造编号。
- `distinctAnswers.cited / distinctAnswers.valid` 按不同正文计。归并空白、大小写、常用强调标记和数字脚注后，相同正文只计一次，只要其中一次引用了目标页就算命中。`mixed` 表示同一正文有时命中、有时没有命中的正文种数。
- 例如，十次有独立编号的采集中，九次给出同一段文字并引用目标页，一次给出另一段文字且不引用。两项分别是 9/10 和 1/2。它们来自同一轮，没有发生引用率下跌。重复正文不支持独立性假设。
- 已识别的中转网址（例如 Gemini 的 grounding-api-redirect）无法证明最终页面。来源面板中含此类地址时，该回答按来源未核实处理，先在本机确认最终网址再重新分析。工坊不会打开中转链接。每周粘贴 Markdown 回答时，核对实际链接去向，显示文字中的网址不计入来源。

## 真实回答如何计数

- **Gemini** 接受带 `modelVersion`、唯一完整模型回答及 `finishReason: STOP` 的响应。只读 `groundingSupports` 实际指向的网页，不计未关联的候选链接。代理跳转地址按原样显示，工具不会跟随跳转或推测目标页。
- **Perplexity Sonar** 接受带 `model`、单条完整 `choices` 和 `finish_reason: stop` 的响应。答案含方括号数字时按编号取 `citations` 中的网址，否则采用明确的引用列表。缺少引用列表时保持未测，忽略 `search_results`。
- Gemini 或 Sonar 原始响应缺少时间时，按实际记录填采样日期，命令行可用 `--date YYYY-MM-DD`。OpenAI Responses 必须含 `created_at`，工坊文件每条回答必须含 `date`。响应自带时间戳时按 UTC 取日，日期冲突会阻止导入。请分别核实原问题、模式与地区。消费端回答可复制为文字后使用粘贴入口。

- **OpenAI Responses** 必须是已完成且含成功网页搜索的最终响应。工具读取 UTC 创建日期、模型、最终回答原文和来源标注，丢弃推理过程、元数据与搜索候选列表。单个输入上限为 2 MB，回答最长 16,000 字符，单条最多 100 个来源。流式片段、拒答、截断和错误响应需要重新核实。
- 仅计 `output_text.annotations` 中明确标记为 `url_citation` 的网址。无标题的普通链接、回答正文里的网址和检索结果列表均不能替代标注。完整面板为空时记零，缺少标注或存在不支持的类型时保持未测。详见 [OpenAI 网页搜索指南](https://developers.openai.com/api/docs/guides/tools-web-search)。
- API 响应通常不含原始提问。离线导入时请按记录填写原问题，工具无法独立证明两者对应。默认地区标签 `provider-default` 只表示供应商默认配置，不能据此断言覆盖了某国。确认采样环境后，可仅在离线模式加 `--region GB` 等标签。
- 忽略网址片段、`utm_*`、`gclid`、`fbclid` 等已知追踪参数。保留 `variant`、`size`、`ref` 和其他未知参数、参数次序及重复键。带不同变体的同站页面不能替代目标页。没有核实的跳转、子域和尾斜杠也不会合并。
- 同一回答中，一个站外域名只计一次。优先列出目标页缺席时被引用最多的五个域名，提供共同引用次数和原始回答序号。先判断对方是商家、媒体还是资料站，再检查它回答了哪些购买条件。若它说明了尺寸限制而你的页面没有，先找可靠依据，再补充说明和复测。不要直接认定所有站外域名都是竞品。
- 按问题、引擎、模型、模式、地区和日期分别观察。少于 10 条有效回答或同组内回答文本重复时，仅看个例与计数，`interval` 为 `null`。其他组的 95% Wilson 区间假设二项观测独立。即使超过 10 条，回答也可能相关。区间不能代表全平台份额，引用变化也不能证明订单归因。

## 先在本机试用自己的问题

预览不联网，无需密钥，也不会生成回答。在仓库外的 `$PRIVATE_DIR` 中新建 `generic-question.json`，内容如 `{"question":"如何选择舒适的折叠椅？"}`。可选填 `model`，默认 `gpt-5-mini`，也可选 `gpt-5`。不要添加其他字段。上文的 `--question` 仅用于标注已有回答的原问题。

- 文件使用 UTF-8，最多 4096 字节。问题限单行，5–300 个 UTF-16 代码单元，首尾无空白，以 `?` 或 `？` 结尾。
- 使用通用措辞。数字、句点、网址和部分英文大写词或缩写（如 `USB`）会被拒绝。过滤器不能识别所有品牌和姓名，请人工排除品牌、网址、个人及经营信息。

```bash
node connectors/geo-collect.mjs --preview --stdin < "$PRIVATE_DIR/generic-question.json"
```

检查返回的 `network: false` 和 `preview` 中的目标服务、问题及模型。只想试用时到这里即可。

## 可选的单次联网采集

**下面两种方式都会向 OpenAI 发送一次真实请求，可能产生费用。请先确认内容、去向和费用，再选择其中一种。** 通过可信的本机密钥管理工具为本进程提供 `OPENAI_API_KEY`，切勿将密钥写入脚本、命令参数、工单、聊天或仓库。

**自选问题**　把预览返回的 `confirmation` 值代入下方命令。摘要绑定请求内容，同一内容会得到相同摘要，每次发送仍需单独授权。问题或模型有变动时重新预览。不要自动串联预览与发送。

```bash
node connectors/geo-collect.mjs --fetch --stdin --confirm-send CONFIRMATION < "$PRIVATE_DIR/generic-question.json"
```

**内置问题**　先运行 `--list` 查看完整问题。两个编号必须相同且属于内置清单。

```bash
node connectors/geo-collect.mjs --fetch --prompt lamp-glare --confirm-send lamp-glare
```

- 请求固定使用 [OpenAI Responses 接口](https://developers.openai.com/api/reference/resources/responses/methods/create)，设置 `store: false`，要求网页搜索，最多一次工具调用。服务仍会处理这次请求，不能把它当作离线使用。连接器不跟随重定向、不自动重试、无定时任务。供应商或网络报错后请先核对记录和费用。
- 结果只写标准输出。请另存到仓库外，保管原文与网址。即使输入是通用问题，返回内容也可能含第三方商标、链接或其他敏感信息。不要公开这些文件。API 采样只代表该接口和该次条件，不能代替消费者端产品的实际引用证据。
