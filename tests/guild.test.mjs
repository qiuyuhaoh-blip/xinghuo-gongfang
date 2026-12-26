// The CLI is exercised against temporary loopback servers and a mock model only.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {Readable} from 'node:stream'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {runCLI} from '../guild.mjs'
import {makeApp} from '../server.mjs'
import {getCatalog} from '../catalog.mjs'


const fixtureArticle={key:'atlas+chapter/1',title:'虚构书店图鉴',body:'<p>ARTICLE_FIXTURE_ONLY</p>',url:'https://example.com/reading',updatedAt:'2026-01-01'}
const buildLibrary=()=>({
 index:{articles:[fixtureArticle],targets:[],queries:[{query:'QUERY_FIXTURE_ONLY, "one"',clicks:0,impressions:10,ctr:0,position:null}],period:'2026-01-01',daily:[]},
 lookup:new Map([[fixtureArticle.key,fixtureArticle]])
})
async function bind(t,srv){
 srv.listen(0,'127.0.0.1')
 await once(srv,'listening')
 t.after(async()=>{
  const ended=once(srv,'close')
  srv.close()
  srv.closeAllConnections()
  await ended
 })
 const port=srv.address().port
 return async(args,material='',json=true)=>{
  const out=[],err=[]
  const code=await runCLI(json?[...args,'--json']:args,{port,stdin:Readable.from([material]),stdout:x=>out.push(x),stderr:x=>err.push(x)})
  if(!json)return {code,out,err}
  assert.equal(out.length,1)
  assert.equal(err.length,0)
  return {code,data:JSON.parse(out[0]),text:out[0]}
 }
}
async function game(t,model=async()=>{throw Error('未授权模型测试')}){
 const dir=mkdtempSync(join(tmpdir(),'guild-cli-test-'))
 const call=await bind(t,makeApp({dir,model,buildLibrary}))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 return call
}
const canPlay=['seo','blog-outline','blog-factcheck','ads-create'].every(id=>getCatalog().some(s=>s.id===id&&s.available))
const withCards=canPlay?test:test.skip
const play=['play','--confirm','--goal','虚构书店测试','--sample']
withCards('a lost submission receipt returns the generated retry nonce without running the same task twice',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'guild-lost-reply-'))
 let calls=0,dropped=false
 const server=makeApp({dir,model:async()=>{calls++;return '已经执行'},buildLibrary})
 server.prependListener('request',(req,res)=>{
  if(!dropped&&req.method==='POST'&&req.url==='/api/jobs'){
   dropped=true
   // Accept and persist the job normally, then lose the HTTP response.
   res.end=()=>res.destroy()
  }
 })
 const call=await bind(t,server)
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const args=[...play,'--deck','blog-outline']
 const lost=await call(args)
 assert.equal(lost.code,1)
 assert.match(lost.data.nonce,/^[a-f0-9-]{36}$/)
 assert.ok(lost.data.error.includes('--nonce '+lost.data.nonce))
 const retry=await call([...args,'--nonce',lost.data.nonce])
 assert.equal(retry.code,0)
 assert.equal((await call(['status'])).data.jobs.total,1)
 assert.equal(calls,1)
})

withCards('a four-card limit is a waiting state without a spurious materials request',async t=>{
 const plan=['blog-outline','blog-factcheck','blog-seo-check','blog-analyze']
 if(plan.some(id=>!getCatalog().find(s=>s.id===id&&s.available)))return t.skip('本机没有所需文章技能')
 let i=0
 const call=await game(t,async(_prompt,_signal,opts)=>JSON.stringify(opts.schema.properties.deck?
   {deck:plan}:{markdown:'阶段成果',needsInput:false,reason:'继续检查。',nextSkillId:plan[++i]||'blog-geo'}))
 const start=await call(play)
 const response=await call(['watch',start.data.id])
 assert.equal(response.code,3)
 assert.equal(response.data.ok,false)
 assert.equal(response.data.status,'waiting')
 assert.equal(response.data.result.limitReached,true)
 assert.equal(response.data.result.needsInput,false)
 const human=await call(['get',start.data.id],'',false)
 assert.match(human.out[0],/已达本局出牌上限/)
 assert.doesNotMatch(human.out[0],/等待补充材料/)
 assert.equal(i,4)
})

test('CLI rejects unapproved runs, incompatible materials, bad IDs, deck and network flags before contact',async t=>{
 let contacted=false
 const call=await bind(t,createServer((_req,res)=>{contacted=true;res.end('') }))
 for(const argv of [
  ['play','--goal','私有材料'],['play','--confirm'],[...play,'--stdin','--use-gsc'],
  [...play,'--article','a','--use-gsc'],[...play,'--deck','seo,seo'],[...play,'--nonce','bad'],
  ['status','--port','1234'],['watch','../boot'],['demo','--confirm'],['stop','1'],['play','--confirm=false']
 ]){
  const r=await call(argv)
  assert.notEqual(r.code,0)
  assert.equal(r.data.ok,false)
  assert.doesNotMatch(r.text,/私有材料/)
 }
 assert.equal(contacted,false)
})
test('identity, version and redirects are checked before session and before posting',async t=>{
 const requests=[]
 let mode='foreign'
 const secret='d'.repeat(48)
 const call=await bind(t,createServer((req,res)=>{
  requests.push(req.url)
  res.setHeader('content-type','application/json')
  if(req.url==='/health')return res.end(JSON.stringify({name:mode==='foreign'?'other':'xinghuo-gongfang',version:mode==='old'?2:4}))
  if(req.url==='/'){
   res.setHeader('content-type','text/html')
   return res.end('<meta name="guild" content="'+secret+'"><title>星火工坊</title>')
  }
  res.writeHead(302,{Location:'/bad'});res.end(secret)
 }))
 for(mode of ['foreign','old','redirect']){
  const r=await call(['demo'])
  assert.equal(r.code,1)
  assert.ok(!r.text.includes(secret))
 }
 assert.deepEqual(requests,['/health','/health','/health','/','/api/demo'])
})
test('status is an aggregate, list explicitly searches metadata, demo creates no job or model calls',async t=>{
 let calls=0
 const call=await game(t,async()=>{calls++;throw Error()})
 const r=await call(['status'])
 assert.equal(r.code,0)
 assert.equal(r.data.skills.total,127)
 assert.equal(r.data.library.articles,1)
 assert.doesNotMatch(r.text,/FIXTURE_ONLY|虚构书店|[a-f0-9]{48}/)
 const skills=await call(['list','blog-outline'])
 assert.equal(skills.data.items[0].id,'blog-outline')
 const list=await call(['list','articles','--query','书店'])
 assert.deepEqual(list.data.items,[{key:fixtureArticle.key,title:fixtureArticle.title}])
 assert.doesNotMatch(list.text,/FIXTURE_ONLY/)
 const d=await call(['demo'])
 assert.equal(d.code,0)
 assert.equal(d.data.usesModel,false)
 assert.ok(d.data.serial)
 assert.equal((await call(['status'])).data.jobs.total,0)
 assert.equal(calls,0)
 const text=await call(['list','blog-outline'],'',false)
 assert.match(text.out[0],/blog-outline/)
})
withCards('agent posts a fixed deck once, strips original input, credentials and unsafe terminal escapes from reports',async t=>{
 const calls=[]
 const call=await game(t,async prompt=>{
  calls.push(prompt)
  return '检查结果 '+calls.length+' ORIGINAL_FIXTURE_ONLY api_key=ABC1234567890123 \x1b[32m模拟\x1b[0m'
 })
 const args=[...play,'--stdin','--nonce',randomUUID(),'--deck','blog-factcheck,ads-create']
 const material='ORIGINAL_FIXTURE_ONLY'
 const start=await call(args,material)
 assert.equal(start.code,0)
 assert.equal(start.data.origin,'agent')
 assert.equal(start.data.sample,true)
 assert.doesNotMatch(start.text,/原始输入|ORIGINAL_FIXTURE|api_key|ABC123|虚构书店/)
 const again=await call(args,material)
 assert.equal(again.data.id,start.data.id)
 const final=await call(['watch',start.data.id])
 assert.equal(final.code,0)
 assert.equal(final.data.status,'review')
 assert.equal(final.data.result.mode,'deck')
 assert.deepEqual(final.data.result.plan.map(s=>s.skillId),['blog-factcheck','ads-create'])
 assert.match(final.data.result.markdown,/检查结果 2/)
 assert.doesNotMatch(final.text,/ORIGINAL_FIXTURE|ABC123|fields|\\u001b|虚构书店/)
 const wrong=await call(args,'改动过的材料')
 assert.notEqual(wrong.code,0)
 assert.equal(calls.length,2)
 assert.match(calls[1],/检查结果 1/)
 assert.equal((await call(['status'])).data.jobs.total,1)
})
withCards('materials only travel when selected, empty, oversized, missing or invalid sources fail before posting',async t=>{
 const calls=[]
 const call=await game(t,async prompt=>{calls.push(prompt);return '模拟结果'})
 const args=[...play,'--deck','blog-outline']
 for(const [opts,data] of [[['--stdin'],''],[['--stdin'],'x'.repeat(85001)],[['--stdin'],Buffer.from([0xff])],[['--article','hidden'],''],[['--deck','ads-no-card'],'']]){
  assert.notEqual((await call([...args,...opts],data)).code,0)
 }
 assert.equal(calls.length,0)
 for(const opts of [[],['--article',fixtureArticle.key],['--use-gsc']]){
  const run=await call([...args,...opts])
  assert.equal(run.code,0)
  assert.doesNotMatch(run.text,/FIXTURE_ONLY/)
 }
 assert.equal(calls.length,3)
 assert.doesNotMatch(calls[0],/FIXTURE_ONLY/)
 assert.match(calls[1],/ARTICLE_FIXTURE_ONLY/)
 assert.doesNotMatch(calls[1],/QUERY_FIXTURE_ONLY/)
 assert.match(calls[2],/QUERY_FIXTURE_ONLY, ""one""/)
 assert.doesNotMatch(calls[2],/ARTICLE_FIXTURE_ONLY/)
})
withCards('adaptive play yields an explicit needsInput state and user-facing decision, with no auto-confirmation',async t=>{
 const call=await game(t,async(_prompt,_signal,opts)=>JSON.stringify(opts.schema.properties.deck?
   {deck:['blog-outline']}:{markdown:'请补充目标受众',needsInput:true,reason:'缺少目标受众',nextSkillId:''}))
 const start=await call(play)
 assert.equal(start.code,0)
 const job=await call(['watch',start.data.id])
 assert.equal(job.code,3)
 assert.equal(job.data.status,'waiting')
 assert.equal(job.data.result.needsInput,true)
 assert.equal(job.data.result.decisions[0].action,'need_input')
 assert.match(job.data.result.decisions[0].reason,/目标受众/)
 const state=await call(['status'])
 assert.equal(state.data.jobs.waiting,1)
 assert.doesNotMatch(state.text,/虚构书店测试|目标受众/)
})
withCards('watch timeout leaves the task active, stop cancels only the named task, errors return nonzero',async t=>{
 let calls=0
 const call=await game(t,(_prompt,signal)=>{
  if(calls++)throw Error('模拟失败')
  return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('已停止')),{once:true}))
 })
 const args=[...play,'--deck','blog-outline']
 const start=await call(args),id=start.data.id
 const timeout=await call(['watch',id,'--timeout','1'])
 assert.equal(timeout.code,4)
 assert.equal(timeout.data.timedOut,true)
 assert.equal((await call(['get',id])).data.status,'running')
 const stop=await call(['stop',id])
 assert.equal(stop.code,0)
 assert.equal(stop.data.status,'cancelled')
 assert.equal((await call(['get',id])).code,1)
 const failed=await call(args)
 const job=await call(['get',failed.data.id])
 assert.equal(job.code,1)
 assert.equal(job.data.status,'failed')
 assert.notEqual((await call(['get',randomUUID()])).code,0)
})


test('a confirmed workflow submits the derived report to one fixed deck and never the raw source file',async t=>{
 const prompts=[]
 const call=await game(t,async prompt=>{prompts.push(prompt);return '模拟复查'})
 const material=JSON.stringify({url:'https://example.org/guide',page:'<main><p>正文片段</p><!-- HIDDEN_CONTENT --></main>',question:'找哪份指南？'})
 const args=['play','--flow','search','--stdin','--confirm','--nonce',randomUUID()]
 const started=await call(args,material)
 assert.equal(started.code,0)
 const r=await call(['watch',started.data.id])
 assert.equal(r.data.status,'review')
 assert.deepEqual(r.data.result.plan.map(s=>s.skillId),['seo-page','seo-geo','seo-site-review'])
 assert.equal((await call(args,material)).data.id,started.data.id)
 assert.equal(prompts.length,3)
 for(const prompt of prompts){
  assert.doesNotMatch(prompt,/HIDDEN_CONTENT/)
  assert.match(prompt,/尚未测量实际引用/)
 }
})
