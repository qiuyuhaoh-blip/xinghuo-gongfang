import {makeApp} from '../server.mjs'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const dir=mkdtempSync(join(tmpdir(),'xh-preview-'))
const mockCalls=[]
const server=makeApp({dir,model:async prompt=>{mockCalls.push(prompt);return '模拟确认，已核对所提供材料。'}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({locale:'zh-CN',viewport:{width:1400,height:1020},reducedMotion:'reduce'})
const problems=[]
page.on('pageerror',e=>problems.push(e.message))
page.on('console',m=>{if(m.type()==='error')problems.push(m.text())})
page.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('blob:'))problems.push('unexpected request')})
page.setDefaultTimeout(5500)
const act=a=>page.locator('[data-flow="'+a+'"]').first().click()
const field=k=>page.locator('[data-field="'+k+'"]')
const shot=async name=>process.env.XH_SCREENSHOTS&&page.screenshot({path:join(process.env.XH_SCREENSHOTS,name+'.png')})
async function width(w,h=940){
 await page.setViewportSize({width:w,height:h})
 const extra=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)
 if(extra>1)problems.push('overflow at '+w+': '+extra)
}
try{
 await page.goto(url,{waitUntil:'networkidle'})
 await field('url').waitFor()
 await shot('workflow')
 await act('example')
 await page.getByText('模拟报告',{exact:true}).waitFor()
 assert.match(await page.locator('article.markdown').innerText(),/引用目标页 1\/2/)
 await shot('report')
 for(const w of [1121,1024,960,896,800,741,700,390,320])await width(w)
 await width(390,844)
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
 assert.equal(await page.locator('header.top').count(),1)
 await shot('mobile')
 await width(1400,920)
 await act('handoff')
 await page.locator('#wish').waitFor()
 await shot('table')
 assert.equal(mockCalls.length,0)
 await page.locator('[data-do=game-cast]').click()
 await page.locator('#back').click()
 assert.equal(mockCalls.length,0)
 await page.locator('[data-do=game-cast]').click()
 await page.locator('#go').click()
 await page.getByText('出牌完成',{exact:true}).waitFor()
 assert.equal(mockCalls.length,3)
 await page.locator('a[href="#workflow"]').click()
 await act('example')
 await act('run')
 assert.match(await page.locator('#wfError').textContent(),/补充/)
 await field('url').fill('https://example.org/how')
 await field('page').fill('<main><h1>自选题</h1><p>选书时检查页数与开本。</p></main>')
 await field('question').fill('选书要检查什么？')
 await act('run')
 assert.match(await page.locator('article.markdown').innerText(),/尚未测量/)
 await act('edit')
 await page.locator('#wfObs > summary').click()
 await act('add')
 for(const [k,v] of Object.entries({engine:'测试引擎',date:'2026-01-12',answer:'根据页面，查看开本。',citations:'https://example.org/how#intro'})){
   await page.locator('[data-ob='+k+']').fill(v)
 }
 await act('run')
 assert.match(await page.locator('article.markdown').innerText(),/引用目标页 1\/1/)
 for(const key of ['json','markdown','saveInput']){
   const file=page.waitForEvent('download')
   await act(key)
   assert.ok((await file).suggestedFilename().startsWith('search.'))
 }
 await act('tab-queries')
 await page.locator('[data-file=gsc]').setInputFiles('examples/library/queries.csv')
 await page.waitForFunction(()=>document.querySelector('[data-field=gsc]').value.includes('120'))
 await act('run')
 assert.match(await page.locator('article.markdown').innerText(),/120 展示/)
 for(const key of ['seo','geo']){
   await act('tab-'+key)
   await act('example')
   await page.locator('#wfResult').waitFor()
   await act('example')
 }
 await page.locator('[href="#camp"]').first().click()
 await page.waitForSelector('#world')
 await shot('camp')
 await page.locator('[href="#skills"]').click()
 await page.waitForSelector('.skillcard')
 await shot('skills')
 await page.locator('[href="#library"]').click()
 await page.getByText('还没有导入资料').waitFor()
 assert.deepEqual(problems,[])
 console.log('Browser checks passed. Mock calls:',mockCalls.length)
}finally{
 if(problems.length)console.log(problems)
 await browser.close()
 const closed=once(server,'close')
 server.close()
 server.closeAllConnections()
 await closed
 rmSync(dir,{recursive:true,force:true})
}
