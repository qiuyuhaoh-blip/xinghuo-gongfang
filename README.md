# 星火工坊

在一张像素风工作台上，和 AI 一起找出值得改的网页、核对搜索数据与 AI 引用，再写出可复核的修改稿。

**本机运行 · 中文界面 · 无需安装 npm 依赖 · 适用于人和智能体**

![星火工坊的搜索流程。左侧填写材料，右侧逐步核对查询、页面、答案和引用。](docs/images/workflow.png)

[人工操作](docs/搜索流程.md) · [AI 操作](docs/AI操作.md) · [本地资料库](docs/资料库.md) · [macOS 应用](docs/macOS.md) · [手机预览](docs/images/mobile.png)

## 用一分钟跑完第一份报告

需要支持 `node:sqlite` 的 [Node.js](https://nodejs.org/) 22.15 或更高版本。可以下载 [ZIP 源码](https://github.com/qiuyuhaoh-blip/xinghuo-gongfang/archive/refs/heads/main.zip) 解压后进入目录，或使用 Git。

```sh
git clone https://github.com/qiuyuhaoh-blip/xinghuo-gongfang.git
cd xinghuo-gongfang
node server.mjs
```

打开 [本机工作台](http://127.0.0.1:4330/#workflow)，点 **运行书店示例**。这份虚构材料里，一条查询有 240 次展示却没有点击，页面缺少摘要。工坊会从原文提取一条候选摘要，再核对两条模拟 AI 回答中哪条引用了目标页。点击「回到我的材料」即可换成自己的内容。按 Ctrl+C 停止前台服务。

只想看结果时，下面这条命令可独立运行，无需启动网页或登录任何账号。

```sh
node guild.mjs flow search --sample
```

## 选一条适合手头材料的流程

| 想解决的问题 | 需要提供 | 工坊会给出 |
| --- | --- | --- |
| 哪些查询值得先看？ | GSC 查询 CSV 或 TSV | 零点击候选、点击率、平均位置和数据缺口 |
| 这个页面哪里需要检查？ | 目标网址和 HTML 或 Markdown | 标题、摘要、H1、规范页、索引指令、图片和链接。条件满足时附候选差异稿 |
| AI 有哪些事实可以引用？实际引用了哪页？ | 页面、固定问题，可选回答及来源记录 | 候选证据段落，分组统计品牌提及、目标网址引用和已标注的事实错误 |
| 怎么从查询走到复查？ | 以上材料按需组合 | 逐步报告、优先核实项和改动后的复查计划 |

填入 URL 不会自动访问网站。没有实际回答时，引用显示「未测」。没有观察到的查询数据保留未知。工具不会替你发布、投放或操作第三方账号。

## 让 AI 直接使用

把仓库交给能运行命令的智能体，告诉它材料在哪、要解决什么问题。项目提供 [AGENTS.md](AGENTS.md)、[技能入口](.agents/skills/xinghuo-gongfang/SKILL.md) 和可机读的流程清单。

> 使用星火工坊，先看我的查询表，再核对目标页面能否回答读者的问题。给我一处最值得改的地方、支持它的原文和复查方法。没有实际引用样本就标未测。只做离线检查。

```sh
node guild.mjs flows --json
node guild.mjs flow queries --raw --json < examples/library/queries.csv
node guild.mjs flow search --stdin --json < examples/search.json
```

`steps` 说明每一步查了什么、依据是什么、如何复核。`next` 告诉 AI 应该补材料、先查技术问题，还是交给人审阅。详细输入和退出码见 [AI 操作指南](docs/AI操作.md)。

## 想继续写稿或分析数据？

「带到 AI 牌桌」会把报告放进草稿，配好下一轮的技能牌。你可以查看每张牌，调整顺序，也可以自己写任务，让 Codex 逐步选牌。

![星火工坊的 AI 牌桌。示例将单页诊断、AI 搜索与引用、站点审稿放入同一组。](docs/images/table.png)

- 图鉴有 **127 张方法牌**，覆盖搜索、文章和广告分析。默认使用 119 条内置方法与 8 条报表分析方法。牌数表示任务类型，外部工具和账号需要单独配置。
- 本地快检、流程报告、试玩和任务单均可离线使用。使用内置 Codex 调用需另装并登录 Codex CLI。界面确认或命令行传入 `play --confirm` 后才会提交材料，消耗账号用量。
- 服务只监听 `127.0.0.1`。搜索流程的输入和结果默认暂存在当前标签页，刷新前请导出。牌桌任务、输入和结果保存在本机 SQLite 数据库。不要分享真实资料库、密钥或包含用户隐私的报告。
- macOS 用户可以双击 `启动星火工坊.command`，或按[构建说明](docs/macOS.md)生成可以移动的 `星火工坊.app`。

## 开发和许可

```sh
node --test tests/*.test.mjs
```

核心测试使用临时数据库、合成材料和模拟模型。欢迎提交可复现的改进，参见[贡献指南](CONTRIBUTING.md)与[安全说明](SECURITY.md)。

本项目采用 [MIT 许可](LICENSE)。第三方项目、服务和可选手册的来源见[第三方说明](THIRD_PARTY_NOTICES.md)。
