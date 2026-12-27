**简体中文** · [English](en/macos.md)

# 在 Mac 上使用星火工坊

[项目首页](../README.md) · [使用手册](README.md) · [快速开始](快速开始.md) · [常见问题](常见问题.md)

## 已有内置版磁盘映像

拿到可信来源的 `星火工坊-版本号-arm64.dmg` 后，可在 Apple 芯片 Mac 上直接使用完整工作台，无需另装 Node.js、Python 或开发工具。在苹果菜单的「关于本机」中核对芯片与系统版本。示例构建要求 macOS 13.5 或更高版本，具体以映像中的《安装说明 · Read Me.txt》为准。

1. 双击 DMG，将「星火工坊」拖到「应用程序」。若有同名应用，先保留原件，选择另一个可写目录存放新版。
2. 推出磁盘映像。升级时先按下方步骤停止旧服务、备份存档，再从安装目录双击「星火工坊」。
3. 默认浏览器会打开[搜索流程](http://127.0.0.1:4330/#workflow)。点击「运行书店示例」，对照[首次报告](快速开始.md)检查结果。无需登录或导入真实数据。

**若 macOS 阻止打开**，请保持系统安全设置。这里的构建只使用本地临时签名，尚无 Developer ID 签名和 Apple 公证。可从可信源码自行构建，或按[快速开始](快速开始.md)使用离线 HTML 处理本地文件。某个版本没有 DMG 时，也可从源码启动。

## 数据和端口

应用包默认把存档写入 `~/Library/Application Support/星火工坊/`，启动日志为该目录的 `launcher.log`，资料库位于 `library/`。应用更新或移动时，这些文件仍留在原处。备份和迁移数据前先停止服务。

启动器默认连接 `127.0.0.1:4330`。同端口已有同版本、协议兼容的服务时，会复用该服务和它的存档目录。若发现旧版本或其他程序，启动器会停止并提示检查端口。若要同时使用源码版和应用包并保持存档独立，请指定不同的端口。例如，先用下面的命令在另一个端口启动源码版，再双击应用包。

```sh
GUILD_PORT=4331 GUILD_DATA="$HOME/星火工坊测试" node launch.mjs
```

使用 `--no-open` 可以启动服务而不打开浏览器。关闭网页或终端不会停止后台服务。如果需要停止后台服务，先用 `lsof -nP -iTCP:4330 -sTCP:LISTEN` 核对端口上的进程和 PID。改用其他端口时相应替换端口号。在「活动监视器」中按 PID 找到该进程，确认是本次启动的星火工坊服务后选择「退出」。如果需要经常启停，建议用前台方式运行。

## 从源码启动

安装支持 `node:sqlite` 的 Node.js 22.15 或更高版本。电脑上已有多个版本时，可先用 `node --version` 确认终端中正在使用的版本。启动器会检查 PATH、常用的本地安装目录、Homebrew、Volta 和 nvm 的 Node.js。

在项目根目录运行 `node server.mjs`，打开 [星火工坊](http://127.0.0.1:4330/#workflow)。按 Control + C 停止前台服务。

也可双击项目中的 `启动星火工坊.command`。若下载的文件没有执行权限，可在项目目录运行 `/bin/zsh -f ./启动星火工坊.command`。启动器在后台运行服务并打开默认浏览器，默认将存档和启动日志写入项目的 `data/`。

源码版和应用包都使用浏览器顶部的地球菜单[切换语言](README.md)。选择会保存在允许本地存储的浏览器里。换浏览器或端口时可能要重新选择。切换后，启动器和应用包的文件名保持不变。

## 自行构建

在项目根目录操作，需要 Python 3.9 或更高版本和 Xcode 命令行工具。首次安装工具可用 `xcode-select --install`。构建以当前 Mac 架构为目标。同名应用或镜像已存在时，脚本会停止，请改用新的 `--output-dir`。

### 内置版应用与 DMG

以下为 Apple 芯片构建示例。从 [Node.js 官方发布目录](https://nodejs.org/dist/v24.24.0/) 取得 `node-v24.24.0-darwin-arm64.tar.gz`，用 `shasum -a 256` 计算压缩包摘要，核对官方 `SHASUMS256.txt` 中同名记录。仅在完全一致后解压，将 `NODE_DIR` 指向含 `bin/node` 和 `LICENSE` 原件的目录。

```sh
NODE_DIR="$HOME/Downloads/node-v24.24.0-darwin-arm64"
OUT=dist/mac
python3 tools/build-macos.py --node-dir "$NODE_DIR" --output-dir "$OUT" --dmg
python3 tools/build-macos.py --verify "$OUT/星火工坊.app"
python3 tests/macos-package.py --node-dir "$NODE_DIR"
```

前两条 Python 命令生成并复核应用和镜像。去掉 `--dmg` 只生成内置版应用。构建脚本检查 Node.js 原始签名、架构、版本和 SQLite 支持，保留原始二进制及许可文件。镜像内含「应用程序」快捷方式和中英文说明。

最后一条命令独立构建测试镜像，只读挂载，复制应用到带中文和空格的临时目录，推出镜像后复核签名和启动器，并检查意外夹带文件和覆盖已有应用等异常情况。测试使用隔离端口和模拟服务，不会安装到「应用程序」。这项检查不验证 Apple 公证或真实下载后的首次打开体验。

如需固定 Finder 图标位置，可在构建前执行以下命令，随后用 `dist/layout-venv/bin/python3` 代替上面的 `python3`。不装这两个包时使用 Finder 默认布局，拖拽安装仍可用。

```sh
python3 -m venv dist/layout-venv
dist/layout-venv/bin/python3 -m pip install --only-binary=:all: ds-store==1.3.1 mac-alias==2.2.2
```

### 轻量版应用

```sh
python3 tools/build-macos.py
python3 tools/build-macos.py --verify "dist/星火工坊.app"
```

轻量版可以整体移动，运行时需要本机 Node.js，要求与源码版相同。只做临时构建检查可用 `python3 tools/build-macos.py --check`。

两种构建都按 [runtime.json](../runtime.json) 复制运行文件和许可声明，拒绝符号链接。请勿将个人资料、任务记录或凭据加入清单。发布前还要单独审查文件内容，签名校验无法判断内容是否含有私人信息。
