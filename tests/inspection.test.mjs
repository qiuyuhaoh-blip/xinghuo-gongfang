import test from 'node:test'
import {readFileSync} from 'node:fs'
import {inspectCommand} from '../connectors/inspect-command.mjs'
import assert from 'node:assert/strict'
import {inspectPage} from '../connectors/inspect.mjs'
import {fromCoverage,describeInspection} from '../public/review/inspection.mjs'
import translations from '../public/review/inspection-i18n.mjs'
import {languages,setLocale,t} from '../public/i18n.mjs'

const env={XINGHUO_GSC_PROPERTY:'sc-domain:desk.example',XINGHUO_GSC_TOKEN:'fake-local-value'}
const url='https://desk.example/guides/lighting'
const day='2026-01-25',lastCrawlTime=day+'T04:05:11Z'
const good={verdict:'PASS',lastCrawlTime,googleCanonical:url,
  robotsTxtState:'ALLOWED',indexingState:'INDEXING_ALLOWED',pageFetchState:'SUCCESSFUL'}
const envelope=indexStatusResult=>Response.json({inspectionResult:{indexStatusResult,inspectionResultLink:'hidden-response'}})
const error=(code,retryable=false)=>e=>e.code===code&&e.retryable===retryable&&
  !e.stack.includes('hidden-response')&&!e.stack.includes(env.XINGHUO_GSC_TOKEN)
function fixture(response=envelope(good),settings=env){
  const sent=[]
  const fetchImpl=async(address,options)=>{
    sent.push({address:new URL(address),options,body:JSON.parse(options.body)})
    return typeof response==='function'?response(options):response
  }
  return {sent,run:(input={url},signal)=>inspectPage(input,{env:settings,fetchImpl,signal})}
}

test('one inspection uses only the fixed Google API with a server-side token and a minimal projection',async()=>{
  const f=fixture(envelope({...good,coverageState:'hidden-response',referringUrls:['https://other.example/'],
    sitemap:['hidden-response'],userCanonical:'https://other.example/',crawledAs:'MOBILE'}))
  const data=await f.run()
  assert.equal(f.sent.length,1)
  const [{address,options,body}]=f.sent
  assert.equal(address.origin+address.pathname,'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect')
  assert.match(address.searchParams.get('fields'),/indexStatusResult/)
  assert.doesNotMatch(address.searchParams.get('fields'),/referringUrls|sitemap|coverageState|inspectionResultLink/)
  assert.deepEqual(body,{inspectionUrl:url,siteUrl:env.XINGHUO_GSC_PROPERTY})
  assert.equal(options.headers.Authorization,'Bearer '+env.XINGHUO_GSC_TOKEN)
  assert.equal(options.method,'POST')
  assert.equal(options.credentials,'omit')
  assert.equal(options.redirect,'manual')
  assert.deepEqual(data,{url,source:'inspection',verdict:'PASS',lastCrawlTime,
    canonical:'matches',robotsTxtState:'ALLOWED',indexingState:'INDEXING_ALLOWED',pageFetchState:'SUCCESSFUL'})
})

test('wrong property, rejected page URL, additional arguments and no token stop before network',async()=>{
  for(const [input,code] of [[{url:'https://desk.example.other.example/'},'property_mismatch'],
    [{url:url+'?x=1'},'invalid_input'],[{url:url+'#x'},'invalid_input'],[{url,token:'other'},'invalid_input'],
    [{url,siteUrl:'other'},'invalid_input'],[{url:'http://desk.example/'},'invalid_input'],[null,'invalid_input']]){
    const f=fixture()
    await assert.rejects(f.run(input),error(code))
    assert.equal(f.sent.length,0)
  }
  const f=fixture(null,{})
  await assert.rejects(f.run(),error('not_configured'))
  assert.equal(f.sent.length,0)
  const prefix=fixture(envelope(good),{...env,XINGHUO_GSC_PROPERTY:'https://desk.example/guides/'})
  await prefix.run()
  assert.equal(prefix.sent[0].body.siteUrl,'https://desk.example/guides/')
})

test('upstream requests fail closed and never echo responses, identifiers or arbitrary error text',async()=>{
  for(const [response,code,retry] of [
    [new Response('hidden-response',{status:401}),'unauthorized'],
    [new Response('hidden-response',{status:403}),'forbidden'],
    [new Response('hidden-response',{status:429}),'rate_limited',true],
    [new Response('hidden-response',{status:503}),'network',true],
    [new Response(null,{status:302,headers:{location:'https://foreign.example/'}}),'invalid_response'],
    [new Response('hidden-response'),'invalid_response'],[Response.json({error:{}}),'invalid_response'],
    [Response.json({}),'invalid_response'],[envelope({lastCrawlTime:'2026-02-31T00:00:00Z'}),'invalid_response'],
    [envelope({padding:'a'.repeat(70000)}),'too_large'],
    [Response.json({},{headers:{'content-length':'90000'}}),'too_large'],
    [()=>{throw Error('hidden-response')},'network',true]
  ]){
    const f=fixture(response)
    await assert.rejects(f.run(),error(code,retry))
    assert.equal(f.sent.length,1)
  }
})

test('a shared deadline covers the whole inspection and cancellation performs no requests',async t=>{
  const timer=new AbortController(),stop=new AbortController()
  t.mock.method(AbortSignal,'timeout',()=>timer.signal)
  const f=fixture(()=>{timer.abort(Error('hidden-response'));return new Promise(()=>{})})
  stop.abort(Error('hidden-response'))
  await assert.rejects(f.run({url},stop.signal),error('aborted'))
  assert.equal(f.sent.length,0)
  await assert.rejects(f.run(),error('timeout',true))
  assert.equal(f.sent.length,1)
})

const coverage=(state='indexed',lines=url+','+day,headers='URL,Last crawled')=>
  fromCoverage('\uFEFF'+headers+'\r\n'+lines+'\r\n',{url,status:state})

test('coverage imports require a human-selected state, a two-column list and exactly one full URL match',()=>{
  const mixed=['https://store.example/item?q=hidden-response,2025-01-11',url+'?variant=1,2025-02-17',
    '"'+url+'","'+day+'"','https://desk.example/other,'].join('\r\n')
  assert.deepEqual(coverage('indexed',mixed),{url,source:'coverage',verdict:'PASS',lastCrawlTime:day})
  assert.equal(coverage('excluded',mixed,'网址,上次抓取日期').verdict,'NEUTRAL')
  assert.equal(coverage('excluded',url+',').lastCrawlTime,null)
  for(const other of [url+'/',url+'?variant=1',url+'#x',url.toUpperCase(),'http://desk.example/guides/lighting']){
    assert.deepEqual(coverage('indexed',other+','+day),{url,source:'coverage',verdict:'VERDICT_UNSPECIFIED',lastCrawlTime:null})
  }
  for(const values of [[''],['unknown'],['indexed',url+',2025-02-30'],['indexed',url+',x'],
    ['indexed',url+','+day+'\n'+url+','+day],['indexed',url+',','URL,Clicks'],
    ['indexed',url+',,','URL,Last crawled,Email'],['indexed',url+',"2024-01-01"x'],
    ['excluded',''],['indexed','=hidden-response,2025-05-01']]){
    assert.throws(()=>coverage(...values),e=>e.code==='invalid_input'&&!e.message.includes('hidden-response'))
  }
})

test('an empty, unknown, blocked or contradictory snapshot never receives a positive headline',async()=>{
  const yes=describeInspection(await fixture().run(),t)
  assert.ok(yes.headline.includes('已收录'))
  assert.ok(yes.details.join(' ').includes(day))
  for(const bad of [{},{verdict:'PARTIAL'},{verdict:'hidden-response'},
    {...good,indexingState:'BLOCKED_BY_META_TAG'},{...good,robotsTxtState:'DISALLOWED'},
    {...good,googleCanonical:'https://other.example/hidden-response'},{...good,pageFetchState:'NOT_FOUND'}]){
    const raw=await fixture(envelope(bad)).run()
    const result=describeInspection(raw,t)
    assert.notEqual(result.headline,yes.headline)
    assert.doesNotMatch(JSON.stringify({raw,result}),/hidden-response/)
  }
  assert.notEqual(describeInspection(coverage(),t).headline,yes.headline)
  const untrusted={...good,source:'inspection',verdict:'hidden-response',lastCrawlTime:'hidden-response',pageFetchState:'hidden-response'}
  assert.doesNotMatch(JSON.stringify(describeInspection(untrusted,t)),/hidden-response/)
})

test('all inspection states and controls have eight translations, with matching placeholders and no unsafe interpolation',()=>{
  const slots=s=>s.match(/\{\d+\}/g)?.sort()||[]
  for(const [key,row] of Object.entries(translations)){
    assert.equal(row.length,8,key)
    for(const value of row){
      assert.ok(value.trim(),key)
      assert.deepEqual(slots(value),slots(key))
    }
  }
  try{
    for(const [i,lang] of Object.keys(languages).entries()){
      setLocale(lang)
      for(const [key,row] of Object.entries(translations))assert.equal(t(key),i?row[i-1]:key)
      for(const model of [coverage(),coverage('excluded'),coverage('indexed','https://desk.example/other,'),
        {source:'inspection',url,...good},{source:'inspection',url,verdict:'FAIL',pageFetchState:'SOFT_404'},
        {source:'inspection',url,verdict:'NEUTRAL',indexingState:'BLOCKED_BY_HTTP_HEADER'}]){
        const result=describeInspection(model,t)
        assert.ok(result.headline&&result.next&&result.details.length)
        if(['en','es','fr','ko','de','pt-BR'].includes(lang))assert.doesNotMatch(JSON.stringify(result),/\p{Script=Han}/u)
      }
    }
  }finally{setLocale('zh-CN')}
})
test('both guides reproduce the offline example and no-match result without leaking another page',async()=>{
  try{
    for(const [name,lang] of [['收录核验','zh-CN'],['en/inspection','en']]){
      setLocale(lang)
      const doc=readFileSync(new URL('../docs/'+name+'.md',import.meta.url),'utf8').replace(/\r\n/g,'\n')
      const [,page,state,csv]=doc.match(/node guild\.mjs inspect --url (\S+) --status (\w+) --stdin --json <<'CSV'\n([\s\S]*?)\nCSV\n/)
      const run=url=>inspectCommand({url,status:state,stdin:true},csv,fn=>fn())
      const observed=await run(page)
      assert.equal(observed.status,'review')
      assert.equal(observed.lastCrawlTime,day)
      assert.equal(observed.source,'coverage')
      assert.equal(observed.verdict,'PASS')
      assert.doesNotMatch(JSON.stringify(observed),/glare|2026-01-20/)
      const missing=await run('https://desk.example/guides/other')
      assert.equal(missing.status,'waiting')
      assert.equal(missing.verdict,'VERDICT_UNSPECIFIED')
      assert.equal(missing.lastCrawlTime,null)
    }
  }finally{setLocale('zh-CN')}
})
