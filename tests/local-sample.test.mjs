import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {sampleLocal} from '../connectors/local-sample.mjs'
import {runReview} from '../public/review/index.mjs'

const model='demo:3b'
const url='https://desk.example/guides/lighting'
const input={url,question:'How should I place a reading lamp?',documents:[
  {url,text:'Keep the light out of your eyes.'},
  {url:'https://desk.example/guides/glare',text:'Move the shade to avoid reflections.'}
]}
const env={XINGHUO_LOCAL_MODEL:model}
const status={cloud:{disabled:true}}
const details={format:'gguf',family:'demo'}
const tag={name:model,model,size:4000000,digest:'a'.repeat(64),details}
const tags={models:[tag]}
const show={details,model_info:{'general.architecture':'demo'},capabilities:['completion','thinking']}
const generate=(sources=[1],answer='Adjust the lamp.')=>({
  model,done:true,done_reason:'stop',response:JSON.stringify({answer,sources})
})
const err=(code,retryable=false)=>error=>error.message===code&&error.code===code&&
  error.retryable===retryable&&!error.stack.includes('hidden-response')

function fixture(items=[status,tags,show,generate(),generate()],settings=env){
  const requests=[]
  const fetchImpl=async (address,options)=>{
    const request={address,options,body:options.body?JSON.parse(options.body):null}
    requests.push(request)
    const value=items.shift()
    if(typeof value==='function')return value(request)
    if(value instanceof Response)return value
    return Response.json(value)
  }
  return {requests,run:(args=input,signal)=>sampleLocal(args,{env:settings,fetchImpl,signal})}
}

test('only the fixed local service sees numbered excerpts, in forward and reverse order',async()=>{
  const f=fixture(undefined,{...env,OLLAMA_HOST:'https://foreign.example/',HTTP_PROXY:'https://foreign.example/'})
  const result=await f.run()
  assert.equal(result.source,'local-corpus')
  assert.equal(result.url,input.url)
  assert.equal(result.usesModel,true)
  assert.deepEqual(f.requests.map(x=>x.address),
    ['status','tags','show','generate','generate'].map(name=>'http://127.0.0.1:11434/api/'+name))
  assert.deepEqual(f.requests.map(x=>x.options.method),['GET','GET','POST','POST','POST'])
  assert.deepEqual(f.requests[2].body,{model})
  for(const {options} of f.requests){
    assert.equal(options.redirect,'manual')
    assert.equal(options.credentials,'omit')
    assert.doesNotMatch(JSON.stringify(options),/https?:|desk\.example|authorization|cookie|proxy/i)
  }
  for(const [i,{body}] of f.requests.slice(3).entries()){
    assert.equal(body.model,model)
    assert.equal(body.think,false)
    assert.equal(body.truncate,false)
    assert.equal(body.options.temperature,0)
    assert.equal(body.stream,false)
    assert.equal(body.format.additionalProperties,false)
    assert.equal('tools' in body,false)
    assert.deepEqual(JSON.parse(body.prompt),{question:input.question,documents:[
      {id:1,text:input.documents[i].text},{id:2,text:input.documents[1-i].text}
    ]})
  }
  assert.deepEqual(result.rows.map(row=>row.citations),input.documents.map(d=>[d.url]))
  assert.notEqual(result.rows[0].id,result.rows[1].id)
  for(const row of result.rows){
    assert.equal(row.mode,'local-corpus')
    assert.equal(row.region,'local')
    assert.match(row.date,/^\d{4}-\d\d-\d\d$/)
    assert.ok(row.id.startsWith(row.date))
    assert.ok(row.engine.startsWith('Ollama/'+model+'#'))
    assert.equal(row.question,input.question)
    assert.equal('correct' in row,false)
  }
  assert.doesNotMatch(JSON.stringify(result),/Keep the light|general\.architecture|api\/generate/)
  const review=runReview({url,changedAt:'2020-01-01',question:input.question,geo:result.rows})
  assert.notEqual(review.sections.geo.state,'compared')
})

test('a single run can explicitly cite no sources, with an isolated local port and a non-thinking model',async()=>{
  const f=fixture([status,tags,{...show,capabilities:['completion']},generate([])],
    {...env,XINGHUO_LOCAL_PORT:'11439'})
  const result=await f.run({...input,repeats:1})
  assert.ok(f.requests.every(x=>x.address.startsWith('http://127.0.0.1:11439/')))
  assert.equal('think' in f.requests[3].body,false)
  assert.deepEqual(result.rows[0].citations,[])
  assert.equal(result.rows.length,1)
})

test('a different weight digest or reference set separates otherwise identical comparison groups',async()=>{
  const a=await fixture().run()
  const b=await fixture([status,{models:[{...tag,digest:'b'.repeat(64)}]},show,generate(),generate()]).run()
  const c=await fixture().run({...input,documents:input.documents.slice(0,1)})
  const d=await fixture().run({...input,documents:input.documents.toReversed()})
  assert.notEqual(a.rows[0].engine,b.rows[0].engine)
  assert.notEqual(a.rows[0].engine,c.rows[0].engine)
  assert.equal(a.rows[0].engine,d.rows[0].engine)
})

test('only process configuration can choose a model, and only a local label and approved port are allowed',async()=>{
  for(const bad of ['','remote:1','demo:cloud','demo:3b-cloud','https://foreign.example/demo','a/b','../demo','a b','a:b:c']){
    const f=fixture([],{XINGHUO_LOCAL_MODEL:bad})
    await assert.rejects(f.run(),err('not_configured'))
    assert.equal(f.requests.length,0)
  }
  for(const port of ['','80','11439/api','11434.example','11439@localhost/']){
    const f=fixture([],{...env,XINGHUO_LOCAL_PORT:port})
    await assert.rejects(f.run(),err('not_configured'))
    assert.equal(f.requests.length,0)
  }
})

test('malformed inputs, out-of-scope materials, links and common secrets never reach a model',async()=>{
  const f=fixture([])
  const documents=input.documents
  for(const patch of [{question:''},{question:'x'.repeat(451)},{model},{token:'hidden-response'},
    {url:'https://desk.example/'},{url:url+'?query=1'},{repeats:3},{repeats:'2'},{documents:[]},
    {documents:[documents[0],documents[0]]},{documents:[{url,text:'x'.repeat(1601)}]},
    {documents:[{url,text:'valid',authorization:'untrusted'}]},
    {documents:[documents[0],{url:'http://127.0.0.1/',text:'private'}]}]){
    await assert.rejects(f.run({...input,...patch}),err('invalid_input'))
  }
  for(const text of ['https://desk.example/x','desk.example','Bearer hidden-response','cookie=value',
    'test@example.invalid','127.0.0.1','书店.中国','GSC_TOKEN=private','密码：private','<a>','secret=private','\u200bhidden','ＴＯＫＥＮ＝private']){
    await assert.rejects(f.run({...input,documents:[{url,text}]}),err('unsafe_content'))
    await assert.rejects(f.run({...input,question:text}),err('unsafe_content'))
  }
  assert.equal(f.requests.length,0)
})

test('cloud, missing, remote or unverified models stop before the question or excerpts leave the CLI',async()=>{
  const checks=[
    [[{}],'cloud_unverified'],[[{cloud:{disabled:false}}],'cloud_unverified'],
    [[new Response(null,{status:404})],'cloud_unverified'],
    [[status,{models:[]}]],[[status,{models:[tag,tag]}]],
    ...[{remote_host:'hidden-response'},{remote_model:model},{size:5},{digest:''},{details:{format:'cloud'}}]
      .map(patch=>[[status,{models:[{...tag,...patch}]}]]),
    ...[{remote_model:model},{remote_host:'hidden-response'},{model_info:{}},{capabilities:['embedding']},
      {modelfile:'FROM demo:cloud'},{details:{...details,parent_model:'https://foreign.example'}}]
      .map(patch=>[[status,tags,{...show,...patch}]])
  ]
  for(const [steps,code='model_unavailable'] of checks){
    const f=fixture(steps)
    await assert.rejects(f.run(),err(code))
    assert.ok(!JSON.stringify(f.requests).includes(input.question))
    assert.ok(!f.requests.some(x=>x.address.endsWith('/generate')))
  }
})

test('no partial second result, invented citations, credentials, tool fields or raw remote output escape',async()=>{
  for(const bad of [generate([0]),generate([3]),generate([1,1]),generate(['1']),generate([1.5]),
    generate([1],'https://foreign.example'),generate([1],'cookie=hidden-response'),generate([1],''),
    {...generate(),model:'other'},{...generate(),remote_host:'foreign.example'},
    {...generate(),done:false},{...generate(),done_reason:'length'},{...generate(),tool_calls:[{}]},
    ...['not-json','{"answer":"yes"}','{"answer":"yes","sources":[],"sources":[1]}',
      '{"answer":"x","sources":[],"tools":[]}'].map(response=>({...generate(),response}))]){
    const f=fixture([status,tags,show,generate(),bad])
    await assert.rejects(f.run(),err('invalid_response'))
    assert.equal(f.requests.length,5)
  }
})

test('response size limits, redirect refusal, transport errors and deadlines do not leak upstream data',async t=>{
  for(const [response,code,again=false] of [
    [new Response('hidden-response',{status:302,headers:{location:'https://foreign.example'}}),'invalid_response'],
    [new Response('hidden-response',{status:500}),'network',true],
    [()=>{throw Error('hidden-response')},'network',true],
    [Response.json({padding:'a'.repeat(530000)}),'too_large'],
    [Response.json({},{headers:{'content-length':'900000'}}),'too_large'],
    [new Response('hidden-response'),'invalid_response'],
    [new Response(Uint8Array.of(0xff),{headers:{'content-type':'application/json'}}),'invalid_response']
  ]){
    const f=fixture([response])
    await assert.rejects(f.run(),err(code,again))
    assert.equal(f.requests.length,1)
  }
  const timeout=new AbortController()
  t.mock.method(AbortSignal,'timeout',()=>timeout.signal)
  const f=fixture([()=>{timeout.abort(Error('hidden-response'));return new Promise(()=>{})}])
  await assert.rejects(f.run(),err('timeout',true))
  const abort=new AbortController()
  abort.abort()
  await assert.rejects(f.run(input,abort.signal),err('aborted'))
  assert.equal(f.requests.length,1)
})
test('the bilingual CLI examples pass input and review checks with an injected local responder',async()=>{
  for(const path of ['本机采样','en/local-sample']){
    const doc=readFileSync(new URL('../docs/'+path+'.md',import.meta.url),'utf8').replace(/\r\n/g,'\n')
    const sample=JSON.parse(doc.match(/<<'JSON'\n([\s\S]*?)\nJSON\n/)[1])
    const f=fixture()
    const {rows}=await f.run(sample)
    assert.equal(rows.length,2)
    assert.deepEqual(rows.map(row=>row.citations[0]),sample.documents.map(doc=>doc.url))
    assert.doesNotThrow(()=>runReview({url:sample.url,question:sample.question,changedAt:'2020-01-01',geo:rows}))
  }
})
