import test from 'node:test'
import {readFileSync} from 'node:fs'
import {decodeInput,decodeTable} from '../public/review/input.mjs'
import {runReview} from '../public/review/index.mjs'
import assert from 'node:assert/strict'
import {fetchSearch,searchReady} from '../connectors/search-console.mjs'

const env={XINGHUO_GSC_PROPERTY:'sc-domain:desk.example',XINGHUO_GSC_TOKEN:'fake-opaque-test-value'}
const target={url:'https://shop.desk.example/guides/lighting',changedAt:'2024-03-01',days:2}
const dates=['2024-02-28','2024-02-29','2024-03-02','2024-03-03']
const coverage=(values=dates)=>Response.json({rows:values.map(day=>({keys:[day]}))})
const aggregate=overrides=>Response.json({responseAggregationType:'byPage',rows:[
  {clicks:1,impressions:10,position:4.8,...overrides}
]})

function fixture(responses=[coverage(),aggregate(),aggregate()],settings=env){
  const sent=[]
  const fetchImpl=async(url,options)=>{
    sent.push({url:new URL(url),options,body:JSON.parse(options.body)})
    const item=responses.shift()
    return typeof item==='function'?item(options):item
  }
  return {sent,run:(args=target,deps={})=>fetchSearch(args,{env:settings,fetchImpl,...deps})}
}

function error(code,retryable=false){
  return e=>e.code===code&&e.message===code&&e.retryable===retryable&&
    !JSON.stringify(e).includes(env.XINGHUO_GSC_TOKEN)&&!e.stack.includes('hidden-response')
}

test('ready means the process configuration is well formed, without token lookup or network requests',async()=>{
  assert.equal(searchReady(env),true)
  for(const bad of [{},{...env,XINGHUO_GSC_TOKEN:'value\nheader'},{...env,XINGHUO_GSC_TOKEN:'Bearer value'},
    {...env,XINGHUO_GSC_PROPERTY:'sc-domain:desk.example/private'},
    {...env,XINGHUO_GSC_PROPERTY:'https://desk.example/#x'},{...env,XINGHUO_GSC_PROPERTY:'https://localhost/'}]){
    assert.equal(searchReady(bad),false)
    const f=fixture([],bad)
    await assert.rejects(f.run(),error('not_configured'))
    assert.equal(f.sent.length,0)
  }
})

test('a single projection checks availability, then two exact aggregates omit the change day and preserve zero clicks',async()=>{
  const f=fixture([coverage(),aggregate({clicks:0,extra:env.XINGHUO_GSC_TOKEN}),aggregate({clicks:2})])
  const result=await f.run({...target,market:'usa',device:'mobile'})
  assert.equal(result.source,'gsc')
  assert.equal(f.sent.length,3)
  for(const {url,options,body} of f.sent){
    assert.equal(url.origin,'https://www.googleapis.com')
    assert.equal(url.pathname,'/webmasters/v3/sites/sc-domain%3Adesk.example/searchAnalytics/query')
    assert.deepEqual([...url.searchParams.keys()],['fields'])
    assert.equal(options.method,'POST')
    assert.equal(options.redirect,'manual')
    assert.equal(options.credentials,'omit')
    assert.equal(new Headers(options.headers).get('authorization'),'Bearer '+env.XINGHUO_GSC_TOKEN)
    assert.equal(body.type,'web')
    assert.equal(body.dataState,'final')
    assert.ok(!options.body.includes(env.XINGHUO_GSC_TOKEN))
  }
  const [calendar,...requests]=f.sent
  assert.equal(calendar.url.searchParams.get('fields'),'rows(keys)')
  assert.deepEqual(calendar.body.dimensions,['date'])
  assert.equal(calendar.body.dimensionFilterGroups,undefined)
  assert.equal(calendar.body.startDate,dates[0])
  assert.equal(calendar.body.endDate,dates[3])
  for(const [i,{body}] of requests.entries()){
    assert.equal(body.startDate,dates[2*i])
    assert.equal(body.endDate,dates[2*i+1])
    assert.deepEqual(body.dimensions,[])
    assert.equal(body.aggregationType,'auto')
    assert.deepEqual(body.dimensionFilterGroups,[{groupType:'and',filters:[
      {dimension:'page',operator:'equals',expression:target.url},
      {dimension:'country',operator:'equals',expression:'USA'},
      {dimension:'device',operator:'equals',expression:'MOBILE'}]}])
  }
  assert.deepEqual(result.rows,[0,1].map(i=>({url:target.url,start:dates[2*i],end:dates[2*i+1],
    market:'USA',device:'MOBILE',clicks:i*2,impressions:10,position:4.8})))
  assert.deepEqual(result.windows.map(w=>w.state),['observed','observed'])
  assert.ok(!JSON.stringify(result).includes(env.XINGHUO_GSC_TOKEN))
  assert.ok(!JSON.stringify(result).includes(env.XINGHUO_GSC_PROPERTY))
})

test('rejects foreign origins, unsafe URLs, ambiguous filters, bad dates and client-supplied credentials before fetching',async()=>{
  const f=fixture([])
  for(const url of ['https://notdesk.example/','https://desk.example.invalid.com/','https://primary.example/'])
    await assert.rejects(f.run({...target,url}),error('property_mismatch'))
  for(const url of ['https://desk.example/cart','https://desk.example/?x=y','https://desk.example/#a',
    'https://desk.example/guide%2fpath','http://desk.example/','https://desk.example/x/../path',
    'https://desk.example/%2E%2e/guide','https://desk.example/%40name'])
    await assert.rejects(f.run({...target,url}),error('invalid_input'))
  for(const patch of [{token:'secret'},{env:null},{fetchImpl:'fake'},{headers:{}},{market:'US'},{device:'SMARTTV'},
    {market:'USA '},{token:undefined},{url:[]},{market:[]},{device:null}])
    await assert.rejects(f.run({...target,...patch}),error('invalid_input'))
  for(const patch of [{days:0},{days:1.1},{days:'3x'},{days:91},{days:null},{changedAt:'2024-04-31'},
    {changedAt:'2024-2-1'},{changedAt:'2024-02-01T00:00:00Z'},{changedAt:'9999-12-31'}])
    await assert.rejects(f.run({...target,...patch}),error('invalid_dates'))
  assert.equal(f.sent.length,0)
})

test('prefix properties enforce host, case and segment boundaries, with no fallback to broader data',async()=>{
  const f=fixture([coverage(),aggregate(),aggregate()],{...env,XINGHUO_GSC_PROPERTY:'https://shop.desk.example/guides/'})
  for(const url of ['https://desk.example/guides/test','https://shop.desk.example/guides-extra','https://shop.desk.example/Guides/x'])
    await assert.rejects(f.run({...target,url}),error('property_mismatch'))
  const out=await f.run()
  assert.match(f.sent[0].url.pathname,/https%3A%2F%2Fshop\.desk\.example%2Fguides%2F/)
  assert.equal(out.rows[0].market,'all')
  assert.equal(out.rows[0].device,'all')
  assert.equal(f.sent[1].body.dimensionFilterGroups[0].filters.length,1)
})

test('calendar gaps and missing exact pages are unmeasured, never interpolated, summed or replaced by zero',async()=>{
  const f=fixture([coverage(dates.slice(1)),Response.json({responseAggregationType:'byPage'})])
  const result=await f.run()
  assert.equal(f.sent.length,2)
  assert.equal(f.sent[1].body.startDate,dates[2])
  assert.deepEqual(result.rows,[])
  assert.deepEqual(result.windows.map(x=>[x.state,x.reason,x.coveredDays]),[
    ['unmeasured','coverage',1],['unmeasured','no_rows',2]])
  const partial=await fixture([coverage(),aggregate(),Response.json({rows:[]})]).run()
  assert.equal(partial.rows.length,1)
  assert.equal(partial.windows[0].state,'observed')
  assert.equal(partial.windows[1].state,'unmeasured')
})

test('a failed request exposes only a stable error code and retry signal, never the remote body',async()=>{
  for(const [status,code,again=false] of [[401,'unauthorized'],[403,'forbidden'],[429,'rate_limited',true],
    [503,'network',true],[302,'invalid_response'],[400,'invalid_response']]){
    const f=fixture([new Response('hidden-response',{status,headers:{location:'https://foreign.example/'}})])
    await assert.rejects(f.run(),error(code,again))
    assert.equal(f.sent.length,1)
  }
  await assert.rejects(fixture([()=>{throw Error('hidden-response')}]).run(),error('network',true))
})

test('rejects unexpected grouping, impossible numbers, malformed calendars and non-JSON bodies',async()=>{
  for(const value of [Response.json({rows:[{},{}]}),Response.json({rows:null}),Response.json({error:{}}),
    Response.json({responseAggregationType:'byProperty',rows:[]}),aggregate({keys:['some query']}),
    aggregate({clicks:17}),aggregate({clicks:-1}),aggregate({impressions:'10'}),aggregate({position:-1}),
    new Response('hidden-response'),new Response('{',{headers:{'content-type':'application/json'}})]){
    await assert.rejects(fixture([coverage(),value]).run(),error('invalid_response'))
  }
  for(const values of [[dates[0],dates[0]],['2024-02-30'],['2024-04-01']])
    await assert.rejects(fixture([coverage(values)]).run(),error('invalid_response'))
})

test('limits apply to the declared length and actual decoded bytes',async()=>{
  for(const item of [Response.json({rows:[]},{headers:{'content-length':'10000000'}}),Response.json({padding:'a'.repeat(150000)})])
    await assert.rejects(fixture([item]).run(),error('too_large'))
})

test('cancelling in flight or before a request suppresses any follow-up',async()=>{
  const abort=new AbortController()
  const f=fixture([()=>{abort.abort(Error('hidden-response'));return coverage()}])
  await assert.rejects(f.run(target,{signal:abort.signal}),error('aborted'))
  await assert.rejects(f.run(target,{signal:abort.signal}),error('aborted'))
  assert.equal(f.sent.length,1)
})

test('a stalled dependency cannot hold a sync open beyond the shared deadline',async t=>{
  const timer=new AbortController()
  t.mock.method(AbortSignal,'timeout',()=>timer.signal)
  const f=fixture([coverage(),()=>{timer.abort(Error('hidden-response'));return new Promise(()=>{})}])
  await assert.rejects(f.run(),error('timeout',true))
  assert.equal(f.sent.length,2)
})
test('both connection guides provide a working offline fallback using the same windows and page',()=>{
  for(const path of ['搜索数据连接','en/search-connection']){
    const doc=readFileSync(new URL('../docs/'+path+'.md',import.meta.url),'utf8').replace(/\r\n/g,'\n')
    const input=decodeInput(doc.match(/```json\n([\s\S]*?)\n```/)[1])
    const search=decodeTable(doc.match(/```csv\n([\s\S]*?)\n```/)[1]).rows
    const report=runReview({...input,search})
    assert.equal(report.sections.search.state,'compared')
    const [group]=report.sections.search.groups
    assert.equal(group.before.days,28)
    assert.equal(group.after.days,28)
    assert.equal(group.after.clicks-group.before.clicks,2)
  }
})
