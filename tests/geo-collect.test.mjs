import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {mkdtemp,writeFile,rm,symlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {buyerQuestions,collectGeo} from '../connectors/geo-collect.mjs'
import {importGeoResponse,geoResponseLimit} from '../public/review/geo-provider.mjs'
import {reviewGeo} from '../public/review/geo.mjs'
import {citationInsights,normalizeCitationURL,groupDetailLines} from '../public/citation-evidence.mjs'
import {parseWorkflowInput} from '../public/workflow-input.mjs'
import {runWorkflow} from '../public/workflow.mjs'
import {languages,t,setLocale} from '../public/i18n.mjs'

const url='https://desk.example/lighting'
const question=buyerQuestions['lamp-glare']
const basic={engine:'Demo',region:'GB',mode:'Web',question,date:'2026-01-02',answer:'Turn the lamp to one side.'}
function raw(){
  return {object:'response',status:'completed',id:'resp_synthetic',model:'gpt-5-mini',
    created_at:Date.UTC(2026,0,2,18)/1000,metadata:{internal:'EXCLUDED_METADATA'},
    output:[
      {type:'web_search_call',status:'completed',action:{sources:[{url:'https://uncited.example/'}]}},
      {type:'message',phase:'commentary',role:'assistant',content:[{type:'output_text',text:'IGNORED_COMMENTARY'}]},
      {type:'message',role:'assistant',status:'completed',content:[{
        type:'output_text',text:'Use a side light. This is plain text https://plain.example/',
        annotations:[{type:'url_citation',url:url+'?utm_source=assistant#section'},
          {type:'url_citation',url},{type:'url_citation',url:'https://guide.example/a?variant=blue&gclid=abc'}]
      }]}]}
}
const imported=obj=>importGeoResponse(JSON.stringify(obj),{question})
const safeArgs=['--fetch','--prompt','lamp-glare','--confirm-send','lamp-glare']
const safeEnv={OPENAI_API_KEY:'test-credential'}
const mockReturn=obj=>Response.json(obj)

test('tracking-only variations resolve to the target while product choices remain distinct',()=>{
  for(const suffix of ['#abc','?UtM_Source=abc','?fbclid=click#ref','?srsltid=a&gclid=2&ttclid=a',
    '?%75tm_campaign=a&msclkid=d','?mc_cid=1&mc_eid=3'])assert.equal(normalizeCitationURL(url+suffix),url)
  const meaningful='?variant=blue&variant=red&ref=collection&q=a%20b&size=5%2B'
  const canonical=url+meaningful
  assert.equal(normalizeCitationURL(canonical+'&utm_medium=email#red'),canonical)
  assert.notEqual(normalizeCitationURL(url+'?variant=red'),url)
  assert.notEqual(normalizeCitationURL(url+'?v=2'),url)
  const records=[{...basic,citations:[url+'?gclid=x']},{...basic,citations:[url]},
    {...basic,answer:'Other color.',citations:[canonical]}]
  const group=citationInsights(records,url+'?utm_source=a')[0]
  assert.deepEqual([group.valid,group.cited],[2,1])
  const review=reviewGeo(records,{url,question,changedAt:'2026-02-01'}).groups[0].before
  assert.deepEqual([review.valid,review.cited],[2,1])
  for(const address of ['javascript:alert(1)','https://pass@bookshop.example','https://desk.example/\\q','ftp://desk.example/lamp'])
    assert.throws(()=>normalizeCitationURL(address))
})

test('each competing host counts once per answer, with co-citation and gap rows kept separate',()=>{
  const a='https://alpha.example/one?variant=red',b='https://beta.example/guide'
  const rows=[
    {...basic,id:'a',citations:[url,b,b+'#ref',url+'/other']},
    {...basic,id:'b',citations:[a,a+'#fragment','https://alpha.example/two']},
    {...basic,id:'c',citations:[url,a,b]},
    {...basic,id:'d',citations:[a]},
    {...basic,id:'e',citations:[]},
    {...basic,id:'u'},
    {...basic,id:'f',date:'2026-01-03',citations:[b]}
  ]
  const [group,later]=citationInsights(rows,url)
  assert.deepEqual(group.competitors,[
    {domain:'alpha.example',count:3,withoutTarget:2,together:1,rows:[2,3,4]},
    {domain:'beta.example',count:2,withoutTarget:0,together:2,rows:[1,3]}
  ])
  assert.deepEqual([group.valid,group.cited,later.valid],[5,2,1])
  assert.equal(group.smallSample,true)
  assert.equal(group.interval,null)
  assert.equal(later.interval,null)
  assert.doesNotMatch(JSON.stringify(group),/one\?|variant|Turn the lamp/)
  assert.equal(citationInsights([{...basic}],url).length,0)
  const repeated=citationInsights(Array.from({length:10},(_,i)=>({...basic,id:'test'+i,citations:[url]})),url)[0]
  assert.equal(repeated.interval,null)
  assert.equal(repeated.repeatedAnswers,true)
  const full=citationInsights(Array.from({length:10},(_,i)=>({...basic,id:'test'+i,answer:'Unique '+i,citations:[url]})),url)[0]
  assert.equal(full.smallSample,false)
  assert.equal(full.interval.high,1)
  assert.ok(full.interval.low>.72&&full.interval.low<.73)
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      const report=groupDetailLines(group,t).join('\n')
      assert.doesNotMatch(report,/Wilson/)
      assert.match(groupDetailLines(full,t).join('\n'),/Wilson/)
      assert.doesNotMatch(groupDetailLines(repeated,t).join('\n'),/Wilson/)
      assert.doesNotMatch(report,/\{\d+\}|variant=red|Turn the lamp/)
      if(['en','ko','es','fr','de','pt-BR'].includes(lang))assert.doesNotMatch(report,/\p{Script=Han}/u)
    }
  }finally{setLocale('zh-CN')}
})

test('a completed search maps citation annotations only and imports into both existing workflows',()=>{
  const patch=imported(raw())
  assert.equal(patch.question,question)
  const [item]=patch.observations
  assert.deepEqual(item.citations,[url,'https://guide.example/a?variant=blue'])
  assert.equal(item.correct,null)
  assert.equal(item.date,'2026-01-02')
  assert.equal(item.region,'provider-default')
  assert.match(item.answer,/plain.example/)
  assert.doesNotMatch(JSON.stringify(patch),/EXCLUDED_METADATA|IGNORED_COMMENTARY|uncited/)
  assert.deepEqual(importGeoResponse(JSON.stringify(patch)),patch)
  for(const flow of ['search','geo']){
    const {input}=parseWorkflowInput(flow,JSON.stringify(patch))
    const result=runWorkflow(flow,{...input,url,page:'# Lamp\n\nTurn the shade to one side.'})
    assert.equal(result.facts.citations.groups[0].cited,1)
    assert.equal(result.facts.citations.groups[0].unverified,1)
  }
  assert.throws(()=>importGeoResponse(JSON.stringify(patch),{question:'another question'}))
  assert.throws(()=>importGeoResponse(JSON.stringify(patch),{providerOnly:true,question}))
})

test('missing or unsupported annotations stay unknown, an explicit empty panel is a measured zero',()=>{
  const obj=raw(),part=obj.output[2].content[0]
  for(const annotations of [null,undefined,[{type:'file_citation'}]]){
    part.annotations=annotations
    const {observations}=imported(obj)
    assert.ok(!Object.hasOwn(observations[0],'citations'))
    assert.deepEqual(citationInsights(observations,url),[])
  }
  part.annotations=[]
  const [group]=citationInsights(imported(obj).observations,url)
  assert.deepEqual([group.valid,group.cited],[1,0])
})

test('partial, ambiguous and unsafe responses fail without returning raw cells',()=>{
  const edits=[
    v=>v.status='failed',v=>v.error={message:'secret'},v=>v.output.shift(),
    v=>v.output[0].status='in_progress',v=>v.output[2].status='incomplete',
    v=>v.output[2].content[0].type='refusal',v=>v.output.push(v.output[2]),
    v=>v.output[2].content[0].annotations[0].url='https://pass@bookshop.example',
    v=>v.output[2].content[0].annotations[0].url='https://desk.example/?token=secret',
    v=>v.model='https://secret',v=>v.created_at=null,v=>v.id='bad'
  ]
  for(const edit of edits){
    const obj=raw()
    edit(obj)
    assert.throws(()=>imported(obj),error=>!/secret|desk|https|EXCLUDED/i.test(error.message))
  }
  assert.throws(()=>importGeoResponse(JSON.stringify(raw())))
  assert.throws(()=>importGeoResponse(' '.repeat(geoResponseLimit+1),{question}))
  assert.throws(()=>importGeoResponse(JSON.stringify(raw()).replace('{"object":','{"object":null,"object":'),{question}))
})

test('file and stdin imports are equivalent, offline, size bounded and safe on invalid data',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'geo-sample-'))
  const file=join(folder,'answer.json')
  const text=JSON.stringify(raw()),expected=imported(raw())
  let calls=0
  const deps={request(){calls++},get env(){calls++;throw Error('must not read credentials')}}
  try{
    await writeFile(file,text)
    assert.deepEqual(await collectGeo(['--file',file,'--prompt','lamp-glare'],deps),expected)
    await symlink(file,file+'.link')
    await assert.rejects(collectGeo(['--file',file+'.link','--question',question],deps))
    const args=['--stdin','--question',question]
    deps.stdin=Readable.from([Buffer.from(text)])
    assert.deepEqual(await collectGeo(args,deps),expected)
    for(const data of [Buffer.from([0xff]),Buffer.alloc(geoResponseLimit+1),Buffer.from('{"private":"test"}')]){
      deps.stdin=Readable.from([data])
      await assert.rejects(collectGeo(args,deps))
    }
    const script=fileURLToPath(new URL('../connectors/geo-collect.mjs',import.meta.url))
    const run=spawnSync(process.execPath,[script,...args],{env:{},encoding:'utf8',input:text})
    assert.equal(run.status,0)
    assert.deepEqual(JSON.parse(run.stdout),expected)
    assert.equal(calls,0)
  }finally{await rm(folder,{recursive:true,force:true})}
})

test('one explicit allowlisted request sends only the built-in buyer question and fixed settings',async()=>{
  let calls=0
  const patch=await collectGeo(safeArgs,{env:{...safeEnv,UNRELATED:'never-send'},request:async(address,opts)=>{
    calls++
    assert.equal(address,'https://api.openai.com/v1/responses')
    assert.equal(opts.method,'POST')
    assert.equal(opts.redirect,'error')
    assert.equal(opts.headers.Authorization,'Bearer '+safeEnv.OPENAI_API_KEY)
    assert.deepEqual(JSON.parse(opts.body),{model:'gpt-5-mini',input:question,store:false,tools:[{type:'web_search'}],
      tool_choice:'required',max_tool_calls:1,max_output_tokens:2400})
    assert.doesNotMatch(opts.body,/never-send|https?:|credential|\.example/)
    return mockReturn(raw())
  }})
  assert.equal(calls,1)
  assert.deepEqual(patch,imported(raw()))
})

test('unknown flags, arbitrary content, combined modes and missing confirmation fail before accessing credentials',async()=>{
  let calls=0
  const deps={request(){calls++},get env(){calls++;throw Error('secret')}}
  const bad=[[],['--fetch'],safeArgs.slice(0,3),[...safeArgs.slice(0,-1),'gift-size'],[...safeArgs,'--stdin'],
    [...safeArgs,'--region','GB'],[...safeArgs,'--question','Private'],[...safeArgs,'--url',url],[...safeArgs,'--fetch'],
    [...safeArgs,'--file','private.json'],[...safeArgs,'--prompt','lamp-glare'],[...safeArgs,'--endpoint','https://other.example']]
  for(const id of ['constructor','toString','__proto__','secret.example','A private buyer question?','lamp-glare\n'])
    bad.push(['--fetch','--prompt',id,'--confirm-send',id])
  for(const args of bad)await assert.rejects(collectGeo(args,deps),e=>!/secret|private|example/i.test(e.message))
  assert.equal((await collectGeo(['--list'],deps)).network,false)
  assert.equal(calls,0)
})

test('malformed provider replies, echoed credentials and provider errors never retry or print their contents',async()=>{
  for(const reply of [
    ()=>{throw Error('private text')},()=>new Response('private text',{status:429}),
    ()=>new Response('{}',{headers:{'content-type':'text/html'}}),
    ()=>mockReturn({...raw(),metadata:{echo:safeEnv.OPENAI_API_KEY}}),
    ()=>mockReturn(imported(raw())),()=>mockReturn({...raw(),status:'incomplete'}),
    ()=>new Response(' '.repeat(geoResponseLimit+1),{headers:{'content-type':'application/json'}})
  ]){
    let calls=0
    const deps={env:safeEnv,request:()=>{calls++;return reply()}}
    await assert.rejects(collectGeo(safeArgs,deps),e=>!/private|test-credential|EXCLUDED/.test(e.message))
    assert.equal(calls,1)
  }
})

test('a custom anonymous question needs an exact preview and fresh explicit confirmation on every call',async()=>{
  const generic='How do I choose a comfortable folding chair?'
  const input=JSON.stringify({question:generic,model:'gpt-5'})
  let calls=0
  const noSend=message=>({stdin:[message],get env(){throw Error('unexpected credential access')},request(){calls++}})
  const preview=['--preview','--stdin']
  const p=await collectGeo(preview,noSend(input))
  assert.equal(p.network,false)
  assert.equal(p.preview.body.input,generic)
  assert.equal(p.preview.body.model,'gpt-5')
  const fetch=['--fetch','--stdin','--confirm-send',p.confirmation]
  await assert.rejects(collectGeo(fetch,noSend(JSON.stringify({question:generic}))))
  await assert.rejects(collectGeo(fetch,noSend(input.replace('chair','desk'))))
  assert.equal((await collectGeo(preview,noSend('{"question":"如何挑选舒适的折叠椅？"}'))).preview.body.model,'gpt-5-mini')
  for(const body of [{question:generic,brand:'private'},{question:generic,url},{question:generic,model:'other'},
    ...['How do I find https://desk.example?', 'Can I contact test@example.invalid?', 'Is my order 345678 available?',
      'How does Demo Shop work?', 'What is my password?', '请问品牌名称怎么写？','How to share a\nsecret?'].map(question=>({question}))]){
    await assert.rejects(collectGeo(preview,noSend(JSON.stringify(body))))
  }
  await assert.rejects(collectGeo(preview,noSend('{"question":"How is this?","question":"Another question?"}')))
  assert.equal(calls,0)
  const result=await collectGeo(fetch,{stdin:[input],env:safeEnv,request:async(endpoint,options)=>{
    calls++
    assert.equal(endpoint,p.preview.endpoint)
    assert.deepEqual(JSON.parse(options.body),p.preview.body)
    return mockReturn({...raw(),model:'gpt-5'})
  }})
  assert.equal(result.question,generic)
  assert.equal(calls,1)
})

test('Gemini final answers require linked grounding indices, an actual date and the original question',async()=>{
  const opts=['--stdin','--question',question,'--date','2026-01-04']
  const metadata={groundingChunks:[{web:{uri:'https://unused.example/'}},{web:{uri:url}}],
    groundingSupports:[{groundingChunkIndices:[1,1]}]}
  const data={modelVersion:'gemini-test',responseId:'abc-123',candidates:[{finishReason:'STOP',
    content:{role:'model',parts:[{thought:true,text:'hidden'},{text:'Answer'}]},groundingMetadata:metadata}]}
  const read=()=>collectGeo(opts,{stdin:[JSON.stringify(data)]})
  const result=await read(),[row]=result.observations
  assert.deepEqual(row.citations,[url])
  assert.equal(row.date,'2026-01-04')
  assert.equal(row.answer,'Answer')
  assert.doesNotMatch(JSON.stringify(row),/unused|hidden/)
  assert.throws(()=>imported(data))
  data.createTime='2026-01-05T01:00:00+02:00'
  assert.equal(imported(data).observations[0].date,'2026-01-04')
  assert.throws(()=>importGeoResponse(JSON.stringify(data),{providerOnly:true,question}))
  data.createTime='2026-01-03T12:00:00Z'
  await assert.rejects(read())
  delete metadata.groundingSupports
  assert.equal(imported(data).observations[0].citations,undefined)
  metadata.groundingSupports=[{groundingChunkIndices:[2]}]
  assert.throws(()=>imported(data))
  data.candidates[0].finishReason='MAX_TOKENS'
  metadata.groundingSupports=[]
  assert.throws(()=>imported(data))
})

test('Sonar final citations exclude retrieval candidates, unsafe links and dangling references',()=>{
  const data={id:'sample-id',model:'sonar-pro',created:1767376800,
    choices:[{finish_reason:'stop',message:{role:'assistant',content:'An answer [2].'}}],
    citations:['https://uncited.example/',url],search_results:[{url:'https://candidate.example/'}]}
  const [row]=imported(data).observations
  assert.equal(row.engine,'Perplexity/sonar-pro')
  assert.deepEqual(row.citations,[url])
  assert.doesNotMatch(JSON.stringify(row),/uncited|candidate/)
  for(const edit of [{model:'other'},{output:[]},{citations:[]},{citations:[url,url+'?token=private']},
    {question:'Other?'},{choices:[{...data.choices[0],finish_reason:'length'}]}])assert.throws(()=>imported({...data,...edit}))
  assert.equal(imported({...data,citations:undefined}).observations[0].citations,undefined)
  data.choices[0].message.content='No citations.'
  assert.deepEqual(imported({...data,citations:[]}).observations[0].citations,[])
})
