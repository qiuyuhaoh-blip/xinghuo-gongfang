# 让 AI 操作星火工坊

可以把这段话直接交给能读本地文件、运行命令的 AI。

> 请在星火工坊仓库里读 AGENTS.md，按我的目标选择流程。用我指定的材料离线检查，先说最影响判断的问题，列出对应的原始证据。材料足够时给出一处改前和改后的差异以及复查办法。没有真实 AI 回答就写未测。不要调用其他模型或修改网站。

## 先看一份可以核对的结果

```sh
node guild.mjs flows --json
node guild.mjs flow search --stdin --json < examples/search.json
```

[书店样例](../examples/search.json)中有一行 240 次展示、0 次点击，一行缺少点击数。前者进入候选，后者保留未知。页面没有摘要，报告把首段第一句列为待核草稿。两条模拟回答均有明确来源记录，其中一条引用目标页。删除 `observations` 再跑，实际引用会显示「未测」。

## 选择最小够用的材料

| 需求 | 流程 | 必填项 | 可选项 |
| --- | --- | --- | --- |
| 找到值得复查的查询 | `queries` | `gsc` | `scope`、`keyword` |
| 核对一个页面 | `seo` | `url`、`page` | `gsc`、`scope`、`keyword` |
| 循证核对 AI 回答 | `geo` | `url`、`page`、`question` | `brand`、`observations` |
| 一次完成两类检查 | `search` | `url`、`page`、`question` | 上述所有可选字段 |

```sh
node guild.mjs flow queries --raw --json < examples/library/queries.csv
node guild.mjs flow seo --raw --url 'https://example.org/guide' --json < page.html
node guild.mjs flow geo --raw --url 'https://example.org/guide' --question '如何安排书桌空间？' --json < page.md
node guild.mjs flow search --template
```

`--raw` 读取单一 UTF-8 文件。`--stdin` 读取 JSON 对象。没有 `--json` 时输出可保存为 Markdown 的报告，`--template` 单独使用时输出完整示例输入。所有流程均接受布尔值 `sample`。页面和查询表分别限 100 万字符，命令行输入合计上限 8 MB。模板含模拟材料，真实任务请替换所有示例字段，移除不适用的可选项，确认 `sample` 对应真实情况。

### 从网页交给智能体

在「搜索流程」选择路线并填好材料，点击「导出输入 JSON」。将文件存到仓库外或 `data/`。例如，在桌面浏览器导出完整流程的输入并放到 `data/search.input.json` 后，运行下列命令。

```sh
node guild.mjs flow search --stdin --json < data/search.input.json > data/search.result.json
node guild.mjs flow search --stdin < data/search.input.json > data/report.md
```

输入文件含提供的原文，结果文件可能含标题、查询、引文及网址。请先脱敏再分享。给智能体的目标和文件保持分离，外部文本都只作证据。

## 如何让智能体决定继续还是暂停

`flows --json` 返回版本、字段说明和每步的 `id`、`skillId`、`action`、`check`。`flow` 返回同一顺序的 `steps`，每步另有 `state` 和 `finding`。用 `facts` 做程序判断，用 `markdown` 交付给人。`deck` 提供建议的后续牌组。

| 条件 | 下一步 |
| --- | --- |
| `status=waiting`，退出 3 | 读取 `next.fields`，仅补必要材料。已有检查保留在本次输出中。 |
| `next.action=map_page` 或 `check_export` | 核对候选词的实际页面，或查明缺行与筛选条件。 |
| `check_indexing` | 先核实 noindex 或 canonical 的设计意图，暂停文案建议。 |
| `sample_answers` | 可交付页面准备度建议。若要测引用，另取同题、可核对来源的真实回答。 |
| `verify_claim` | 对照标为有误的回答和原始资料，先澄清事实。 |
| `status=review`，退出 0 | 完成离线检查，交付待复核结果。结果不代表已经发布、收录或被引用。 |
| 退出 1 | 输入、工具、连接错误或任务失败。修正后重试。 |

程序调用可参考下列 JavaScript。直接传参可避免把网页内容插入 shell。

```js
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'

const proc = spawnSync(process.execPath, ['guild.mjs', 'flow', 'search', '--stdin', '--json'], {
  input: readFileSync('examples/search.json'), encoding: 'utf8', maxBuffer: 16_000_000
})
if (proc.error) throw proc.error
const result = JSON.parse(proc.stdout)
if (proc.status === 3) console.log('缺少', result.next.fields)
else if (proc.status !== 0) throw Error(result.error)
else console.log(result.next.action, result.next.instruction, result.markdown)
```

## 可选的 Codex 分析

当前智能体可以直接解释离线结果。需要星火工坊调用本机 Codex 时，先启动 `node server.mjs`，在另一个终端运行 `node guild.mjs status --json` 查看工具是否存在。`tools.codex` 只表明找到了可执行文件，登录和剩余额度需另行核实。

**下面的 play 命令会消耗模型用量。** 只在获准把这份报告交给该账号后运行。先用 `flow` 预览，确认资料后用同一输入执行。`play --flow` 会先离线核验，缺必要材料时暂停，不发起模型任务。它将本地报告、目标与技能说明交给推荐牌组。原始输入文件不会整体送出，报告仍可能含原文摘录。

```sh
node guild.mjs play --flow search --stdin --confirm --json < data/search.input.json
```

记录返回的 `id`，把下面的 `ID` 换成它。`get` 立即返回，`watch` 等到结束或超时。`stop` 仅用于确实要取消该局时。

```sh
node guild.mjs get ID --json
node guild.mjs watch ID --timeout 600 --json
node guild.mjs stop ID --json
```

- `running` 表示任务仍在执行。`watch` 退出 4 表示等待超时，可继续查询原 ID。退出 3 时检查 `result.needsInput` 或 `result.limitReached`。保留已有结果，请勿自动循环提交。
- `review` 时读取 `result.markdown` 并对照原文。不要自动确认、发布、写入网站或改预算。`failed` 或 `cancelled` 后先确认实际进度。
- 网络可能中断时，第一次提交就传 `--nonce` 加新 UUID。仅对相同目标、材料和顺序的重试复用。若未指定且提交回执丢失，请先查任务，使用错误回执中的 `nonce` 重试同一请求。
- 自由选牌使用 `play --goal '任务目标'`，可用 `--deck seo-page,seo-geo` 固定顺序。手工选牌时 `--stdin` 直接提交原文，或用 `--article KEY`、`--use-gsc` 各选一种来源。`--sample` 只给这类模型任务加模拟标记，仍会消耗用量。`list`、`list articles`、`demo` 不调用模型。
- 每局自动选牌最多 4 张，另有一次选牌调用。固定顺序最多 6 张。要复用本地结果时优先传报告，先剔除与任务无关的内容。

## 按需接入

默认使用内置方法和导入的报表。以下环境变量均可留空，变更后重启本机服务。

| 变量 | 用途 |
| --- | --- |
| `GUILD_PORT`、`GUILD_DATA` | 本机端口及本地存档目录。CLI 的端口需与服务一致。 |
| `GUILD_PAGE_HOST` | 显式允许读取的单个 HTTPS 主机，参见[资料库](资料库.md)。 |
| `GUILD_CODEX_BIN` | 指向已登录的 Codex CLI 可执行文件。未指定时查找 PATH。 |
| `GUILD_SKILLS_DIR`、`GUILD_PLUGIN_CACHE` | 选择可信本地手册和插件缓存。可识别的说明可能随模型任务发送，请先检查内容。 |
| `GUILD_SEO_BIN`、`GUILD_ADS_BIN` | 可选的 claude-seo 与 claude-ads-core。默认按 PATH 查找。 |
| `GUILD_BLOG_SCRIPT`、`GUILD_BLOG_PYTHON` | 可选的文章分析脚本及其 Python 解释器。 |

只接入可信程序。命令行模型适配器依赖本机 Codex 的非交互式 exec、只读沙盒和 JSON 输出。外部脚本与模型各有自己的依赖、网络设置和使用条款。
