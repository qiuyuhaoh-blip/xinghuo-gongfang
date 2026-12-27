// A standalone file for the workflow editor. Keep the application server, CLI,
// browser shell, user folders and environment out of the dependency graph.
import {createHash} from 'node:crypto'
import {existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync} from 'node:fs'
import {dirname, join, posix, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const project = fileURLToPath(new URL('../', import.meta.url))
const banner = '<!doctype html>\n<!-- Xinghuo offline bundle -->'
const encode = text => Buffer.from(text).toString('base64')
const hash = text => "'sha256-" + createHash('sha256').update(text).digest('base64') + "'"

function browserSources() {
  const files = new Set(JSON.parse(readFileSync(join(project, 'runtime.json'), 'utf8')).browser)
  const root = realpathSync(join(project, 'public'))
  return name => {
    const path = join(root, name)
    if (!files.has(name) || !/^(?:[\w-]+\/)*[\w-]+\.(?:mjs|css|svg|html)$/.test(name)
        || realpathSync(path) !== path) throw Error('Invalid offline asset: ' + name)
    return readFileSync(path, 'utf8').replace(/\r\n?/g, '\n')
  }
}

// Our browser modules only use static relative imports. Give each reachable
// module a stable bare specifier, since data: URLs have no relative base.
function moduleMap(read) {
  const imports = Object.create(null)
  function visit(name) {
    const key = 'xh/' + name
    if (key in imports) return key
    imports[key] = ''
    const source = read(name)
    if (/\bimport\s*\(/.test(source)) throw Error('Dynamic import in ' + name)
    const code = source.replace(/^([ \t]*(?:import\s*|(?:import|export)\s*[\w\s{},*]+\bfrom\s*))(['"])([^'"\n]+)\2/gm,
      (_, prefix, quote, path) => {
        if (!/^\.{1,2}\/[\w./-]+\.mjs$/.test(path)) throw Error('Invalid import in ' + name)
        const child = posix.join(posix.dirname(name), path)
        return prefix + quote + visit(child) + quote
      })
    imports[key] = 'data:text/javascript;base64,' + encode(code)
    return key
  }
  visit('workflow-ui.mjs')
  visit('i18n.mjs')
  return JSON.stringify({imports})
}

const entry = `import {mountWorkflow} from 'xh/workflow-ui.mjs'
import {locale, setLocale, languageMenu, t} from 'xh/i18n.mjs'

const app = document.getElementById('app')
const language = document.getElementById('language')
const toast = document.getElementById('toast')
let current, timer
function dismiss() {
  clearTimeout(timer)
  toast.classList.remove('on')
}
function notify(message) {
  dismiss()
  toast.textContent = message
  toast.classList.add('on')
  timer = setTimeout(dismiss, 4500)
}
function render() {
  current?.destroy()
  dismiss()
  document.documentElement.lang = locale()
  document.getElementById('name').textContent = t('星火工坊')
  document.title = t('星火工坊') + ' · ' + t('离线分析')
  language.innerHTML = languageMenu('uiLanguage')
  current = mountWorkflow(app, {offline:true, motion:false, hasModel:false, notify, dismiss})
}
language.addEventListener('change', event => {
  if (current?.canDiscard?.()===false) {event.target.value=locale();return}
  if (setLocale(event.target.value)) {
    render()
    document.getElementById('uiLanguage').focus()
  }
})

// Keep citations readable as text. Report downloads use local blob: URLs.
function removeLinks() {
  for (const a of app.querySelectorAll('a[href]')) {
    const ref = a.getAttribute('href')
    if (ref.startsWith('#') || (a.hasAttribute('download') && ref.startsWith('blob:'))) continue
    a.removeAttribute('href')
    a.removeAttribute('target')
  }
}
new MutationObserver(removeLinks).observe(app, {childList:true, subtree:true, attributes:true, attributeFilter:['href']})
render()
removeLinks()`

export function offlineHTML() {
  const read = browserSources()
  const map = moduleMap(read)
  const icon = 'data:image/svg+xml;base64,' + encode(read('favicon.svg'))
  const styles = Array.from(read('index.html').matchAll(/<link rel="stylesheet" href="\/([^"]+\.css)">/g),
    ([, name]) => read(name)).join('\n')
  if (!styles || /<\/style|@import\b|url\s*\(/i.test(styles)) throw Error('Expected local inline CSS')
  const policy = `default-src 'none'; script-src ${hash(map)} ${hash(entry)} data:; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'`
  return `${banner}
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark">
<title>星火工坊 · 离线分析</title>
<link rel="icon" href="${icon}">
<style>${styles}</style>
<script type="importmap">${map}</script>
<script type="module">${entry}</script>
</head><body class="still" data-view="workflow">
<header class="top"><div class="frame topbar">
<span class="logo"><img src="${icon}" alt=""><span id="name">星火工坊</span></span>
<div class="utilities"><div id="language"></div></div>
</div></header>
<main class="frame" id="app"></main>
<div id="toast" role="status" aria-live="polite"></div>
</body></html>
`
}

export function buildOffline(output = join(project, 'dist', 'xinghuo-offline.html')) {
  const path = resolve(output)
  if (!/\.html$/i.test(path)) throw Error('Expected an HTML output path')
  if (existsSync(path) && (!lstatSync(path).isFile() || !readFileSync(path, 'utf8').startsWith(banner))) {
    throw Error('Refusing to replace an unrelated file')
  }
  const html = offlineHTML()
  mkdirSync(dirname(path), {recursive:true})
  const temp = mkdtempSync(join(dirname(path), '.xinghuo-'))
  try {
    const bundle = join(temp, 'offline.html')
    writeFileSync(bundle, html)
    renameSync(bundle, path)
  } finally {
    rmSync(temp, {recursive:true, force:true})
  }
  return path
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length > 3) throw Error('Usage: node tools/build-offline.mjs [output.html]')
  console.log(buildOffline(process.argv[2]))
}
