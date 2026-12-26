import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {runWorkflow as run, workflows, sampleInput, handoff} from '../public/workflow.mjs'
import {getCatalog} from '../catalog.mjs'
import {reportHTML} from '../public/markdown.mjs'
import {runCLI} from '../guild.mjs'

const url='https://example.org/shelf'
const seo={url,page:'<html><head><title>书架</title></head><main><h1>书架</h1><p>先量墙面宽度。选靠墙的款式。</p></main></html>'}
const geo={...seo,brand:'小书屋',question:'怎样量墙面宽度？'}
const observation={engine:'A',date:'2025-03-02',answer:'小书屋建议量墙面宽度。',citations:[url+'#sizing']}
async function cli(args,body=''){
  const out=[]
  const code=await runCLI([...args,'--json'],{port:-1,stdin:Readable.from([body]),stdout:s=>out.push(s),stderr:assert.fail})
  assert.equal(out.length,1)
  return {code,...JSON.parse(out[0])}
}

test('every route advertises a valid, runnable plan without a server or login',async()=>{
  const cards=getCatalog()
  const index=await cli(['flows'])
  assert.deepEqual(index.workflows,workflows)
  for(const [id,def] of Object.entries(index.workflows)){
    const result=await cli(['flow',id,'--sample'])
    assert.equal(result.code,0)
    assert.equal(result.usesModel,false)
    assert.equal(result.status,'review')
    assert.match(result.markdown,/模拟材料/)
    assert.deepEqual(result.steps.map(s=>s.id),def.steps.map(s=>s.id))
    for(const step of result.steps)assert.ok(step.check&&step.action&&step.finding)
    for(const card of [...result.deck,...def.steps.map(s=>s.skillId)])assert.ok(cards.some(s=>s.id===card&&s.available))
    const {template}=await cli(['flow',id,'--template'])
    assert.deepEqual(result,await cli(['flow',id,'--stdin'],JSON.stringify(template)))
    assert.deepEqual(template,sampleInput(id))
  }
})
test('missing fields stop AI before attempting a connection and retain completed steps',async()=>{
  for(const args of [['flow','search'],['play','--flow','search','--confirm']]){
    const r=await cli([...args,'--stdin'],JSON.stringify(seo))
    assert.equal(r.code,3)
    assert.equal(r.next.action,'supply')
    assert.deepEqual(r.next.fields,['question'])
    assert.equal(r.facts.page.h1[0],'书架')
    assert.throws(()=>handoff(r),/材料不全/)
  }
  assert.equal((await cli(['play','--flow','seo','--stdin'],JSON.stringify(seo))).code,1)
  assert.equal((await cli(['play','--flow','seo','--deck','ads-create','--stdin','--confirm'],JSON.stringify(seo))).code,1)
  assert.equal((await cli(['flow','geo','--raw','--url',url,'--question',geo.question],'<h1>题目</h1>')).code,3)
})
test('raw HTML and query TSV are supported, and ambiguous sources are rejected',async()=>{
  const r=await cli(['flow','seo','--raw','--url',url],seo.page)
  assert.equal(r.facts.page.changes[0].after,'先量墙面宽度。')
  const q=await cli(['flow','queries','--raw'],'查询\t点击\t展示\t排名\n产品\t0\t5\t9')
  assert.equal(q.facts.queries.focus.query,'产品')
  for(const args of [['flow','search','--raw','--sample'],['flow','seo','--stdin','--brand','a'],['flow','constructor','--sample'],['flow','geo','--raw','--keyword','a'],['flow','seo','--stdin']]){
    assert.equal((await cli(args,'not-json')).code,1)
  }
})
test('a candidate is a single row, missing counts stay unknown, exact filters are honored',()=>{
  const gsc='Top queries,Clicks,Impressions,Position\nbad,12,9,1\nunknown,,880,2\nx,0,0,3\nshelf,2,150,9\nbooks,0,45,4\nlamp,0,66,6'
  const q=run('queries',{gsc})
  assert.equal(q.facts.queries.skipped,2)
  assert.equal(q.facts.queries.focus.query,'lamp')
  assert.equal(q.facts.queries.zeroClick,2)
  assert.equal(run('queries',{gsc,keyword:'shelf'}).facts.queries.focus.ctr,2/150)
  assert.equal(run('queries',{gsc,keyword:'unknown'}).facts.queries.focus,null)
  assert.equal(run('queries',{gsc,keyword:'wrong'}).next.action,'check_export')
  assert.throws(()=>run('queries',{gsc:'Page,Clicks,Impressions\n/a,0,10'}),/查询维度/)
})
test('indexing conflicts override a copy change and send only a technical check',()=>{
  for(const tag of ['<meta name="googlebot" content="noindex,follow">','<link rel="canonical" href="https://other.example/">']){
    const r=run('search',{...geo,page:seo.page.replace('</head>',tag+'</head>')})
    assert.equal(r.next.action,'check_indexing')
    assert.deepEqual(r.facts.page.changes,[])
    assert.deepEqual(handoff(r).deck,['seo-technical'])
  }
  const r=run('seo',{url,page:'# 标题\n\n纯正文。'})
  assert.deepEqual(r.facts.page.changes,[])
  assert.equal(r.facts.page.hasHead,false)
})
test('absence of a recorded answer, unknown sources and a confirmed empty source panel differ',()=>{
  const none=run('geo',geo)
  assert.equal(none.facts.citations.valid,null)
  assert.equal(none.next.action,'sample_answers')
  assert.equal(none.facts.answer.verified,false)
  assert.equal(none.facts.answer.basis,'literal')
  const r=run('geo',{...geo,observations:[{...observation,citations:undefined},{...observation,citations:[]}]})
  const c=r.facts.citations
  assert.equal(c.valid,1)
  assert.equal(c.incomplete,1)
  assert.equal(c.groups[0].mentioned,1)
  assert.equal(c.groups[0].cited,0)
  assert.equal(c.groups[0].unverified,1)
})
test('citation matching strips only fragments, never credits a lookalike URL or a repeated record',()=>{
  const observations=[observation,observation,
    {...observation,id:'2',citations:[url+'-extra',url+'?v=2','https://example.org.other.example/shelf'],correct:false},
    {...observation,mode:'other',answer:'参考该页面',correct:true},
    {...observation,date:'2025-03-03'},{...observation,region:'fr'},{...observation,engine:'B'}]
  const r=run('geo',{...geo,observations})
  const c=r.facts.citations
  assert.equal(c.valid,6)
  assert.equal(c.groups.length,5)
  assert.equal(c.groups[0].cited,1)
  assert.equal(c.groups[0].valid,2)
  assert.equal(c.groups[0].incorrect,1)
  assert.equal(c.groups[1].mentioned,0)
  assert.equal(c.questionType,'unbranded')
  assert.equal(r.next.action,'verify_claim')
  assert.ok(!JSON.stringify(r).includes(observation.answer))
  assert.equal(run('geo',{...geo,brand:'',observations:[observation]}).facts.citations.groups[0].mentioned,null)
})
test('untrusted inputs stay inert and schema violations do not become observations',()=>{
  const evil='<img src=x onerror=alert(42)>'
  const r=run('geo',{...geo,question:evil,observations:[{...observation,engine:evil}]})
  assert.doesNotMatch(reportHTML(r.markdown),/<img|<script/i)
  for(const data of [{url:'file:///etc/passwd'},{url:'https://someone:password@example.org'},{page:url},{question:42},{foo:1},{sample:'false'},{observations:'text'}]){
    assert.throws(()=>run('geo',{...geo,...data}))
  }
  for(const patch of [{citations:['javascript:alert(1)']},{date:'2026-02-30'},{correct:'true'},{question:'another question'}]){
    assert.throws(()=>run('geo',{...geo,observations:[{...observation,...patch}]}))
  }
})
