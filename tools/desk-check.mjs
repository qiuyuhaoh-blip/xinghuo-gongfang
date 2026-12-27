// Launch a real, isolated browser. All public-page reads below are fakes.
// No live network or model account is needed to run this acceptance test.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeApp} from '../server.mjs'
import {languages} from '../public/i18n.mjs'
import {AuditError} from '../site/audit.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const dir=mkdtempSync(join(tmpdir(),'desk-audit-'))
const target='https://desk.example/guides/lighting'
const attempts=[],problems=[]
let fail=false,pause=false,stopped=false
const markup='<html><head><title>Reading guide</title></head><body><main><h1>Desk lighting</h1>'+
  '<p>Check the reading angle before choosing your lamp.</p><a href="/collections/lamps">Lamps</a>'+
  '<script>window.untrusted=true</script><img src="https://elsewhere.example/ad"></main></body></html>'
async function audit(input,{signal}){
  attempts.push(input)
  if(fail)throw new AuditError('robots')
  if(pause)await new Promise((_,reject)=>signal.addEventListener('abort',()=>{
    stopped=true
    reject(new AuditError('aborted'))
  }))
  const pages=[{url:input.url,page:markup},{url:'https://desk.example/collections/lamps',
    page:markup.replace('Reading guide','Lighting catalog'),headerNoindex:true}]
  return {...input,pages,errors:[{code:'rate_limited',status:429}],stop:'rate_limited',
    coverage:{attempted:3,skipped:0,discovered:3,bytes:655}}
}
const server=makeApp({dir,audit,model:async()=>{problems.push('model invoked')}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const local='http://127.0.0.1:'+server.address().port+'/'
let browser
try{
  browser=await chromium.launch({channel:'chrome',headless:true})
  const context=await browser.newContext({locale:'en-US',viewport:{width:1366,height:810},
    serviceWorkers:'block',reducedMotion:'reduce'})
  await context.route('**/*',route=>{
    if(route.request().url().startsWith(local))return route.continue()
    problems.push('unexpected network request')
    return route.abort()
  })
  const page=await context.newPage()
  page.setDefaultTimeout(7500)
  page.on('pageerror',error=>problems.push(error.message))
  const at=s=>page.locator(s)
  const button=name=>at('[data-flow="'+name+'"]')
  const click=name=>button(name).click()
  const capture=async name=>{
    if(process.env.DESK_SHOTS)await page.screenshot({path:join(process.env.DESK_SHOTS,name+'.png')})
  }
  const geometry=async()=>{
    const {width,scroll}=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}))
    assert.ok(scroll<=width+1,'overflow '+scroll+' / '+width)
  }
  await page.goto(local+'#workflow')
  await at('#wf-url').waitFor()
  await capture('start')
  assert.ok((await button('audit').boundingBox()).y<675)
  await at('#wf-url').fill(target.slice(8))
  const file={name:'table.csv',mimeType:'text/csv',
    buffer:Buffer.from('Top queries,Clicks,Impressions,Position,Page,Start,End,Country,Device\n'+
      'reading angle,1,399,5,'+target+',2026-01-01,2026-01-28,UK,mobile')}
  await at('#wfImporter summary').click()
  await at('[data-import-file]').setInputFiles(file)
  await at('[data-import-action="preview"]').waitFor()
  for(const [key,value] of Object.entries({start:'2026-01-01',end:'2026-01-28',market:'UK',device:'mobile'})){
    const field=at('[data-import-field="'+key+'"]')
    if(await field.count())await field.fill(value)
  }
  await at('[data-import-action="preview"]').click()
  assert.match(await at('[data-import-summary]').innerText(),/399/)
  assert.equal(await at('#wf-gsc').inputValue(),'')
  await at('[data-import-action="apply"]').click()
  assert.match(await at('#wf-gsc').inputValue(),/399/)
  assert.equal(attempts.length,0)
  pause=true
  await click('audit')
  await click('cancelAudit')
  await page.waitForFunction(()=>!!document.querySelector('#wfError')?.textContent)
  for(let i=0;i<50&&!stopped;i++)await new Promise(r=>setTimeout(r,20))
  assert.ok(stopped)
  pause=false
  fail=true
  await click('audit')
  await page.waitForFunction(()=>document.querySelector('#wfError')?.textContent.includes('site'))
  assert.match(await at('#wf-gsc').inputValue(),/399/)
  fail=false
  await click('audit')
  await at('#deskPage').waitFor()
  assert.match(await at('.deskCoverage').innerText(),/429/)
  assert.equal(await page.evaluate(()=>window.untrusted),undefined)
  assert.deepEqual(attempts,[1,2,3].map(()=>({url:target,limit:4})))
  assert.equal(await at('.deskTask').first().getAttribute('data-priority'),'P0')
  const top=await at('.deskStep').first().boundingBox()
  assert.ok(top.y>0&&top.y+top.height<810)
  await capture('actions')
  const wait=page.waitForEvent('download')
  await click('siteExport')
  const summary=JSON.parse(readFileSync(await (await wait).path()))
  assert.ok(summary.partial)
  assert.equal(summary.pages[0].facts.queries.focus.impressions,399)
  assert.ok(!summary.pages[1].facts.queries)
  assert.doesNotMatch(JSON.stringify(summary),/window.untrusted|<html>/)
  await click('inspectPage-1')
  assert.equal(await at('#deskPage').inputValue(),'1')
  assert.equal(await at('[data-flow^="copyDraft-"]').count(),0)
  await at('#deskPage').selectOption('0')
  await click('saveBase')
  await button('forgetBase').waitFor()
  const stored=await page.evaluate(()=>localStorage.getItem('xinghuo.review.v1'))
  assert.ok(stored&&!/window.untrusted|Desk lighting|<html>/.test(stored))
  await page.reload()
  await at('.deskShelf summary').click()
  await click('loadBase-0')
  assert.equal(await at('#wf-url').inputValue(),target)
  assert.equal(await at('#wf-page').inputValue(),'')
  assert.equal(attempts.length,3)
  await click('audit')
  await button('goCompare').waitFor()
  assert.ok(await at('#wfComparison table').count())
  // Reordering another tab's shelf must not change what Delete refers to.
  await page.evaluate(()=>{
    const key='xinghuo.review.v1',list=JSON.parse(localStorage.getItem(key))
    const next={...list[0],queries:null,url:'https://desk.example/other',key:'search|https://desk.example/other'}
    localStorage.setItem(key,JSON.stringify([next,...list]))
  })
  await click('forgetBase')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('xinghuo.review.v1')).map(row=>row.url)),['https://desk.example/other'])
  await page.setViewportSize({width:320,height:730})
  for(const lang of Object.keys(languages)){
    await at('#uiLanguage').selectOption(lang)
    await geometry()
    assert.match(await at('.deskCoverage').innerText(),/429/)
    if(['en','ko','es','de','pt-BR','fr'].includes(lang))
      assert.doesNotMatch(await at('.deskPlan').innerText(),/\p{Script=Han}/u)
  }
  await click('edit')
  await geometry()
  await at('.deskShelf summary').click()
  await page.evaluate(()=>{
    const key='xinghuo.review.v1',list=JSON.parse(localStorage.getItem(key))
    const next={...list[0],queries:null,url:'https://desk.example/second',key:'search|https://desk.example/second'}
    localStorage.setItem(key,JSON.stringify([next,...list]))
  })
  await click('deleteBase-0')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('xinghuo.review.v1')).map(row=>row.url)),['https://desk.example/second'])
  await click('deleteBase-0')
  assert.equal(await page.evaluate(()=>localStorage.getItem('xinghuo.review.v1')),null)
  await at('#wf-url').fill('https://desk.example/new')
  let confirmations=0
  page.once('dialog',async dialog=>{confirmations++;await dialog.dismiss()})
  await click('audit')
  assert.equal(confirmations,1)
  assert.equal(attempts.length,4)
  assert.match(await at('#wf-page').inputValue(),/Desk lighting/)
  assert.deepEqual(problems,[])
  console.log('Browser desk passed. First recommended action at y='+Math.round(top.y)+' px. No outbound browser requests.')
}finally{
  await browser?.close()
  server.close()
  server.closeAllConnections()
  rmSync(dir,{force:true,recursive:true})
}
