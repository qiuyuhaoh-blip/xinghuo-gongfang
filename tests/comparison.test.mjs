import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {compareInputs,samplePair} from '../public/comparison.mjs'
import {comparisonText} from '../public/comparison-view.mjs'
import {runWorkflow,workflows} from '../public/workflow.mjs'
import {runCLI} from '../guild.mjs'

const compare=(change,id='search')=>{
  const {before,after}=samplePair(id)
  change?.(after,before)
  return compareInputs(id,before,after)
}
async function cli(args,pair){
  const lines=[]
  const code=await runCLI([...args,'--json'],{port:-1,stdin:Readable.from([JSON.stringify(pair)??'']),stdout:s=>lines.push(s),stderr:assert.fail})
  assert.equal(lines.length,1)
  return {code,...JSON.parse(lines[0])}
}

test('follow-up is offline, uses both raw inputs and reports separate denominators',async()=>{
  const pair=samplePair('search')
  const original=structuredClone(pair)
  const r=compareInputs('search',pair.before,pair.after)
  assert.deepEqual(pair,original)
  assert.equal(r.usesModel,false)
  assert.equal(r.sample,true)
  assert.equal(r.status,'review')
  const {page,queries,citations}=r.sections
  assert.equal(page.rows.find(x=>x.key==='description').before,null)
  assert.ok(page.rows.find(x=>x.key==='description').after)
  assert.deepEqual(queries.rows.find(x=>x.key==='clicks'),{key:'clicks',before:0,after:3})
  assert.equal(queries.rows.find(x=>x.key==='ctr').after,0.012)
  assert.deepEqual(citations.rows[0],{key:'cited',before:1,after:1})
  assert.equal(citations.context.afterN,2)
  assert.ok(!JSON.stringify(r).includes(pair.before.observations[0].answer))
  assert.match(comparisonText(r),/不能证明/)
  for(const id of Object.keys(workflows)){
    const result=await cli(['compare',id,'--sample'])
    assert.equal(result.code,0)
    assert.deepEqual(result.sections,compare(null,id).sections)
  }
  const {code,ok,...actual}=await cli(['compare','search','--stdin'],pair)
  assert.equal(code,0)
  assert.deepEqual(actual,r)
})

test('clients must stop on a different page, mixed fixtures or missing evidence',async()=>{
  assert.equal(compare(a=>a.url='https://other.example/page').reason,'url')
  assert.equal(compare(a=>a.page='').reason,'incomplete')
  const real={url:'https://example.org',page:'# Notes\n\nMy test.'}
  assert.equal(compareInputs('seo',real,{...real,sample:true}).reason,'sample')
  const pair=samplePair('queries')
  pair.after.scope=pair.before.scope
  const waiting=await cli(['compare','queries','--stdin'],pair)
  assert.equal(waiting.code,3)
  assert.equal(waiting.sections.queries.reason,'dates')
  for(const bad of [{}, {before:real,after:{facts:{}}},{...pair,extra:true}]){
    assert.equal((await cli(['compare','queries','--stdin'],bad)).code,1)
  }
  assert.equal((await cli(['compare','search','--sample','--stdin'])).code,1)
  const duplicate='{"before":{},"before":'+JSON.stringify(pair.before)+',"after":'+JSON.stringify(pair.after)+'}'
  const code=await runCLI(['compare','queries','--stdin','--json'],{port:-1,stdin:Readable.from([duplicate]),stdout:()=>{}})
  assert.equal(code,1)
})

test('different date windows, duplicate queries and missing filters cannot produce a traffic trend',()=>{
  const cases=[
    ['keyword',a=>a.keyword='书页反光'],['missing',a=>a.keyword='absent'],
    ['duplicate',a=>a.gsc+='\n夜读阅读灯怎么摆,10,100,1'],
    ['scope',a=>a.scope='Jan · all devices'],['scope',a=>a.scope='2026-02-30..2026-03-29 | demo | mobile | page'],
    ['filters',a=>a.scope=a.scope.replace('mobile','desktop')],
    ['dates',a=>a.scope=a.scope.replace('02-25','02-24')],
    ['dates',(a,b)=>a.scope=b.scope],['dates',a=>a.scope='2026-01-18..2026-02-14 | demo | mobile | /guides/reading-lamp']
  ]
  for(const [reason,edit] of cases){
    const {page,queries}=compare(edit).sections
    assert.equal(page.state,'compared')
    assert.deepEqual(queries,{state:'skipped',reason})
  }
  const switched=compare(a=>a.page='# Short\n\nOnly Markdown.')
  assert.equal(switched.sections.page.reason,'format')
  assert.equal(switched.sections.queries.state,'compared')
})

test('different questions, brands and sampling conditions cannot share a denominator',()=>{
  const cases=[
    ['question',a=>a.question+=' More?'],['brand',a=>a.brand='Changed'],
    ['missing',a=>a.observations=[]],['incomplete',a=>delete a.observations[1].citations],
    ['cohort',a=>a.observations.forEach(o=>o.mode='other')],
    ['cohort',(a,b)=>[...a.observations,...b.observations].forEach(o=>delete o.region)],
    ['multiple',a=>a.observations[1].engine='other'],
    ['chronology',a=>a.observations.forEach(o=>o.date='2026-01-29')]
  ]
  for(const [reason,edit] of cases){
    assert.deepEqual(compare(edit).sections.citations,{state:'skipped',reason})
  }
  const r=compare(a=>a.observations.pop())
  assert.equal(r.sections.citations.context.afterN,1)
  assert.match(comparisonText(r),/1 \/ 2 → 1 \/ 1/)
})

test('relative canonical links use the page base and a mismatch blocks suggested edits',()=>{
  const inspect=base=>runWorkflow('seo',{url:'https://example.org/desk',page:'<html><head>'+base+'<link rel="canonical" href="desk#section"></head><body><h1>Desk</h1><p>Notes.</p></body></html>'})
  assert.equal(inspect('').facts.page.gate,null)
  const outside=inspect('<base href="https://other.example/">')
  assert.equal(outside.next.action,'check_indexing')
  assert.deepEqual(outside.facts.page.changes,[])
  assert.throws(()=>runWorkflow('seo',{url:'https://example.org/',page:'Consultas principales,Clics,Impresiones\nmesa,1,5'}),/查询表/)
})

test('a topical word beats function words or a partial match, with no automatic verification',()=>{
  const result=runWorkflow('geo',{url:'https://example.org',question:'What is the brightness?',
    page:'<p>This is the complete edition.</p><p>Antibrightness.</p><p>Brightness varies.</p>'})
  const answer=result.facts.answer
  assert.equal(answer.source.paragraph,3)
  assert.deepEqual(answer.source.shared,['brightness'])
  assert.equal(answer.verified,false)
})
