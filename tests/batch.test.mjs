import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { runCLI } from '../guild.mjs'
import { batchByteLimit } from '../public/batch.mjs'
import { languages,locale } from '../public/i18n.mjs'
import { sampleInput } from '../public/workflow.mjs'

const url='https://private-test.example/repair'
const page='<main><h1>Repair</h1><p>PRIVATE_BODY Check the bolts before replacing the hinge.</p></main>'
const job=(id,extra={})=>({id,workflow:'seo',input:{url,page,...extra}})
const request=async(body,args=['--stdin','--json'])=>{
  const stdout=[],stderr=[]
  const data=typeof body==='string'||Buffer.isBuffer(body)?body:JSON.stringify(body)
  const code=await runCLI(['batch',...args],{port:-1,stdin:Readable.from([data??'']),stdout:s=>stdout.push(s),stderr:s=>stderr.push(s)})
  assert.doesNotMatch([...stdout,...stderr].join(' '),/PRIVATE|private-test|<main>|https?:\/\//i)
  if(!args.includes('--json'))return {code,stdout,stderr}
  assert.deepEqual(stderr,[])
  assert.equal(stdout.length,1)
  return {code,...JSON.parse(stdout[0])}
}
const rejected=async(body,args)=>{
  const result=await request(body,args)
  assert.equal(result.code,1)
  assert.equal(result.ok,false)
  assert.equal(typeof result.error,'string')
  assert.equal(result.items,undefined)
  return result.error
}

test('offline sample covers four priorities and nine languages without state leakage',async()=>{
  const previous=locale()
  for(const lang of Object.keys(languages)){
    const args=['--sample','--lang',lang]
    const {code,stdout,stderr}=await request(null,args)
    assert.equal(code,0)
    assert.equal(stderr.length,0)
    assert.match(stdout[0],/P0 .*noindex[\s\S]*P1 .*1\/2[\s\S]*P2 [\s\S]*P3 .*6\/120 5\.00%/)
    if(['en','es','de','fr','pt-BR','ko'].includes(lang))assert.doesNotMatch(stdout[0],/\p{Script=Han}/u)
    assert.equal(locale(),previous)
  }
  const result=await request(null,['--sample','--json','--lang','en'])
  assert.equal(result.ok,true)
  assert.equal(result.sample,true)
  assert.equal(result.kind,'batch')
  assert.equal(result.usesModel,false)
  assert.equal(result.count,4)
  assert.deepEqual(result.items.map(item=>item.priority),['P0','P1','P2','P3'])
  assert.equal(result.items[0].next.action,'check_indexing')
  assert.equal(result.items[1].next.action,'verify_claim')
  assert.deepEqual(result.items[1].citations.reviewRows.incorrect,[1])
  assert.deepEqual(result.items[3].outcomes,{sessions:120,convertingSessions:6,rate:0.05})
})

test('real jobs retain separate citation denominators, row numbers and independent conversion metrics',async()=>{
  const observation={engine:'PRIVATE_ENGINE',date:'2026-01-01',answer:'PRIVATE_ANSWER',region:'PRIVATE_REGION',mode:'PRIVATE_MODE'}
  const search={id:'issue',workflow:'search',input:{
    url,page,question:'PRIVATE_QUESTION',brand:'PRIVATE_NAME',
    goal:'PRIVATE_GOAL',sessions:'80',convertingSessions:'2',outcomeScope:'2026-01-01..2026-01-10 | PRIVATE_CHANNEL | mobile | /repair',
    gsc:'Query,Clicks,Impressions,Position\nPRIVATE_QUERY,5,200,7',
    observations:[
      {...observation,id:'a',citations:[url+'#section'],correct:false},
      {...observation,id:'b',date:'2026-01-02',citations:[],correct:true},
      {...observation,id:'c',answer:'PRIVATE_NAME',citations:['https://other.example/'],correct:true},
      {...observation,id:'d'},
      {...observation,id:'a',citations:[url+'#section'],correct:false}
    ]
  }}
  const result=await request([job('z'),search,job('a'),job('blocked',{page:'<head><link rel="canonical" href="/else"></head>'+page})])
  assert.equal(result.code,0)
  assert.equal(result.sample,false)
  assert.deepEqual(result.items.map(item=>item.id),['blocked','issue','z','a'])
  assert.equal(result.items[0].gate,'canonical')
  const {citations,queries,outcomes}=result.items[1]
  assert.equal(citations.valid,3)
  assert.equal(citations.incomplete,1)
  assert.deepEqual(citations.groups.map(g=>[g.rows,g.cited,g.valid]),[[[1,3],1,2],[[2],0,1]])
  assert.deepEqual(citations.reviewRows,{incorrect:[1],unverified:[4],mentionedOnly:[3],unknown:[4]})
  assert.deepEqual(queries.focus,{clicks:5,impressions:200,position:7,ctr:0.025})
  assert.deepEqual(outcomes,{sessions:80,convertingSessions:2,rate:0.025})
  const text=await request([search],['--stdin','--lang','en'])
  assert.match(text.stdout[0],/1\/2 \[#1, #3\].*0\/1 \[#2\]/)
  assert.match(text.stdout[0],/cannot attribute/i)
})

test('no observations or sessions never become measured zero rates',async()=>{
  const empty=job('empty',{goal:'signup',sessions:'0',convertingSessions:'0',outcomeScope:'2026-01-01..2026-01-10 | organic | mobile | /repair'})
  const result=await request([empty,{id:'geo',workflow:'geo',input:{url,page,question:'Check bolts?'}}])
  assert.equal(result.code,0)
  const [geo,seo]=result.items
  assert.equal(geo.priority,'P2')
  assert.equal(geo.citations.valid,null)
  assert.deepEqual(geo.citations.groups,[])
  assert.equal(geo.outcomes,null)
  assert.equal(seo.outcomes.rate,null)
  assert.equal(seo.citations,null)
})

test('waiting retains other work and uses exit 3 in JSON and human modes',async()=>{
  const jobs=[job('ready'),{id:'todo',workflow:'seo',input:{url}}]
  const result=await request(jobs)
  assert.equal(result.code,3)
  assert.equal(result.ok,false)
  assert.equal(result.count,2)
  assert.equal(result.status,'waiting')
  assert.equal(result.items[0].next.action,'supply')
  assert.deepEqual(result.items[0].next.fields,['page'])
  assert.equal(result.items[1].status,'review')
  const text=await request(jobs,['--stdin','--lang','en'])
  assert.equal(text.code,3)
  assert.deepEqual(text.stderr,[])
  assert.match(text.stdout[0],/todo[\s\S]*ready/)
})

test('strict shape, IDs, nested duplicate keys and workflow-specific validation reject the entire batch privately',async()=>{
  const valid=job('one')
  for(const value of [null,{},[],[null],[valid,valid],[job('')],[job('PRIVATE@x')],[job('a'.repeat(65))],
    [{...valid,workflow:'constructor'}],[{...valid,workflow:['seo']}],[{...valid,extra:'PRIVATE'}],
    [job('a',{observations:[]})],[job('a',{sessions:'1'})],[job('a',{url:'https://PRIVATE:password@example.org'})],
    '[{"id":"PRIVATE","id":"one","workflow":"seo","input":{"url":"https://a.example"}}]',
    '[{"id":"one","workflow":"seo","input":{"url":"PRIVATE","\\u0075rl":"https://a.example"}}]',
    '[{"id":"one","workflow":"geo","input":{"observations":[{"answer":"PRIVATE","answer":"one"}]}}]',
    'PRIVATE_INVALID_JSON',Buffer.from([0xc3,0x28])])await rejected(value)
  assert.match(await rejected([valid,job('two',{page:123})],['--stdin','--json','--lang','en']),/^#2 .*input/i)
})

test('sample-only markers and detected examples cannot be mixed with real tasks',async()=>{
  const sample=sampleInput('seo')
  delete sample.sample
  await rejected([job('one'),{id:'two',workflow:'seo',input:sample}])
  await rejected([job('one',{sample:true}),job('two')])
  assert.equal((await request([job('one',{sample:true})])).sample,true)
  for(const args of [[],['seo','--stdin'],['--stdin','--sample'],['--raw'],['--lang','xx','--sample'],['--stdin','--stdin'],['--confirm','--sample']]){
    await rejected(null,[...args,'--json'])
  }
})

test('enforce full-batch and individual material limits at the CLI boundary',async()=>{
  const jobs=Array.from({length:25},(_,index)=>job('item-'+index))
  assert.equal((await request(jobs)).count,25)
  await rejected([...jobs,job('item-25')])
  await rejected([job('one',{page:'X'.repeat(1_000_001)})])
  await rejected(Buffer.alloc(batchByteLimit+1,32))
  const links=Array.from({length:100},()=>url+'?q='+'x'.repeat(1800))
  const observations=Array.from({length:45},(_,i)=>({id:String(i),citations:links}))
  await rejected([{id:'geo',workflow:'geo',input:{url,page,question:'Question',observations}}])
})
