import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runWorkflow} from '../public/workflow.mjs'
import {buildPlan} from '../public/plan/index.mjs'
import words from '../public/plan/i18n.mjs'
import {languages,setLocale,t} from '../public/i18n.mjs'

const demo=()=>JSON.parse(readFileSync(new URL('../examples/diagnostic.json',import.meta.url)))
const host='https://desk.example'
const page=(path='/guide',extra={})=>({
  url:host+path,
  page:'<html><head><title>Desk surfaces</title><link rel="canonical" href="'+path+'"></head>'+
    '<body><h1>Desk selection</h1><p>Check the thickness of your desktop before ordering the desk mount.</p></body></html>',
  ...extra
})
const seo=(path,extra)=>runWorkflow('seo',page(path,extra))
const geo=extra=>runWorkflow('geo',page('/guide',{question:'How should I choose a desk mount?',...extra}))
const search=extra=>runWorkflow('search',{...demo(),...extra})
const ids=reports=>buildPlan(reports).map(x=>x.id)
const first=(report,key)=>buildPlan(report).find(x=>x.id===key)

test('the store example gives the actual conflict, journey and query first without inventing copy',()=>{
  const report=search()
  const before=structuredClone(report)
  const plan=buildPlan(report)
  assert.deepEqual(plan.map(x=>x.id),['verify_product','product_discovery','query_snippet'])
  const [conflict,journey,query]=plan
  for(const token of ['1','Birch lamp','stand','desk clamp','Maple lamp','catalog-A'])assert.ok(conflict.evidence.includes(token),token)
  assert.match(journey.evidence,/3\s*\/\s*90/)
  assert.match(journey.evidence,/0\s*\/\s*90/)
  for(const token of ['order reading lamp','96','59'])assert.ok(query.evidence.includes(token),token)
  assert.deepEqual(report,before)
  for(const item of plan){
    assert.ok(/^P[0-3]$/.test(item.priority))
    assert.equal(item.url,report.focus.url)
    assert.deepEqual(item.urls,[item.url])
    assert.equal(item.sample,true)
    assert.equal(item.draft,null)
    for(const key of ['title','action','effort','evidence','metric','rollback'])assert.ok(item[key]?.trim(),key)
  }
  assert.deepEqual(buildPlan([report,report]),plan)
})

test('only confirmed copy candidates can become drafts, never unscoped query recommendations',()=>{
  const report=seo()
  assert.equal(first(report,'description').draft,report.facts.page.changes[0].after)
  const fragment=seo('/guide',{page:'# Desk\n\nA single paragraph.'})
  assert.equal(first(fragment,'description'),undefined)
  assert.ok(first(fragment,'measure_search'))
  const wrong=search({scope:demo().scope.replace('/guides/reading','/other'),business:undefined})
  assert.ok(ids(wrong).includes('check_export'))
  assert.ok(buildPlan(wrong).every(a=>!a.draft))
  const blocked=search({keyword:'lamp museum tickets'})
  assert.ok(ids(blocked).includes('hold_query'))
  assert.doesNotMatch(JSON.stringify(buildPlan(blocked)),/museum tickets/)
  assert.ok(!ids(blocked).includes('query_snippet'))
  const unknown=runWorkflow('queries',{gsc:demo().gsc})
  assert.equal(ids(unknown)[0],'map_page')
  assert.equal(buildPlan(unknown)[0].url,null)
})

test('technical gates override drafts and sampling, including a matching response header',()=>{
  const plan=buildPlan(search({page:'<meta name="robots" content="noindex">'+demo().page}))
  assert.equal(plan[0].priority,'P0')
  assert.equal(plan[0].id,'noindex')
  assert.ok(plan.every(a=>!a.draft))
  const header={...seo(),headerNoindex:true}
  assert.match(buildPlan(header)[0].evidence,/X-Robots-Tag/)
  assert.equal(first(header,'description'),undefined)
  const wrong=seo('/guide',{page:'<head><link rel="canonical" href="/other"></head><body><h1>Desk</h1></body>'})
  assert.equal(ids(wrong)[0],'canonical')
  assert.match(buildPlan(wrong)[0].evidence,/other/)
  assert.equal(first([seo(),header],'description'),undefined)
})

test('multi-page checks group repeated fixes once without copying a draft to a second page',()=>{
  const two=[seo('/guide'),seo('/care'),seo('/care')]
  const duplicate=first(two,'duplicate_title')
  assert.equal(duplicate.urls.length,2)
  assert.equal(duplicate.draft,null)
  assert.match(duplicate.evidence,/Desk surfaces/)
  assert.equal(first(two,'description').draft,null)
  assert.ok(!ids([seo('/guide'),seo('/guide')]).includes('duplicate_title'))
  const mixed=[seo('/guide'),{...seo('/care'),headerNoindex:true},seo('/other')]
  assert.equal(ids(mixed)[0],'noindex')
  assert.equal(first(mixed,'duplicate_title').urls.length,2)
  assert.ok(!first(mixed,'duplicate_title').urls.includes(host+'/care'))
  assert.deepEqual(buildPlan([]),[])
  assert.deepEqual(buildPlan(runWorkflow('search',{})),[])
})

test('question, variant and measurement gaps do not become confident claims',()=>{
  const prof=demo().productFacts
  const size=geo({question:'How wide is the Birch lamp?',productFacts:prof})
  assert.match(first(size,'verify_product').evidence,/宽度/)
  const mismatch=geo({question:'Can I get a stand on the Maple lamp?',productFacts:prof})
  assert.match(first(mismatch,'verify_product').evidence,/问题与指定款式不符/)
  prof.items[0].optionsComplete=false
  const uncertain=first(search({productFacts:prof}),'verify_product')
  assert.match(uncertain.evidence,/选项尚无依据/)
  assert.doesNotMatch(uncertain.evidence,/不在已核完整选项中/)
})

test('confirmed, unmeasured and unchecked citations take different paths',()=>{
  const record={engine:'Desk',date:'2026-04-23',answer:'Read the manual.'}
  assert.equal(ids(geo())[0],'sample_answers')
  assert.equal(ids(geo({observations:[record]}))[0],'check_sources')
  const none=geo({observations:[{...record,citations:[],correct:true}]})
  assert.equal(ids(none)[0],'citation_gap')
  assert.match(buildPlan(none)[0].evidence,/0\s*\/\s*1/)
  const marked=geo({observations:[{...record,citations:[],correct:false}]})
  assert.equal(ids(marked)[0],'verify_claim')
  assert.doesNotMatch(JSON.stringify(buildPlan(marked)),/Read the manual/)
})

test('journey groups keep their own prefix, denominators, sparse warning and missing stages',()=>{
  const journey={kind:'group',scope:'2026-02-01..2026-02-27 | organic | mobile | /guides/',
    sessions:12,viewedProductSessions:0,addToCartSessions:0}
  const row=first(seo('/guides/about',{journey}),'product_discovery')
  assert.equal(row.url,host+'/guides/')
  assert.match(row.evidence,/分组/)
  assert.match(row.evidence,/不足 30|样本偏少/)
  assert.doesNotMatch(row.evidence,/购买的会话/)
  const insufficient=first(seo('/guides/about',{journey:{...journey,addToCartSessions:null}}),'measure')
  assert.match(insufficient.evidence,/未测/)
  assert.ok(!ids(seo('/guides/about',{journey:{...journey,addToCartSessions:null}})).includes('product_discovery'))
})

test('labels and placeholder sets are complete in all nine locales and evidence is not translated',()=>{
  const slots=s=>s.match(/\{\d+\}/g)?.sort()||[]
  for(const [key,values] of Object.entries(words)){
    assert.equal(values.length,8,key)
    for(const value of values){
      assert.ok(value?.trim(),key)
      assert.deepEqual(slots(value),slots(key),key)
    }
  }
  const reports=[search(),seo(),geo(),geo({observations:[{engine:'Demo',date:'2026-01-01',answer:'Text',citations:[],correct:false}]})]
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      for(const report of reports){
        const result=buildPlan(report,t)
        assert.deepEqual(result.map(x=>x.id),ids(report))
        if(['en','fr','es','de','pt-BR'].includes(lang))assert.doesNotMatch(JSON.stringify(result),/\p{Script=Han}|undefined|\{\d+\}/u)
      }
      assert.match(buildPlan(reports[0],t)[0].evidence,/Birch lamp/)
    }
  }finally{setLocale('zh-CN')}
})

test('grouping stays within an origin and ignores stale copy for a held page',()=>{
  const elsewhere=seo('/guide',{url:'https://elsewhere.example/guide'})
  assert.ok(!ids([seo(),elsewhere]).includes('duplicate_title'))
  const review=geo({question:'How wide is the Birch lamp?',productFacts:demo().productFacts})
  assert.ok(!ids([seo(),review]).includes('description'))
  assert.throws(()=>buildPlan([search(),seo()]),/示例/)
  const held=search({keyword:'lamp museum tickets',productFacts:undefined,journey:undefined,question:'lamp museum tickets'})
  assert.doesNotMatch(JSON.stringify(buildPlan(held)),/museum tickets/)
})

test('the same fact flagged manually and by the catalog needs one review only',()=>{
  const observations=[{...demo().observations[0],answer:'See the instructions.',correct:true},
    {...demo().observations[0],correct:false}]
  const plan=buildPlan(search({observations}))
  assert.deepEqual(plan.map(x=>x.id),['verify_product','product_discovery','query_snippet'])
  assert.match(plan[0].evidence,/回答 2/)
  assert.match(plan[0].action,/Birch lamp/)
  const prof=demo().productFacts
  prof.items[0].measurements=[{dimension:'width',value:12,unit:'cm'}]
  const width=search({productFacts:prof,observations:[{...observations[0],answer:'The Birch lamp is 20 cm wide.'}]})
  for(const token of ['20 cm','12 cm','catalog-A'])assert.ok(first(width,'verify_product').evidence.includes(token))
})

test('missing denominators, event unions and conflicting stages are reported honestly',()=>{
  const scope='2026-03-01..2026-03-31 | organic | mobile | /guide'
  const goal={goal:'Subscribe',sessions:'0',convertingSessions:'0',outcomeScope:scope}
  assert.doesNotMatch(first(seo('/guide',goal),'goal_path').evidence,/0\s*\/\s*0/)
  const journey={scope,sessions:40,anyCommerceSessions:0,addToCartSessions:0}
  const union=first(seo('/guide',{journey}),'product_discovery')
  assert.match(union.evidence,/去重/)
  assert.doesNotMatch(union.evidence,/浏览商品的会话/)
  const inconsistent=seo('/guide',{journey:{...journey,checkoutSessions:1}})
  assert.equal(ids(inconsistent)[0],'verify_events')
  assert.ok(!ids(inconsistent).includes('product_discovery'))
})

test('HTML fixes substitute actual issue counts in every locale',()=>{
  const report=seo('/guide',{page:'<head><title>Desk</title><meta name="description" content="Guide"></head>'+
    '<body><h1>Desk</h1><h1>More</h1><img src="x"><script type="application/ld+json">{bad}</script></body>'})
  assert.deepEqual(ids(report),['json_ld','heading','alt'])
  try{
    for(const language of Object.keys(languages)){
      setLocale(language)
      const rows=buildPlan(report,t)
      assert.doesNotMatch(JSON.stringify(rows),/undefined|\{\d+\}/)
      assert.match(rows[1].action,/2/)
      assert.match(rows[2].action,/1/)
    }
  }finally{setLocale('zh-CN')}
})
