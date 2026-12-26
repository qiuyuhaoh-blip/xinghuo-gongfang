import test from 'node:test'
import assert from 'node:assert/strict'
import {searchEvidence} from '../public/opportunities.mjs'
import {businessErrors,businessLines,suppressedLines,validateBusiness} from '../public/business.mjs'
import translations from '../public/i18n-business.mjs'

const suffix=' | US | mobile | all'
const scope='2026-01-01..2026-02-25'+suffix
const recentScope='2026-01-29..2026-02-25'+suffix
const priorScope='2026-01-01..2026-01-28'+suffix
const gsc='Top queries,Clicks,Impressions,Position\n'
const rows=[
  'Book at Another Studio,0,950,3',
  'Winter workshop,0,540,5',
  'How to trim clay,0,270,7',
  'Book a workshop,0,200,13',
  'Class prices,0,80,8'
]
const rules={
  excludeTerms:['another studio'],buyTerms:['book','prices'],recentScope,priorScope,
  recent:[
    {query:'Book a workshop',impressions:130,priorImpressions:70},
    {query:'Winter workshop',impressions:0,priorImpressions:540},
    {query:'How to trim clay',impressions:150}
  ]
}
function run(business,keyword='',lines=rows,other={}){
  return searchEvidence({scope,business,keyword,gsc:gsc+lines.join('\n'),...other},[])
}

test('prioritizes a current buyer query and separates excluded and dormant terms',()=>{
  const q=run(rules)
  assert.equal(q.focus.query,'Book a workshop')
  assert.equal(q.band,'content')
  assert.equal(q.eligible,3)
  assert.equal(q.zeroClick,5)
  assert.equal(q.business.total,5)
  assert.deepEqual(q.business.counts,{excluded:1,inactive:1,active:2,unknown:1,duplicate:0})
  assert.equal(q.business.priority,'prioritize')
  assert.equal(q.business.focus.priorImpressions,70)
  assert.equal(q.business.focus.recentImpressions,130)
  assert.deepEqual(q.business.suppressed.map(row=>row.status),['excluded','inactive'])
  assert.equal(q.business.suppressed[0].excludeTerm,'another studio')
  assert.equal(q.business.suppressed[1].priorImpressions,540)
  assert.equal(q.business.suppressed[1].recentImpressions,0)
  assert.ok(q.business.suppressed.every(row=>row.priority==='hold'))
  assert.equal(q.business.queue.find(row=>row.query==='Class prices').recentImpressions,null)
  assert.equal(q.business.queue.find(row=>row.query==='How to trim clay').priorImpressions,null)
  for(const list of [q.top,q.queue,q.business.queue]){
    assert.deepEqual(list.map(row=>row.query),q.queue.map(row=>row.query))
    assert.ok(list.every(row=>!row.query.includes('Another')&&!row.query.includes('Winter')))
  }
})

test('a pinned blocked or unknown query cannot silently select an alternative',()=>{
  for(const [key,reason] of [['Book at Another Studio','excluded'],['Winter workshop','inactive'],['Missing','not_found']]){
    const q=run(rules,key)
    assert.equal(q.focus,null)
    assert.equal(q.band,null)
    assert.equal(q.business.priority,'hold')
    assert.equal(q.business.blocked,true)
    assert.equal(q.business.reason,reason)
    assert.equal(q.queue.length,3)
  }
  const q=run({excludeTerms:['class']},'',['class,0,100,5'])
  assert.equal(q.focus,null)
  assert.equal(q.eligible,0)
  assert.deepEqual(q.top,[])
  assert.deepEqual(q.queue,[])
  assert.equal(q.business.blocked,true)
})

test('screen every row before truncating the preview and keep pinned decisions visible',()=>{
  const list=Array.from({length:50},(_,i)=>'Trial '+i+',0,'+(200-i)+',2')
  const excluded=run({excludeTerms:['trial']},'Trial 48',list)
  assert.equal(excluded.business.suppressed.length,25)
  assert.equal(excluded.business.suppressed[0].query,'Trial 48')
  assert.equal(excluded.business.counts.excluded,50)
  const q=run(rules,'',[...list,...rows])
  assert.equal(q.queue.length,25)
  assert.equal(q.queue[0].query,'Book a workshop')
  assert.equal(q.business.counts.unknown,51)
  assert.equal(q.business.counts.inactive,1)
  assert.equal(q.business.counts.excluded,1)
  const pinned=run(rules,'Trial 47',[...list,...rows])
  assert.equal(pinned.focus.query,'Trial 47')
  assert.equal(pinned.business.focus.query,pinned.queue[0].query)
  assert.equal(pinned.business.priority,'investigate')
})

test('only submitted phrase rules normalize case, full-width forms and word boundaries',()=>{
  const q=run({excludeTerms:['art','another studio','陶艺','c++']},'',[
    'Art,0,122,8','cart,0,121,8','mixed arts,0,120,8','ＡＮＯＴＨＥＲ-studio class,0,119,8',
    'artful,0,118,7','新手陶艺课程,0,117,9','c++ class,0,116,8','c class,0,115,8'
  ])
  assert.deepEqual(q.queue.map(row=>row.query),['cart','mixed arts','artful','c class'])
  assert.equal(q.business.counts.excluded,4)
  const exact=run({recentScope,recent:[{query:'winter workshop',impressions:0}]},'Winter workshop')
  assert.equal(exact.business.focus.status,'unknown')
  assert.equal(exact.business.unmatched,1)
  assert.equal(exact.business.counts.inactive,0)
})

test('duplicates, mismatched pages, weak search signals and missing dates cannot get top priority',()=>{
  const pair=run(rules,'Book a workshop',[...rows,rows[3]])
  assert.equal(pair.business.reason,'duplicate')
  assert.equal(pair.business.counts.duplicate,2)
  assert.equal(pair.focus,null)
  const path='/guides'
  const matchScope=s=>s.replace(' | all',' | '+path)
  const mismatch=run({...rules,recentScope:matchScope(recentScope),priorScope:matchScope(priorScope)},'',rows,
    {url:'https://studio.example/other',scope:matchScope(scope)})
  assert.equal(mismatch.pageMatch,false)
  assert.equal(mismatch.business.priority,'hold')
  const small=run(rules,'Book a workshop',rows,{minImpressions:'300'})
  assert.equal(small.business.priority,'observe')
  const terms=run({buyTerms:['book']},'Book a workshop',rows,{scope:''})
  assert.equal(terms.business.priority,'investigate')
  assert.equal(terms.business.focus.recentImpressions,null)
  assert.equal(terms.business.counts.unknown,5)
  assert.equal(terms.business.blocked,false)
  assert.equal(run(undefined).business,undefined)
})

test('reject malformed rules, dates, mismatched filters, overlaps and ambiguous zeroes',()=>{
  const invalid=[
    null,false,'',[],{}, {campaign:['trial']},{buyTerms:'trial'},{buyTerms:[]},
    {buyTerms:[' ']},{excludeTerms:['art\nstudio']},{buyTerms:Array(101).fill('abc')},
    {buyTerms:['a'.repeat(121)]},{excludeTerms:['é','e\u0301']},
    {recent:rules.recent},{recent:[]},{recentScope},{priorScope},{...rules,recent:null},
    {...rules,recentScope:recentScope.replace('US','GB')},
    {...rules,recentScope:recentScope.replace('02-25','02-24')},
    {...rules,recentScope:recentScope.replace('01-29','01-32')},
    {...rules,priorScope:priorScope.replace('mobile','desktop')},
    {...rules,priorScope:priorScope.replace('01-28','01-29')},
    {...rules,priorScope:priorScope.replace('01-01','01-02')},
    {...rules,priorScope:priorScope.replace('01-01..2026-01-28','2025-12-31..2026-01-27')},
    {recentScope,recent:rules.recent},
    {...rules,recent:[rules.recent[0],rules.recent[0]]},
    ...[null,{},{query:'ok'},{query:'ok',impressions:0,extra:1},
      ...[null,'0',-1,Number.MAX_SAFE_INTEGER+1,1.2,NaN,Infinity,false].map(impressions=>({query:'ok',impressions}))]
      .map(item=>({...rules,recent:[item]}))
  ]
  assert.equal(validateBusiness(undefined),undefined)
  for(const item of invalid)assert.throws(()=>validateBusiness(item,scope),
    error=>Object.values(businessErrors).includes(error.message),JSON.stringify(item))
  for(const target of ['','wrong',scope.replace('01-01','02-01'),scope.replace('US','?')]){
    assert.throws(()=>validateBusiness(rules,target))
  }
})

test('business summaries use reviewed UI strings, show the denominator and keep exclusions local',()=>{
  const q=run(rules)
  for(const [key,values] of Object.entries(translations)){
    assert.equal(values.length,8,key)
    assert.ok(values.every(v=>typeof v==='string'&&v.trim()),key)
    for(const v of values)assert.deepEqual(v.match(/\{\d+\}/g)?.sort(),key.match(/\{\d+\}/g)?.sort(),key)
  }
  for(const key of Object.values(businessErrors))assert.ok(translations[key],key)
  for(let i=0;i<8;i++){
    const translator=(key,...args)=>{
      assert.ok(translations[key],key)
      return translations[key][i].replace(/\{(\d+)\}/g,(_,n)=>args[n])
    }
    for(const b of [q.business,run(rules,'Winter workshop').business,run(rules,'Class prices').business,run(rules,'Book at Another Studio').business]){
      const text=businessLines(b,translator).join('\n')
      assert.doesNotMatch(text,/Another Studio|undefined|null/i)
      assert.match(text,/5/)
    }
  }
  assert.deepEqual(businessLines(null),[])
})

test('check recent totals only against periods that contain them',()=>{
  const observations=(impressions,priorImpressions)=>({...rules,recent:[{query:'Winter workshop',impressions,priorImpressions}]})
  const mismatch=error=>error.message===businessErrors.conflict
  assert.throws(()=>run(observations(541,0)),mismatch)
  assert.throws(()=>run(observations(10,531)),mismatch)
  assert.throws(()=>run(observations(0,550)),mismatch)
  assert.throws(()=>run(observations(0,550),'',rows,{scope:recentScope}),mismatch)
  assert.doesNotThrow(()=>run(observations(540,5000),'',rows,{scope:recentScope}))
  const partial='2026-01-12..2026-02-25'+suffix
  assert.doesNotThrow(()=>run(observations(20,555),'',rows,{scope:partial}))
  assert.throws(()=>run(observations(541,555),'',rows,{scope:partial}),mismatch)
  const q=run(observations(541,555),'',[...rows,rows[1]])
  assert.equal(q.business.counts.duplicate,2)
  assert.equal(q.business.suppressed.find(x=>x.status==='duplicate').recentImpressions,null)
})

test('whole words and single CJK characters avoid broad substring exclusions',()=>{
  const q=run({excludeTerms:['tea','杯','陶艺课','art class']},'',[
    'tea box,0,310,4','steamer,0,300,4','teapot,0,290,4','TEA-set,0,280,4',
    '杯,0,250,4','茶杯,0,240,4','杯 套装,0,230,4','学生陶艺课程,0,202,4',
    'cart class,0,196,4','art classroom,0,193,4','art class online,0,190,4'
  ])
  assert.deepEqual(q.queue.map(row=>row.query),['steamer','teapot','茶杯','cart class','art classroom'])
  assert.equal(q.business.counts.excluded,6)
})

test('suppressed queries are available in a separate, bounded local preview',()=>{
  const q=run(rules)
  assert.equal(suppressedLines(q.business).length,2)
  assert.deepEqual(suppressedLines(),[])
  assert.deepEqual(suppressedLines(run({excludeTerms:['missing']}).business),[])
  const list=Array.from({length:50},(_,i)=>'Trial '+i+',0,'+(200-i)+',2')
  const many=run({excludeTerms:['trial']},'Trial 48',list)
  const dup=run(rules,'Book a workshop',[...rows,rows[3]])
  for(let i=0;i<8;i++){
    const translator=(key,...args)=>{
      assert.ok(translations[key],key)
      return translations[key][i].replace(/\{(\d+)\}/g,(_,n)=>args[n])
    }
    const [excluded,inactive]=suppressedLines(q.business,translator)
    assert.match(excluded,/Book at Another Studio/)
    assert.match(excluded,/another studio/)
    assert.match(inactive,/Winter workshop/)
    assert.match(inactive,/540/)
    assert.match(inactive,/\b0\b/)
    assert.match(suppressedLines(dup.business,translator)[0],/Book a workshop/)
    const preview=suppressedLines(many.business,translator)
    assert.equal(preview.length,26)
    assert.match(preview[0],/Trial 48/)
    assert.match(preview.at(-1),/25/)
  }
})
