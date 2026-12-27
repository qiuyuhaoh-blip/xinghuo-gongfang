[简体中文](../macOS.md) · **English**

# Run Xinghuo Gongfang (星火工坊) on a Mac

[Project home](../../README.en.md) · [User guide](README.md) · [Quick start](quick-start.md) · [Troubleshooting](troubleshooting.md)

Install Node.js 22.15 or later with `node:sqlite` support. If you have several versions installed, use `node --version` to see which one your terminal runs. The launcher checks `PATH`, common local installation directories, Homebrew, Volta and nvm for a compatible version.

Use the globe menu in the browser to [select English](README.md). This works both from source and in the app bundle. A different browser or port may have its own language preference. Keep the Chinese filenames exactly as shown in the commands below, regardless of your interface language.

## Start from the source folder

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

## Build an app you can move

Building the app requires Python 3.9 or later and the Xcode Command Line Tools. To install the tools for the first time, run `xcode-select --install`. Once you have built the app, only Node.js is required to run it.

Run these commands from the project root to build and verify the bundle.

```sh
python3 tools/build-macos.py
python3 tools/build-macos.py --verify "dist/星火工坊.app"
```

Double-click `dist/星火工坊.app` or move the entire bundle to another folder. The bundle includes the runtime source and web assets, so it works independently of the original checkout. Node.js, models, external skills, personal libraries, task history and login data stay outside the bundle.

The build targets the current Mac's architecture and uses an ad hoc signature. The bundle has no Developer ID signature or Apple notarization. When sharing the project, distribute the source so each user can build it on their Mac.

| What you want to do | How |
| --- | --- |
| Check the build without keeping an app | Run `python3 tools/build-macos.py --check`. The script builds and verifies in a temporary directory, then cleans up. |
| Keep an existing build | The script stops if an item with the same name already exists. Use `python3 tools/build-macos.py --output-dir dist/new` for a separate copy. |
| Add runtime files | Update the [runtime list](../../runtime.json) used by the [build script](../../tools/build-macos.py). It copies only the listed files and available license notices and rejects symbolic links. Review source and sample content for private data separately from signature verification. |

## Find your files and choose a port

| How you started the app | Default location |
| --- | --- |
| Source or `.command` launcher | `data/` in the project root |
| Built `.app` bundle | `~/Library/Application Support/星火工坊/` |

Within the data directory, `guild.sqlite` holds job records, `launcher.log` records background launches and `library/` holds your [local library](library.md). Moving or updating the app leaves this data in place. Stop the server before backing up or moving the directory.

By default, the launcher checks `127.0.0.1:4330`. If a compatible server already uses that port, the launcher reuses the running server **and its data directory**. If you want separate histories while running both versions, choose different ports and directories. For example, start the source version as follows, then double-click the app bundle to use the default port.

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

[Next · Troubleshooting](troubleshooting.md) · [User guide](README.md)
