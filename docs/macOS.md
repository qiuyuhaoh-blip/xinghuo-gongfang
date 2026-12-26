**简体中文** · [English](en/macos.md)

# 在 Mac 上使用星火工坊

[项目首页](../README.md) · [使用手册](README.md) · [快速开始](快速开始.md) · [常见问题](常见问题.md)

安装支持 `node:sqlite` 的 Node.js 22.15 或更高版本。电脑上已有多个版本时，可先用 `node --version` 确认终端中正在使用的版本。启动器会检查 PATH、常用的本地安装目录、Homebrew、Volta 和 nvm 的 Node.js。

## 从源码启动

在项目根目录运行 `node server.mjs`，打开 [星火工坊](http://127.0.0.1:4330/#workflow)。按 Control + C 停止前台服务。

也可双击项目中的 `启动星火工坊.command`。若下载的文件没有执行权限，可在项目目录运行 `/bin/zsh -f ./启动星火工坊.command`。启动器在后台运行服务并打开默认浏览器，默认将存档和启动日志写入项目的 `data/`。

源码版和应用包都使用浏览器顶部的地球菜单[切换语言](README.md)。选择会保存在允许本地存储的浏览器里。换浏览器或端口时可能要重新选择。切换后，启动器和应用包的文件名保持不变。

## 构建可移动的应用

构建需要 Python 3.9 或更高版本和 Xcode 命令行工具。首次安装命令行工具可用 `xcode-select --install`。运行应用只需要 Node.js，无需 Python 或编译工具。

```sh
python3 tools/build-macos.py
python3 tools/build-macos.py --verify "dist/星火工坊.app"
```

双击 `dist/星火工坊.app`，或将整个应用包移至自己选择的目录。应用包包含启动时所需的源码和网页资源，可以离开原仓库独立使用。它不包含 Node.js、模型、外部技能文件、个人资料库、历史任务或登录信息。按当前 Mac 的架构构建，并使用本机临时签名，未进行 Developer ID 签名和 Apple 公证。分享时建议分发源码，供使用者在自己的 Mac 上构建。

- 只验证构建流程可运行 `python3 tools/build-macos.py --check`。临时产物随验证结束清理。
- 若输出目录已有同名项目，构建会退出并保留原件。用 `python3 tools/build-macos.py --output-dir dist/new` 可另存一份。
- 添加运行时模块或资源时，请同步检查 `tools/build-macos.py` 的 `RUNTIME` 文件清单。构建只复制清单中的文件和可用的许可声明，拒绝符号链接。签名验证不能代替对源码和示例内容的隐私检查。

## 数据和端口

应用包默认把存档写入 `~/Library/Application Support/星火工坊/`，启动日志为该目录的 `launcher.log`，资料库位于 `library/`。应用更新或移动时，这些文件仍留在原处。备份和迁移数据前先停止服务。

启动器默认连接 `127.0.0.1:4330`。同端口已有兼容服务时，会直接复用它和它的存档目录。若要同时使用源码版和应用包并保持存档独立，请指定不同的端口。例如，先用下面的命令在另一个端口启动源码版，再双击应用包。

```sh
GUILD_PORT=4331 GUILD_DATA="$HOME/星火工坊测试" node launch.mjs
```

使用 `--no-open` 可以启动服务而不打开浏览器。关闭网页或终端不会停止后台服务。如果需要停止后台服务，先用 `lsof -nP -iTCP:4330 -sTCP:LISTEN` 核对端口上的进程和 PID。改用其他端口时相应替换端口号。在「活动监视器」中按 PID 找到该进程，确认是本次启动的星火工坊服务后选择「退出」。如果需要经常启停，建议用前台方式运行。
