import test from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluateJourney, compareJourneys, journeyLines, journeyErrors,
  journeyLabels, journeyReasons, journeyActions
} from '../public/journey.mjs'
import translations from '../public/i18n-journey.mjs'

const url='https://bookshop.example/guides/packing'
const scope='2026-04-01..2026-04-14 | organic UK | mobile | /guides/packing'
const nextScope=scope.replace('04-01..2026-04-14','04-15..2026-04-28')
const fixture={scope,sessions:80,viewedProductSessions:3,viewedCollectionSessions:9,
  anyCommerceSessions:10,bounces:41,addToCartSessions:0,checkoutSessions:0,completedSessions:0}
const run=(changes={},page=url)=>evaluateJourney({...fixture,...changes},page)
const reject=(changes,key,page)=>assert.throws(()=>run(changes,page),{message:journeyErrors[key]})
const minimal=(changes={})=>evaluateJourney({scope,sessions:80,...changes},url)

test('journey accepts distinct session counts only and never guesses absent events',()=>{
  assert.equal(evaluateJourney(undefined,url),null)
  for(const input of [true,'',[],{},Object.create({scope,sessions:8})])assert.throws(()=>evaluateJourney(input,url))
  for(const key of ['productViews','products_viewed','clicks','events','email','__proto__','constructor']){
    reject({[key]:1},'fields')
  }
  for(const count of [-1,'2',true,1.01,Number.MAX_SAFE_INTEGER+1,NaN,Infinity,[]]){
    reject({sessions:count},'counts')
    reject({viewedProductSessions:count},'counts')
  }
  reject({sessions:null},'counts')
  reject({bounces:81},'counts')
  reject({kind:'site'},'fields')
  reject({landingType:'unknown'},'fields')
  const partial=minimal({viewedProductSessions:null,addToCartSessions:0})
  assert.equal(partial.counts.viewedProductSessions,null)
  assert.equal(partial.counts.checkoutSessions,null)
  assert.equal(partial.rates.checkoutSessions,null)
  assert.equal(partial.rates.addToCartSessions,0)
  assert.ok(partial.missing.includes('viewedProductSessions'))
  assert.equal(partial.diagnosis,'measure')
  assert.equal(minimal({sessions:0,completedSessions:0}).rates.completedSessions,null)
  assert.equal(minimal({sessions:0}).diagnosis,'no_sessions')
})

test('group evidence requires an explicit, matching, non-root path prefix',()=>{
  const grouped=scope.replace('/guides/packing','/guides/')
  const report=run({scope:grouped,kind:'group'})
  assert.equal(report.target,'https://bookshop.example/guides/')
  assert.equal(report.kind,'group')
  assert.ok(journeyLines(report).join('\n').includes(journeyLabels.groupScope))
  assert.equal(run({},url+'#start').target,url)
  assert.equal(run({scope:scope+'?v=2'},url+'?v=2').target,url+'?v=2')
  reject({scope:grouped},'target')
  reject({scope:scope+'?v=2'},'target')
  for(const invalid of ['/','/guides','/guide/','/guides/?v=2','/guides/#x','/guides/../','https://bookshop.example/guides/','//bookshop.example/guides/','/guides/./','/other/']){
    reject({kind:'group',scope:grouped.replace('/guides/',invalid)},'target')
  }
  for(const invalid of ['//bookshop.example/guides/packing','/guides\\packing','/guides/packing#x','https://pass@bookshop.example/guides/packing','/guides/packing/','/guides/../guides/packing']){
    reject({scope:scope.replace('/guides/packing',invalid)},'target')
  }
  reject({kind:'group',scope:grouped},'target','https://bookshop.example/guides-other/packing')
  reject({},'target','https://pass@bookshop.example/guides/packing')
  for(const invalid of ['',null,3,scope+' | other',scope.replace('mobile','unknown'),scope.replace('04-01','04-31'),scope.replace('04-01','04-15'),scope.replace('UK','\nUK')]){
    reject({scope:invalid},'scope')
  }
})

test('overlap requires a measured union and stages are independent session flags',()=>{
  reject({anyCommerceSessions:8},'union')
  reject({anyCommerceSessions:13},'union')
  assert.throws(()=>minimal({anyCommerceSessions:1,viewedCollectionSessions:2}),{message:journeyErrors.union})
  assert.equal(run({anyCommerceSessions:9}).counts.anyCommerceSessions,9)
  assert.equal(run({anyCommerceSessions:null}).counts.anyCommerceSessions,null)
  const unusual=run({checkoutSessions:6,completedSessions:8})
  assert.equal(unusual.diagnosis,'verify_events')
  assert.equal(unusual.rates.completedSessions,8/80)
  assert.equal(unusual.rates.checkoutSessions,6/80)
  assert.equal(unusual.rates.anyCommerceSessions,10/80)
  assert.equal(unusual.rates.viewedProductSessions,3/80)
  assert.equal(run().lowSample,false)
  assert.equal(minimal({sessions:12}).lowSample,true)
})

test('each diagnostic points to a concrete next check without chained conversion rates',()=>{
  assert.equal(run().diagnosis,'product_discovery')
  assert.equal(minimal({viewedProductSessions:4,addToCartSessions:0}).diagnosis,'product_discovery')
  assert.equal(minimal({anyCommerceSessions:0,addToCartSessions:0}).diagnosis,'product_discovery')
  assert.equal(minimal({viewedProductSessions:0,landingType:'product',addToCartSessions:0}).diagnosis,'verify_events')
  assert.equal(minimal({viewedProductSessions:15,addToCartSessions:0}).diagnosis,'add_to_cart')
  assert.equal(minimal({addToCartSessions:8,checkoutSessions:0}).diagnosis,'checkout')
  assert.equal(minimal({checkoutSessions:6,completedSessions:0}).diagnosis,'completion')
  assert.equal(minimal({addToCartSessions:5,checkoutSessions:3,completedSessions:2}).diagnosis,'monitor')
  assert.equal(minimal({viewedProductSessions:0}).diagnosis,'measure')
  assert.equal(minimal({bounces:8}).diagnosis,'measure')
  assert.deepEqual(journeyLines(null),[])
  assert.match(journeyLines(run()).join('\n'),/3 \/ 80 \(3\.75%\)/)
  assert.doesNotMatch(journeyLines(minimal({sessions:0})).join('\n'),/NaN|Infinity|0\.00%/)
})

test('comparison checks origin, group, filters, order and equal-length disjoint periods',()=>{
  const first=run(),last=run({scope:nextScope,sessions:100,viewedProductSessions:5})
  const compare=(b,a=first,link=url)=>compareJourneys(a,b,link)
  const result=compare(last)
  assert.equal(result.state,'compared')
  assert.deepEqual(result.rows.find(v=>v.key==='viewedProductSessionsRate'),
    {key:'viewedProductSessionsRate',before:3/80,after:5/100})
  assert.equal(result.context.beforeScope,scope)
  assert.equal(result.context.afterScope,nextScope)
  assert.equal(compare(null).reason,'journeyMissing')
  assert.equal(compare(last,first,'https://different.example/guides/packing').reason,'journeyTarget')
  assert.equal(compare(run({scope:nextScope,landingType:'product'})).reason,'journeyTarget')
  assert.equal(compare(run({kind:'group',scope:nextScope.replace('/guides/packing','/guides/')})).reason,'journeyTarget')
  assert.equal(compare(minimal({scope:nextScope,sessions:0})).reason,'journeyZero')
  assert.equal(compare(first).reason,'journeyDates')
  assert.equal(compare(first,last).reason,'journeyDates')
  for(const [from,to,reason] of [
    ['UK','FR','journeyFilters'],['mobile','all','journeyFilters'],
    ['04-28','04-29','journeyDates'],['04-15','04-14','journeyDates']
  ])assert.equal(compare(run({scope:nextScope.replace(from,to)})).reason,reason)
  const partial=compare(minimal({scope:nextScope,viewedProductSessions:0}))
  assert.deepEqual(partial.rows.map(r=>r.key),['sessions','viewedProductSessions','viewedProductSessionsRate'])
  assert.ok(partial.missing.includes('completedSessions'))
})

test('all journey strings have eight additional translations, including safety and missing evidence',()=>{
  for(const key of [...Object.values(journeyLabels),...Object.values(journeyReasons),...Object.values(journeyErrors),...Object.values(journeyActions)])assert.ok(translations[key],key)
  for(const [key,values] of Object.entries(translations)){
    assert.equal(values.length,8,key)
    for(const value of values)assert.ok(value.trim(),key)
  }
  for(let i=0;i<8;i++){
    const translate=k=>translations[k]?.[i]??k
    const text=[run(),minimal({sessions:4}),minimal({sessions:0})].flatMap(row=>journeyLines(row,translate)).join('\n')
    assert.doesNotMatch(text,/undefined|NaN/)
    if(i!==0&&i!==2)assert.doesNotMatch(text,/\p{Script=Han}/u)
  }
})
