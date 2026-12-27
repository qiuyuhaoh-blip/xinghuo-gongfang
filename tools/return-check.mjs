// Test a merchant returning to a saved URL with actual browser reloads.
// All data here is synthetic. The injected connector sees no imported data.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {makeApp} from '../server.mjs'
import {languages} from '../public/i18n.mjs'
import {offlineHTML} from './build-offline.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const dir=mkdtempSync(join(tmpdir(),'merchant-'))
const destination=join(dir,'offline.html')
const url='https://store.example/lamps',cutoff='2026-02-01'
const errors=[],requests=[]
const server=makeApp({dir,model:async()=>{errors.push('model')},inspect:async input=>{
  requests.push(input)
  return {source:'inspection',url:input.url,verdict:'NEUTRAL',indexingState:'BLOCKED_BY_META_TAG'}
}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port+'/'
const daily=['date,url,channel,device,market,attribution,sessions,orders,revenue,currency',
  ...Array.from({length:57},(_,i)=>new Date(Date.parse(cutoff)+(i-28)*86400000).toISOString().slice(0,10)+
    ','+url+',organic,mobile,GB,last_click,100,'+(i<28?'3,150':'4,120')+',GBP')]
const file=(name,body)=>({name,mimeType:'text/csv',buffer:Buffer.from(body)})
let browser
try{
  writeFileSync(destination,offlineHTML())
  browser=await chromium.launch({channel:'chrome',headless:true})
  for(const offline of [false,true]){
    const context=await browser.newContext({locale:'en-US',viewport:{width:1350,height:900},serviceWorkers:'block',reducedMotion:'reduce'})
    const address=offline?pathToFileURL(destination).href:origin
    await context.route('**/*',route=>{
      if(route.request().url().startsWith(address))return route.continue()
      errors.push('external request')
      return route.abort()
    })
    const page=await context.newPage()
    page.setDefaultTimeout(6000)
    page.on('pageerror',error=>errors.push(error.message))
    const el=s=>page.locator(s)
    const btn=(name,key)=>el('[data-'+name+'="'+key+'"]')
    const act=k=>btn('rv',k).click()
    const plan=k=>btn('plan',k).click()
    const capture=k=>btn('capture-field',k)
    const language=lang=>el('#uiLanguage').selectOption(lang)
    const growth=()=>el('#wfQuick [data-flow=growth]').click()
    const saved=()=>page.evaluate(()=>localStorage.getItem('xinghuo.checkpoints.v1'))
    const download=async fn=>{
      const event=page.waitForEvent('download')
      await fn()
      return JSON.parse(readFileSync(await (await event).path()))
    }
    await page.goto(address+(offline?'':'#workflow'))
    await growth()
    await el('#rv-url').fill(url)
    await el('#rv-changedAt').fill(cutoff)
    assert.match(await el('#rv-calendar').innerText(),/2026-03-02/)
    await el('#rv-inspect summary').click()
    const inspection=btn('inspect','result')
    await btn('inspect','status').selectOption('indexed')
    await btn('inspect','file').setInputFiles(file('Table.csv','URL,Last crawled\n'+url+',2026-02-11'))
    await inspection.locator('strong').waitFor()
    assert.match(await inspection.innerText(),/2026-02-11/)
    if(!offline){
      await btn('inspect','sync').click()
      await inspection.filter({hasText:'noindex'}).waitFor()
      assert.deepEqual(requests,[{url}])
    }else assert.equal(await btn('inspect','sync').count(),0)
    await el('#rv-url').fill(url+'-two')
    assert.equal(await inspection.textContent(),'')
    await el('#rv-url').fill(url)
    await el('#rv-files').setInputFiles(file('daily-orders.csv',daily.join('\n')))
    await act('apply')
    const result=await download(()=>act('json'))
    assert.equal(result.sections.orders.groups[0].after.orders,112)
    assert.equal(result.sections.orders.groups[0].after.revenue,3360)
    assert.equal(await saved(),null)
    await plan('save')
    const stored=await saved()
    assert.ok(stored.includes(url))
    assert.doesNotMatch(stored,/3360|4200|last_click|organic|GBP/)
    await page.reload()
    await growth()
    await el('.rvSaved summary').click()
    await plan('toggle-0')
    assert.equal(JSON.parse(await saved())[0].done,true)
    await plan('toggle-0')
    await plan('load-0')
    assert.equal(await el('#rv-url').inputValue(),url)
    assert.equal(await el('#rv-changedAt').inputValue(),cutoff)
    assert.equal(await btn('rv','remove-orders').count(),0)
    await page.setViewportSize({width:320,height:780})
    for(const lang of Object.keys(languages)){
      await language(lang)
      await el('.rvSaved summary').click()
      await el('#rv-inspect summary').click()
      await btn('capture','open').click()
      if(!/^(zh|ja)/.test(lang))assert.doesNotMatch(await el('.rv').innerText(),/\p{Script=Han}/u)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lang)
    }
    await language('en')
    await page.setViewportSize({width:1350,height:1024})
    await el('#rv-question').evaluate(input=>{input.closest('details').open=true})
    await el('#rv-question').fill('Can I adjust the light?')
    await btn('capture','open').click()
    for(const [k,v] of Object.entries({engine:'Reader',region:'GB',mode:'Search'}))await capture(k).fill(v)
    for(const [date,mode] of [['2026-01-30','none'],['2026-02-04','urls']]){
      await capture('date').fill(date)
      await capture('answer').fill('Fixture answer '+date)
      await capture('panel').selectOption(mode)
      if(mode==='urls')await capture('citations').fill(url)
      await btn('capture','add').click()
    }
    assert.equal(await el('[data-capture-count]').innerText(),'2')
    assert.equal(await el('#rv-url').getAttribute('readonly'),'')
    assert.equal(await btn('capture','download').isDisabled(),true)
    await capture('confirm').check()
    const working=await download(()=>btn('capture','download').click())
    assert.equal(working.geo.length,2)
    await act('run')
    const geo=await download(()=>act('json'))
    assert.equal(geo.sections.geo.groups[0].after.cited,1)
    assert.doesNotMatch(JSON.stringify(geo),/Fixture answer/)
    assert.equal(await saved(),stored)
    await plan('remove-0')
    assert.equal(await saved(),null)
    await context.close()
  }
  assert.deepEqual(errors,[])
  console.log('Return visit passed. Calendar, reload, storage, inspection, daily orders, GEO records, 320px and nine languages.')
}finally{
  await browser?.close()
  server.closeAllConnections()
  server.close()
  rmSync(dir,{recursive:true,force:true})
}
