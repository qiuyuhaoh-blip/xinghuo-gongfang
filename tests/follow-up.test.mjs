import test from 'node:test'
import assert from 'node:assert/strict'
import {planWindows,followUp,readPlans,savePlan,removePlan,planState,markReviewed} from '../public/review/follow-up.mjs'
import {runReview,demoReview} from '../public/review/index.mjs'
import {searchContext} from '../connectors/search-console.mjs'

const url='https://store.example/guide'
const input={url,changedAt:'2024-03-01'}
const memory=()=>({getItem(){return this.raw??null},setItem(k,v){this.raw=v},removeItem(){delete this.raw}})
test('calendar excludes the pivot, spans leap day, and waits for the last day to finish',()=>{
  const w=planWindows(input.changedAt)
  assert.deepEqual(w,{before:['2024-02-02','2024-02-29'],after:['2024-03-02','2024-03-29'],reviewOn:'2024-03-30'})
  assert.equal(planState(input,'2024-03-29'),'collecting')
  assert.equal(planState(input,'2024-03-30'),'due')
  assert.throws(()=>planWindows('2025-02-29'))
  assert.throws(()=>planWindows('9999-12-31'))
})
test('follow-up for agents separates eligibility, coverage and business outcomes',()=>{
  const sample=demoReview(),r=runReview(sample)
  assert.deepEqual(r.followUp,followUp(r))
  assert.equal(r.followUp.reviewOn,'2026-03-02')
  assert.equal(r.followUp.tasks.length,3)
  assert.equal(r.followUp.tasks[0].source,'orders')
  assert.equal(r.followUp.tasks[0].state,'compared')
  assert.ok(r.followUp.tasks.every(task=>task.action))
  assert.ok(!JSON.stringify(r.followUp).includes(sample.geo[0].answer))
  const missing=runReview(input)
  assert.ok(missing.followUp.tasks.every(x=>x.state==='waiting'))
})
test('explicit plan records keep public URLs, dates and check states only',()=>{
  const storage=memory()
  const report=runReview({...input,brand:'unneeded',question:'Will this stay private?'})
  savePlan(storage,report)
  assert.deepEqual(readPlans(storage),[{...input,done:false,states:['waiting','waiting','waiting']}])
  assert.doesNotMatch(storage.raw,/unneeded|private|question|revenue|sales|orders/i)
  assert.throws(()=>savePlan(storage,runReview(demoReview())))
  for(const url of ['http://127.0.0.1/','https://store.example/checkout','https://store.example/account','https://store.example/?key=bad']){
    assert.throws(()=>savePlan(storage,{...report,url}))
  }
  savePlan(storage,{...report,changedAt:'2024-06-01'})
  savePlan(storage,report)
  assert.equal(readPlans(storage).length,2)
  markReviewed(storage,input,true)
  assert.equal(planState(readPlans(storage)[0],'2024-05-15'),'reviewed')
  markReviewed(storage,input,false)
  assert.equal(planState(readPlans(storage)[0],'2024-05-15'),'due')
  removePlan(storage,input)
  assert.equal(readPlans(storage).length,1)
  removePlan(storage,readPlans(storage)[0])
  assert.equal(storage.raw,undefined)
})
test('never discard previously saved plans when storage is full or malformed',()=>{
  const storage=memory()
  for(let i=0;i<12;i++)savePlan(storage,runReview({...input,url:url+i}))
  const original=storage.raw
  assert.throws(()=>savePlan(storage,runReview(input)))
  assert.equal(storage.raw,original)
  for(const bad of ['broken','{}',JSON.stringify([{...input,states:['waiting','review','compared'],unexpected:1}])]){
    storage.raw=bad
    assert.throws(()=>savePlan(storage,runReview(input)))
    assert.equal(storage.raw,bad)
    assert.throws(()=>readPlans(storage))
  }
})
test('the server only passes credentials to an explicitly scoped property',()=>{
  const env={XINGHUO_GSC_PROPERTY:'https://store.example/articles/',XINGHUO_GSC_TOKEN:'sample'}
  const url='https://store.example/articles/guide'
  assert.deepEqual(searchContext(url,env),{url,property:env.XINGHUO_GSC_PROPERTY,token:'sample'})
  assert.throws(()=>searchContext('https://store.example/articles-plus/guide',env),{code:'property_mismatch'})
  assert.throws(()=>searchContext(url,{}),{code:'not_configured'})
})
