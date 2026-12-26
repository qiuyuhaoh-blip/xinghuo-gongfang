import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateOutcomes,compareOutcomes,outcomeErrors} from '../public/outcomes.mjs'
import translations,{labels,reasons} from '../public/i18n-outcomes.mjs'

const url='https://coffee.example/classes'
const source={goal:'Book a trial',sessions:'200',convertingSessions:'5',
  outcomeScope:'2026-01-01..2026-01-28 | organic | mobile | /classes'}
const next={...source,sessions:'150',convertingSessions:'6',
  outcomeScope:'2026-01-29..2026-02-25 | organic | mobile | /classes'}
const first=evaluateOutcomes(source,url)
const last=evaluateOutcomes(next,url)
const run=(change={},link=url)=>evaluateOutcomes({...source,...change},link)
const rejects=(change,reason,link)=>assert.throws(()=>run(change,link),{message:outcomeErrors[reason]})

test('conversion evidence is opt-in and all four fields must be supplied together',()=>{
  assert.equal(evaluateOutcomes({},url),null)
  assert.equal(evaluateOutcomes({goal:' ',sessions:'',convertingSessions:'',outcomeScope:''},url),null)
  assert.equal(evaluateOutcomes({gsc:'Query,Clicks,Impressions\ntrial,25,500',observations:[]},url),null)
  for(const key of Object.keys(source)){
    rejects({[key]:''},'fields')
    rejects({[key]:undefined},'fields')
  }
  rejects({goal:'x'.repeat(121)},'goal')
  rejects({goal:'unknown'},'goal')
  rejects({goal:'conversion\nanother'},'goal')
  rejects({goal:33},'goal')
  rejects({outcomeScope:['unknown']},'scope')
})

test('rates use sessions only, with a separate state for a missing denominator',()=>{
  assert.deepEqual(first,{goal:source.goal,url,sessions:200,convertingSessions:5,rate:0.025,scope:source.outcomeScope})
  assert.equal(run({gsc:'Query,Clicks,Impressions\ntrial,25,500',clicks:25,cited:2}).rate,0.025)
  assert.equal(run({convertingSessions:'0'}).rate,0)
  assert.equal(run({sessions:'5'}).rate,1)
  const none=run({sessions:'0',convertingSessions:'0'})
  assert.equal(none.rate,null)
  assert.deepEqual(compareOutcomes(none,last,url),{state:'skipped',reason:'outcomeZero'})
  for(const value of [0,5,null,false,-1,{},['5'],'-1','1,000','1.0','5e2','24 sessions','9007199254740992','+50','Infinity']){
    for(const key of ['sessions','convertingSessions'])rejects({[key]:value},'counts')
  }
  rejects({sessions:'0',convertingSessions:'1'},'exceeded')
  rejects({sessions:'100',convertingSessions:'101'},'exceeded')
})

test('session filters require valid ordered calendar dates and the exact target page',()=>{
  const period=(value,path='/classes')=>value+' | organic | mobile | '+path
  for(const invalid of ['2026-02-29..2026-03-02','2026-13-01..2026-13-05','2026-02-09..2026-02-08','01/01/2026..28/01/2026']){
    rejects({outcomeScope:period(invalid)},'scope')
  }
  for(const invalid of ['organic',source.outcomeScope+' | extra',source.outcomeScope.replace('mobile',''),source.outcomeScope.replace('organic','(not set)')]){
    rejects({outcomeScope:invalid},'scope')
  }
  assert.equal(run({outcomeScope:period('2024-02-29..2024-02-29')}).sessions,200)
  for(const target of ['/classes-other','/classes/','/classes?q=1','https://other.example/classes','//coffee.example/classes','/\\other.example/classes','https://p@example.org/classes','classes','*']){
    rejects({outcomeScope:period('2026-01-01..2026-01-28',target)},'target')
  }
  assert.equal(run({},url+'#description').url,url)
  assert.equal(run({outcomeScope:source.outcomeScope.replace('/classes',url)}).url,url)
  assert.equal(run({outcomeScope:source.outcomeScope+'?v=2'},url+'?v=2').url,url+'?v=2')
  rejects({},'target',url+'?v=2')
  rejects({},'target','')
})

test('comparing page outcomes retains denominators and does not infer cause or revenue',()=>{
  const result=compareOutcomes(first,last,url)
  assert.deepEqual(result,{
    state:'compared',context:{goal:'Book a trial',beforeScope:source.outcomeScope,afterScope:next.outcomeScope},
    followUp:{action:'repeat_window',sessionDelta:-50,convertingDelta:1,rateDeltaPoints:1.5},
    rows:[{key:'sessions',before:200,after:150},{key:'convertingSessions',before:5,after:6},{key:'rate',before:0.025,after:0.04}]
  })
  assert.equal(compareOutcomes(first,last,url+'#details').state,'compared')
  const missing=compareOutcomes(null,last,url)
  assert.deepEqual(missing,{state:'skipped',reason:'outcomeMissing'})
  assert.equal(compareOutcomes(first,last,'https://coffee.example/other').reason,'outcomeTarget')
  assert.equal(compareOutcomes(first,last,'https://cocoa.example/classes').reason,'outcomeTarget')
  assert.equal(compareOutcomes(first,{...last,goal:'Pay'},url).reason,'outcomeGoal')
  assert.equal(compareOutcomes(last,first,url).reason,'outcomeDates')
  for(const [from,to,reason] of [['organic','paid','outcomeFilters'],['mobile','desktop','outcomeFilters'],['02-25','02-26','outcomeDates'],['01-29','01-28','outcomeDates']]){
    const changed=evaluateOutcomes({...next,outcomeScope:next.outcomeScope.replace(from,to)},url)
    assert.deepEqual(compareOutcomes(first,changed,url),{state:'skipped',reason})
  }
})

test('every outcome label, error, comparison reason and hint has eight translations',()=>{
  for(const key of [...Object.values(labels),...Object.values(reasons),...Object.values(outcomeErrors)])assert.ok(translations[key],key)
  for(const [key,row] of Object.entries(translations)){
    assert.equal(row.length,8,key)
    for(const value of row)assert.ok(value.trim(),key)
  }
})
