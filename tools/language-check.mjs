// Optional Chrome smoke test. Isolate the server and intercept every non-local request.
import {makeApp} from '../server.mjs'
import {languages} from '../public/i18n.mjs'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const dir=mkdtempSync(join(tmpdir(),'xinghuo-ui-'))
const problems=[]
const server=makeApp({dir,model:async()=>{problems.push('unexpected model call');return ''}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({locale:'en-GB',viewport:{width:1400,height:1020},reducedMotion:'reduce'})
page.setDefaultTimeout(6500)
page.on('pageerror',e=>problems.push(e.message))
page.on('console',m=>{if(m.type()==='error')problems.push(m.text())})
await page.route('**/*',r=>{
  if(!r.request().url().startsWith(url)){
    problems.push('outbound request')
    return r.abort()
  }
  return r.continue()
})
const at=s=>page.locator(s)
const act=key=>at('[data-flow="'+key+'"]').first().click()
const field=key=>at('[data-field="'+key+'"]')
const lang=code=>at('#uiLanguage').selectOption(code)
const shot=async name=>process.env.XH_SCREENSHOTS&&page.screenshot({path:join(process.env.XH_SCREENSHOTS,name+'.png')})
const check=async(label,width)=>{
  await page.setViewportSize({width,height:width<500?844:1020})
  // The table sizes a decorative canvas with ResizeObserver.
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  const result=await page.evaluate(()=>({
    excess:document.documentElement.scrollWidth-innerWidth,
    clipped:[...document.querySelectorAll('#nav a,.wfTabs button,.wfTools button')].some(e=>e.scrollWidth>e.clientWidth+2)
  }))
  if(result.excess>1||result.clipped)problems.push([label,width,result])
}
const file=(input,name='search.input.json')=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(input))})
const download=async key=>{
  const pending=page.waitForEvent('download')
  await act(key)
  const item=await pending
  return JSON.parse(readFileSync(await item.path(),'utf8'))
}
try{
  await page.goto(url,{waitUntil:'networkidle'})
  await field('url').waitFor()
  assert.equal(await at('html').getAttribute('lang'),'en')
  assert.equal(await at('#uiLanguage option').count(),9)
  const note='目标网址 · original <script>ignored</script> {0}'
  await field('question').fill(note)
  await field('url').fill('https://example.org/desk')
  await field('page').fill('<main><h1>Desk</h1><p>Keep the desk level.</p></main>')
  await act('example')
  await act('trial')
  for(const code of Object.keys(languages)){
    await lang(code)
    assert.equal(await at('html').getAttribute('lang'),code)
    assert.equal(await at('#wfComparison table').count(),4)
    assert.match(await at('#wfComparison .wfNext').innerText(),/3 \/ 100 .+ → 3 \/ 150/)
    assert.equal(await at('.wfStats b').last().textContent(),'1 / 2')
    if(['en','fr','de','es','pt-BR','ko'].includes(code)){
      const text=await at('#app').innerText()
      const chinese=text.replaceAll('星火工坊','').match(/[\p{Script=Han}]{2,}/gu)
      if(chinese)problems.push([code,'untranslated',chinese.slice(0,4)])
    }
    for(const width of [1400,1100,820,390,320])await check(code,width)
  }
  await check('desktop',1400)
  await lang('en')
  const trial=await download('exportDiff')
  assert.equal(trial.sample,true)
  assert.equal(trial.sections.outcomes.followUp.action,'inspect_path')
  assert.equal(trial.sections.outcomes.followUp.convertingDelta,0)
  assert.equal(trial.sections.queries.rows[1].after,3)
  await at('#wfComparison').evaluate(el=>el.scrollIntoView({block:'start'}))
  await shot('compare-en')
  await lang('zh-CN')
  await at('#wfComparison').evaluate(el=>el.scrollIntoView({block:'start'}))
  await shot('compare')
  await act('dismiss')
  await lang('en')
  await page.evaluate(()=>scrollTo(0,0))
  await at('#uiLanguage').blur()
  await page.mouse.move(5,5)
  await shot('report-en')
  // Verify the copy action without reading or writing the host clipboard.
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copiedText=text}}}))
  await act('copyDraft-0')
  const report=await download('json')
  assert.equal(await page.evaluate(()=>window.copiedText),report.facts.page.changes[0].after)
  assert.match(report.markdown,/Sample data/i)
  assert.equal(report.facts.page.issues.length,4)
  await act('example')
  assert.equal(await field('question').inputValue(),note)
  await at('[data-do=settings]').click()
  await at('#prefBrand').fill('Task title {0}')
  await at('#settingsLanguage').selectOption('fr')
  assert.equal(await at('#prefBrand').inputValue(),'Task title {0}')
  await at('#drawer [data-do=close]').click()
  assert.equal(await field('question').inputValue(),note)
  await lang('de')
  await act('run')
  assert.equal((await download('json')).focus.question,note)
  await act('edit')
  const materials=await download('saveInput')
  assert.equal(materials.question,note)
  await page.reload()
  await field('url').waitFor()
  assert.equal(await at('html').getAttribute('lang'),'de')
  assert.equal(await field('url').inputValue(),'')
  await at('#wfRestore').setInputFiles(file(materials))
  await page.waitForFunction(n=>document.querySelector('#wf-question').value===n,note)
  await act('run')
  const before={...materials,page:'<main><h1>Desk</h1><p>Check the feet on your desk.</p><img src="old.jpg"></main>'}
  await at('#wfBaseline').setInputFiles(file(before))
  await at('#wfComparison table').first().waitFor()
  const result=await download('exportDiff')
  assert.equal(result.sample,false)
  assert.equal(result.sections.page.rows.find(r=>r.key==='missingAlt').before,1)
  assert.equal((await download('saveInput')).question,note)
  await lang('ko')
  assert.equal((await download('saveInput')).question,note)
  page.once('dialog',d=>d.dismiss())
  await at('#wfRestore').setInputFiles(file({...materials,question:'No'}))
  await page.waitForFunction(()=>!!document.querySelector('#wfResult'))
  assert.equal((await download('saveInput')).question,note)
  page.once('dialog',d=>d.accept())
  await act('reset')
  await field('url').waitFor()
  assert.equal(await field('url').inputValue(),'')
  await lang('en')
  await page.evaluate(()=>scrollTo(0,0))
  await at('#uiLanguage').blur()
  await shot('workflow-en')
  for(const [tab,element] of [['camp','#world'],['skills','.skillcard'],['jobs','#jobList'],['library','#sourceList'],['table','#wish']]){
    if(await at('#nav .v8Menu').count())await at('#nav .v8Menu summary').click()
    await at('#nav a[href="#'+tab+'"]').click()
    await at(element).first().waitFor()
    if(tab==='table')await at('#wish').fill(note)
    for(const code of Object.keys(languages)){
      await lang(code)
      await at(element).first().waitFor()
      for(const width of [1280,375])await check(tab+' '+code,width)
      if(tab==='table')assert.equal(await at('#wish').inputValue(),note)
      if(tab==='skills')assert.equal(await at(element).count(),127)
      if(code==='en'){
        const text=(await at('#app').innerText()).replaceAll(note,'').replaceAll('星火工坊','')
        const missing=text.match(/[\p{Script=Han}]{2,}/gu)
        if(missing)problems.push([tab,'untranslated',missing.slice(0,5)])
      }
    }
  }
  assert.deepEqual(problems,[])
  console.log('9 locales, 6 views, input round trip, privacy and offline follow-up passed.')
}finally{
  if(problems.length)console.log(problems.slice(0,15))
  await browser.close()
  const closed=once(server,'close')
  server.close()
  server.closeAllConnections()
  await closed
  rmSync(dir,{recursive:true,force:true})
}
