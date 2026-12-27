import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {readTracking,demoTracking} from '../public/review/tracking.mjs'
import {runCLI} from '../guild.mjs'

const sample=()=>JSON.parse(demoTracking())
function changed(fn) {
  const data=sample()
  fn(data,data.rounds.at(-1))
  return readTracking(JSON.stringify(data))
}
test('an exact citation counts once, never credits a lookalike, and refuses to infer orders from answers',()=>{
  const data=readTracking(demoTracking())
  assert.equal(data.sample,true)
  assert.equal(data.comparable,true)
  assert.equal(data.progress.complete,2)
  assert.equal(data.progress.gaps,0)
  assert.equal(data.progress.due,'2026-01-25')
  const last=data.rounds.at(-1)
  assert.deepEqual([last.checked,last.cited,last.exact],[2,2,1])
  assert.equal(last.conversion,0.05)
  assert.equal(last.orders,3)
  assert.equal(last.converted,2)
  assert.ok(!JSON.stringify(data).includes('proof-'))
  const alt=changed((d,r)=>r.answers[0].sources=['https://desk.example.invalid/guide','https://desk.example/guide-v2'])
  assert.equal(alt.rounds.at(-1).exact,0)
  assert.equal(alt.rounds.at(-1).cited,2)
})
test('incomplete lists and absent weeks are unknown, never silent misses',()=>{
  const a=changed((d,r)=>r.answers[0].sources=null)
  assert.equal(a.rounds.at(-1).evidence,'partial')
  assert.equal(a.rounds.at(-1).checked,1)
  assert.equal(a.comparable,false)
  const b=changed((d,r)=>{r.answers=[];r.observedAt=null;r.sessions=null;r.converted=null;r.orders=null;r.net=null})
  assert.equal(b.rounds.at(-1).evidence,'missing')
  assert.equal(b.rounds.at(-1).conversion,null)
  assert.equal(b.progress.complete,1)
  const gap=changed((d,r)=>{r.start='2026-01-18';r.end='2026-01-24';r.observedAt='2026-01-25'})
  assert.equal(gap.progress.gaps,1)
  assert.equal(gap.comparable,false)
  assert.equal(changed((_,r)=>r.observedAt=r.end).comparable,false)
})
test('checkout rate uses sessions alone and flags attribution mismatch',()=>{
  for(const [sessions,converted,expected] of [[1,0,0],[0,0,null],[42,null,null],[null,null,null]]){
    const r=changed((_,r)=>Object.assign(r,{sessions,converted,orders:2})).rounds.at(-1)
    assert.equal(r.conversion,expected)
    assert.equal(r.attributionGap,converted!==null)
    assert.equal(r.sparse,true)
  }
  const r=changed((_,r)=>Object.assign(r,{orders:0,net:-12,converted:1})).rounds.at(-1)
  assert.equal(r.net,-12)
  assert.equal(r.conversion,1/40)
  assert.equal(r.attributionGap,true)
})
test('reject mixed cohorts, future evidence, duplicate keys, unsafe links, duplicate questions and overlapping weeks',()=>{
  for(const f of [
    (_,r)=>r.answers.push(r.answers[0]),(_,r)=>r.answers[0].sources=['https://pass@bookshop.example/'],
    (_,r)=>r.answers[0].sources=['javascript:void(0)'],(_,r)=>r.answers[0].sources=['https://wrong.example/?token=abc'],
    (_,r)=>r.answers[0].proof='',(_,r)=>r.answers[0].id='other',(_,r)=>r.engine='other',
    (d,r)=>r.answers[0].proof=d.rounds[0].answers[0].proof,
    (d,r)=>d.questions[0].url='https://other.example/',(d)=>d.questions.push(d.questions[0]),
    (_,r)=>r.sessions=1,(_,r)=>r.orders=-3,(_,r)=>r.converted='1',(_,r)=>r.start='2026-01-12',
    (d,r)=>d.rounds.push(r),(_,r)=>r.observedAt='2026-02-01',(_,r)=>r.start='2036-01-01',
    (_,r)=>r.email='private@example.com',d=>d.sample=false,d=>d.asOf='2026-01-15'
  ])assert.throws(()=>changed(f),String(f))
  assert.throws(()=>readTracking('{"sample":true,'+demoTracking().trim().slice(1)))
  assert.throws(()=>readTracking(' '.repeat(2**21)+demoTracking()))
})
test('command returns the same timeline and fails privately for invalid inputs',async()=>{
  const invoke=async text=>{
    let output=''
    const code=await runCLI(['track','--stdin','--json'],{stdin:Readable.from([Buffer.from(text)]),stdout:v=>{output=v}})
    return {code,result:JSON.parse(output)}
  }
  const {code,result}=await invoke(demoTracking())
  assert.equal(code,0)
  assert.deepEqual(result.timeline,readTracking(demoTracking()))
  const bad=await invoke('{"secret":"private text"}')
  assert.equal(bad.code,1)
  assert.ok(!JSON.stringify(bad).includes('private text'))
})


test('four-week summaries weight sessions, count missing checks and never impute gaps',()=>{
  const create=(d,r)=>{
    d.asOf='2026-02-01'
    d.rounds.push({start:'2026-01-18',end:'2026-01-24',observedAt:null,sessions:0,converted:0,orders:0,net:-5.2,answers:[]},
      {start:'2026-01-25',end:'2026-01-31',observedAt:null,sessions:4,converted:1,orders:1,net:7.4,answers:[]})
  }
  const {windows:[four],progress}=changed(create)
  assert.equal(four.weeks,4)
  assert.equal(four.conversion,4/80)
  assert.equal(four.checked,4)
  assert.equal(four.planned,8)
  assert.equal(four.net,180.2)
  assert.equal(four.orders,5)
  assert.equal(progress.complete,2)
  assert.equal(changed((d,r)=>{create(d,r);r.converted=null}).windows[0].conversion,null)
  assert.equal(changed((d,r)=>{create(d,r);r.net=null}).windows[0].net,null)
  assert.deepEqual(changed((d,r)=>{create(d,r);d.rounds.splice(2,1)}).windows,[])
})
test('weekly observations use the same tracking rules as instant reviews',()=>{
  const tracked=changed((d,r)=>r.answers[0].sources=['https://desk.example/guide?utm_source=chatgpt.com&gclid=demo#intro'])
  assert.equal(tracked.rounds.at(-1).exact,1)
  const variant=changed((d,r)=>r.answers[0].sources=['https://desk.example/guide?variant=2&utm_medium=link'])
  assert.equal(variant.rounds.at(-1).exact,0)
  assert.equal(variant.rounds.at(-1).cited,2)
  assert.throws(()=>changed((d,r)=>r.answers[0].sources=['https://desk.example/guide?utm_medium=x&token=demo']))
})
