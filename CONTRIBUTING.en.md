[简体中文](CONTRIBUTING.md) · **English**

# Contributing to Xinghuo Gongfang

Start with the [user guide](docs/en/README.md) for typical tasks and the [developer guide](docs/en/development.md) for the browser, CLI and local server.

Use Node.js 22.15 or later. The core app uses built-in Node modules and browser APIs. Run these checks from the project root.

```sh
node --test tests/*.test.mjs
node guild.mjs flow search --sample --json
node server.mjs
```

Try the affected workflow in a browser. Check small screens, keyboard access and reduced motion. Run `python3 tools/build-macos.py --check` if you change files required by the Mac application.

Optional end-to-end tests use Playwright and a local installation of Google Chrome. Once Node can resolve `playwright`, run `node tools/browser-check.mjs` and `node tools/language-check.mjs`. Both use temporary databases and mock models. The latter checks nine languages, all six views, export and restore, comparison and responsive layouts. Set `XH_SCREENSHOTS` to an existing directory outside the repository to keep screenshots.

## Where to start

| File | Responsibility |
| --- | --- |
| `public/workflow.mjs`, `public/lab.mjs` | Offline workflows, input validation, page and query analysis |
| `public/workflow-ui.mjs`, `public/workflow.css` | Search interface |
| `public/comparison.mjs`, `public/comparison-view.mjs` | Comparison conditions, measurements and presentation |
| `public/i18n.mjs`, `public/i18n-*.mjs` | Language selection, dictionaries and skill localization |
| `guild.mjs`, `server.mjs` | CLI and local HTTP service |
| `catalog.mjs`, `plugin-cards.mjs` | Methods and optional manuals |
| `runner.mjs`, `autoplay.mjs` | Subprocesses, model tasks and progress across cards |
| `sources.mjs`, `tools/build-macos.py` | Local library and Mac packaging |

Use fictional examples to cover successful runs, missing fields and malformed inputs. Keep paired English and Chinese instructions, screenshots and expected values in sync. Store runtime data and downloads in `data/` or outside the repository. Follow the [privacy checklist](SECURITY.en.md). Review the staged diff and run `node tools/check-public.mjs` before sharing. Include reproduction steps and actual test coverage with your change.
