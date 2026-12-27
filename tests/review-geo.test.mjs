import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {demoReview,runReview} from '../public/review/index.mjs'
import {decodeTable,decodeInput,mergeSources} from '../public/review/input.mjs'
import assert from 'node:assert/strict'
import {reviewGeo,geoExample} from '../public/review/geo.mjs'
import {parseCSV} from '../public/lab.mjs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import dictionary from '../public/review/geo-i18n.mjs'

const url='https://desk.example/guides/lighting'
const question='How do I position a reading lamp?'
const context={url,changedAt:'2026-02-01',question,brand:'Birch Books'}
const row={date:'2026-01-30',engine:'Demo',mode:'Search',region:'GB',question,
  answer:'Birch Books says to check glare first.',citations:'NONE'}
const after={...row,date:'2026-02-04',answer:'Turn the lamp away from your eyes.',citations:url+'#step'}
const run=(rows,opts={})=>reviewGeo(rows,{...context,...opts})

test('example works with the shared comma parser, reports a real denominator and is immutable',()=>{
  const [keys,...items]=parseCSV(geoExample,',')
  const rows=items.map(values=>Object.fromEntries(keys.map((k,i)=>[k,values[i]])))
  const original=structuredClone(rows)
  const result=run(rows)
  assert.equal(result.state,'compared')
  assert.deepEqual(rows,original)
  assert.deepEqual([result.groups[0].before.valid,result.groups[0].after.valid],[2,2])
  assert.deepEqual([result.groups[0].before.cited,result.groups[0].after.cited],[0,1])
  assert.ok(result.warnings.some(note=>note.includes('多日复测')))
  for(const metric of result.metrics)for(const key of ['label','before','after','delta'])assert.equal(typeof metric[key],'string')
})

test('unmeasured vs explicit zero, mentions, correctness and citations stay separate',()=>{
  assert.equal(run([]).state,'waiting')
  const single=run([row])
  assert.equal(single.state,'review')
  assert.equal(single.groups[0].before.cited,0)
  assert.equal(single.groups[0].before.mentionedOnly,1)
  assert.equal(single.groups[0].after,null)
  const rows=[row,{...row,answer:'Read an alternative.',citations:'https://elsewhere.example/ref|'+url+'?v=2',correct:'false'},
    {...after,correct:'true',citations:[url+'#a',url+'#b']},{...after,answer:'Birch Books suggests a lamp.',citations:'[]'}]
  const result=run(rows)
  const {before,after:post}=result.groups[0]
  assert.deepEqual([before.valid,before.cited,before.mentionedOnly,before.incorrect,before.unverified],[2,0,1,1,1])
  assert.deepEqual([post.valid,post.cited,post.mentionedOnly,post.incorrect,post.unverified],[2,1,1,0,1])
  assert.equal(post.citedRate,0.5)
  assert.ok(result.warnings.some(warning=>warning.endsWith(' 2')))
  assert.deepEqual(before.reviewRows.incorrect,[2])
  assert.equal(result.metrics.find(m=>m.label.includes('引用目标页')).delta,'—')
  assert.ok(!result.metrics.some(m=>m.label.includes('Wilson')))
  assert.equal(run(rows,{brand:''}).groups[0].after.mentionedOnly,null)
  assert.doesNotMatch(JSON.stringify(result),/Turn the lamp|elsewhere|\?v=2|Read an alternative|glare first/)
  const unknown=run([{...row,citations:''}]).groups[0].before
  assert.deepEqual([unknown.valid,unknown.missing,unknown.cited,unknown.citedRate],[0,1,null,null])
})

test('latest incomplete day blocks deltas, change day excluded, older rounds retained and scoped',()=>{
  const rows=[after,row,{...row,date:'2026-01-15',citations:url},
    {...row,date:context.changedAt},{...after,date:'2026-02-07',citations:undefined},
    {...after,date:'2026-02-07',citations:url,answer:'Check the shade.'}]
  const res=run(rows)
  assert.equal(res.state,'review')
  const group=res.groups[0]
  assert.deepEqual(group.rounds.map(r=>r.date),['2026-01-15','2026-01-30','2026-02-04','2026-02-07'])
  assert.equal(group.before.date,'2026-01-30')
  assert.deepEqual([group.after.valid,group.after.cited,group.after.missing],[1,1,1])
  assert.ok(res.metrics.every(m=>m.delta==='—'))
  assert.ok(res.warnings.length)
  assert.ok(res.nextSample.some(q=>q.question===question&&q.after==='2026-02-07'))
  assert.ok(!res.groups[0].rounds.some(r=>r.date===context.changedAt))
  assert.equal(run([{...row,date:context.changedAt}]).state,'waiting')
})

test('distinct engines, places or modes cannot manufacture a comparison or a pooled rate',()=>{
  for(const key of ['engine','region','mode']){
    const other={...after,[key]:'Another'}
    const result=run([row,other])
    assert.equal(result.state,'review')
    assert.equal(result.groups.length,2)
    assert.ok(result.metrics.every(m=>m.delta==='—'))
    const mixed=run([row,after,other])
    assert.equal(mixed.state,'compared')
    assert.equal(mixed.groups.filter(g=>g.state==='compared').length,1)
    assert.ok(mixed.warnings.length)
    assert.ok(mixed.metrics.some(m=>m.label.includes('Another')))
    assert.notEqual(run([{...row,[key]:''},{...after,[key]:''}]).state,'compared')
  }
  assert.throws(()=>run([row,{...after,question:'SECRET OTHER QUESTION'}]),e=>!e.message.includes('SECRET'))
  assert.throws(()=>run([row,{...after,url:'https://desk.example/wrong'}]))
})

test('duplicate copies are not new trials and conflicts cannot be resolved by import order',()=>{
  const dup={...after,id:'other',answer:after.answer+' ',citations:url+'#other'}
  const res=run([row,row,after,dup])
  assert.deepEqual([res.groups[0].before.valid,res.groups[0].after.valid],[1,1])
  assert.ok(res.warnings.length)
  assert.throws(()=>run([{...row,id:'one'},{...row,id:'one',answer:'Different answer'}]))
  assert.throws(()=>run([row,{...row,correct:false}]))
  assert.throws(()=>run([{...row,id:'one'},{...after,id:'one'}]))
})

test('malformed input is rejected without exposing a cell, a URL or raw text',()=>{
  for(const patch of [{date:'2026-02-29'}, {date:'2026-02-31'}, {id:'a'.repeat(81)},
    {mode:'https://other.example'}, {correct:'private'}, {citations:['']},
    {citations:url+'||'+url}, {citations:'ftp://other.example'}, {citations:'javascript:private'},
    {citations:'https://pass@bookshop.example/'},{citations:['https://elsewhere.example',null]},
    {citations:false},{answer:'a'.repeat(16001)}]){
    assert.throws(()=>run([{...row,...patch}]),e=>!/(?:private|bookshop|https?:|elsewhere|lamp|Birch)/.test(e.message))
  }
  assert.throws(()=>run([row],{changedAt:'2026-09-31'}))
  assert.throws(()=>run(Array(101).fill(row)))
})

test('all locale columns interpolate once and only the intended data fields survive translation',()=>{
  const slots=s=>s.match(/\{\d+\}/g)?.sort()||[]
  for(const [key,columns] of Object.entries(dictionary)){
    assert.equal(columns.length,8,key)
    for(const text of columns)assert.deepEqual(slots(text),slots(key))
  }
  try{
    for(const [i,lang] of Object.keys(languages).entries()){
      setLocale(lang)
      for(const [key,columns] of Object.entries(dictionary))assert.equal(t(key),columns[i-1]??key)
      for(const rows of [[],[row],[row,after],[{...row,mode:'local-corpus'},{...after,mode:'local-corpus'}],[row,after,after,{...after,date:context.changedAt}],
        [{...row,correct:false},after],[{...row,citations:''}],[{...row,region:''}]]){
        const out=reviewGeo(rows,context,t)
        const text=JSON.stringify(out)
        assert.doesNotMatch(text,/\{\d+\}|glare first|your eyes/)
        if(['en','ko','es','fr','de','pt-BR'].includes(lang))assert.doesNotMatch(text,/\p{Script=Han}/u)
      }
    }
  }finally{setLocale('zh-CN')}
})

test('a single fixed question can come from the rows, a second question cannot be folded into it',()=>{
  const direct=run([row,after],{question:''})
  assert.equal(direct.state,'compared')
  assert.equal(direct.nextSample[0].question,question)
  assert.throws(()=>run([row,{...after,question:'Different question?'}],{question:undefined}))
  assert.throws(()=>run([{...row,question:''},after],{question:' '}))
})

test('a local material check never becomes an online citation or shares an online denominator',()=>{
  const offline={...row,mode:'local-corpus',citations:[url],id:'local-before'}
  const repeat={...after,mode:'local-corpus',citations:[],id:'local-after'}
  const cross=run([offline,after])
  assert.equal(cross.state,'review')
  assert.equal(cross.groups.length,2)
  const separate=run([offline,repeat,row,after])
  const local=separate.groups.find(g=>g.local)
  const online=separate.groups.find(g=>!g.local)
  assert.equal(separate.groups.length,2)
  assert.equal(local.before.cited,1)
  assert.equal(local.after.cited,0)
  assert.equal(online.before.cited,0)
  assert.equal(online.after.cited,1)
  assert.ok(separate.warnings.some(message=>message.includes('本机')))
  assert.equal(separate.nextSample.filter(task=>task.local).length,1)
  const localOnly=run([offline,repeat])
  assert.ok(localOnly.headline.includes('本机'))
  assert.ok(run([offline,repeat,after]).headline.includes('本机'))
  assert.equal(localOnly.groups[0].delta,null)
  assert.equal(run([row,after]).groups[0].delta,null)
  assert.equal(localOnly.groups[0].rateComparisonAllowed,false)
  assert.deepEqual(run([row,after]).groups[0].rateComparisonBlockedBy,['small_sample'])
  assert.ok(!JSON.stringify(localOnly).includes('glare first'))
  assert.equal(run([offline,{...repeat,citations:''}]).groups[0].delta,null)
  assert.equal(run([offline,{...repeat,citations:''}]).groups[0].after.cited,null)
})

test('both growth guides reproduce the three built-in datasets, GEO rates and next sampling question',()=>{
  for(const path of ['../docs/增长复盘.md','../docs/en/growth-review.md']){
    const guide=readFileSync(new URL(path,import.meta.url),'utf8').replace(/\r\n/g,'\n')
    const fences=[...guide.matchAll(/^```(\w+)\n([\s\S]*?)^```$/gm)]
    const examples=type=>fences.filter(([,kind])=>type===kind).map(([,kind,body])=>body)
    const config=decodeInput(examples('json')[0])
    const tables=examples('csv').map(decodeTable)
    assert.equal(tables.length,3)
    const input=mergeSources(config,tables)
    assert.deepEqual(input,demoReview())
    assert.equal(runReview(config).status,'waiting')
    const report=runReview(input)
    assert.equal(report.studied,3)
    const [group]=report.sections.geo.groups
    assert.equal(group.delta,null)
    assert.deepEqual([group.before.cited,group.after.cited],[0,1])
    assert.equal(report.sections.geo.nextSample[0].question,question)
  }
})

test('local forward and reverse copies count once, model changes and search results stay separate',()=>{
  const engine='Ollama/demo:latest#502271cedf5d435a'
  const before={...row,engine,mode:'local-corpus',region:'local',citations:[url],
    id:'2026-01-30-forward-02f7d46b2268d7d0'}
  const reverse={...before,id:'2026-01-30-reverse-02f7d46b2268d7d0'}
  const later={...before,date:'2026-02-04',id:'2026-02-04-forward-02f7d46b2268d7d0'}
  const changedModel={...later,engine:'Ollama/demo:latest#c9771eb4c601de15'}
  const data=[row,after,before,reverse,later,changedModel]
  const {geo}=runReview({...context,geo:data}).sections
  assert.equal(geo.groups.length,3)
  const local=geo.groups.find(g=>g.engine===engine)
  assert.equal(local.local,true)
  assert.deepEqual(local.rounds.map(r=>r.valid),[1,1])
  assert.equal(local.delta,null)
  assert.deepEqual([local.before.cited,local.after.cited],[1,1])
  assert.equal(geo.groups.find(g=>g.engine===changedModel.engine).delta,null)
  assert.equal(geo.groups.find(g=>!g.local).delta,null)
  assert.equal(geo.nextSample.filter(task=>task.local).length,2)
})

test('recommendations address verified online source gaps and never infer a gap from offline material',()=>{
  const checked={...row,correct:true}
  const mention={...checked,date:after.date}
  const noMention={...mention,answer:'Check reflections from your seat.'}
  assert.match(run([checked,mention]).next,/提到品牌/)
  assert.match(run([checked,noMention]).next,/漏答/)
  const local=[checked,noMention].map(r=>({...r,mode:'local-corpus'}))
  assert.doesNotMatch(run(local).next,/漏答|提到品牌/)
  assert.doesNotMatch(run([checked,{...noMention,citations:''}]).next,/漏答|提到品牌/)
  assert.equal(run([checked,noMention].map(r=>({...r,region:'?'}))).state,'review')
})
