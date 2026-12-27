import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {readFileSync} from 'node:fs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import {captureObservation,observationFile,withoutObservation} from '../public/review/geo-capture.mjs'
import {runReview} from '../public/review/index.mjs'
import {decodeInput} from '../public/review/input.mjs'
import {runCLI} from '../guild.mjs'
import strings from '../public/review/capture-i18n.mjs'

const url='https://desk.example/guides/lighting'
const config={url,changedAt:'2026-02-01',question:'How do I position a reading lamp?',brand:'Birch Books'}
const draft={engine:'Demo',region:'GB',date:'2026-01-25',mode:'Search',answer:'Check for glare.',panel:'unknown',citations:'',correct:''}
const add=(patch={},input=config,lock)=>captureObservation(input,{...draft,...patch},lock)
const before=()=>add({panel:'none',correct:'true'})
const later={date:'2026-02-12',panel:'urls',citations:url+'#detail\nhttps://desk.example/other',correct:'false'}

test('a source panel can be unchecked, checked empty or contain URLs independent of fact checking',()=>{
  assert.equal(add()[0].citations,null)
  assert.equal(add()[0].correct,null)
  assert.deepEqual(before()[0].citations,[])
  assert.equal(before()[0].correct,true)
  const row=add({...later,citations:' '+url+'#detail\r\n\nhttps://desk.example/other '})[0]
  assert.deepEqual(row.citations,[url+'#detail','https://desk.example/other'])
  assert.equal(row.correct,false)
  const pending=runReview({...config,geo:add()}).sections.geo
  assert.equal(pending.groups[0].before.cited,null)
  assert.equal(runReview({...config,geo:before()}).sections.geo.groups[0].before.cited,0)
})

test('observe the exact original question, target and sampling setup without reassigning an old row',()=>{
  const geo=before()
  const input={...config,geo,question:''}
  const rows=add(later,input,url)
  assert.equal(rows.length,2)
  assert.equal(rows[1].question,config.question)
  assert.deepEqual(geo,before())
  assert.throws(()=>add(later,{...input,question:'Another question?'},url))
  assert.throws(()=>add(later,{...input,url:url+'/other'},url))
  assert.throws(()=>observationFile({...input,url:url+'/other'},true,url))
  assert.throws(()=>add({}, {...config,question:' '}))
  assert.throws(()=>add({panel:'none',correct:'true'},input,url))
  assert.equal(add({...later,engine:'Other'},input,url).length,2)
  assert.equal(add({...later,mode:'local-corpus'},input,url).length,2)
})

test('reject bad dates, missing conditions, invalid or secret cells and ambiguous source states safely',()=>{
  for(const patch of [{date:'2026-02-30'},{date:config.changedAt},{engine:''},{region:'?'},{mode:'unknown'},
    {answer:' '},{panel:'urls'},{panel:'urls',citations:'javascript:private'},{panel:'typo'},
    {panel:'none',citations:url},{panel:'unknown',citations:url},{correct:'1'},
    {panel:'urls',citations:'https://pass@bookshop.example/a'},{answer:'secret=private'},
    {answer:'p@example.org'},{answer:'x'.repeat(16001)},{panel:'urls',citations:Array(101).fill(url).join('\n')}]){
    assert.throws(()=>add(patch),error=>!/(?:private|https?:|desk\.example)/i.test(error.message))
  }
  assert.throws(()=>add({}, {...config,url:url+'?private=a'}))
})

test('remove one exact index while preserving order, no mutation or accidental last-item deletion',()=>{
  const geo=add(later,{...config,geo:before()})
  assert.deepEqual(withoutObservation(geo,0),[geo[1]])
  assert.deepEqual(withoutObservation(geo,1),[geo[0]])
  for(const id of [-1,2,0.5,'0',null])assert.throws(()=>withoutObservation(geo,id))
  assert.equal(geo.length,2)
})

test('only explicit confirmation exports original material for this topic, usable by review --stdin',async()=>{
  const input={...config,geo:add(later,{...config,geo:before()}),orders:[{other:'private data'}],search:[]}
  for(const consent of [undefined,false,0,'true',1,{}])assert.throws(()=>observationFile(input,consent))
  assert.throws(()=>observationFile(config,true))
  const body=observationFile(input,true,url)
  assert.doesNotMatch(body,/orders|private data|"search"/)
  const parsed=decodeInput(body)
  assert.deepEqual(parsed,{...config,geo:input.geo})
  const output=[]
  const code=await runCLI(['review','--stdin','--json'],{
    stdin:Readable.from([body]),stdout:line=>output.push(JSON.parse(line)),stderr:assert.fail,port:-1
  })
  assert.equal(code,0)
  const [group]=output[0].sections.geo.groups
  assert.equal(group.delta,null)
  assert.deepEqual([group.before.cited,group.after.cited],[0,1])
  assert.equal(group.rateComparisonAllowed,false)
  assert.ok(!JSON.stringify(output).includes(draft.answer))
})

test('every capture message has eight translations and matching interpolation slots',()=>{
  assert.ok(Object.keys(strings).length>5)
  const slots=s=>s.match(/\{\d+\}/gu)?.sort()||[]
  for(const [key,values] of Object.entries(strings)){
    assert.equal(values.length,8,key)
    for(const text of values){
      assert.ok(text.trim())
      assert.deepEqual(slots(text),slots(key))
    }
  }
})

test('all nine locales use the registered capture messages',()=>{
  try{
    for(const [i,lang] of Object.keys(languages).entries()){
      setLocale(lang)
      for(const [key,translations] of Object.entries(strings))assert.equal(t(key),translations[i-1]??key)
    }
  }finally{setLocale('zh-CN')}
})

test('both tutorials contain the same usable observation file and match the described results',()=>{
  const files=['../docs/记录引用.md','../docs/en/record-citations.md'].map(name=>{
    const guide=readFileSync(new URL(name,import.meta.url),'utf8').replace(/\r\n/g,'\n')
    return decodeInput(guide.match(/^```json\n([\s\S]+?)^```$/m)[1])
  })
  assert.deepEqual(files[0],files[1])
  const sample=runReview(files[0])
  assert.equal(sample.sample,true)
  const [{before,after}]=sample.sections.geo.groups
  assert.deepEqual([before.cited,before.valid,before.mentionedOnly,before.unverified],[0,1,1,1])
  assert.deepEqual([after.cited,after.valid,after.mentionedOnly,after.unverified],[1,1,0,1])
})

test('CSV observations can be continued without recounting a renamed or reordered source panel',()=>{
  const input={...config,geo:[{...before()[0],citations:'NONE',correct:'true',id:'prior'}]}
  const rows=add(later,input)
  const exported=decodeInput(observationFile({...input,geo:rows},true,url))
  assert.equal(exported.geo[0].id,'prior')
  assert.throws(()=>add({...later,citations:'https://desk.example/other\n'+url+'#changed'},exported))
  assert.equal(add({...later,date:'2026-02-14'},exported).length,3)
})
