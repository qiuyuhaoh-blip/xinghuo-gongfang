import test from 'node:test'
import assert from 'node:assert/strict'
import {runWorkflow} from '../public/workflow.mjs'
import {parseWorkflowInput} from '../public/workflow-input.mjs'
import {workflowDirectory,localReport} from '../public/workflow-report.mjs'
import {compareInputs} from '../public/comparison.mjs'
import {sectionsForDisplay} from '../public/comparison-view.mjs'
import {runBatch} from '../public/batch.mjs'
import {languages,setLocale} from '../public/i18n.mjs'
import {readFileSync} from 'node:fs'

const read=()=>JSON.parse(readFileSync(new URL('../examples/diagnostic.json',import.meta.url)))
const page={url:'https://desk.example/guides/reading',page:'<h1>Reading</h1><p>The Lamp Library</p><p>With indirect lighting, the lamp will not reflect off the paper.</p>',question:'How do I position a lamp?'}
test('a short label does not win a tie against a passage or become evidence on its own',()=>{
  const answer=runWorkflow('geo',page).facts.answer
  assert.equal(answer.source.paragraph,2)
  const empty=runWorkflow('geo',{...page,page:'<p>The Lamp Library</p>'})
  assert.equal(empty.facts.answer.source,null)
  assert.equal(empty.facts.answer.basis,'insufficient')
  assert.equal(empty.next.action,'verify_answer')
})
test('diagnostics are optional, visible to agents and round-trip without human correctness labels',()=>{
  const input=read()
  const checked=parseWorkflowInput('search',JSON.stringify(input)).input
  assert.deepEqual(checked,input)
  for(const lang of Object.keys(languages)){
    setLocale(lang)
    const {inputRules,workflows}=workflowDirectory()
    for(const key of ['business','journey','productFacts']){
      assert.equal(inputRules[key].type,'object')
      assert.ok(workflows.search.inputs[key])
    }
    const r=localReport(runWorkflow('search',checked),checked)
    assert.equal(r.usesModel,false)
    assert.equal(r.facts.queries.business.priority,'prioritize')
    assert.equal(r.focus.keyword,'order reading lamp')
    assert.equal(r.next.action,'verify_product')
    assert.deepEqual(r.facts.productFacts.reviewRows,[1])
    assert.equal(r.facts.citations.groups[0].incorrect,0)
    assert.deepEqual(r.facts.page.changes,[])
    assert.equal(r.facts.journey.diagnosis,'product_discovery')
    if(['en','de','fr','pt-BR','es'].includes(lang))assert.doesNotMatch(r.markdown,/\p{Script=Han}/u)
  }
  setLocale('zh-CN')
})
test('hold excluded targets, suppress drafts and preserve indexing precedence',()=>{
  const r=read();delete r.productFacts;delete r.journey
  r.keyword='lamp museum tickets'
  const held=runWorkflow('search',r)
  assert.equal(held.focus.keyword,null)
  assert.equal(held.next.action,'hold_query')
  assert.deepEqual(held.facts.page.changes,[])
  assert.equal(runWorkflow('search',{...read(),page:'<meta name="robots" content="noindex">'+r.page}).next.action,'check_indexing')
  assert.throws(()=>parseWorkflowInput('search',JSON.stringify({...r,business:{excludeTerms:'x'}})))
  assert.throws(()=>runWorkflow('search',{...r,gsc:''}))
})
test('path diagnostics compare independent session coverage with matching scope',()=>{
  const {journey,url,page}=read()
  const before={journey,url,page}
  assert.equal(runWorkflow('seo',before).next.action,'inspect_journey')
  const after={journey:{...journey,scope:journey.scope.replace('2026-01-29..2026-02-25','2026-02-26..2026-03-25')},url,page}
  const report=compareInputs('seo',before,after)
  assert.equal(report.sections.journey.state,'compared')
  const view=sectionsForDisplay(report).at(-1)
  assert.ok(view.rows.every(r=>r.name))
  assert.ok(view.rows.some(r=>r.a.includes('%')))
  assert.throws(()=>runWorkflow('seo',{...before,outcomeScope:journey.scope,goal:'checkout',sessions:'12',convertingSessions:'1'}))
})
test('a private task list exposes no named evidence and keeps evidence priority alongside business priority',()=>{
  const input=read()
  const hold={...input,keyword:'lamp museum tickets'}
  const ready={...input}
  for(const x of [hold,ready]){delete x.productFacts;delete x.observations;delete x.journey}
  const jobs=[hold,ready,input].map((input,i)=>({id:'job-'+i,workflow:'search',input}))
  const r=runBatch(JSON.stringify(jobs))
  assert.equal(r.items[0].priority,'P1')
  assert.deepEqual(r.items.map(x=>x.id),['job-2','job-1','job-0'])
  assert.equal(r.items[1].commercial,'prioritize')
  assert.doesNotMatch(JSON.stringify(r),/lamp|library|reading|desk\.example/i)
})

test('product-only drafts can be restored before the page has been added',()=>{
  const {productFacts}=read()
  const draft=parseWorkflowInput('geo',JSON.stringify({productFacts}))
  assert.deepEqual(draft.input,{productFacts})
  assert.equal(runWorkflow('geo',draft.input).status,'waiting')
})

test('an unrelated introductory paragraph is not offered as the answer',()=>{
  const report=runWorkflow('geo',{...page,page:'<p>Our studio is open on Saturdays.</p>'})
  assert.equal(report.facts.answer.source,null)
  assert.equal(report.facts.answer.basis,'no_match')
  assert.equal(report.next.action,'verify_answer')
})

test('when two supplied periods partition the full date range, both totals must reconcile',()=>{
  const input=read()
  input.business.recent[1].priorImpressions=2
  assert.throws(()=>runWorkflow('search',input))
  delete input.business.recent[1].priorImpressions
  assert.doesNotThrow(()=>runWorkflow('search',input))
})

test('the guided editor carries exact units, rejects invalid values, and leaves unmeasured dimensions open',async()=>{
  const {commitEditors}=await import('../public/diagnostic-editor.mjs')
  const state={input:{...page,question:'How wide and how long is the Birch lamp?'},editors:{
    productFacts:{name:'Birch lamp',source:'inventory-Q',width:'8.2'}}}
  assert.throws(()=>commitEditors(state))
  const v=state.editors.productFacts
  v.unit='cm'
  commitEditors(state)
  const result=runWorkflow('geo',state.input).facts.productFacts
  assert.deepEqual(result.measurements,[{dimension:'width',value:8.2,unit:'cm'}])
  assert.deepEqual(result.missing,['length'])
  for(const invalid of ['0','-3','5x','0x12','1e2']){
    v.width=invalid
    assert.throws(()=>commitEditors(state))
    assert.equal(state.input.productFacts.items[0].measurements[0].value,8.2)
  }
})
