import assert from 'node:assert/strict'
import test from 'node:test'
import {firecrawlEvidence} from '../firecrawl-evidence.mjs'

const check=(input,id='seo-fc-audit')=>firecrawlEvidence(JSON.stringify(input),id)
const stats=report=>Object.fromEntries(report.metrics.map(m=>[m.label,m.value]))
const sample={metadata:{sourceURL:'https://invalid.example/?token=secret',title:'Secret title',statusCode:200},markdown:'Private body'}
test('single scrape uses only recognized cards, never includes source text',()=>{
 for(const id of ['seo-fc-audit','seo-fc-search','seo-fc-scrape','seo-fc-intel','seo-fc-qa']){
  const report=check({success:true,data:sample},id)
  assert.equal(report.title,'Firecrawl 快照快检')
  const m=stats(report)
  assert.equal(m['页面记录'],'1')
  assert.equal(m['非 2xx'],'0')
  assert.equal(m['非空正文载荷'],'1')
  assert.doesNotMatch(JSON.stringify(report),/secret|private|https:/i)
 }
 for(const id of ['seo','seo-audit','seo-fc-other','blog-write',null])assert.equal(check([sample],id),null)
})
test('multi-page snapshots isolate failure, duplicate titles, absent fields and invalid codes',()=>{
 const rows=[
  sample,
  {metadata:{title:' ＳＥＣＲＥＴ   title ',statusCode:'301'},markdown:''},
  {success:false,error:'private error',url:'https://invalid.example',title:'Secret title',statusCode:500},
  {metadata:{statusCode:404,title:'not found'},html:'<script>bad()</script>'},
  {metadata:{title:'  ',statusCode:'200 OK'},html:'page'},
  {metadata:{sourceURL:'https://invalid.example'},markdown:null},null
 ]
 for(const input of [rows,{success:true,data:rows},{documents:rows},{data:{documents:rows}}]){
  const report=check(input)
  assert.deepEqual(stats(report),{'页面记录':'6','可用标题':'2','重复标题涉及页':'2','明确空标题':'1','未提供标题':'1','重复标题组':'1','可见状态码':'4','非 2xx':'3','未提供有效状态码':'2','明确失败':'2','非空正文载荷':'2','空正文载荷':'1','未提供正文':'1'})
  assert.doesNotMatch(JSON.stringify(report),/secret|script|private|bad\(|https:/i)
  assert.match(report.markdown,/1 条无法识别/)
 }
})
test('web results with no content or code never imply successful fetches or empty bodies',()=>{
 const report=check({success:true,data:{web:[{url:'https://invalid.example',title:'Example',description:'search snippet'}]}})
 const m=stats(report)
 assert.deepEqual(stats(check({success:true,data:[{url:'https://example.org',title:'Example'}]},'seo-fc-search')),m)
 assert.equal(m['非 2xx'],'未提供')
 assert.equal(m['非空正文载荷'],'未提供')
 assert.equal(m['未提供正文'],'1')
 assert.equal(m['空正文载荷'],'未提供')
 assert.equal(stats(check({data:{metadata:{sourceURL:'https://example.org'}}}))['可用标题'],'未提供')
})
test('empty list, failed job and unrelated JSON are separate states',()=>{
 assert.equal(stats(check({success:true,data:[]}))['页面记录'],'0')
 const failure=check({success:false,error:'secret'})
 assert.equal(failure.warning,true)
 assert.deepEqual(failure.metrics,[])
 assert.doesNotMatch(failure.markdown,/secret/)
 for(const doc of [null,{},[],['x'],{metadata:{title:'book'}},{data:[{title:'news'}]},'x'])assert.equal(check(doc),null)
 assert.equal(firecrawlEvidence('{x','seo-fc-audit'),null)
})
