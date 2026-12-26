// Optional end-to-end test. Run with Playwright and Chrome installed.
// XH_SCREENSHOTS optionally retains screenshots of this synthetic session.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeApp} from '../server.mjs'
import {languages} from '../public/i18n.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const screenshots=process.env.XH_SCREENSHOTS
if(screenshots)mkdirSync(screenshots,{recursive:true})
const dir=mkdtempSync(join(tmpdir(),'xinghuo-marketing-'))
const problems=[]
const server=makeApp({dir,model:async()=>{problems.push('unexpected model call');return ''}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const local='http://127.0.0.1:'+server.address().port+'/'
let browser
try{
  browser=await chromium.launch({channel:'chrome',headless:true})
  const context=await browser.newContext({locale:'en-GB',viewport:{width:1380,height:980},reducedMotion:'reduce',serviceWorkers:'block'})
  await context.route('**/*',r=>{
    if(r.request().url().startsWith(local))return r.continue()
    problems.push('outbound request')
    return r.abort()
  })
  const page=await context.newPage()
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>problems.push(e.message))
  page.on('console',m=>{if(m.type()==='error')problems.push(m.text())})
  const at=s=>page.locator(s)
  const act=key=>at('[data-flow="'+key+'"]').first().click()
  const field=k=>at('[data-field="'+k+'"]')
  const lang=code=>at('#uiLanguage').selectOption(code)
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  async function shot(name,selector){
    if(!screenshots)return
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#toast')).opacity==='0')
    await at(selector).first().evaluate(el=>el.scrollIntoView({block:'start'}))
    await page.mouse.move(2,2)
    await settle()
    await page.screenshot({path:join(screenshots,'marketing-'+name+'.png')})
  }
  async function checkScreen(label,width){
    await page.setViewportSize({width,height:width<500?844:980})
    await settle()
    const result=await page.evaluate(()=>({
      overflow:document.documentElement.scrollWidth-innerWidth,
      clipped:[...document.querySelectorAll('.wfQueue button,.wfTools button,.wfTabs button,#wfComparison button')]
        .filter(el=>el.offsetWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.textContent.trim())
    }))
    if(result.overflow>1||result.clipped.length)problems.push({label,width,...result})
  }
  async function expand(id){
    const summary=at(id+'>summary')
    if(await summary.count()&&!await at(id).evaluate(el=>el.open))await summary.click()
  }
  async function fill(values){
    for(const [key,value] of Object.entries(values))await field(key).fill(value)
  }
  async function preserved(values){
    for(const [key,value] of Object.entries(values))assert.equal(await field(key).inputValue(),value,key)
  }
  async function download(key){
    const pending=page.waitForEvent('download')
    await act(key)
    const item=await pending
    const text=readFileSync(await item.path(),'utf8')
    return key==='markdown'?text:JSON.parse(text)
  }
  async function transfer(confirm,action='continue-seo'){
    const dialog=page.waitForEvent('dialog')
    const click=act(action)
    const message=await dialog
    assert.equal(message.type(),'confirm')
    if(confirm)await message.accept()
    else await message.dismiss()
    await click
  }
  const file=input=>({name:'search.input.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(input))})
  const keyword='how to adjust desk height'
  const gsc=['Top queries,Clicks,Impressions,CTR,Position',
    'free wallpaper,0,15050,0%,88.5','desk height calculator,0,1200,0%,7.1',
    keyword+',1,900,0.11%,4.1','standing desk height,20,800,2.5%,5','height adjustable desk,0,30,0%,4'].join('\n')
  const period='2026-02-01..2026-02-28',earlier='2026-01-01..2026-01-28'
  const scope=period+' | UK | mobile | /guide'
  const rules={minImpressions:'100',maxCtr:'0.5'}
  const target='https://desk.example/guide'
  const sentence='Adjust the desk height until your forearms rest parallel to the floor.'
  const html='<!doctype html><html><head><title>Desk setup guide</title><link rel="canonical" href="/guide"></head>'+
    '<body><div role="dialog"><p>We use cookies to improve your experience.</p></div>'+
    '<main><h1>How to adjust desk height</h1><p>'+sentence+'</p></main></body></html>'
  const outcomes={goal:'Guide download',sessions:'120',convertingSessions:'6',outcomeScope:period+' | Organic search | mobile | /guide'}

  await page.goto(local,{waitUntil:'networkidle'})
  await field('url').waitFor()
  assert.equal(await at('html').getAttribute('lang'),'en')
  // A pre-existing SEO draft must survive a cancelled handoff.
  await act('tab-seo')
  await field('url').fill('https://desk.example/draft')
  await act('tab-queries')
  await at('[data-file=gsc]').setInputFiles({name:'Queries.csv',mimeType:'text/csv',buffer:Buffer.from(gsc)})
  await page.waitForFunction(s=>document.querySelector('#wf-gsc').value===s,gsc)
  await fill({scope,keyword:''})
  await expand('#wfRules')
  await fill({...rules,maxCtr:'101'})
  await act('run')
  assert.ok((await at('#wfError').innerText()).trim())
  await fill(rules)
  await shot('01-filters','#wfContent')
  await act('run')
  await at('.wfQueue [data-flow="pick-1"]').waitFor()
  const initial=(await download('json')).facts.queries
  assert.equal(initial.focus.query,'desk height calculator')
  assert.deepEqual(initial.limits,{minImpressions:100,maxCtr:0.5})
  assert.equal(initial.queue.at(-1).band,'sample')
  await act('pick-1')
  const chosen=(await download('json')).facts.queries
  assert.equal(chosen.focus.query,keyword)
  assert.equal(chosen.queue[0].query,keyword)
  assert.equal(chosen.focus.impressions,900)
  assert.equal(chosen.band,'snippet')
  await shot('02-opportunities','.wfOutput')
  await checkScreen('queries',390)
  await shot('03-mobile-queue','.wfQueue')
  await checkScreen('queries',1380)
  await transfer(false)
  assert.equal((await download('json')).facts.queries.focus.query,keyword)
  await act('tab-seo')
  await preserved({url:'https://desk.example/draft'})
  await act('tab-queries')
  await transfer(true)
  const shared={keyword,gsc,scope,...rules}
  await preserved(shared)
  await fill({url:target,page:html})
  await expand('#wfOutcomes')
  await fill({...outcomes,convertingSessions:'121'})
  await act('run')
  assert.ok((await at('#wfError').innerText()).trim())
  await fill(outcomes)
  await shot('04-outcomes','#wfOutcomes')
  await act('run')
  const seo=await download('json')
  assert.equal(seo.facts.page.changes.find(c=>c.field==='description')?.after,sentence)
  assert.equal(seo.facts.outcomes.rate,0.05)
  await shot('05-seo','.wfOutput')
  await act('continue-search')
  await preserved({...shared,url:target,page:html,...outcomes})
  await fill({question:'How do I adjust desk height?',brand:'Art'})
  await expand('#wfObs')
  async function observation(i,answer,citations){
    await act('add')
    const input=k=>at('[data-row="'+i+'"] [data-ob="'+k+'"]')
    for(const [key,value] of Object.entries({engine:'Demo',date:'2026-02-22',region:'UK',mode:'web',answer})){
      await input(key).fill(value)
    }
    if(citations)await input('citations').fill(citations)
    else await input('none').check()
    await input('correct').selectOption('true')
  }
  const answer='The article recommends keeping your forearms parallel to the floor.'
  await observation(0,answer,target+'\nhttps://sources.example/notes?ref=offline-test-marker')
  await observation(1,'Art recommends adjusting the height of your desk.',null)
  await shot('06-observations','#wfObs')
  await act('run')
  const inputs=await download('saveInput')
  const report=await download('json')
  const markdown=await download('markdown')
  assert.equal(report.usesModel,false)
  assert.equal(inputs.observations[0].answer,answer)
  assert.equal(inputs.observations[1].citations.length,0)
  assert.equal(report.facts.answer.source.paragraph,1)
  const [group]=report.facts.citations.groups
  assert.deepEqual([group.valid,group.cited,group.mentioned,group.none,group.external],[2,1,1,1,1])
  assert.deepEqual(report.facts.citations.reviewRows.mentionedOnly,[2])
  assert.equal(report.markdown,markdown)
  assert.ok(markdown.includes('5.00%')&&markdown.includes('sources.example'))
  assert.ok(!markdown.includes('offline-test-marker')&&!markdown.includes(answer))
  await shot('07-search','.wfOutput')

  const before={...inputs,sessions:'100',convertingSessions:'2',scope:scope.replace(period,earlier),
    outcomeScope:inputs.outcomeScope.replace(period,earlier),gsc:gsc.replace('1,900,0.11%','0,900,0%'),
    observations:inputs.observations.map(row=>({...row,date:'2026-01-22'}))}
  await at('#wfBaseline').setInputFiles(file(before))
  await at('#wfComparison table').nth(3).waitFor()
  const comparison=await download('exportDiff')
  assert.equal(comparison.sample,false)
  const {sections}=comparison
  for(const key of ['queries','page','citations','outcomes'])assert.equal(sections[key].state,'compared',key)
  assert.deepEqual(sections.outcomes.rows.find(r=>r.key==='rate'),{key:'rate',before:0.02,after:0.05})
  await shot('08-comparison','#wfComparison')
  await shot('09-conversions','#wfComparison section:last-of-type')
  for(const code of Object.keys(languages)){
    await lang(code)
    assert.equal(await at('html').getAttribute('lang'),code)
    assert.deepEqual(await download('saveInput'),inputs)
    assert.equal(await at('#wfComparison table').count(),4)
    if(['en','fr','de','es','pt-BR','ko'].includes(code)){
      const text=(await at('.wfOutput').innerText()).replaceAll('星火工坊','')
      const missing=text.match(/[\p{Script=Han}]{2,}/gu)
      if(missing)problems.push([code,'untranslated',missing.slice(0,5)])
    }
    for(const width of [1380,820,390,320])await checkScreen(code,width)
  }
  await lang('en')
  await checkScreen('mobile',390)
  await shot('10-mobile-conversions','#wfComparison section:last-of-type')
  await act('dismiss')
  await at('#wfBaseline').setInputFiles(file({...before,goal:'Another goal'}))
  await at('#wfComparison table').first().waitFor()
  const other=await download('exportDiff')
  assert.deepEqual(other.sections.outcomes,{state:'skipped',reason:'outcomeGoal'})
  assert.deepEqual(await download('saveInput'),inputs)
  await page.reload()
  await field('url').waitFor()
  await preserved({url:'',page:'',question:''})
  await at('#wfRestore').setInputFiles(file(inputs))
  await page.waitForFunction(url=>document.querySelector('#wf-url').value===url,target)
  assert.deepEqual(await download('saveInput'),inputs)
  await act('run')
  assert.deepEqual((await download('json')).facts,report.facts)
  // A completed report is protected, too. Cancel the second handoff and
  // confirm that the report with the customer's manual observations survives.
  await act('tab-seo')
  await fill({url:target,page:html})
  await act('run')
  await transfer(false,'continue-search')
  await act('tab-search')
  assert.deepEqual((await download('json')).facts,report.facts)
  assert.deepEqual(await download('saveInput'),inputs)

  // Stress both the expanded queue and a single unbroken query near the
  // maximum input length on narrow screens, across all supported locales.
  await act('tab-queries')
  const longQuery='desk-'+('x'.repeat(435))
  const extra=Array.from({length:26},(_,i)=>'guide '+(i+1)+',0,60,0%,5')
  await fill({scope,gsc:[gsc,longQuery+',0,2400,0%,5',...extra].join('\n')})
  await act('run')
  assert.equal((await download('json')).facts.queries.focus.query,longQuery)
  for(const code of Object.keys(languages)){
    await lang(code)
    await at('.wfQueue details summary').click()
    assert.equal(await at('.wfQueue li').count(),25)
    assert.equal(await at('.wfQueue li.current b').innerText(),longQuery)
    await checkScreen('long query '+code,320)
    if(code==='de')await shot('11-long-query','.wfQueue')
  }
  assert.deepEqual(problems,[])
  console.log('Marketing journey passed. Query choice, draft protection, SEO, citation evidence, conversions, comparison, re-import and 9 locales verified.')
}finally{
  if(problems.length)console.log(problems.slice(0,12))
  if(browser)await browser.close()
  const closed=once(server,'close')
  server.close()
  server.closeAllConnections()
  await closed
  rmSync(dir,{recursive:true,force:true})
}
