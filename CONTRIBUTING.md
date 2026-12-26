**简体中文** · [English](CONTRIBUTING.en.md)

# 参与星火工坊

先看[使用手册](docs/README.md)了解操作场景，再看[开发指南](docs/开发指南.md)了解浏览器、命令行与本机服务的分工。

使用 Node.js 22.15 或更新版本。核心应用只使用 Node.js 内置模块和原生浏览器 API。提交前在项目根目录运行以下检查。

```sh
node --test tests/*.test.mjs
node guild.mjs flow search --sample --json
node server.mjs
```

打开本机工作台，验证修改涉及的流程。检查手机宽度、键盘操作和减少动效模式。macOS 运行文件有变化时，再执行 `python3 tools/build-macos.py --check`。

可选的端到端检查依赖 Playwright 和本机 Google Chrome。让项目能解析 `playwright` 包后运行 `node tools/browser-check.mjs` 和 `node tools/language-check.mjs`。两个脚本都使用独立的临时数据库和模拟模型。后者检查九种语言、六个页面、导出后恢复、复查对比与窄屏布局。若需保留截图，可将 `XH_SCREENSHOTS` 设置为已创建的仓库外目录。

## 代码位置

| 文件 | 用途 |
| --- | --- |
| `public/workflow.mjs`、`public/lab.mjs` | 离线流程、材料校验、页面与查询分析 |
| `public/comparison.mjs`、`public/comparison-view.mjs` | 复查条件、证据对比和呈现 |
| `public/i18n.mjs`、`public/i18n-*.mjs` | 语言选择、词库和技能本地化 |
| `public/workflow-ui.mjs`、`public/workflow.css` | 搜索流程界面 |
| `guild.mjs`、`server.mjs` | 命令行和本机 HTTP 服务 |
| `catalog.mjs`、`plugin-cards.mjs` | 方法说明和可选手册选择 |
| `runner.mjs`、`autoplay.mjs` | 受限子进程、模型任务及接力状态 |
| `sources.mjs`、`tools/build-macos.py` | 本地资料和应用打包 |

新流程请提供虚构示例，覆盖缺材料、损坏数据与成功路径。运行数据与下载文件请放在仓库外或 `data/`。中英文教程应保留对应页的双向链接。提交前执行 `node tools/check-public.mjs` 并人工检查暂存区，移除私人路径、账号资料、真实业务数据、数据库、日志及截图里的隐私。请在变更说明中写清复现步骤和实际验证范围。
