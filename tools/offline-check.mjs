// Optional browser acceptance test. Requires Playwright and Google Chrome.
// Only the generated file, local fixtures and browser blob downloads are used.
import assert from 'node:assert/strict'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {buildOffline} from './build-offline.mjs'
import {languages} from '../public/i18n.mjs'

const {chromium} = createRequire(import.meta.url)('playwright')
const dir = mkdtempSync(join(tmpdir(), 'xinghuo-offline-check-'))
const errors = []
let browser
try {
  const file = pathToFileURL(buildOffline(join(dir, 'offline.html'))).href
  browser = await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
  const page = await browser.newPage({
    locale:'zh-CN', offline:true, serviceWorkers:'block',
    viewport:{width:1280,height:900}, reducedMotion:'reduce'
  })
  page.setDefaultTimeout(7000)
  page.on('pageerror', error => errors.push(error.message.slice(0,240)))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text().slice(0,240))
  })
  page.on('request', request => {
    if (request.url() !== file && !/^(?:blob|data):/.test(request.url())) errors.push('Unexpected request')
  })
  const at = selector => page.locator(selector)
  const act = name => at('[data-flow="' + name + '"]').first().click()
  const noServerActions = async () => {
    assert.equal(await at('[data-flow=audit], [data-flow=handoff], a[href^="http"]').count(), 0)
  }
  const exportResult = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'),act('json')])
    const json = JSON.parse(readFileSync(await download.path(),'utf8'))
    assert.equal(json.usesModel, false)
    return json
  }

  await page.goto(file)
  await at('#wf-url').waitFor()
  await noServerActions()
  const target = 'https://bookshop.example/guide'
  await at('#wf-url').fill(target)
  assert.equal(await at('#uiLanguage option').count(), Object.keys(languages).length)
  for (const locale of Object.keys(languages)) {
    await at('#uiLanguage').selectOption(locale)
    assert.equal(await at('html').getAttribute('lang'),locale)
    assert.equal(await at('#wf-url').inputValue(),target)
  }
  await at('#uiLanguage').selectOption('zh-CN')
  await act('example')
  const report = at('article.markdown')
  await report.waitFor()
  assert.match(await report.innerText(), /示例/)
  await at('#uiLanguage').selectOption('en')
  assert.match(await report.innerText(), /offline/i)
  await noServerActions()
  for (const width of [1280,900,390,320]) {
    await page.setViewportSize({width,height:840})
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(overflow <= 1, 'Horizontal overflow at ' + width + 'px')
  }
  const demo = await exportResult()
  assert.equal(demo.sample,true)
  assert.equal(demo.workflow,'search')

  await act('example')
  assert.equal(await at('#wf-url').inputValue(),target)
  await act('tab-seo')
  await at('#wf-url').fill(target)
  await at('#wf-page').fill('<html lang="en"><title>Examples</title><main><h1>Book guide</h1><p>Choosing a reading list.</p></main></html>')
  await act('run')
  await report.waitFor()
  await noServerActions()
  const result = await exportResult()
  assert.equal(result.workflow,'seo')
  assert.equal(result.sample,false)
  assert.match(result.markdown,/bookshop\.example/)

  // Reload starts without draft content. Explicitly importing the example
  // exercises file input, localized feedback and the same diagnostic engine.
  await page.reload()
  await at('#wf-url').waitFor()
  assert.equal(await at('#wf-url').inputValue(),'')
  const data = readFileSync(new URL('../examples/diagnostic.json',import.meta.url))
  await at('#wfRestore').setInputFiles({name:'search.input.json',mimeType:'application/json',buffer:data})
  await at('#toast.on').waitFor()
  assert.equal(await at('#wf-url').inputValue(), JSON.parse(data).url)
  await act('run')
  await report.waitFor()
  const imported = await exportResult()
  assert.equal(imported.actions[0].id,'verify_product')
  await noServerActions()
  assert.deepEqual(errors,[])
  console.log('Offline file passed. Checked language switching, isolated drafts, layout, imports and report downloads with no external requests.')
} finally {
  await browser?.close()
  rmSync(dir, {recursive:true,force:true})
}
