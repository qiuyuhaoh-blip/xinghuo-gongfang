import assert from 'node:assert/strict'
import test from 'node:test'
import {autoPlay} from '../autoplay.mjs'
import {getCatalog} from '../catalog.mjs'
import {evidenceFor} from '../local-evidence.mjs'
import {samples} from '../public/lab.mjs'
test('search and ad exports route by recognized data rather than by headline',()=>{
 const gsc=evidenceFor({material:samples.gsc},['ads-landing'])
 assert.equal(gsc.title,'搜索表现快检')
 assert.equal(gsc.metrics.find(r=>r.label==='CTR').value,'1.61%')
 const ad=evidenceFor({material:samples.ads},['seo-cluster'])
 assert.equal(ad.title,'广告表现快检')
 assert.equal(ad.metrics.find(r=>r.label==='ROAS').value,'1.49×')
})
test('automatic page and article evidence is computed from the attachment only',()=>{
 assert.equal(evidenceFor({material:samples.seo},['seo-page']).title,'单页搜索快检')
 assert.equal(evidenceFor({material:samples.blog},['blog-analyze']).title,'文章结构与事实快检')
 assert.equal(evidenceFor({material:'写一个提纲'},['blog-write']),null)
 assert.equal(evidenceFor({material:'Campaign,Clicks\\nA,无数据'},['ads-meta']).warning,true)
})
const catalog=getCatalog({skillsDir:'',pluginCache:''})
test('the planner receives no row data, both workers receive measured values, the final job keeps one appendix',async()=>{
 const calls=[]
 const job=await autoPlay({title:'测试',goal:'分析模拟广告并给出创意建议',material:samples.ads,brand:'模拟',market:'中文',sample:true,deck:[]},
  catalog,new AbortController().signal,async (p,signal,opt)=>{
    calls.push(p)
    return opt?.schema?.properties?.deck?'{"deck":["ads-meta","ads-creative"]}':'仅作本地测试'
  },()=>{})
 assert.equal(calls.length,3)
 assert.doesNotMatch(calls[0],/春季系列|140 USD/)
 for(const p of calls.slice(1))assert.match(p,/140 USD[\s\S]*1\.49×/)
 assert.equal(job.check.title,'广告表现快检')
 assert.equal(job.markdown.split('附录 · 本机自动快检').length,2)
})
