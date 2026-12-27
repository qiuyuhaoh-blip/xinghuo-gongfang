import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import dictionary from '../public/review/week-i18n.mjs'
import {demoTracking,readTracking} from '../public/review/tracking.mjs'
import {createWeekPlan,mergeWeek,weekAnswer,weekChoices,weekSources} from '../public/review/week-editor.mjs'

const example=()=>JSON.parse(demoTracking())
const week={start:'2026-01-18',observedAt:'2026-01-25',sessions:'',converted:'',orders:'',net:'',answers:[]}
const firstPlan={engine:'Synthetic',mode:'Web',region:'GB',channel:'Synthetic',trafficScope:'Human sessions',
  scope:'Last click',timezone:'UTC',currency:'gbp',start:'2025-12-21'}
const questions=[{question:'How to choose a lamp?',url:'https://week-test.example.edu/guide'}]
const analyze=raw=>readTracking(JSON.stringify(raw)).rounds.at(-1)

test('a new 12-week plan records only the first closed week and no invented metrics',()=>{
  const raw=createWeekPlan(firstPlan,questions)
  assert.equal(raw.sample,false)
  assert.equal(raw.site,'https://week-test.example.edu/')
  assert.equal(raw.currency,'GBP')
  assert.deepEqual(raw.rounds,[{start:'2025-12-21',end:'2025-12-27',observedAt:null,answers:[],
    sessions:null,converted:null,orders:null,net:null}])
  assert.equal(analyze(raw).evidence,'missing')
  assert.throws(()=>createWeekPlan({...firstPlan,start:'2999-01-01'},questions))
  assert.throws(()=>createWeekPlan({...firstPlan,timezone:'Invalid/Date'},questions))
  assert.throws(()=>createWeekPlan(firstPlan,[...questions,{question:'Why?',url:'https://other.example.edu/'}]))
  assert.throws(()=>createWeekPlan(firstPlan,[{question:'Why?',url:'https://week-test.example.edu/?q=a'}]))
})

test('the latest closed aligned week is suggested, including gaps without adding fake weeks',()=>{
  const raw=example()
  assert.deepEqual(weekChoices(raw),['2026-01-18','2026-01-11','2026-01-04'])
  assert.deepEqual(weekChoices({...raw,asOf:'2026-01-24'}),['2026-01-11','2026-01-04'])
  const far=weekChoices({...raw,asOf:'2027-01-24'})
  assert.equal(far[0],'2027-01-17')
  assert.ok(far.includes('2026-03-22'))
  assert.ok(far.length<=24)
  assert.throws(()=>mergeWeek(raw,{...week,start:'2026-01-19'}))
  assert.throws(()=>mergeWeek(raw,{...week,start:'2026-01-25'}))
  assert.throws(()=>mergeWeek(raw,{...week,observedAt:'2026-01-26'}))
})

test('a missing answer, incomplete panel and verified absence of citations remain distinct',()=>{
  const missing=weekAnswer('a',{mode:'missing'})
  assert.equal(missing,null)
  const partial=weekAnswer('a',{mode:'unknown',proof:'incomplete-5'})
  const none=weekAnswer('b',{mode:'none',proof:'verified-6'})
  assert.deepEqual(partial,{id:'a',proof:'incomplete-5',sources:null})
  assert.deepEqual(none,{id:'b',proof:'verified-6',sources:[]})
  const row=analyze(mergeWeek(example(),{...week,answers:[partial,none]}))
  assert.deepEqual([row.evidence,row.checked,row.planned,row.cited,row.exact],['partial',1,2,0,0])
  for(const mode of ['unknown','none','list','answer']){
    assert.throws(()=>weekAnswer('b',{mode,proof:''}))
  }
  assert.throws(()=>mergeWeek(example(),{...week,observedAt:null,answers:[none]}))
  assert.throws(()=>mergeWeek(example(),{...week,answers:[none,{...partial,proof:none.proof}]}))
  assert.throws(()=>mergeWeek(example(),{...week,answers:[{...none,proof:'proof-1'}]}))
})

test('sources require positive review after extraction and after editing, never silently empty',()=>{
  const text='Text only for this review. [Guide](https://desk.example/guide?utm_campaign=demo#desk) '+
    'https://desk.example/guide, https://desk.example/guide?variant=red&gclid=ad. '+
    'https://books.example/path_(page)。'
  const sources=weekSources('answer',text)
  assert.deepEqual(sources,['https://desk.example/guide','https://desk.example/guide?variant=red','https://books.example/path_(page)'])
  const input={mode:'answer',text,proof:'w3-a'}
  assert.throws(()=>weekAnswer('a',input))
  assert.throws(()=>weekAnswer('a',{...input,verified:sources.slice(1)}))
  assert.throws(()=>weekAnswer('a',{...input,text:text.replace('variant=red','variant=blue'),verified:sources}))
  const accepted=weekAnswer('a',{...input,verified:sources})
  assert.deepEqual(accepted,{id:'a',proof:'w3-a',sources})
  assert.doesNotMatch(JSON.stringify(accepted),/Text only|gclid|utm_/)
  assert.deepEqual(weekSources('list',sources.join('\r\n')),sources)
  for(const input of ['','not a link','https://pass@bookshop.example/','https://desk.example/path?token=no',
    'https://desk.example/path?user=123','https://desk.example/\ninvalid','https://desk.example/\n'.repeat(101)]){
    assert.throws(()=>weekSources('list',input))
  }
  assert.throws(()=>weekSources('answer','No citations can be inferred from this prose.'))
  assert.throws(()=>weekSources('answer','https://desk.example/x,https://desk.example/y'))
})

test('confirmed copies retain original observations, with exact matches separate from site matches',()=>{
  const raw=example()
  const prior=structuredClone(raw)
  const answers=['a','b'].map((id,i)=>{
    const text=i?'https://desk.example/lamps?size=large':'https://desk.example/guide?utm_source=test'
    return weekAnswer(id,{mode:'list',text,proof:'week3-'+id,verified:weekSources('list',text)})
  })
  const next=mergeWeek(raw,{...week,answers,sessions:'33',converted:'0',net:'-10.1234'})
  assert.deepEqual(raw,prior)
  assert.deepEqual(next.rounds.slice(0,2),prior.rounds)
  assert.equal(next.sample,true)
  const row=analyze(next)
  assert.deepEqual([row.checked,row.cited,row.exact,row.conversion,row.orders,row.net],[2,2,1,0,null,-10.1234])
  const revised=mergeWeek(next,{...week,answers,orders:'1'})
  assert.equal(revised.rounds.length,3)
  assert.equal(revised.rounds.at(-1).orders,1)
  assert.deepEqual(revised.rounds.slice(0,2),prior.rounds)
})

test('invalid business figures never replace an existing observation',()=>{
  const raw=example()
  for(const bad of [{converted:'0'},{orders:'1e3'},{sessions:'-1'},{net:'2.23456'},{orders:'2.5'},
    {sessions:'3',converted:'4'},{net:'Infinity'},{sessions:'0x10'}]){
    assert.throws(()=>mergeWeek(raw,{...week,...bad}))
  }
  assert.deepEqual(raw,example())
})

test('the full weekly editor UI is available in all nine languages',()=>{
  const keys=[...readFileSync(new URL('../public/review/week-editor.mjs',import.meta.url),'utf8')
    .matchAll(/'([^'\n]*\p{Script=Han}[^'\n]*)'/gu)].map(match=>match[1])
  assert.ok(keys.length>40)
  try{
    for(const [i,lang] of Object.keys(languages).entries()){
      setLocale(lang)
      for(const [key,values] of Object.entries(dictionary)){
        assert.equal(values.length,8)
        assert.ok(values.every(v=>v.trim()))
        assert.equal(t(key),i?values[i-1]:key)
      }
      if(['es','fr','en','de','pt-BR'].includes(lang)){
        for(const key of keys)assert.doesNotMatch(t(key),/\p{Script=Han}/u,key+' · '+lang)
      }
    }
  }finally{setLocale('zh-CN')}
})
