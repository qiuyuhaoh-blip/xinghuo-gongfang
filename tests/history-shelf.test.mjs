import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runWorkflow} from '../public/workflow.mjs'
import {compareInputs} from '../public/comparison.mjs'
import {sectionsForDisplay} from '../public/comparison-view.mjs'
import {snapshot,saveItem,forgetItem,readShelf,reviewSaved} from '../public/desk/history.mjs'

const host='https://desk.example'
const first='2026-03-01..2026-03-07',second='2026-03-08..2026-03-14'
const path='/tables/guide'
const body='<head><title>Private title</title></head><body><h1>Private heading</h1>'+
  '<p>Private answer about desks.</p><img src="image"></body>'
function input(dates=first){
  return {url:host+path,page:body,question:'Which desk should I pick?',brand:'Private name',
    gsc:'Top queries,Clicks,Impressions,Position\ndesk thickness,2,81,5.6\nother row,11,30,9',
    scope:dates+' | US | mobile | '+path,
    journey:{scope:dates+' | organic | mobile | '+path,sessions:45,viewedProductSessions:3},
    goal:'Private goal',sessions:'45',convertingSessions:'4',outcomeScope:dates+' | organic | mobile | '+path,
    observations:[{engine:'Invented',date:'2026-03-01',answer:'Confidential reply.',citations:[]}]}
}
const run=(extra={},dates=first)=>runWorkflow('search',{...input(dates),...extra})
function shelf(){
  const rows=new Map()
  return {rows,getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)}
}

test('short review keeps only technical counts, the scoped focus query and journey measures',()=>{
  const old=input(),next=input(second)
  next.gsc=next.gsc.replace('2,81','3,92')
  next.journey.viewedProductSessions=8
  next.page=body.replace('<img','<img alt="Desk"')
  const raw=runWorkflow('search',old),copy=structuredClone(raw)
  const saved=snapshot(raw,42)
  assert.deepEqual(raw,copy)
  assert.doesNotMatch(JSON.stringify(saved),/private|confidential|<img|other row|which desk|invented|heading/i)
  assert.match(JSON.stringify(saved),/desk thickness/)
  const result=reviewSaved(saved,runWorkflow('search',next))
  const full=compareInputs('search',old,next)
  for(const section of ['queries','journey'])assert.deepEqual(result.sections[section],full.sections[section])
  assert.equal(result.sections.page.rows.find(row=>row.key==='missingAlt').after,0)
  assert.ok(!result.sections.page.rows.some(row=>row.key==='title'))
  assert.equal(result.sections.citations,undefined)
  assert.equal(result.sections.outcomes,undefined)
  assert.ok(sectionsForDisplay(result).every(group=>group.name))
})

test('a comparison never crosses sites, workflows, samples, dates, filters or target queries',()=>{
  const saved=snapshot(run(),5)
  assert.equal(reviewSaved(saved,runWorkflow('seo',{url:host+path,page:body})),null)
  assert.equal(reviewSaved(saved,run({sample:true})),null)
  assert.equal(reviewSaved(saved,run({question:''})),null)
  assert.equal(reviewSaved(saved,run()).sections.journey.reason,'journeyDates')
  assert.equal(reviewSaved(saved,run({},'2026-03-08..2026-03-12')).sections.queries.reason,'dates')
  const alt=run({scope:second+' | US | desktop | '+path},second)
  assert.equal(reviewSaved(saved,alt).sections.queries.reason,'filters')
  assert.equal(reviewSaved(saved,run({keyword:'other row'},second)).sections.queries.reason,'keyword')
  const duplicate=run({gsc:input().gsc+'\ndesk thickness,1,1,8',keyword:'desk thickness'},second)
  assert.equal(reviewSaved(saved,duplicate).sections.queries.state,'skipped')
  const plain=run({page:'# Desk\n\nPrivate answer about desks.'},second)
  assert.equal(reviewSaved(saved,plain).sections.page.reason,'format')
  assert.equal(reviewSaved(saved,plain).sections.journey.state,'compared')
})

test('unsafe addresses fail closed, and personal, branded or ambiguous queries are omitted',()=>{
  const report=run()
  for(const url of [null,'',host+path+'?key=secret',host+path+'#info',host+path+'?',host+path+'#',
    'https://login:pass@bookshop.example/tables','https://desk.example/%23private','file:///secret']){
    assert.throws(()=>snapshot({...report,focus:{...report.focus,url}}),String(url))
  }
  assert.throws(()=>snapshot(run({sample:true})))
  assert.throws(()=>snapshot(run({question:''})))
  assert.throws(()=>snapshot(runWorkflow('queries',{gsc:input().gsc})))
  for(const term of ['private name radio','test@example.invalid','API_KEY=1234','+1 505 111 2233']){
    const s=snapshot(run({gsc:input().gsc.replace('desk thickness',term),keyword:term}))
    assert.ok(!JSON.stringify(s).includes(term),term)
  }
  for(const scope of ['','Jan | US | mobile | '+path,first+' | US | mobile | /wrong',first+' | US | mobile | '+path+'#secret']){
    const saved=snapshot(run({scope}))
    assert.doesNotMatch(JSON.stringify(saved),/desk thickness|secret/)
  }
})

test('the shelf replaces an existing URL and workflow, caps at eight and removes the whole key when empty',()=>{
  const storage=shelf()
  const make=i=>snapshot(runWorkflow('seo',{url:host+'/'+i,page:body}),i)
  for(let i=1;i<=10;i++)saveItem(storage,make(i))
  assert.deepEqual(readShelf(storage).map(x=>x.at),[10,9,8,7,6,5,4,3])
  saveItem(storage,{...make(4),at:11})
  assert.deepEqual(readShelf(storage).map(x=>x.at),[11,10,9,8,7,6,5,3])
  for(const row of readShelf(storage))forgetItem(storage,row.key)
  assert.equal(storage.rows.size,0)
})

test('local data is untrusted, including extra fields, invalid counts, storage failures and stale schemas',()=>{
  const valid=snapshot(run(),100)
  for(const invalid of [{...valid,raw:'Private raw'}, {...valid,key:'forged'}, {...valid,at:-1},
    {...valid,page:{...valid.page,h1:-2}}, {...valid,workflow:'fake'}, {...valid,url:host+'/other'}]){
    const storage=shelf()
    assert.throws(()=>saveItem(storage,invalid))
    assert.equal(storage.rows.size,0)
    assert.deepEqual(readShelf({getItem:()=>JSON.stringify([invalid,valid])}),[valid])
    assert.equal(reviewSaved(invalid,run()),null)
  }
  assert.throws(()=>saveItem({getItem:()=>{throw Error()},setItem:assert.fail},valid))
  assert.throws(()=>saveItem({getItem:()=>null,setItem:()=>{throw Error()}},valid))
  assert.deepEqual(readShelf({getItem:()=>null}),[])
  assert.deepEqual(readShelf({getItem:()=>'[]'}),[])
  assert.deepEqual(readShelf({getItem:()=>'{}'}),[])
})

test('the shelf rejects private destinations and personal routes on capture, restore and write',()=>{
  const valid=snapshot(run(),10)
  const report=runWorkflow('seo',{url:host+path,page:body})
  const destinations=[
    'https://user.local/','https://localhost/','https://desk.localhost/','https://account.internal/',
    'http://machine/','http://intranet.lan/','http://127.0.0.1/','http://10.0.0.1/',
    'https://[::1]/','https://[fc00::3]/','https://169.254.169.254/','http://desk.example:8100/',
    ...['/account/details','/members/profile','/my-account','/en/reset-password/invite','/RESET/secret',
      '/guest-payment-link','/pay-now','/user/invoices','/orders/confirm','/billing','/check_out/',
      '/collections/checkout','/auth/token','/token','/products/'+('A'.repeat(45)),
      '/tables/'+('abc_'.repeat(10)),'/tables/'+('Ac3p-D1e-'.repeat(5)),'/login','/sign-in',
      '/tables/12345678-abcd-abcd-abcd-123456789abc','/products/guest%40desk.example',
      '/tables/+1-555-222-1234','/tables/%2B1%20555%20222%201234','/tables/guest%2540desk.example',
      '/%2561ccount','/guest%25253Fkey','/tables%2Fsecret','/%61ccount','/en/%E6%94%AF%E4%BB%98']
      .map(route=>host+route)
  ]
  for(const url of destinations){
    assert.throws(()=>snapshot({...report,focus:{url}}),url)
    const tampered={...valid,url,key:valid.workflow+'|'+url}
    const storage=shelf()
    assert.throws(()=>saveItem(storage,tampered),url)
    assert.deepEqual(readShelf({getItem:()=>JSON.stringify([tampered])}),[],url)
  }
  for(const route of ['/','/desks/folding-reading-lamp-shade-for-home-offices-in-2026','/guides/fran%C3%A7ais',
    '/products/desk-DL4200','/products/%E5%8F%B0%E7%81%AF','/accounting-guide','/guides/desk%20mounts']){
    const url=host+route
    assert.equal(snapshot({...report,focus:{url}}).url,url)
  }
})

test('saving and deleting recover from damaged JSON without ignoring storage permission failures',()=>{
  const storage=shelf()
  const baseline=snapshot(run(),121)
  saveItem(storage,baseline)
  const [key]=storage.rows.keys()
  for(const bad of ['{','invalid','[{"key":','[null,{}]','{}']){
    storage.rows.set(key,bad)
    saveItem(storage,baseline)
    assert.deepEqual(readShelf(storage),[baseline])
    storage.rows.set(key,bad)
    forgetItem(storage,baseline.key)
    assert.equal(storage.rows.size,0)
  }
  assert.throws(()=>forgetItem({getItem:()=>{throw Error()},removeItem:assert.fail},baseline.key))
})

test('every restored timestamp can also render the 14- and 28-day follow-up dates',()=>{
  const lastDate=8640000000000000
  const day=86400000
  const report=run()
  const baseline=snapshot(report,1000)
  for(const at of [lastDate,lastDate-28*day+1,Number.MAX_SAFE_INTEGER,Infinity,NaN]){
    assert.throws(()=>snapshot(report,at))
    assert.deepEqual(readShelf({getItem:()=>JSON.stringify([{...baseline,at}])}),[])
  }
  const formatter=new Intl.DateTimeFormat('en',{dateStyle:'medium'})
  for(const at of [0,Date.now(),lastDate-28*day]){
    const record=snapshot(report,at)
    for(const offset of [14,28])assert.doesNotThrow(()=>formatter.format(record.at+offset*day))
  }
})
