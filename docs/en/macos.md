[简体中文](../macOS.md) · **English**

# Run Xinghuo Gongfang (星火工坊) on a Mac

[Project home](../../README.en.md) · [User guide](README.md) · [Quick start](quick-start.md) · [Troubleshooting](troubleshooting.md)

## Install from a disk image with Node.js included

If you have a trusted `星火工坊-VERSION-arm64.dmg`, you can run the full workbench on Apple silicon without installing Node.js, Python or developer tools. Check the chip and system version in **Apple menu → About This Mac**. The example build requires macOS 13.5 or later. Check **安装说明 · Read Me.txt** in your image for the exact requirement.

1. Double-click the DMG and drag **星火工坊** to **Applications**. If you already have an app with that name, keep it and choose another writable folder for the new copy.
2. Eject the image. If upgrading, stop the previous server and back up your files as described below. Double-click the app in its new location.
3. Your default browser opens [Search workflows](http://127.0.0.1:4330/#workflow). Choose English from the globe menu. Select **Run the bookshop example** and compare your results with the [first report](quick-start.md). No account or business data is required.

**If macOS blocks the app**, keep your security settings enabled. The build uses an ad hoc signature. It lacks a Developer ID signature and Apple notarization. Build locally from trusted source or use the [standalone HTML edition](quick-start.md) for local files. If a release has no DMG, you can also run from source.

## Find your files and choose a port

| How you started the app | Default location |
| --- | --- |
| Source or `.command` launcher | `data/` in the project root |
| Built `.app` bundle | `~/Library/Application Support/星火工坊/` |

Within the data directory, `guild.sqlite` holds job records, `launcher.log` records background launches and `library/` holds your [local library](library.md). Moving or updating the app leaves this data in place. Stop the server before backing up or moving the directory.

By default, the launcher checks `127.0.0.1:4330`. The launcher reuses a compatible server with the same app version **and its data directory**. If another program or an older release is listening, the launcher stops and asks you to check the port. If you want separate histories while running both versions, choose different ports and directories. For example, start the source version as follows, then double-click the app bundle to use the default port.

```sh
GUILD_PORT=4331 GUILD_DATA="$HOME/星火工坊测试" node launch.mjs
```

Append `--no-open` to `node launch.mjs` to start the server without opening a browser.

## Stop a background server

Closing the web page or terminal leaves a background server running. To stop it, first identify the process listening on your port. Substitute your own port if you changed it.

```sh
lsof -nP -iTCP:4330 -sTCP:LISTEN
```

Find the matching process ID (PID) in **Activity Monitor (活动监视器)**. Confirm it belongs to the Xinghuo Gongfang server you started, then choose **Quit (退出)**. For frequent starts and stops, use the foreground command `node server.mjs` and Control+C.

## Start from the source folder

Install Node.js 22.15 or later with `node:sqlite` support. If you have several versions installed, use `node --version` to see which one your terminal runs. The launcher checks `PATH`, common local installation directories, Homebrew, Volta and nvm for a compatible version.

Use the globe menu in the browser to [select English](README.md). This works both from source and in the app bundle. A different browser or port may have its own language preference. Keep the Chinese filenames exactly as shown in the commands below, regardless of your interface language.

For a foreground server, open Terminal in the project root and run the following command.

```sh
node server.mjs
```

Open [Search workflows (搜索流程)](http://127.0.0.1:4330/#workflow) and select **Run the bookshop example (运行书店示例)** to check that the app works. Press Control+C in the terminal to stop the foreground server.

For a background server, double-click `启动星火工坊.command` in the project folder. If the file you downloaded lacks execute permission, run it with the shell from the project root.

```sh
/bin/zsh -f ./启动星火工坊.command
```

The launcher opens your default browser and saves job data and the launch log in the project's `data/` directory by default.

## Build on your Mac

Run these commands from the project root with Python 3.9 or later and the Xcode Command Line Tools. To install the tools, run `xcode-select --install`. The build targets the current Mac’s architecture. If an app or image with the same name exists, choose a different `--output-dir` to preserve it.

### App and disk image with Node.js included

This example targets Apple silicon. Get `node-v24.24.0-darwin-arm64.tar.gz` from the [official Node.js release directory](https://nodejs.org/dist/v24.24.0/). Run `shasum -a 256` on the archive and compare the digest with its entry in the official `SHASUMS256.txt`. Extract only after an exact match. Point `NODE_DIR` to the extracted directory with the original `bin/node` and `LICENSE`.

```sh
NODE_DIR="$HOME/Downloads/node-v24.24.0-darwin-arm64"
OUT=dist/mac
python3 tools/build-macos.py --node-dir "$NODE_DIR" --output-dir "$OUT" --dmg
python3 tools/build-macos.py --verify "$OUT/星火工坊.app"
python3 tests/macos-package.py --node-dir "$NODE_DIR"
```

The first two Python commands build the app and image, verify the image and recheck the bundle. Omit `--dmg` to build only the app. The script checks the Node.js signature, architecture, version and SQLite support. It preserves the original executable and license. The image includes an Applications shortcut and bilingual instructions.

The last command builds its own test image, mounts it read-only, copies the app to a temporary path with Chinese characters and spaces, ejects the image and checks the signature and launcher. It also tests rejection of unexpected files and existing destinations. The test uses an isolated port and a mock server. It leaves Applications untouched. It does not test Apple notarization or opening a fresh download through Finder.

For fixed Finder icon positions, run the following commands before building. Use `dist/layout-venv/bin/python3` in place of `python3` above. With no optional packages installed, Finder uses its default layout and drag installation still works.

```sh
python3 -m venv dist/layout-venv
dist/layout-venv/bin/python3 -m pip install --only-binary=:all: ds-store==1.3.1 mac-alias==2.2.2
```

### Lightweight app

```sh
python3 tools/build-macos.py
python3 tools/build-macos.py --verify "dist/星火工坊.app"
```

Move the entire bundle to the folder you prefer. This variant needs the same local Node.js installation as the source edition. Run `python3 tools/build-macos.py --check` for a temporary build and verification.

Both builds copy the runtime files listed in [runtime.json](../../runtime.json) and license notices, rejecting symbolic links. Keep personal files, tasks and credentials out of the manifest. Review the actual contents separately before sharing. Signature verification cannot detect private information.

[Next · Troubleshooting](troubleshooting.md) · [User guide](README.md)
