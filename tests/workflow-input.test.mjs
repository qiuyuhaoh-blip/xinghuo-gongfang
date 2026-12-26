import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseWorkflowInput,readWorkflowInput,inputByteLimit} from '../public/workflow-input.mjs'
import {localizedSample,localReport,localHandoff,workflowError} from '../public/workflow-report.mjs'
import {workflows,runWorkflow,sampleInput} from '../public/workflow.mjs'
import {languages,setLocale} from '../public/i18n.mjs'
import dictionary from '../public/i18n-workflow.mjs'
import {reportHTML} from '../public/markdown.mjs'

const load=(data,id='search',filename='')=>parseWorkflowInput(id,JSON.stringify(data),filename)
const example=sampleInput('search')
const page={url:'https://example.org/shelf',page:'# Shelf\n\nAn unfinished draft.'}

test('input JSON restores edited and incomplete drafts as data, with an isolated sample flag',()=>{
  const draft={...page,question:'',observations:[{}, {answer:'Not reviewed'}, {correct:null,citations:[]}]}
  assert.deepEqual(load(draft),{input:draft,sample:false})
  assert.deepEqual(load({page:'{ "key": 1, "key": 2 }'}).input.page,'{ "key": 1, "key": 2 }')
  assert.equal(load({...example,sample:false}).sample,true)
  assert.equal(load({...page,sample:true}).sample,true)
  for(const id of Object.keys(workflows)){
    const input=sampleInput(id)
    assert.deepEqual(load(input,id,id+'.input (1).json'),{input,sample:true})
  }
})

test('rejects unknown, conflicting, duplicate, malformed and unsafe fields before import',()=>{
  for(const data of [null,[],{},true,1,{sample:true},{page:''},{page:17},{...page,wrong:'x'},
    {...page,sample:'true'}, {...page,observations:{}}, {...page,question:'x\ny'},
    {url:'https://example.org',page:'x'.repeat(1_000_001)},{gsc:'x'.repeat(1_000_001)},
    {url:'file:///invalid'}, {url:'https://user:password@example.org/path'},
    {observations:Array(101).fill({})},runWorkflow('search',example)]){
    assert.throws(()=>load(data))
  }
  for(const row of [[],null,{correct:1},{question:'other'},{citations:'none'},{answer:'x'.repeat(16_001)},
    {citations:['file:///invalid']},{citations:Array(101).fill(page.url)},{date:'2026-02-30'},{unknown:'no'}]){
    assert.throws(()=>load({...example,observations:[row]}))
  }
  for(const json of ['{"page":','{"page":"1","page":"2"}','{"page":"x","p\\u0061ge":"y"}',
    '{"page":"x","__proto__":{"unexpected":true}}','{"constructor":"x"}',
    '{"observations":[{"__proto__":"x"}]}','{"observations":[{"id":"a","id":"b"}]}']){
    assert.throws(()=>parseWorkflowInput('search',json))
  }
  assert.equal(Object.hasOwn(Object.prototype,'unexpected'),false)
  assert.throws(()=>load(page,'seo','search.input.json'))
  assert.throws(()=>load(page,'seo','seo.result.json'))
  assert.throws(()=>load(example,'seo','draft.json'))
  assert.throws(()=>load(page,'constructor','draft.json'))
})

test('file input checks byte limits and UTF-8 before parsing',async()=>{
  const inputFile=(content,name='search.input.json')=>new File([content],name)
  assert.deepEqual((await readWorkflowInput('search',inputFile(JSON.stringify(page)))).input,page)
  await assert.rejects(readWorkflowInput('search',inputFile(Uint8Array.of(255))))
  await assert.rejects(readWorkflowInput('search',inputFile(JSON.stringify(page),'draft.txt')))
  await assert.rejects(readWorkflowInput('search',{name:'search.input.json',size:inputByteLimit+1,arrayBuffer:assert.fail}))
  assert.throws(()=>parseWorkflowInput('search','大'.repeat(2_666_667)))
})

test('all workflow translations preserve their placeholders and all built-in examples reproduce their checks',()=>{
  const slots=s=>[...s.matchAll(/\{\d+\}/g)].map(m=>m[0]).sort()
  for(const [key,translations] of Object.entries(dictionary)){
    assert.equal(translations.length,Object.keys(languages).length-1,key)
    for(const value of translations){
      assert.ok(value.trim(),key)
      assert.deepEqual(slots(value),slots(key),key)
    }
  }
  try{
    for(const language of Object.keys(languages)){
      setLocale(language)
      for(const id of Object.keys(workflows)){
        const input=localizedSample(id)
        assert.deepEqual(load(input,id).input,input)
        const result=runWorkflow(id,input)
        const display=localReport(result,input)
        assert.equal(display.usesModel,false)
        assert.equal(display.status,'review')
        assert.equal(display.next.action,result.next.action)
        assert.equal(localHandoff(display).material,display.markdown)
        if(language==='zh-CN')assert.deepEqual(display,result)
        if(!['zh-CN','zh-TW','ja'].includes(language)){
          assert.doesNotMatch(display.markdown,/\p{Script=Han}/u)
        }
        if(id==='search'){
          if(language==='en')assert.deepEqual(input,JSON.parse(readFileSync(new URL('../examples/search.en.json',import.meta.url))))
          assert.equal(display.facts.queries.focus.impressions,240)
          assert.equal(display.facts.page.issues.length,4)
          assert.equal(display.facts.page.changes.length,1)
          const [group]=display.facts.citations.groups
          assert.deepEqual([group.valid,group.cited,group.mentioned],[2,1,1])
        }
      }
    }
  }finally{setLocale('zh-CN')}
})

test('changing report language never translates source material or emits active markup',()=>{
  const data={...page,question:'目标页',brand:'查询',keyword:'SKU-007',
    page:'<html><head><title>查询</title></head><body><h1>目标页</h1><p>SKU-007 · 输入材料 {0}。</p></body></html>',
    observations:[{engine:'引擎',region:'地区',mode:'模式',answer:'查询',date:'2026-02-01',citations:[page.url]}]}
  const raw=runWorkflow('search',data)
  const original=structuredClone(raw)
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      const display=localReport(raw,data)
      assert.deepEqual(display.focus,raw.focus)
      assert.deepEqual(display.facts.answer,raw.facts.answer)
      assert.deepEqual(display.facts.citations,raw.facts.citations)
      assert.equal(display.facts.page.title,'查询')
      assert.equal(display.facts.page.changes[0].after,'SKU-007 · 输入材料 {0}。')
      assert.match(reportHTML(display.markdown),/SKU-007 · 输入材料 \{0\}。/u)
      assert.deepEqual(raw,original)
      const bad={...data,question:'<img onerror=bad>',observations:[{...data.observations[0],engine:'<script>x</script>'}]}
      assert.doesNotMatch(reportHTML(localReport(runWorkflow('search',bad),bad).markdown),/<img|<script/i)
    }
    setLocale('en')
    assert.match(workflowError('请检查网址，需为不含账号和密码的完整 HTTP(S) 地址。'),/URL/)
  }finally{setLocale('zh-CN')}
})

test('CSV problems and row counts are translated without changing query evidence',()=>{
  const input={gsc:'Query,Clicks,Impressions\nDesk,1,50\nDesk,1,50\nShelf,-2,5\nTotal,1,3'}
  const report=runWorkflow('queries',input)
  const errors=[
    'Query,Clicks,Clicks,Impressions\nDesk,1,2,50',
    'Page,Clicks,Impressions\n/desk,1,50',
    'Query,Clicks,Impressions\nDesk,1,2,50',
    'Query,Clicks,Impressions\n"Desk,1,2'
  ]
  try{
    for(const language of Object.keys(languages)){
      setLocale(language)
      const display=localReport(report,input)
      assert.deepEqual(display.facts.queries,report.facts.queries)
      assert.equal(display.facts.queries.focus.query,'Desk')
      for(const warning of display.warnings.slice(0,3))assert.match(warning,/1/)
      if(!['zh-CN','zh-TW','ja'].includes(language))assert.doesNotMatch(display.markdown,/\p{Script=Han}/u)
      for(const gsc of errors)assert.throws(()=>runWorkflow('queries',{gsc}),error=>{
        const message=workflowError(error.message)
        if(language==='zh-CN')assert.equal(message,error.message)
        else assert.notEqual(message,error.message)
        return true
      })
    }
  }finally{setLocale('zh-CN')}
})
