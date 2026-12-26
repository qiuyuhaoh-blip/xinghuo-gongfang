// Optional local browser test. Requires Playwright and Chrome. All materials
// come from the synthetic example, and no remote request may leave the tab.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeApp} from '../server.mjs'
import {languages} from '../public/i18n.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const example=JSON.parse(readFileSync(new URL('../examples/diagnostic.json',import.meta.url),'utf8'))
assert.equal(example.sample,true)
const dir=mkdtempSync(join(tmpdir(),'xinghuo-diagnostics-'))
const problems=[]
const server=makeApp({dir,model:async()=>{problems.push('unexpected model call');return ''}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const local='http://127.0.0.1:'+server.address().port+'/'
let browser
try{
  browser=await chromium.launch({channel:'chrome',headless:true})
  const context=await browser.newContext({locale:'en-GB',viewport:{width:1380,height:960},reducedMotion:'reduce',serviceWorkers:'block'})
  await context.route('**/*',route=>{
    if(route.request().url().startsWith(local))return route.continue()
    problems.push('outbound request')
    return route.abort()
  })
  const page=await context.newPage()
  page.setDefaultTimeout(7000)
  page.on('pageerror',error=>problems.push(error.message))
  page.on('console',msg=>{if(msg.type()==='error')problems.push(msg.text())})
  const at=s=>page.locator(s)
  const action=key=>at('[data-flow="'+key+'"]').first().click()
  const diag=(section,key)=>at('#diag-'+section+'-'+key)
  const file=data=>({name:'search.input.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  const lang=async code=>{
    await at('#uiLanguage').selectOption(code)
    assert.equal(await at('html').getAttribute('lang'),code)
  }
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  async function checkLayout(width,label){
    await page.setViewportSize({width,height:width<500?820:960})
    await settle()
    const layout=await page.evaluate(()=>({
      overflow:document.documentElement.scrollWidth-innerWidth,
      clipped:[...document.querySelectorAll('.wfDiagnostics button,.wfDiagnostics select,.wfDiagnostics summary,.wfTools button,#wfComparison button')]
        .filter(el=>el.offsetWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.textContent.trim())
    }))
    assert.ok(layout.overflow<=1,label+' at '+width+'px overflows by '+layout.overflow+'px')
    assert.deepEqual(layout.clipped,[],label+' at '+width+'px')
  }
  async function restore(input){
    await page.goto(local,{waitUntil:'networkidle'})
    await at('#wf-url').waitFor()
    assert.equal(await at('#wf-url').inputValue(),'')
    await at('#wfRestore').setInputFiles(file(input))
    await page.waitForFunction(url=>document.getElementById('wf-url').value===url,input.url)
  }
  async function download(key){
    const pending=page.waitForEvent('download')
    await action(key)
    const data=readFileSync(await (await pending).path(),'utf8')
    return key==='markdown'?data:JSON.parse(data)
  }
  async function fill(section,values){
    const panel=at('#diag-'+section)
    if(!await panel.evaluate(el=>el.open))await panel.locator('summary').first().click()
    for(const [key,value] of Object.entries(values))await diag(section,key).fill(String(value))
  }
  async function invalid(actionName='run'){
    const attempts=[]
    const capture=item=>attempts.push(item.suggestedFilename())
    page.on('download',capture)
    await action(actionName)
    await page.waitForFunction(()=>document.getElementById('wfError')?.textContent.trim())
    await settle()
    page.off('download',capture)
    assert.deepEqual(attempts,[])
    assert.equal(await at('.wfOutput').count(),0)
  }
  function verifyReport(report){
    const {queries,productFacts,journey}=report.facts
    assert.equal(report.sample,true)
    assert.equal(report.usesModel,false)
    assert.equal(queries.focus.query,'order reading lamp')
    assert.equal(queries.business.counts.excluded,1)
    assert.equal(queries.business.counts.inactive,1)
    assert.equal(productFacts.needsReview,true)
    assert.deepEqual(productFacts.reviewRows,[1])
    assert.equal(journey.diagnosis,'product_discovery')
    assert.equal(journey.counts.addToCartSessions,0)
  }

  // Start with a partial, explicitly fictional draft, then complete all
  // three panels manually. A blank count must remain unmeasured after export.
  const {business,productFacts,journey,...base}=example
  await restore(base)
  const item=productFacts.items[0]
  await fill('business',{
    excludeTerms:business.excludeTerms.join('\n'),buyTerms:business.buyTerms.join('\n'),
    priorScope:business.priorScope,recentScope:business.recentScope,recent:'invalid row'
  })
  await fill('productFacts',{name:item.name,source:item.source,options:item.options.join('\n'),optionTerms:'stand'})
  await diag('productFacts','complete').check()
  await at('#diag-productFacts details > summary').click()
  await diag('productFacts','width').fill('12.5')
  await diag('productFacts','unit').selectOption('cm')
  await fill('journey',{scope:journey.scope,sessions:journey.sessions,viewedProductSessions:journey.viewedProductSessions,
    addToCartSessions:0,bounces:journey.sessions+1})
  await diag('journey','landingType').selectOption('guide')
  await invalid()
  await lang('fr')
  assert.equal(await diag('business','recent').inputValue(),'invalid row')
  assert.equal(await diag('journey','landingType').inputValue(),'guide')
  assert.equal(await diag('productFacts','complete').isChecked(),true)
  for(const code of Object.keys(languages)){
    await lang(code)
    await checkLayout(320,'quick editors '+code)
    const labels=await at('.wfDiagnostics').allInnerTexts()
    assert.equal(labels.length,3)
    if(['en','fr','de','es','pt-BR','ko'].includes(code))assert.doesNotMatch(labels.join(' '),/\p{Script=Han}{2,}/u,code)
    assert.equal(await diag('business','recent').inputValue(),'invalid row')
    assert.equal(await diag('journey','checkoutSessions').inputValue(),'')
  }
  await checkLayout(1380,'quick editors')
  await fill('business',{recent:business.recent.map(row=>[row.query,row.impressions,row.priorImpressions].join('\t')).join('\n')})
  await invalid('saveInput')
  await fill('journey',{bounces:journey.bounces})
  await lang('en')
  const edited=await download('saveInput')
  assert.deepEqual(edited.business,business)
  assert.equal(edited.productFacts.items[0].optionsComplete,true)
  assert.deepEqual(edited.productFacts.items[0].measurements,[{dimension:'width',value:12.5,unit:'cm'}])
  assert.equal(edited.journey.addToCartSessions,0)
  assert.equal(Object.hasOwn(edited.journey,'checkoutSessions'),false)
  await action('run')
  const manual=await download('json')
  verifyReport(manual)
  assert.equal(manual.facts.journey.counts.checkoutSessions,null)
  assert.equal(manual.facts.journey.rates.checkoutSessions,null)
  assert.match(await at('.wfOutput .markdown').innerText(),/Unmeasured/)
  await action('edit')
  await diag('journey','group').check()
  await invalid()
  await fill('journey',{scope:journey.scope.replace('/guides/reading','/guides/')})
  await action('run')
  const grouped=await download('json')
  assert.equal(grouped.facts.journey.kind,'group')
  assert.equal(grouped.facts.journey.target,new URL('/guides/',example.url).href)
  assert.match(await at('.wfOutput .markdown').innerText(),/Path group totals/)
  await action('edit')
  await diag('journey','group').uncheck()
  await fill('journey',{scope:journey.scope})
  await action('advanced-journey')
  const raw=diag('journey','json')
  const valid=await raw.inputValue()
  assert.deepEqual(JSON.parse(valid),edited.journey)
  const duplicate=valid.replace('{','{"sessions": 999,')
  await raw.fill(duplicate)
  await invalid()
  await lang('de')
  assert.equal(await raw.inputValue(),duplicate)
  await raw.fill(valid)
  assert.deepEqual(await download('saveInput'),edited)

  await restore(edited)
  await lang('en')
  await action('run')
  assert.deepEqual((await download('json')).facts,manual.facts)

  // Exercise the shipped multi-item example and an earlier independent
  // session window. Check both the rendered comparison and its JSON contract.
  await restore(example)
  await lang('en')
  for(const key of ['business','productFacts','journey'])assert.deepEqual(JSON.parse(await diag(key,'json').inputValue()),example[key])
  assert.deepEqual(await download('saveInput'),example)
  await action('run')
  const report=await download('json')
  verifyReport(report)
  assert.equal(report.facts.journey.counts.checkoutSessions,0)
  assert.equal(await download('markdown'),report.markdown)
  assert.match(await at('.wfOutput .markdown').innerText(),/3 \/ 90 \(3\.33%\)/)
  const before=structuredClone(example)
  before.journey.scope=before.journey.scope.replace('2026-01-29..2026-02-25','2026-01-01..2026-01-28')
  before.journey.sessions=100
  before.journey.viewedProductSessions=6
  before.observations[0].date='2026-01-28'
  await at('#wfBaseline').setInputFiles(file(before))
  await at('[data-flow="exportDiff"]').waitFor()
  const diff=await download('exportDiff')
  assert.equal(diff.sample,true)
  assert.equal(diff.sections.journey.state,'compared')
  assert.deepEqual(diff.sections.journey.rows.find(r=>r.key==='viewedProductSessionsRate'),
    {key:'viewedProductSessionsRate',before:6/100,after:3/90})
  const comparison=await at('#wfComparison').innerText()
  assert.ok(comparison.includes(before.journey.scope)&&comparison.includes(example.journey.scope))
  assert.match(comparison,/3\.33%/)
  for(const code of Object.keys(languages)){
    await lang(code)
    assert.deepEqual(await download('saveInput'),example)
    const output=await at('.wfOutput').innerText()
    if(['en','fr','de','es','pt-BR','ko'].includes(code))assert.doesNotMatch(output.replaceAll('星火工坊',''),/\p{Script=Han}{2,}/u,code)
    for(const width of [1380,390,320])await checkLayout(width,code)
  }
  assert.deepEqual(problems,[])
  console.log('Diagnostics passed. Three editors, validation recovery, unknowns, round trips, comparison, 9 languages and desktop/mobile layouts verified.')
}finally{
  if(problems.length)console.log(problems.slice(0,10))
  if(browser)await browser.close()
  const closed=once(server,'close')
  server.close()
  server.closeAllConnections()
  await closed
  rmSync(dir,{recursive:true,force:true})
}
