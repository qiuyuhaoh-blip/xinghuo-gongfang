import test from 'node:test'
import assert from 'node:assert/strict'
import {runWorkflow} from '../public/workflow.mjs'
import captions from '../public/i18n-citations.mjs'

const url='https://bookshop.example/desk'
const page='# Desk lamps\n\nTurn the dial to dim the reading lamp.'
const question='How does a smart lamp dim?'
const initial={url,page,question,brand:'Art',sample:true}
const observed={engine:'Test AI',date:'2026-04-01',region:'CA',mode:'search',answer:'Start with the dial.',citations:[url]}
const run=(rows,overrides={})=>runWorkflow('geo',{...initial,...overrides,observations:rows})
const evidence=(rows,overrides)=>run(rows,overrides).facts.citations

test('a brand must occur in prose as a term, including Unicode equivalents and adjacent CJK text',()=>{
  const cases=[
    ['Art','How does a smart lamp dim?','Start with the dial.',false],
    ['Art','What is an Artful light?','https://art.example/art?ref=Art',false],
    ['Art','Does ART offer a lamp?', 'Start here, then choose an Art lamp.',true],
    ['Café','Is Cafe\u0301 available?', 'CAFÉ has several models.',true],
    ['ART','ＡＲＴ の特徴は？','ＡＲＴのランプ',true],
    ['松林书屋','松林书屋怎么选？','在松林书屋看样品。',true],
    ['스타','스타의 조명은?', '스타에서 확인하세요.',true],
    ['C++','How is C++ priced?', 'See C++ (guide).',true],
    ['A.B', 'Who makes AxB?', 'AxB makes it.',false]
  ]
  for(const [brand,question,answer,hit] of cases){
    const c=evidence([{...observed,answer}],{brand,question})
    assert.equal(c.questionType,hit?'branded':'unbranded',question)
    assert.equal(c.observations[0].mentioned,hit,answer)
    assert.equal(c.groups[0].mentioned,Number(hit),answer)
  }
  const without=evidence([observed],{brand:''})
  assert.equal(without.groups[0].mentioned,null)
  assert.equal(without.questionType,'unknown')
})

test('citation categories preserve exact targets, allow overlap and count each host once per answer',()=>{
  const rows=[
    {...observed,answer:'Art recommends the dial.',correct:false,
      citations:[url+'#how',url+'#why',url+'?v=2','https://other.example/a?q=1','https://other.example/b#p','https://press.example/a']},
    {...observed,answer:'Use the dial from Art.',correct:true,citations:[url+'-other','https://other.example/b']},
    {...observed,answer:'Check a separate source.',citations:['https://bookshop.example.other.example/desk']},
    {...observed,answer:'Try Art.',citations:[]},
    {...observed,answer:'No panel recorded.',citations:undefined}
  ]
  const original=structuredClone(rows)
  const c=evidence(rows)
  assert.deepEqual(rows,original)
  assert.equal(c.valid,4)
  assert.equal(c.incomplete,1)
  assert.deepEqual(c.observations.map(o=>o.sourceType),['target','same_site','external','none'])
  assert.deepEqual(c.observations[0].externalDomains,['other.example','press.example'])
  assert.equal(c.excluded[0].sourceType,'unknown')
  assert.deepEqual(c.excluded[0].missing,['citations'])
  assert.deepEqual(c.reviewRows,{incorrect:[1],unverified:[3,4,5],mentionedOnly:[2,4],unknown:[5]})
  const [g]=c.groups
  assert.deepEqual([g.cited,g.sameSite,g.external,g.none,g.mentioned],[1,2,3,1,3])
  assert.deepEqual([g.correct,g.incorrect,g.unverified],[1,1,2])
  assert.deepEqual(g.topDomains,[
    {domain:'other.example',count:2},
    {domain:'bookshop.example.other.example',count:1},
    {domain:'press.example',count:1}
  ])
  const encoded=JSON.stringify(c)
  for(const row of rows)assert.equal(encoded.includes(row.answer),false)
  assert.doesNotMatch(JSON.stringify(g.topDomains),/[?#\/]/)
})

test('each cohort has its own ranked source list capped at five domains',()=>{
  const links='gfedcba'.split('').map(letter=>'https://'+letter+'.example/path')
  const c=evidence([
    {...observed,citations:links},
    {...observed,citations:[links[0]]},
    {...observed,engine:'Other AI',citations:[links[1]]}
  ])
  assert.deepEqual(c.groups[0].topDomains.map(t=>t.domain),['g.example','a.example','b.example','c.example','d.example'])
  assert.equal(c.groups[0].topDomains[0].count,2)
  assert.deepEqual(c.groups[1].topDomains,[{domain:'f.example',count:1}])
  assert.equal(c.groups[0].external,2)
})

test('duplicate IDs and clashing accuracy labels never silently change results with input order',()=>{
  const a={...observed,id:'row-1',correct:true}
  const changes=[{answer:'A different reply.'},{correct:false},{correct:null},{citations:[]},{citations:undefined}]
  for(const edit of changes){
    const b={...a,...edit}
    for(const rows of [[a,b],[b,a]])assert.throws(()=>evidence(rows),/记录编号或事实标注有冲突/)
  }
  assert.throws(()=>evidence([{...observed,correct:true},{...observed,correct:false}]),/事实标注有冲突/)
  const links=[url,'https://other.example/desk']
  const r=run([{...a,citations:links},{...a,citations:[links[1],url+'#part',url]}, {...a,id:'row-2'}, {...a,date:'2026-04-02'}])
  assert.equal(r.facts.citations.valid,3)
  assert.equal(r.facts.citations.groups.length,2)
  assert.ok(r.warnings.some(w=>w.includes('重复回答')))
})

test('a flagged answer with unknown sources remains actionable outside the citation denominator',()=>{
  const unknown={...observed,answer:'Art lamps have no dial.',correct:false,citations:undefined}
  const r=run([unknown,{...observed,correct:true}])
  const c=r.facts.citations
  assert.deepEqual([c.valid,c.incomplete,c.groups[0].incorrect],[1,1,0])
  assert.equal(c.excluded[0].mentioned,true)
  assert.equal(c.excluded[0].correct,false)
  assert.deepEqual(c.reviewRows.incorrect,[1])
  assert.deepEqual(c.reviewRows.mentionedOnly,[])
  assert.equal(r.next.action,'verify_claim')
  assert.equal(r.steps.find(s=>s.id==='citations').state,'review')
  const only=run([unknown])
  assert.equal(only.facts.citations.status,'unmeasured')
  assert.equal(only.facts.citations.valid,null)
  assert.equal(only.next.action,'verify_claim')
  const partial=evidence([{correct:false}])
  assert.deepEqual(partial.excluded[0].missing,['engine','date','answer','citations'])
  assert.deepEqual(partial.reviewRows.incorrect,[])
  assert.equal(partial.excluded[0].mentioned,null)
})

test('a partially filled record still rejects invalid dates, mismatched questions and malformed sources',()=>{
  for(const record of [{date:'2026-02-31'},{question:'Other?'},{citations:['file:///local']},{citations:'unknown'}]){
    assert.throws(()=>evidence([record]))
  }
})

test('citation messages include all interface languages and preserve substitutions',()=>{
  for(const [label,translations] of Object.entries(captions)){
    assert.equal(translations.length,8,label)
    for(const value of translations){
      assert.ok(value.trim(),label)
      assert.deepEqual(value.match(/\{\d+\}/g)?.sort(),label.match(/\{\d+\}/g)?.sort())
    }
  }
})
