**简体中文** · [English](README.en.md)

# 星火工坊

**星火工坊是一款人和 AI 都能用的本地 SEO / GEO 工作台。** 从一张搜索查询表或一页原文开始，找出值得检查的搜索词和页面。再给它同一问题的 AI 回答和来源，就能逐条核对哪些回答提到了你，哪些引用了你的页面。你可以在浏览器里逐步检查，也可以让能运行命令的 AI 按同一套规则完成分析。

[使用手册](docs/README.md) · [下载安装](docs/快速开始.md) · [跟做一次](docs/书店实战.md) · [复查对比](docs/复查对比.md) · [AI 操作](docs/AI操作.md) · [常见问题](docs/常见问题.md) · [开发指南](docs/开发指南.md)

## 先看一次实际操作

一家虚构书店有一篇阅读灯指南。查询「夜读阅读灯怎么摆」有 **240 次展示、0 次点击**。应该先改标题吗？打开「搜索流程」，点 **运行书店示例**，先看报告给出的证据。

[![星火工坊的示例报告。1 行零点击查询，4 项页面待核，两条模拟回答中有一条引用目标页。右侧可展开每一步的复核方法。](docs/images/report.png)](docs/书店实战.md)

- **SEO（搜索引擎优化）** 先核对查询和网页的对应关系。示例页缺少摘要，工坊从正文第一段提取一句候选稿。零点击的原因还要结合搜索结果和读者意图判断。
- **GEO（生成式引擎优化）** 固定一个读者问题，找出能支撑回答的原文，再核对真实回答的来源。示例的两条模拟回答中，一条引用了目标页。没有回答记录时显示「未测」。
- **复查** 保留改前内容、改动依据和生效时间。下次用相同的查询、网址、问题和采样条件对比。报告可以导出为 Markdown 或 JSON。

无需安装就能查看[原始输入](examples/search.json)、[完整报告](examples/search-report.md)和[三次对照练习](docs/书店实战.md)。

**改完以后怎么验收？** 在模拟报告点「试跑改前改后对比」。示例的两份源码中，第二份新增了摘要。点击从 0 变成 3，AI 引用仍是 1/2。用自己的材料时，先导出「输入 JSON」，下次在新报告点「对比上次输入 JSON」。[查看可比条件和完整演练](docs/复查对比.md)。

## 选择语言

点右上角地球图标，或打开「工作台设置」→「界面语言」。支持简体中文、繁體中文、English、日本語、한국어、Español、Français、Deutsch、Português (Brasil)。浏览器会在本机记住选择。切换后，搜索流程、图鉴、未编辑的示例和搜索报告说明会随之更新。原始材料、历史任务、模型回复和单项技能快检保留原文。

GitHub 的[英文介绍](README.en.md)和[英文教程](docs/en/README.md)可逐页切换。命令行默认简体中文，例如 `node guild.mjs flow search --sample --lang en` 可以输出完整英文报告。

## 在自己的电脑上运行

安装支持 `node:sqlite` 的 [Node.js](https://nodejs.org/) 22.15 或更高版本。核心应用无需安装 npm 依赖。可以[下载 ZIP 源码](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/archive/refs/heads/main.zip)解压后在项目目录运行 `node server.mjs`，也可以使用 Git。

```sh
git clone https://github.com/qiuyuhaoh-blip/xinghuo-gongfang.git
cd xinghuo-gongfang
node server.mjs
```

打开 [本机工作台](http://127.0.0.1:4330/#workflow) → 选「SEO + GEO」→ 点「运行书店示例」。试完点「回到我的材料」。前台服务用 Ctrl+C 停止。Mac 用户也可以双击 `启动星火工坊.command`，或[自行构建 Mac 应用](docs/macOS.md)。

## 按你手上的材料选入口

| 你现在想做的事 | 在哪里操作 | 需要准备什么 |
| --- | --- | --- |
| 从大量查询中找出值得核查的词 | [查询筛选](docs/搜索流程.md) | Google Search Console（GSC）的查询维度 CSV 或 TSV |
| 检查一页的标题、摘要、图片和索引指令 | [单页 SEO](docs/搜索流程.md) | 完整网址与 HTML 源码，只有 Markdown 时可先查正文 |
| 区分提及、引用和回答准确性 | [GEO 引用](docs/书店实战.md) | 网址、原文、固定问题，可选同题回答与来源 |
| 从查询一路做到改稿和复查 | [SEO + GEO](docs/搜索流程.md) | 网址、原文、固定问题，按需加查询表和回答 |
| 判断两次检查有哪些可比变化 | [复查对比](docs/复查对比.md) | 同一流程的两份输入 JSON，保留原始采样条件 |
| 审阅文章、分析广告报表或串联多个任务 | [技能图鉴与 AI 牌桌](docs/工作台导览.md) | 文章草稿、页面、报表或已生成的检查报告 |
| 反复使用自己的文章和报表 | [资料库](docs/资料库.md) | 脱敏后的本地文件，附[可用样例](examples/library/) |

## 让 AI 自己执行检查

把下面这段话交给能访问仓库、运行命令的智能体。第一次用虚构书店试跑，全程无需启动工作台服务或调用其他模型。

> 先读仓库根目录的 AGENTS.md，运行 `node guild.mjs flows --json` 选择流程。用 `examples/search.json` 离线联查 SEO 和 GEO。说明优先检查哪个词、哪段原文能回答问题、几条回答引用了目标页，给一处改稿和复查办法。指出哪些结论还不能下。只用模拟材料，不发布。

也可以直接在项目目录执行这条命令。

```sh
node guild.mjs flow search --sample --json
node guild.mjs compare search --sample --json
```

首轮检查时，智能体按 `steps` 逐步核对，用 `facts` 引用证据，按 `next` 决定补材料、查技术问题或交给人复核。复查时，只对比 `sections` 中状态为 `compared` 的项目，单列跳过原因。[操作指南](docs/AI操作.md)提供输入格式、自动化示例和退出码。仓库也包含 [AGENTS.md](AGENTS.md) 与 [Skill](.agents/skills/xinghuo-gongfang/SKILL.md)。

## 哪些功能需要账号

- **无需账号**　四条搜索流程、示例、报告导出、内置快检和牌桌试玩可在本机完成。填入网址不会自动访问网站。
- **可选的 AI 牌桌**　从搜索报告点「带到 AI 牌桌」会填好草稿。图鉴共 127 张方法牌，涵盖搜索、文章和广告。要让工坊调用 Codex，需另装并登录 Codex CLI，核对材料并确认后才会消耗账号用量。其他专项工具按需配置。
- **数据去向**　搜索表单和报告随标签页刷新清空，重要结果请先导出。持久化任务与草稿保存在本机 SQLite。工作台不会替你改站、发布或投放。分享报告前请先脱敏。

[查看工作台全貌](docs/工作台导览.md) · [查看窄屏界面](docs/images/mobile.png) · [了解隐私边界](SECURITY.md)

## 开源与贡献

浏览器和命令行共用 [搜索流程模块](public/workflow.mjs)。在项目目录运行 `node --test tests/*.test.mjs` 可验证核心行为，测试使用合成数据和模拟模型。[开发指南](docs/开发指南.md)解释调用顺序和扩展方法。

[MIT 许可](LICENSE) · [第三方说明](THIRD_PARTY_NOTICES.md) · [参与贡献](CONTRIBUTING.md) · [查看自动测试](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/actions/workflows/test.yml)
