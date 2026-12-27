// Optional offline acceptance test. Use Playwright with its matching Chromium,
// Firefox and WebKit binaries. An unavailable engine leaves the gate incomplete.
import assert from 'node:assert/strict'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {languages} from '../public/i18n.mjs'
import {buildOffline} from './build-offline.mjs'

const {chromium, firefox, webkit} = createRequire(import.meta.url)('playwright')
const locales = Object.keys(languages)
const widths = [1280,768,390,320]
const target = 'https://books.example/lighting'

async function check(browser, file) {
  const context = await browser.newContext({
    // WebKit's simulated offline mode also blocks file: navigation. The route
    // below denies non-local requests in every engine, including WebKit.
    offline:browser.browserType().name() !== 'webkit',
    locale:'en-US', serviceWorkers:'block', acceptDownloads:true,
    viewport:{width:1280, height:840}, reducedMotion:'reduce'
  })
  const issues = []
  const local = url => url === file || /^(blob|data):/.test(url)
  context.on('request', request => {
    if (!local(request.url())) issues.push('Unexpected request: ' + request.resourceType())
  })
  await context.route('**/*', route => local(route.request().url()) ? route.continue() : route.abort())
  await context.routeWebSocket('**/*', socket => {
    issues.push('Unexpected WebSocket')
    return socket.close()
  })
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', event => {
      throw new Error('Offline policy violation: ' + event.effectiveDirective)
    })
  })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', error => issues.push(error.message.slice(0,180)))
  const at = selector => page.locator(selector)
  const act = key => at('[data-rv="' + key + '"]').click()
  const grow = () => at('#wfQuick [data-flow=growth]').click()
  const download = async key => {
    const [item] = await Promise.all([page.waitForEvent('download'),act(key)])
    assert.equal(await item.failure(), null)
    return readFileSync(await item.path(), 'utf8')
  }

  await page.goto(file)
  await at('#wf-url').fill(target)
  await grow()
  assert.equal(await at('#rv-url').inputValue(),target)
  assert.equal(await at('[data-rv=sync], [data-inspect=sync]').count(),0)
  await at('#rv-changedAt').fill('2026-02-01')
  assert.match(await at('#rv-calendar').innerText(),/2026-03-02/)
  const track = key=>at('[data-track="'+key+'"]')
  await at('#rv-tracking summary').click()
  const saveTracking = async key=>{
    const [dl]=await Promise.all([page.waitForEvent('download'),track(key).click()])
    assert.equal(await dl.failure(),null)
    return readFileSync(await dl.path(),'utf8')
  }
  const template=await saveTracking('template')
  const upload=async text=>track('file').setInputFiles({
    name:'panel.json',mimeType:'application/json',buffer:Buffer.from(text)
  })
  await upload(template)
  await track('result').waitFor()
  const summary=await saveTracking('export')
  assert.equal(JSON.parse(summary).rounds.at(-1).conversion,0.05)
  assert.equal(JSON.parse(summary).rounds.at(-1).attributionGap,true)
  assert.doesNotMatch(summary,/desk[.]example|proof-1|compact desk/)
  await upload('{"unknown":true}')
  await track('error').waitFor()
  assert.equal(await saveTracking('export'),summary)
  await track('clear').click()
  assert.equal(await track('result').textContent(),'')
  await page.setViewportSize({width:320,height:740})
  for(const language of locales){
    await at('#uiLanguage').selectOption(language)
    if(!await track('demo').isVisible())await at('#rv-tracking summary').click()
    await track('demo').click()
    await track('result').waitFor()
    assert.match(await track('result').innerText(),/2026-01-25/)
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    assert.ok(overflow<=1,'Tracking overflow at 320px: '+language+' '+overflow)
  }
  await track('clear').click()
  await act('demo')
  assert.equal(await at('#uiLanguage option').count(), locales.length)
  for (const width of widths) {
    await page.setViewportSize({width,height:780})
    for (const locale of locales) {
      await at('#uiLanguage').selectOption(locale)
      assert.equal(await at('html').getAttribute('lang'), locale)
      assert.match(await at('.rvAdvice').innerText(), /3 \/ 3/)
      assert.equal(await at('.rvReport [data-state=compared]').count(), 3)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert.ok(overflow <= 1, locale + ' overflows by ' + overflow + 'px at ' + width + 'px')
    }
  }
  await at('#uiLanguage').selectOption('en')
  const report = JSON.parse(await download('json'))
  assert.equal(report.sample,true)
  assert.equal(report.usesModel,false)
  assert.equal(report.studied,3)
  assert.equal(report.followUp.reviewOn,'2026-03-02')
  const {orders,search,geo} = report.sections
  assert.equal(orders.groups[0].after.conversionRate,0.02)
  assert.equal(orders.groups[0].after.revenuePerOrder,55)
  assert.equal(search.groups[0].after.clicks,64)
  assert.equal(geo.groups[0].after.citedRate,0.5)
  const text = await download('text')
  assert.ok(text.includes(report.url) && text.includes(report.followUp.reviewOn))
  assert.ok(!text.includes(target))
  await at('[data-rv-section=geo] summary').click()
  const queue = JSON.parse(await download('queue'))
  assert.ok(queue.length > 0 && queue.every(row => row.question && !('answer' in row)))
  const input = await download('example-file')
  assert.equal(JSON.parse(input).sample,true)
  assert.ok(!input.includes(target))
  await act('personal')
  await at('#rv-files').setInputFiles({
    name:'example.json',mimeType:'application/json',buffer:Buffer.from(input)
  })
  await act('apply')
  assert.deepEqual(JSON.parse(await download('json')),report)
  await act('personal')
  assert.equal(await at('#rv-url').inputValue(),target)
  assert.equal(await at('#rv-changedAt').inputValue(),'2026-02-01')
  await page.reload()
  await grow()
  assert.equal(await at('#rv-url').inputValue(),'')
  assert.equal(await at('#rv-changedAt').inputValue(),'')
  await context.close()
  assert.deepEqual(issues,[])
}

const directory = mkdtempSync(join(tmpdir(),'xinghuo-portability-'))
const engines = [chromium,firefox,webkit]
let passed = 0
try {
  const file = pathToFileURL(buildOffline(join(directory,'offline.html'))).href
  for (const engine of engines) {
    let browser
    try {
      browser = await engine.launch({headless:true})
      await check(browser,file)
      console.log('PASS',engine.name(),browser.version(),locales.length,'languages at',widths.join('/'),'px, four exports, round trip, no external page requests')
      passed++
    } catch (error) {
      const missing = !browser && /executable doesn't exist/i.test(error.message)
      console.error(missing ? 'SKIP' : 'FAIL',engine.name(),missing ? 'Playwright binary unavailable' : error.message.slice(0,500))
      process.exitCode = 1
    } finally {
      await browser?.close()
    }
  }
  console.log('Offline growth review:',passed,'of',engines.length,'engines passed.')
} finally {
  rmSync(directory,{recursive:true,force:true})
}
