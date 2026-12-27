// All data here is synthetic. No real search, account or model access.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {makeApp} from '../server.mjs'
import {demoReview} from '../public/review/index.mjs'
import {languages} from '../public/i18n.mjs'
import {offlineHTML} from './build-offline.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const dir=mkdtempSync(join(tmpdir(),'review-'))
const file=join(dir,'offline.html')
const sample=demoReview()
const url='https://store.example/books',changedAt=sample.changedAt
const failures=[],queries=[]
let partial=false,cancel=false,stopped=false
async function sync(query,{signal}){
  queries.push(query)
  if(cancel)await new Promise((_,reject)=>signal.addEventListener('abort',()=>{
    stopped=true
    reject(Error('aborted'))
  }))
  const rows=sample.search.map(row=>({...row,url}))
  return {source:'gsc',windows:rows.map(({start,end},i)=>({start,end,coveredDays:partial&&i?23:28,
    state:partial&&i?'unmeasured':'observed'})),rows:partial?rows.slice(0,1):rows}
}
const server=makeApp({dir,sync,model:async()=>{failures.push('unexpected model call')}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const local='http://127.0.0.1:'+server.address().port+'/'
const csv=(name,data)=>({name,mimeType:'text/csv',buffer:Buffer.from(data)})
const search='start,end,url,market,device,clicks,impressions,position\n'+
  '2026-01-04,2026-01-31,'+url+',USA,all,0,100,0\n'+
  '2026-02-02,2026-03-01,'+url+',USA,all,10,120,2.2'
let browser
try{
  writeFileSync(file,offlineHTML())
  browser=await chromium.launch({channel:'chrome',headless:true})
  for(const offline of [true,false]){
    const context=await browser.newContext({locale:'en-US',viewport:{width:1366,height:840},serviceWorkers:'block',reducedMotion:'reduce'})
    await context.route('**/*',route=>{
      const u=route.request().url()
      if(offline?u===pathToFileURL(file).href:u.startsWith(local))return route.continue()
      failures.push('unexpected network request')
      return route.abort()
    })
    const page=await context.newPage()
    page.setDefaultTimeout(5500)
    page.on('pageerror',error=>failures.push(error.message))
    const el=s=>page.locator(s)
    const act=k=>el('[data-rv="'+k+'"]').click()
    const upload=files=>el('#rv-files').setInputFiles(files)
    const language=code=>el('#uiLanguage').selectOption(code)
    const shot=async name=>{
      if(process.env.REVIEW_SHOTS&&offline){
        await page.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0)})
        await page.screenshot({path:join(process.env.REVIEW_SHOTS,name+'.png'),fullPage:true})
      }
    }
    const checkSize=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await page.goto(offline?pathToFileURL(file).href:local+'#workflow')
    await el('#wf-url').fill(url)
    await el('#wfQuick [data-flow=growth]').click()
    assert.equal(await el('#rv-url').inputValue(),url)
    await el('#rv-changedAt').fill(changedAt)
    await shot('form')
    await act('demo')
    await shot('demo')
    await page.setViewportSize({width:320,height:780})
    for(const code of Object.keys(languages)){
      await language(code)
      const text=await el('.rv').innerText()
      assert.match(text,/3 \/ 3/)
      assert.match(text,/2\.25/)
      if(!/^(zh|ja)/.test(code))assert.doesNotMatch(text,/\p{Script=Han}/u)
      await checkSize()
    }
    await page.setViewportSize({width:1366,height:900})
    await language('zh-CN')
    await shot('demo-zh')
    await language('en')
    await el('[data-rv-section=geo] summary').click()
    const task=page.waitForEvent('download')
    await act('queue')
    const tasks=JSON.parse(readFileSync(await (await task).path()))
    assert.equal(tasks[0].question,sample.question)
    assert.ok(!JSON.stringify(tasks).includes(sample.geo[0].answer))
    await act('personal')
    assert.equal(await el('#rv-url').inputValue(),url)
    const days=Array.from({length:57},(_,i)=>new Date(Date.parse(changedAt)+(i-28)*86400000).toISOString().slice(0,10))
    await upload([
      csv('Chart.csv',['Date,Clicks,Impressions,CTR,Position',...days.map(d=>d+',1,10,10%,3')].join('\n')),
      csv('Pages.csv','Top pages,Clicks,Impressions,CTR,Position\n'+url+',57,570,10%,3'),
      csv('Filters.csv','Filter,Value\nSearch type,Web\nPage,'+url+'\nDate,Last 3 months')
    ])
    await el('[data-rv=apply]').waitFor()
    assert.match(await el('[data-rv-section=search]').innerText(),/28 → 28/)
    await act('cancel')
    await upload([csv('s.csv',search)])
    await act('cancel')
    assert.equal(await el('[data-rv=remove-search]').count(),0)
    await upload(csv('s.csv',search))
    await act('apply')
    await act('undo')
    assert.equal(await el('[data-rv=remove-search]').count(),0)
    await upload(csv('s.csv',search))
    await act('apply')
    await act('edit')
    await upload([csv('s.csv',search),csv('bad.csv',search.replace('market','customer'))])
    await el('#rv-error').waitFor()
    await act('run')
    assert.match(await el('[data-rv-section=search]').innerText(),/0 → 10/)
    const report=page.waitForEvent('download')
    await act('json')
    const result=JSON.parse(readFileSync(await (await report).path()))
    assert.equal(result.studied,1)
    assert.equal(result.url,url)
    await act('edit')
    await upload(csv('demo.json',JSON.stringify({sample:true,url:sample.url,changedAt,orders:sample.orders})))
    await act('apply')
    assert.match(await el('.rvAdvice').innerText(),/1 \/ 3/)
    await act('personal')
    assert.equal(await el('#rv-url').inputValue(),url)
    if(offline)assert.equal(await el('[data-rv=sync]').count(),0)
    else{
      await el('.rvProvider:has([data-rv=sync]) summary').click()
      await el('#rv-market').fill('USA')
      cancel=true
      const request=page.waitForRequest('**/api/sync')
      await act('sync')
      await request
      await act('abort')
      await el('#rv-note').waitFor()
      cancel=false
      partial=true
      await el('.rvProvider:has([data-rv=sync]) summary').click()
      await act('sync')
      await el('#rv-error').waitFor()
      assert.equal(stopped,true)
      assert.match(await el('#rv-error').innerText(),/23\/28/)
      partial=false
      await act('sync')
      await act('apply')
      assert.deepEqual(queries.at(-1),{url,changedAt,days:28,device:'all',market:'USA'})
      assert.match(await el('[data-rv-section=search]').innerText(),/42 → 64/)
    }
    await act('back')
    assert.equal(await el('#wf-url').inputValue(),url)
    await context.close()
  }
  assert.deepEqual(failures,[])
  console.log('Growth review passed in Chrome, server and offline, 9 languages, 320px, imports, undo, export and sync guards')
}finally{
  await browser?.close()
  server.closeAllConnections()
  server.close()
  rmSync(dir,{recursive:true,force:true})
}
