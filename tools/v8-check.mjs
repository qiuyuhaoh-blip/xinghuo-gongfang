// Exercise the actual homepage with synthetic files in a fresh Chrome profile.
// No API writes, remote requests, real account settings or persistent app data.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeApp} from '../server.mjs'
import {languages} from '../public/i18n.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const dir=mkdtempSync(join(tmpdir(),'xinghuo-v8-'))
const issues=[]
const unexpected=async()=>{issues.push('unexpected provider call');throw Error('unexpected call')}
const server=makeApp({dir,model:unexpected,audit:unexpected,sync:unexpected,inspect:unexpected})
const target='https://desk.example/lamps/office'
const question='How do I choose a reading lamp?'
const content='# Reading lamp\n\nCompare the position of the shade and the light source.'
const raw={id:'resp_homepage',object:'response',status:'completed',created_at:1767376800,model:'gpt-5-mini',
  metadata:{discard:'not-for-this-draft'},output:[
    {type:'web_search_call',status:'completed',action:{sources:[{url:'https://ignored.example/search'}]}},
    {type:'message',role:'assistant',status:'completed',content:[{type:'output_text',
      text:'Use indirect light. <img src="https://invalid.example/never-load">',annotations:[
        {type:'url_citation',url:target+'?utm_source=demo#how'},
        {type:'url_citation',url:'https://other.example/'+('long-path-'.repeat(16))+'?variant=blue&gclid=123'}]}]}
  ]}
const asFile=(name,data)=>({name,mimeType:name.endsWith('.csv')?'text/csv':'application/json',
  buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))})
const current={source:'gsc',scopeId:'a'.repeat(64),timeZone:'America/Los_Angeles',calendar:['2026-02-01','2026-02-02'],start:'2026-02-01',end:'2026-02-02',
  rows:[{query:'evening reading choice',clicks:41,impressions:502,position:6.5}]}
const previous={...current,calendar:['2026-01-30','2026-01-31'],start:'2026-01-30',end:'2026-01-31',rows:[{...current.rows[0],clicks:17}]}
const draftKey='xinghuo.session.v8.search'
let browser
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const home='http://127.0.0.1:'+server.address().port
  browser=await chromium.launch({channel:'chrome',headless:true})
  const context=await browser.newContext({locale:'en-US',serviceWorkers:'block',reducedMotion:'reduce',
    viewport:{width:1366,height:830},acceptDownloads:true})
  await context.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin===home&&req.method()==='GET'&&!url.search)return route.continue()
    issues.push('unexpected network request')
    return route.abort()
  })
  await context.routeWebSocket('**/*',socket=>{issues.push('unexpected WebSocket');return socket.close()})
  const page=await context.newPage()
  page.setDefaultTimeout(6500)
  page.on('pageerror',error=>issues.push(error.message))
  const at=selector=>page.locator(selector)
  const source=name=>at('[data-source-action="'+name+'"]')
  const flow=name=>at('[data-flow="'+name+'"]')
  const geo=name=>at('[data-geo-action="'+name+'"]')
  const field=name=>at('#wf-'+name)
  const open=async selector=>{
    if(!await at(selector).evaluate(el=>el.open))await at(selector+' > summary').click()
  }
  async function geometry(stage){
    const size=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth])
    assert.ok(size[1]<=size[0]+1,stage+' overflows the viewport '+size.join(' / '))
  }
  const storage=()=>page.evaluate(key=>sessionStorage.getItem(key),draftKey)
  const persistent=()=>page.evaluate(()=>JSON.stringify(localStorage))
  const upload=async(slot,data)=>{
    await at('[data-source-file="'+slot+'"]').setInputFiles(asFile(typeof data==='string'?'source.csv':'source.json',data))
    await page.waitForFunction(()=>!document.querySelector('[data-v8-sources]').hasAttribute('aria-busy'))
  }
  async function queries(sample){
    const ready=page.waitForEvent('download')
    await source('queries').click()
    const item=await ready
    assert.equal(item.suggestedFilename(),(sample?'sample-':'')+'gsc-queries.csv')
    const rows=readFileSync(await item.path(),'utf8').trim().split('\n')
    assert.match(rows.shift(),/,sample$/)
    assert.ok(rows.length&&rows.every(row=>row.endsWith('"'+sample+'"')))
    assert.equal(rows.join('').includes(current.rows[0].query),!sample)
  }
  const geoFile=async obj=>{
    await at('[data-geo-file]').setInputFiles(asFile('answer.json',obj))
    await page.waitForFunction(()=>!document.querySelector('[data-geo-drop]').hasAttribute('aria-busy'))
  }

  await page.goto(home+'/')
  await field('url').waitFor()
  assert.equal(await at('body').getAttribute('data-view'),'workflow')
  assert.equal(await at('[data-autosave]').isChecked(),false)
  assert.equal(await storage(),null)
  await open('[data-v8-sources]')
  await upload('current',current)
  const metrics=at('.v8SourceMetrics')
  assert.match(await metrics.innerText(),/41/)
  await upload('prior',previous)
  assert.doesNotMatch(await metrics.innerText(),/Δ/)
  await at('[data-source-confirm]').check()
  assert.match(await metrics.innerText(),/Δ\s*\+24/)
  // Replacing the prior file invalidates the earlier scope confirmation.
  await upload('prior',{...previous,calendar:['2026-01-31','2026-02-01'],start:'2026-01-31',end:'2026-02-01'})
  assert.equal(await at('[data-source-confirm]').count(),0)
  assert.doesNotMatch(await metrics.innerText(),/Δ/)
  assert.ok(await at('.v8SourceResult .rvWarning').isVisible())
  await upload('prior',previous)
  assert.equal(await at('[data-source-confirm]').isChecked(),false)
  await at('[data-source-confirm]').check()
  await queries(false)
  await source('demo').click()
  assert.equal(await at('[data-source-file]').count(),0)
  assert.doesNotMatch(await metrics.innerText(),/502/)
  await queries(true)
  for(const kind of ['ga4','shopify','bing','gsc']){
    await at('[data-source-kind]').selectOption(kind)
    assert.match(await metrics.innerText(),/Δ/)
    assert.ok(await at('.v8SourceBody > .rvWarning').isVisible())
  }
  await source('live').click()
  assert.match(await metrics.innerText(),/502/)
  assert.ok(await at('[data-source-confirm]').isChecked())
  await upload('current',{...current,sample:true,rows:[{...current.rows[0],clicks:404}]})
  assert.doesNotMatch(await metrics.innerText(),/404/)
  assert.match(await at('.v8SourceBody [role=status]').innerText(),/sample|example/i)
  await source('remove').click()
  assert.doesNotMatch(await metrics.innerText(),/Δ/)
  for(const [kind,csv,expected] of [
    ['ga4','date,sessions,purchases,revenue,currency\n2026-02-01,311,2,17.50,USD','311'],
    ['shopify','date,orders,revenue,currency\n2026-02-01,12,197.25,USD','197.25'],
    ['bing','date,clicks,impressions\n2026-02-01,5,923','923']
  ]){
    await at('[data-source-kind]').selectOption(kind)
    assert.equal(await metrics.count(),0)
    await upload('current',csv)
    assert.ok((await metrics.innerText()).includes(expected),kind)
  }
  await at('[data-source-kind]').selectOption('gsc')
  assert.match(await metrics.innerText(),/502/)
  await geometry('desktop')

  await page.setViewportSize({width:320,height:740})
  await field('url').fill(target)
  await field('question').fill(question)
  await field('page').fill(content)
  await open('#wfObs')
  await geoFile(raw)
  const preview=at('[data-geo-preview]')
  assert.match(await preview.innerText(),/indirect light/)
  assert.equal(await preview.locator('img,a,script').count(),0)
  assert.doesNotMatch(await preview.innerText(),/ignored\.example|utm_source|gclid/)
  assert.match(await preview.innerText(),/variant=blue/)
  assert.equal(await at('#wfRows [data-row]').count(),0)
  await geometry('GEO preview')
  await geo('cancel').click()
  assert.equal(await at('#wfRows [data-row]').count(),0)
  await geoFile(raw)
  await geo('apply').click()
  await at('#wfRows [data-row]').waitFor()
  assert.equal(await field('page').inputValue(),content)
  const sources=await at('[data-ob=citations]').inputValue()
  assert.equal(sources.split('\n')[0],target)
  assert.match(sources,/variant=blue/)
  await geoFile(raw)
  assert.equal(await geo('apply').count(),0)
  await geoFile({...raw,input:'A different question?'})
  assert.equal(await geo('apply').count(),0)
  assert.equal(await at('#wfRows [data-row]').count(),1)
  assert.equal(await storage(),null)

  for(const lang of Object.keys(languages)){
    await at('#uiLanguage').selectOption(lang)
    assert.equal(await at('html').getAttribute('lang'),lang)
    await open('[data-v8-sources]')
    await open('#wfObs')
    assert.match(await metrics.innerText(),/502/)
    assert.equal(await field('question').inputValue(),question)
    assert.equal(await at('[data-ob=citations]').inputValue(),sources)
    if(['en','fr','ko','de','es','pt-BR'].includes(lang)){
      const labels=await at('.v8Draft,.geoDrop,.v8Sources').allInnerTexts()
      assert.doesNotMatch(labels.join(' '),/\p{Script=Han}/u,lang)
    }
    await geometry(lang)
  }
  await at('#uiLanguage').selectOption('en')
  await at('[data-autosave]').check()
  await at('[data-recover]').waitFor()
  const saved=JSON.parse(JSON.parse(await storage()).raw)
  assert.equal(saved.observations.length,1)
  assert.equal(saved.page,content)
  assert.doesNotMatch(JSON.stringify(saved),/not-for-this-draft|evening reading choice|ignored\.example/)
  assert.doesNotMatch(await persistent(),/desk\.example|indirect light|evening reading choice/)
  const other=await context.newPage()
  other.on('pageerror',error=>issues.push(error.message))
  await other.goto(home+'/')
  await other.locator('#wf-url').waitFor()
  assert.equal(await other.evaluate(key=>sessionStorage.getItem(key),draftKey),null)
  assert.equal(await other.locator('[data-recover]').isVisible(),false)
  assert.equal(await other.locator('.v8SourceMetrics').count(),0)
  await other.close()
  await flow('example').click()
  await at('#wfResult').waitFor()
  assert.equal(await at('[data-v8-sources],[data-autosave],[data-geo-drop]').count(),0)
  await flow('example').click()
  assert.equal(await field('question').inputValue(),question)
  await open('[data-v8-sources]')
  await source('clear').click()
  for(const kind of ['ga4','shopify','bing','gsc']){
    await at('[data-source-kind]').selectOption(kind)
    assert.equal(await metrics.count(),0)
  }
  await upload('current',current)
  await field('page').fill(content+' Follow-up.')
  await page.waitForFunction(key=>sessionStorage.getItem(key)?.includes('Follow-up.'),draftKey)
  await page.reload()
  await at('[data-recover]').waitFor()
  assert.equal(await at('[data-autosave]').isChecked(),false)
  assert.equal(await field('url').inputValue(),'')
  assert.equal(await field('page').inputValue(),'')
  assert.equal(await at('#wfRows [data-row]').count(),0)
  await open('[data-v8-sources]')
  assert.equal(await metrics.count(),0)
  await field('question').fill('A pending draft')
  let confirmations=0
  page.once('dialog',dialog=>{confirmations++;return dialog.dismiss()})
  await at('[data-recover]').click()
  assert.equal(confirmations,1)
  assert.equal(await field('question').inputValue(),'A pending draft')
  assert.equal(await at('[data-autosave]').isChecked(),false)
  page.once('dialog',dialog=>{confirmations++;return dialog.accept()})
  await at('[data-recover]').click()
  assert.equal(confirmations,2)
  assert.equal(await field('url').inputValue(),target)
  assert.equal(await field('page').inputValue(),content+' Follow-up.')
  assert.equal(await at('[data-ob=citations]').inputValue(),sources)
  await at('[data-forget]').click()
  assert.equal(await at('[data-autosave]').isChecked(),false)
  assert.equal(await storage(),null)
  await at('[data-autosave]').check()
  await at('[data-recover]').waitFor()
  await at('[data-autosave]').uncheck()
  assert.equal(await storage(),null)
  await page.reload()
  await field('url').waitFor()
  assert.equal(await at('[data-recover]').isVisible(),false)
  assert.equal(await field('question').inputValue(),'')
  await geometry('cleared')
  await context.close()
  assert.deepEqual(issues,[])
  console.log('V8 homepage passed. Four sources, explicit comparisons, demo isolation, GEO review, tab-only drafts, nine languages at 320 px and no outbound traffic.')
}finally{
  await browser?.close()
  server.close()
  server.closeAllConnections()
  rmSync(dir,{force:true,recursive:true})
}
