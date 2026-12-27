import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {dataCommand} from '../connectors/data.mjs'
import {fetchSource} from '../connectors/data-providers.mjs'
import {fetchSearch} from '../connectors/search-console.mjs'
import {importTable} from '../public/imports/index.mjs'
import {summarizeExport} from '../public/review/gsc-export.mjs'
import {parseSource,queryCSV,sourceTemplates,sourceWarnings} from '../public/review/gsc-sources.mjs'

const range={start:'2026-01-01',end:'2026-01-02'}
const url='https://desk.example/lighting'
const shopHost=slug=>slug+'.myshopify.com'
const fake='mock-credential'
const env={
  XINGHUO_GA4_PROPERTY:'123456789',XINGHUO_GA4_TOKEN:fake,
  XINGHUO_SHOPIFY_SHOP:shopHost('desk-fixture'),XINGHUO_SHOPIFY_TOKEN:fake,
  XINGHUO_BING_SITE:'https://desk.example/',XINGHUO_BING_KEY:fake,
  XINGHUO_GSC_PROPERTY:'sc-domain:desk.example',XINGHUO_GSC_TOKEN:fake
}
const is=code=>err=>err.code===code&&err.message===code&&!err.stack.includes(fake)
const now=Date.parse('2026-01-10T12:00:00Z')
function fixture(...values){
  const calls=[]
  return {env,now,calls,fetchImpl:async(raw,init)=>{
    calls.push({url:new URL(raw),...init,body:init.body?JSON.parse(init.body):null})
    const data=values.shift()
    if(data instanceof Error)throw data
    return data instanceof Response?data:Response.json(data)
  }}
}
const ga=(rows=[])=>({
  dimensionHeaders:[{name:'date'}],
  metricHeaders:['sessions','ecommercePurchases','purchaseRevenue'].map(name=>({name})),
  rows:rows.map(([date,...values])=>({dimensionValues:[{value:date}],metricValues:values.map(value=>({value}))})),
  metadata:{currencyCode:'USD'},rowCount:rows.length
})
const order=(cursor,patch={})=>({cursor,node:{createdAt:'2026-01-01T16:01:00Z',test:false,cancelledAt:null,
  displayFinancialStatus:'PAID',netPaymentSet:{shopMoney:{currencyCode:'USD',amount:'12.11'}},...patch}})
const orders=(edges,more=false)=>({data:{shop:{currencyCode:'USD'},orders:{
  edges,pageInfo:{hasNextPage:more,endCursor:edges.at(-1)?.cursor??null}}}})
const query=(i,term='lamp '+i)=>({keys:[term],impressions:10,clicks:1,position:2})
const page=()=>Array.from({length:1000},(_,i)=>query(i))

test('four offline templates and CLI JSON round-trip while preserving sample labels and aggregate semantics',async()=>{
  for(const source of ['ga4','shopify','bing','gsc']){
    const report=await dataCommand([source,'--sample'],{fetchImpl:()=>assert.fail()})
    assert.equal(report.sample,true)
    assert.deepEqual(parseSource(JSON.stringify(report),source),report)
    assert.ok(sourceWarnings(report,true).every(x=>typeof x==='string'&&x.length))
    assert.ok(sourceWarnings(report).every(x=>typeof x==='string'&&x.length))
    assert.throws(()=>parseSource(sourceTemplates[source],source==='ga4'?'shopify':'ga4'),is('invalid_input'))
    assert.equal(parseSource('\ufeff'+sourceTemplates[source]).source,source)
  }
  const csv=await dataCommand(['gsc','--sample','--query-csv'])
  const {patch,summary}=importTable(csv,{workflow:'queries'})
  assert.equal(patch.sample,true)
  assert.equal(summary.clicks,7)
  assert.throws(()=>importTable(csv,{workflow:'search',url}))
  assert.throws(()=>importTable(csv,{workflow:'search',url,pageFiltered:true}))
})
test('CLI validates all flags before requests, reads only regular local files, never prints a credential',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'aggregate-fixture-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'fake.csv')
  writeFileSync(file,sourceTemplates.ga4)
  symlinkSync(file,file+'.link')
  const f=fixture()
  const args=['ga4','--input',file]
  assert.equal((await dataCommand(args,f)).totals.revenue,129.5)
  for(const bad of [[...args,'--fetch'],[...args,'--input',file],[...args,'--token',fake],
    ['ga4','--input',file+'.link'],['bing','--fetch','--url',url],['gsc','--sample','--start',range.start],
    ['shopify','--input',dir],['__proto__','--sample'],['ga4','--query-csv','--sample']]){
    await assert.rejects(dataCommand(bad,f),is('invalid_input'))
  }
  assert.equal(f.calls.length,0)
  const run=spawnSync(process.execPath,['connectors/data.mjs','bing','--token',fake],{encoding:'utf8'})
  assert.equal(run.status,1)
  assert.equal(run.stdout,'')
  assert.deepEqual(JSON.parse(run.stderr),{status:'failed',reason:'invalid_input'})
})
test('aggregate files reject extra identity fields, mixed scopes, invalid counts, formulas and untrusted totals',()=>{
  const data=sourceTemplates
  const report=parseSource(data.ga4)
  for(const text of [
    data.ga4.replace('sessions','email'),data.ga4.replace('50,USD','50,EUR'),data.ga4.replace('2026-01-02','2026-01-01'),
    data.ga4.replace('87.50','Infinity'),data.ga4.replace('87.50','1e8'),data.ga4.replace('100,3','100,-3'),
    data.gsc.replace('reading lamp','+SUM(A1)'),data.gsc.replace('reading lamp','test@example.invalid'),
    data.gsc.replace('reading lamp','0912345678910'),data.gsc.replace('reading lamp','desk lamp'),
    data.gsc.replace('2026-01-01','2025-12-25'),data.gsc.replace('8.2','-2'),
    data.bing.replace('8,120','9,2'),data.bing.replace('2026-01-02','2026-02-31'),
    JSON.stringify({...report,totals:{...report.totals,purchases:98}}),JSON.stringify({...report,url}),
    JSON.stringify({...report,rows:[{...report.rows[0],customer:fake}]}),
    JSON.stringify(report).replace('"source":','"source":"bing","source":')
  ])assert.throws(()=>parseSource(text),is('invalid_input'))
})
test('GA4 requests date aggregates only, records thresholding, preserves missing dates and separates events from sessions',async()=>{
  const data=ga([['20260101','2','3','13.4']])
  data.metadata.subjectToThresholding=true
  const f=fixture(data)
  const report=await fetchSource('ga4',range,f)
  assert.deepEqual(report.totals,{sessions:2,purchases:3,revenue:13.4,currency:'USD'})
  assert.deepEqual(report.missingDates,['2026-01-02'])
  assert.ok(report.warnings.includes('sampled'))
  const [req]=f.calls
  assert.equal(req.url.href,'https://analyticsdata.googleapis.com/v1beta/properties/123456789:runReport')
  assert.deepEqual(req.body.dimensions,[{name:'date'}])
  assert.deepEqual(req.body.metrics.map(x=>x.name),['sessions','ecommercePurchases','purchaseRevenue'])
  assert.equal(req.headers.Authorization,'Bearer '+fake)
  const empty=await fetchSource('ga4',range,fixture(ga()))
  assert.equal(empty.totals,null)
  assert.deepEqual(empty.missingDates,[range.start,range.end])
  const partial=await fetchSource('ga4',range,fixture({...data,rowCount:2}))
  assert.ok(partial.warnings.includes('truncated'))
  for(const bad of [{...data,rowCount:0},{...data,rowCount:367},{...data,metricHeaders:[]},ga([['20260103','0','0','0']])])
    await assert.rejects(fetchSource('ga4',range,fixture(bad)),is('invalid_response'))
})
test('Shopify reads bounded order pages, excludes tests, cancellations, refunds and pending payments, retains only daily counts',async()=>{
  const f=fixture(orders([order('a'),order('b',{test:true}),order('c',{cancelledAt:'2026-01-01T18:00:00Z'})],true),
    orders([order('d',{displayFinancialStatus:'PARTIALLY_REFUNDED'}),order('e',{displayFinancialStatus:'REFUNDED'}),
      order('f',{displayFinancialStatus:'PENDING'})]))
  const report=await fetchSource('shopify',range,f)
  assert.deepEqual(report.totals,{orders:2,revenue:24.22,currency:'USD'})
  assert.equal(report.rows[1].orders,0)
  assert.equal(f.calls[1].body.variables.after,'c')
  assert.equal(f.calls[0].url.href,'https://'+shopHost('desk-fixture')+'/admin/api/2026-10/graphql.json')
  assert.equal(f.calls[0].headers['X-Shopify-Access-Token'],fake)
  assert.match(f.calls[0].body.variables.filter,/2026-01-03T00:00:00Z/)
  assert.doesNotMatch(f.calls[0].body.query,/\b(?:id|customer|email|phone|address|mutation|name)\b/i)
  assert.doesNotMatch(JSON.stringify(report),/cursor|createdAt|myshopify|mock-credential/)
  const old=fixture()
  await assert.rejects(fetchSource('shopify',{...range,start:'2025-10-02'},old),is('shopify_dates'))
  assert.equal(old.calls.length,0)
  for(const responses of [[orders([order('a')],true),orders([order('a')])],[orders([],true)],
    [orders([order('a',{createdAt:'2025-10-01T12:00:00Z'})])],[{...orders([]),errors:[{message:fake}]}],
    [orders([order('a',{netPaymentSet:{shopMoney:{amount:'2',currencyCode:'EUR'}}})])]])
    await assert.rejects(fetchSource('shopify',range,fixture(...responses)),is('invalid_response'))
})
test('Bing uses one fixed HTTPS endpoint and restores positive and negative WCF offsets before filtering',async()=>{
  const d=[
    {Date:'/Date('+Date.parse('2025-12-31T16:00:00Z')+'+0800)/',Clicks:4,Impressions:50},
    {Date:'/Date('+Date.parse('2026-01-02T08:00:00Z')+'-0800)/',Clicks:0,Impressions:0},
    {Date:'2025-12-30T00:00:00-07:00',Clicks:8,Impressions:100}]
  const f=fixture({d})
  const result=await fetchSource('bing',range,f)
  assert.deepEqual(result.totals,{clicks:4,impressions:50,ctr:0.08})
  assert.deepEqual(result.missingDates,[])
  assert.equal(f.calls[0].method,'GET')
  assert.equal(f.calls[0].url.hostname,'ssl.bing.com')
  assert.equal(f.calls[0].url.searchParams.get('siteUrl'),env.XINGHUO_BING_SITE)
  assert.equal(f.calls[0].url.searchParams.get('apikey'),fake)
  assert.doesNotMatch(JSON.stringify(result),/desk.example|mock-credential/)
  await assert.rejects(fetchSource('bing',range,fixture({d:[...d,d[0]]})),is('invalid_response'))
})
test('GSC paginates query rows, limits the page scope and removes risky text before any local workflow',async()=>{
  const first=page()
  first[3]=query(3,'test@example.invalid')
  first[10]=query(10,'=1+1')
  const calendar={rows:[{keys:[range.start]},{keys:[range.end]}]}
  const f=fixture({rows:first,responseAggregationType:'byPage'},{rows:[query(1000)]},calendar)
  const report=await dataCommand(['gsc','--fetch','--url',url,'--start',range.start,'--end',range.end],f)
  assert.equal(report.rows.length,999)
  assert.ok(report.warnings.includes('filtered'))
  assert.equal(report.totals.clicks,999)
  assert.deepEqual(f.calls.slice(0,-1).map(c=>c.body.startRow),[0,1000])
  assert.deepEqual(f.calls.at(-1).body.dimensions,['date'])
  assert.deepEqual(f.calls.at(-1).body.dimensionFilterGroups,f.calls[0].body.dimensionFilterGroups)
  assert.equal(f.calls.at(-1).url.searchParams.get('fields'),'rows(keys),responseAggregationType')
  assert.deepEqual(report.calendar,[range.start,range.end])
  assert.equal(report.timeZone,'America/Los_Angeles')
  assert.deepEqual(report.missingDates,[])
  assert.equal(f.calls[0].body.rowLimit,1000)
  assert.deepEqual(f.calls[0].body.dimensions,['query'])
  assert.equal(f.calls[0].body.dimensionFilterGroups[0].filters[0].expression,url)
  assert.doesNotMatch(JSON.stringify(report),/hidden|mock-credential/)
  assert.throws(()=>queryCSV(report))
  const complete=await fetchSource('gsc',{...range,url},fixture({rows:[query(1)]},calendar))
  const userInput=importTable(queryCSV(complete),{workflow:'search',url})
  assert.equal(userInput.matched,1)
  assert.throws(()=>importTable(queryCSV(complete),{workflow:'search',url:url+'-other'}))
  await assert.rejects(fetchSource('gsc',range,fixture({rows:page()},{rows:[query(1)]})),is('invalid_response'))
  const site=await fetchSource('gsc',range,fixture({responseAggregationType:'byProperty',rows:[query(1)]},calendar))
  assert.equal(site.url,undefined)
  assert.throws(()=>importTable(queryCSV(site),{workflow:'search',url}))
})
test('invalid input or missing config never initiate network requests',async()=>{
  for(const source of Object.keys(sourceTemplates)){
    const f=fixture()
    for(const patch of [{start:'2026-04-12'},{start:'2025-01-01'},{end:'2026-01-11'}, {end:'2026-02-31'}])
      await assert.rejects(fetchSource(source,{...range,...patch},f),is('invalid_dates'))
    await assert.rejects(fetchSource(source,{...range,token:fake},f),is('invalid_input'))
    await assert.rejects(fetchSource(source,range,{...f,env:{}}),is('not_configured'))
    assert.equal(f.calls.length,0)
  }
  const f=fixture()
  for(const host of ['elsewhere.example',shopHost('bad')+'@elsewhere.example',shopHost('x')+'/path',shopHost('a.b')])
    await assert.rejects(fetchSource('shopify',range,{...f,env:{...env,XINGHUO_SHOPIFY_SHOP:host}}),is('not_configured'))
  await assert.rejects(fetchSource('gsc',{...range,url:'https://wrong.example/'},f),is('property_mismatch'))
  for(const path of ['/notes/0123456789','/items/'+'a'.repeat(34)])
    await assert.rejects(fetchSource('gsc',{...range,url:'https://desk.example'+path},f),is('invalid_input'))
  assert.equal(f.calls.length,0)
})
test('Shopify refuses nonexistent dates, empty cancellation timestamps and unknown financial states',async()=>{
  for(const patch of [{createdAt:'2026-02-30T00:00:00Z'},{cancelledAt:''},{displayFinancialStatus:'X'}]){
    const f=fixture(orders([order('a',{createdAt:'2026-03-02T00:00:00Z',...patch})]))
    await assert.rejects(fetchSource('shopify',{start:'2026-03-02',end:'2026-03-03'},
      {...f,now:Date.parse('2026-03-09T12:00:00Z')}),is('invalid_response'))
  }
})
test('provider failures are bounded and sanitized even when URLs or diagnostics contain secrets',async()=>{
  for(const [response,code] of [
    [new Error(fake),'network'],[Response.redirect('https://elsewhere.example/'+fake),'invalid_response'],
    [new Response(fake,{status:403}),'forbidden'],[new Response(fake,{status:429}),'rate_limited'],
    [new Response(fake),'invalid_response'],[Response.json({error:fake}),'invalid_response'],
    [Response.json({}, {headers:{'content-length':'3000000'}}),'too_large']
  ]){
    const f=fixture(response)
    await assert.rejects(fetchSource('bing',range,f),is(code))
    assert.equal(f.calls.length,1)
    assert.equal(f.calls[0].redirect,'manual')
    assert.equal(f.calls[0].credentials,'omit')
    assert.equal(f.calls[0].cache,'no-store')
  }
})
test('property calendar names missing dates and explicit zeros stay distinct from missing page rows',async()=>{
  const d=['2026-01-01','2026-01-04','2026-01-05']
  const f=fixture({rows:d.map(v=>({keys:[v]}))},{rows:[{clicks:0,impressions:0,position:0}]})
  const result=await fetchSearch({url,changedAt:'2026-01-03',days:2},f)
  assert.deepEqual(result.windows[0].missingDates,['2026-01-02'])
  assert.equal(result.windows[0].reason,'coverage')
  assert.equal(result.windows[1].state,'observed')
  assert.equal(result.rows[0].impressions,0)
  assert.equal(result.rows[0].position,null)
})
test('site exports flag the possible 1000-row cap and identify internal and explicit boundary gaps',()=>{
  const cols='Clicks,Impressions,CTR,Position'
  const pages=n=>['Top pages,'+cols,...Array.from({length:n},(_,i)=>url+i+',1,10,10%,3')].join('\n')
  const filters='Filter,Value\nSearch type,Web\nDate,2026-01-01-2026-01-03'
  const chart='Date,'+cols+'\n2026-01-01,0,0,—,—\n2026-01-02,2,20,10%,3\n2026-01-03,0,0,—,—'
  assert.equal(summarizeExport([filters,pages(999),chart]).warnings,undefined)
  assert.deepEqual(summarizeExport([filters,pages(1000),chart]).warnings,['pages_export_limit'])
  for(const i of [1,2,3]){
    const missing=chart.split('\n').filter((_,j)=>j!==i).join('\n')
    assert.throws(()=>summarizeExport([filters,pages(1),missing]),e=>
      e.code==='missing_dates'&&e.missingDates.join(',')==='2026-01-0'+i)
  }
})

test('provider identity is local, distinct and independent of the period and token',async()=>{
  const data={...ga([['20260101','0','0','0'],['20260102','4','1','10']]),
    metadata:{currencyCode:'USD',timeZone:'Asia/Shanghai'}}
  const get=patch=>fetchSource('ga4',range,{...fixture(data),env:{...env,...patch}})
  const a=await get({}),b=await get({XINGHUO_GA4_TOKEN:'other-credential'})
  assert.match(a.scopeId,/^[0-9a-f]{64}$/)
  assert.equal(a.scopeId,b.scopeId)
  assert.notEqual(a.scopeId,(await get({XINGHUO_GA4_PROPERTY:'7654321'})).scopeId)
  assert.equal(a.timeZone,'Asia/Shanghai')
  assert.doesNotMatch(JSON.stringify(a),/123456789|mock-credential/)
  assert.deepEqual(parseSource(JSON.stringify(a)),a)
  const key='z'.repeat(32)
  const c=await get({XINGHUO_SCOPE_KEY:key})
  assert.equal(c.scopeId,(await get({XINGHUO_SCOPE_KEY:key})).scopeId)
  assert.notEqual(a.scopeId,c.scopeId)
  assert.ok(!JSON.stringify(c).includes(key))
  await assert.rejects(get({XINGHUO_SCOPE_KEY:'short'}),is('not_configured'))
  const badZone={...data,metadata:{...data.metadata,timeZone:'Not/A_Zone'}}
  await assert.rejects(fetchSource('ga4',range,fixture(badZone)),is('invalid_response'))
  const result=await fetchSource('shopify',range,fixture(orders([])))
  assert.equal(result.timeZone,'UTC')
  assert.notEqual(result.scopeId,a.scopeId)
  assert.equal(parseSource(JSON.stringify(result)).scopeId,result.scopeId)
})
test('GA4 applies exact host, landing path and channel filters without adding identifiers to daily rows',async()=>{
  const f=fixture({...ga([['20260101','4','1','12']]),metadata:{currencyCode:'USD',timeZone:'UTC'}})
  const r=await dataCommand(['ga4','--fetch','--start',range.start,'--end',range.end,'--url',url,
    '--channel','Organic Search'],f)
  assert.equal(r.url,url)
  assert.equal(r.channel,'Organic Search')
  assert.deepEqual(parseSource(JSON.stringify(r)),r)
  const filter=f.calls[0].body.dimensionFilter.andGroup.expressions
  assert.deepEqual(filter.map(item=>[item.filter.fieldName,item.filter.stringFilter.value]),
    [['hostName','desk.example'],['landingPage','/lighting'],['sessionDefaultChannelGroup','Organic Search']])
  assert.ok(filter.every(item=>item.filter.stringFilter.matchType==='EXACT'&&item.filter.stringFilter.caseSensitive))
  const offline=fixture()
  for(const patch of [{url:'https://desk.example/account'},{url:url+'?id=1'},{url:'http://desk.example/'},
    {channel:'Free text'},{channel:'Organic Search\n'},{url:''}]){
    await assert.rejects(fetchSource('ga4',{...range,...patch},offline),is('invalid_input'))
  }
  assert.equal(offline.calls.length,0)
})
test('query only, missing date, explicit coverage and truncated daily metrics remain distinguishable',async()=>{
  const old=parseSource(sourceTemplates.gsc)
  assert.ok(old.warnings.includes('coverage_unknown'))
  const partial=await fetchSource('gsc',range,fixture({rows:[query(1)]},{rows:[{keys:[range.start]}]}))
  assert.deepEqual(partial.missingDates,[range.end])
  assert.ok(partial.warnings.includes('missing_dates'))
  assert.deepEqual(parseSource(JSON.stringify(partial)),partial)
  assert.throws(()=>parseSource(JSON.stringify({...partial,missingDates:[]})))
  assert.throws(()=>parseSource(JSON.stringify({...old,calendar:[range.start,range.start]})))
  assert.throws(()=>parseSource(JSON.stringify({...old,calendar:['2025-12-31']})))
  assert.throws(()=>parseSource(JSON.stringify({...old,scopeId:'12345'})))
  const daily=await fetchSource('ga4',range,fixture({...ga(),metadata:{dataLossFromOtherRow:true}}))
  assert.ok(daily.warnings.includes('truncated'))
  assert.ok(daily.warnings.includes('sampled'))
})
test('a reporting day still open in the property timezone cannot enter a completed period',async()=>{
  const data=ga()
  data.metadata.timeZone='America/Los_Angeles'
  const during=Date.parse('2026-01-03T00:10:00Z')
  await assert.rejects(fetchSource('ga4',range,{...fixture(data),now:during}),is('invalid_dates'))
  assert.ok(await fetchSource('ga4',range,{...fixture(data),now:Date.parse('2026-01-03T08:00:00Z')}))
})
test('page CSV export requires calendar evidence and preserves report quality gates',()=>{
  const report={source:'gsc',rows:[{query:'book',impressions:2,position:1,clicks:0}],url,...range}
  assert.throws(()=>queryCSV(report))
  assert.throws(()=>queryCSV({...report,calendar:[range.start]}))
  const full={...report,calendar:[range.start,range.end]}
  for(const code of ['sampled','filtered','truncated','export_limit','query_limit'])
    assert.throws(()=>queryCSV({...full,warnings:[code]}))
  assert.ok(queryCSV(full).includes(url))
})
