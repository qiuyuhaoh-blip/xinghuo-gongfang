import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runWorkflow} from '../public/workflow.mjs'
import {parseWorkflowInput} from '../public/workflow-input.mjs'
import {compareInputs} from '../public/comparison.mjs'
import {runBatch,batchText} from '../public/batch.mjs'
import {previewGeoImport} from '../public/review/geo-drop.mjs'
import {reviewGeo} from '../public/review/geo.mjs'
import {citationInsights,observationDateError} from '../public/citation-evidence.mjs'

const url='https://desk.example/guide'
const question='Which desk light reduces glare?'
const context={url,question,brand:'Birch Books',changedAt:'2026-02-01'}
const initial={url,question,brand:context.brand,sample:true,page:'# Desk lights\n\nAngle the shade to reduce glare.'}
const make=(i,overrides={})=>({engine:'Demo',region:'CA',mode:'Web',date:'2026-02-05',id:'a'+i,question,
  answer:'Ask Birch **Books** about glare.',citations:[url],...overrides})
const preview=observations=>previewGeoImport({url,question},JSON.stringify({question,observations}))
const run=observations=>runWorkflow('geo',{...initial,observations})
const review=rows=>reviewGeo(rows,context)
const expected={valid:2,cited:1,mixed:0}

test('one capture denominator and a separate distinct-text denominator across all entry points',()=>{
  const rows=Array.from({length:10},(_,i)=>make(i,i<9?{}:{answer:'Angle the shade.',citations:[]}))
  const {patch,duplicates}=preview(rows)
  assert.deepEqual([patch.observations.length,duplicates],[10,0])
  const flow=run(patch.observations),report=review(rows)
  const batch=runBatch(JSON.stringify([{id:'trial',workflow:'geo',input:{...initial,observations:rows}}]))
  const groups=[flow.facts.citations.groups[0],report.groups[0].after,citationInsights(rows,url)[0],batch.items[0].citations.groups[0]]
  for(const g of groups){
    assert.deepEqual([g.cited,g.valid,g.interval,g.repeatedAnswers],[9,10,null,true])
    assert.deepEqual(g.distinctAnswers,expected)
  }
  assert.equal(groups[0].mentioned,9)
  assert.ok(report.metrics.some(m=>m.after==='9 / 10'))
  assert.ok(report.metrics.some(m=>m.after==='1 / 2'))
  assert.match(flow.markdown,/不同正文中至少一次引用目标页 1 \/ 2/)
  assert.match(batchText(batch),/不同正文中至少一次引用目标页 1\/2/)
  assert.doesNotMatch(JSON.stringify(report),/glare\.|Ask Birch|a9/)
})

test('one text with conflicting source lists is flagged regardless of record order',()=>{
  const rows=[make(1),make(2,{citations:[]}),make(3,{id:undefined})]
  for(const order of [rows,[...rows].reverse()]){
    const {after}=review(order).groups[0]
    assert.deepEqual([after.valid,after.cited],[2,1])
    assert.deepEqual(after.distinctAnswers,{valid:1,cited:1,mixed:1})
    assert.deepEqual(run(order).facts.citations.groups[0].distinctAnswers,after.distinctAnswers)
  }
})

test('unnumbered copies cannot erase or multiply explicitly numbered observations',()=>{
  const rows=[make(1,{id:undefined}),make(2),make(3),make(3)]
  for(const order of [rows,[...rows].reverse()]){
    const {patch,duplicates}=preview(order)
    assert.equal(duplicates,2)
    assert.deepEqual(patch.observations.map(r=>r.id).sort(),['a2','a3'])
    assert.equal(run(patch.observations).facts.citations.valid,2)
    assert.equal(review(order).groups[0].after.valid,2)
  }
  assert.throws(()=>previewGeoImport({url,question,observations:[rows[0]]},
    JSON.stringify({question,observations:rows.slice(1)})),/冲突/)
})

test('footnote renumbering cannot enable intervals, while real numeric differences remain separate',()=>{
  const before=Array.from({length:10},(_,i)=>make(i,{date:'2026-01-15',id:'b'+i,answer:'Use '+(i+10)+' watts.',citations:[]}))
  const after=Array.from({length:10},(_,i)=>make(i,{answer:'Angle the shade. ['+(i+1)+']'}))
  const [g]=review([...before,...after]).groups
  assert.equal(g.before.distinctAnswers.valid,10)
  assert.ok(g.before.interval)
  assert.deepEqual(g.after.distinctAnswers,{valid:1,cited:1,mixed:0})
  assert.equal(g.after.interval,null)
  assert.equal(g.rateComparisonAllowed,false)
  assert.deepEqual(g.rateComparisonBlockedBy,['repeated_answers'])
  assert.equal(g.delta,null)
  const diff=compareInputs('geo',{...initial,observations:before},{...initial,observations:after})
  assert.equal(diff.sections.citations.context.rateComparisonAllowed,false)
  const real=after.map((row,i)=>({...row,answer:'Use '+(i+5)+' watts.'}))
  const [complete]=review([...before,...real]).groups
  assert.equal(complete.rateComparisonAllowed,true)
  assert.equal(complete.delta.citedRate,1)
})

test('opaque provider redirect is neither a miss nor a competing domain, including mixed panels',()=>{
  const redirect='https://vertexaisearch.cloud.google.com/grounding-api-redirect/opaque'
  const raw={modelVersion:'gemini-test',responseId:'id-1',createTime:'2026-01-01T00:00:00Z',candidates:[
    {finishReason:'STOP',content:{role:'model',parts:[{text:'Angle the shade.'}]},
      groundingMetadata:{groundingChunks:[{web:{uri:redirect}}],groundingSupports:[{groundingChunkIndices:[0]}]}}]}
  const {patch}=previewGeoImport({question,url},JSON.stringify(raw))
  const flow=run(patch.observations)
  assert.equal(flow.next.action,'check_sources')
  assert.equal(flow.facts.citations.valid,null)
  assert.equal(flow.facts.citations.incomplete,1)
  assert.equal(flow.facts.citations.groups.length,0)
  assert.ok(flow.warnings.some(line=>line.includes('中转链接')))
  const report=review([make(1,{citations:[redirect,url]})])
  const after=report.groups[0].after
  assert.deepEqual([after.valid,after.pendingDestinations,after.cited],[0,1,null])
  assert.doesNotMatch(JSON.stringify(report),/vertexaisearch|opaque/)
})

test('future observations are rejected before any numerator or follow-up date is computed',()=>{
  const future=make(1,{date:'2099-01-01'})
  assert.throws(()=>run([future]),/采样日期/)
  assert.throws(()=>parseWorkflowInput('geo',JSON.stringify({...initial,observations:[future]})),/采样日期/)
  assert.throws(()=>preview([future]))
  assert.throws(()=>review([future]),error=>error.issue?.record===1&&/采样日期/.test(error.message))
  const clock=new Date(2026,3,1,0,1)
  assert.equal(observationDateError('2026-04-01',clock),null)
  assert.match(observationDateError('2026-04-02',clock),/不能晚于/)
  assert.match(observationDateError('2026-02-29',clock),/有效/)
})
