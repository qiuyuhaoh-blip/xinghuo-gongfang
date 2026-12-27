import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import dictionary from '../public/review/week-i18n.mjs'
import {demoTracking,readTracking} from '../public/review/tracking.mjs'
import {createWeekPlan,mergeWeek,resumeWeek,weekAnswer,weekChoices,weekSources} from '../public/review/week-editor.mjs'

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
  assert.equal(far.length,55)
  assert.ok(far.includes('2026-06-07'))
  assert.throws(()=>mergeWeek(raw,{...week,start:'2026-01-19'}))
  assert.throws(()=>mergeWeek(raw,{...week,start:'2026-01-25'}))
  assert.throws(()=>mergeWeek(raw,{...week,observedAt:'2026-01-26'}))
})

test('the editor resumes the first missing week, even inside a long sparse plan',()=>{
  const raw={...example(),asOf:'2027-01-24'}
  assert.equal(resumeWeek(raw),'2026-01-18')
  const next=mergeWeek(raw,{...week,start:'2026-06-07',observedAt:'2026-06-10',sessions:'16'})
  assert.equal(next.rounds.length,3)
  assert.equal(next.rounds.at(-1).sessions,16)
  assert.equal(resumeWeek(next),'2026-01-18')
  assert.equal(resumeWeek(mergeWeek(next,week)),'2026-01-25')
  const old={...raw,asOf:'2040-01-01'}
  assert.ok(weekChoices(old).length<170)
  assert.ok(weekChoices(old,'2033-01-02').includes('2033-01-02'))
  assert.ok(weekChoices(mergeWeek(old,{...week,start:'2033-01-02',observedAt:null})).includes('2033-01-02'))
  for(const start of ['2025-12-28','2026-06-08','2027-01-24'])assert.throws(()=>mergeWeek(raw,{...week,start}))
})

test('paired Markdown emphasis preserves exact page hits through a weekly round trip',()=>{
  const raw=example(),target=raw.questions[0].url
  for(const decorate of [u=>'**'+u+'**',u=>'**[Guide]('+u+')**',u=>'__'+u+'__',u=>'*'+u+'*']){
    const answers=raw.questions.map(({url,id})=>{
      const text=decorate(url)+'。'
      return weekAnswer(id,{text,mode:'answer',verified:[url],proof:'bold-'+id})
    })
    const {checked,cited,exact}=analyze(mergeWeek(raw,{...week,answers}))
    assert.deepEqual([checked,cited,exact],[2,2,2])
  }
  assert.deepEqual(weekSources('answer',target+'**'),[target+'**'])
  assert.deepEqual(weekSources('answer','**[A]('+target+'_(a))**'),[target+'_(a)'])
  assert.deepEqual(weekSources('answer','**'+target+'?size=wide**'),[target+'?size=wide'])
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

test('only Markdown destinations count, including wrapped, quoted and balanced links',()=>{
  const raw=example(),target=raw.questions[0].url,other='https://other.example/item'
  const text='['+target+']('+other+')'
  const answer=weekAnswer('a',{mode:'answer',text,proof:'actual-link',verified:[other]})
  const round=analyze(mergeWeek(raw,{...week,answers:[answer]}))
  assert.deepEqual([round.checked,round.cited,round.exact],[1,0,0])
  assert.deepEqual(weekSources('answer','**('+target+')**。 «'+other+'»'),[target,other])
  assert.deepEqual(weekSources('answer','**['+other+']('+target+'_(a))**'),[target+'_(a)'])
  assert.throws(()=>weekSources('answer','['+target+'](mailto:invalid-recipient)'))
  const opaque='https://vertexaisearch.cloud.google.com/grounding-api-redirect/synthetic'
  assert.throws(()=>weekSources('answer',opaque),/中转链接/)
  const partial=analyze(mergeWeek(raw,{...week,answers:[{id:'a',proof:'opaque',sources:[opaque]}]}))
  assert.deepEqual([partial.evidence,partial.checked,partial.exact],['partial',0,0])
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
