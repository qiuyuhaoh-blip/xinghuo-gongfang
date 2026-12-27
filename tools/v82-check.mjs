// Exercise the local UI with a synthetic provider. Never access a real account.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeApp} from '../server.mjs'
import {languages} from '../public/i18n.mjs'
import {pageExample} from '../public/desk/reconcile.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const sample=pageExample(),issues=[],calls=[]
const dir=mkdtempSync(join(tmpdir(),'xh-page-'))
const server=makeApp({dir,sourceEnv:{},sourceReader:async (source,query)=>{
  calls.push(source)
  assert.equal(source,'bing')
  return {source,scopeId:'a'.repeat(64),...query,rows:[{date:query.start,clicks:17,impressions:55}]}
}})
let browser
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port+'/'
  browser=await chromium.launch({channel:'chrome',headless:true})
  const p=await browser.newPage({locale:'en-US',viewport:{width:320,height:760},reducedMotion:'reduce'})
  p.setDefaultTimeout(5000)
  p.on('pageerror',err=>issues.push(err.name))
  await p.route('**/*',r=>{
    if(r.request().url().startsWith(url))return r.continue()
    issues.push('remote request')
    return r.abort()
  })
  await p.goto(url+'#workflow')
  const at=s=>p.locator(s)
  const run=k=>at('[data-join-action="'+k+'"]').click()
  const result=at('[data-join-result]')
  const open=async selector=>{
    const panel=at(selector)
    if(!(await panel.evaluate(el=>el.open)))await panel.locator('summary').first().click()
  }
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await at('#wf-url').waitFor()
  for(const lang of Object.keys(languages)){
    await at('#uiLanguage').selectOption(lang)
    await open('[data-join]')
    await run('demo')
    assert.deepEqual(await result.locator('.v8SourceMetrics b').allTextContents(),['9','12','4','3'])
    if(!lang.startsWith('zh'))assert.doesNotMatch(await result.innerText(),/搜索点击|查询表点击|会话数/)
    await fits()
    await run('clear')
  }
  await at('#uiLanguage').selectOption('en')
  await open('[data-join]')
  const set=(key,value)=>at('[data-join-file="'+key+'"]').setInputFiles({
    name:key+(key==='orders'?'.csv':'.json'),mimeType:'text/plain',buffer:Buffer.from(value)})
  for(const k of ['gsc','ga4','orders'])await set(k,sample[k].replace('"sample":true','"sample":false'))
  await at('[data-join-zone]').fill(sample.timeZone)
  await run('run')
  await result.locator('.v8SourceMetrics').waitFor()
  await set('orders',sample.orders.replaceAll('/desk','/other'))
  await run('run')
  await p.getByText('Check order dates',{exact:false}).waitFor()
  assert.equal(await result.locator('.v8SourceMetrics').count(),0)
  await open('[data-v8-sources]')
  const kind=at('[data-source-kind]')
  const action=k=>at('[data-source-action="'+k+'"]').click()
  for(const k of ['ga4','gsc','shopify','bing']){
    await kind.selectOption(k)
    await action('settings')
    const dialog=at('dialog.sourceConnect')
    await dialog.waitFor()
    if(k==='ga4'||k==='gsc'){
      if(k==='ga4')await dialog.locator('[data-property]').fill('12345678')
      await dialog.locator('[data-google=start]').click()
      await dialog.getByText(/google-desktop.json/).waitFor()
    }else{
      await dialog.locator('[data-account]').fill(k==='bing'?'https://desk.example/':'fixture'+'.myshopify.com')
      await dialog.locator('[data-temporary]').fill('temporary-test-token')
      await dialog.locator('[data-access=connect]').click()
      await dialog.locator('[data-access=disconnect]').waitFor()
      assert.ok(!await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes('temporary-test-token')))
    }
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    await dialog.locator('[data-end]').click()
    await dialog.waitFor({state:'detached'})
  }
  await open('[data-read-form]')
  for(const n of ['start','end'])await at('[data-read="'+n+'"]').fill('2026-01-02')
  await action('readCurrent')
  assert.equal(calls.length,0)
  await at('[data-read=consent]').check()
  await action('readCurrent')
  await at('.v8SourceMetrics').filter({hasText:'17'}).waitFor()
  assert.deepEqual(calls,['bing'])
  await fits()
  await p.goto(url+'#skills')
  await at('[data-do=filter][data-value=specialist]').click()
  await p.waitForFunction(()=>document.querySelectorAll('#skillList .skillcard').length===7)
  assert.deepEqual(issues,[])
  console.log('V8.2 browser passed: 9 languages, 320px, page matching, mismatch recovery, local settings, read consent and specialist filter.')
}finally{
  await browser?.close()
  server.close()
  rmSync(dir,{recursive:true,force:true})
}
