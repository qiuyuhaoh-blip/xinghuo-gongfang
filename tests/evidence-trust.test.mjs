import test from 'node:test'
import assert from 'node:assert/strict'
import {importTable} from '../public/imports/index.mjs'
import {dataCommand} from '../connectors/data.mjs'
import {queryCSV,sourceReport} from '../public/review/gsc-sources.mjs'
import {runWorkflow,sampleInput,handoff} from '../public/workflow.mjs'
import {parseWorkflowInput} from '../public/workflow-input.mjs'
import {localReport,workflowDirectory} from '../public/workflow-report.mjs'
import {compareInputs} from '../public/comparison.mjs'
import {comparisonText,sectionsForDisplay} from '../public/comparison-view.mjs'
import {reviewSaved,snapshot,readShelf} from '../public/desk/history.mjs'
import {matchesPage,unassigned,rowLimit} from '../public/evidence-scope.mjs'
import {evidenceTranslations} from '../public/evidence-i18n.mjs'
import {languages,setLocale,t} from '../public/i18n.mjs'

const url='https://studio.example/repair'
const page='<html><head><title>Device repair</title></head><body><h1>Spare cable</h1><p>Test the connector before ordering a replacement.</p><img src="/desk.png" alt="Black cable"></body></html>'
const first='2026-01-01..2026-01-07',second='2026-01-08..2026-01-14'
const scope=(filter='/repair',dates=first)=>dates+' | US | mobile | '+filter
const header='Query,Clicks,Impressions,Position\n'
const keyword='buy spare cable'
const gsc=header+keyword+',0,240,5'
const base={url,page,gsc,keyword,scope:scope()}
const seo=input=>runWorkflow('seo',input)
const changed=page.replace('Spare cable','Spare cord').replace('connector','socket').replace('Black cable','Grey cable')
const byKey=(section,key)=>section.rows.find(row=>row.key===key)
const copy=['bodyText','h1Text','altText']

test('the term 模拟 is ordinary user data in the page, query and filter',()=>{
  const data={url,page:page.replace('Spare cable','模拟信号'),scope:first+' | 模拟器 | mobile | /repair',gsc:header+'模拟信号,1,200,6'}
  for(const input of [data,{...data,sample:false}]){
    assert.equal(parseWorkflowInput('seo',JSON.stringify(input)).sample,false)
    const result=seo(input)
    assert.equal(result.sample,false)
    assert.ok(snapshot(result))
  }
  for(const input of [{...base,sample:true},{...base,page:sampleInput('seo').page.replaceAll('\n','\r\n')},
    {...base,url:sampleInput('seo').url+'#section'},{...base,gsc:sampleInput('seo').gsc}]){
    assert.equal(parseWorkflowInput('seo',JSON.stringify(input)).sample,true)
    assert.equal(seo(input).sample,true)
  }
})

test('unassigned tables remain searchable but never authorize a page draft, business priority or page trend',()=>{
  for(const filter of ['all','site','全站','page','unknown','/other','https://other.example/repair','//studio.example/repair',
    '/other/../repair','/repair#fragment','/repair*','https://pass@bookshop.example/repair','/repair?variant=b','']){
    const before={...base,scope:scope(filter),business:{buyTerms:['buy']}}
    const report=seo(before),q=report.facts.queries
    assert.notEqual(q.pageMatch,true,filter)
    assert.equal(q.focus.query,keyword)
    assert.equal(q.business.priority,'hold')
    assert.equal(report.focus.keyword,null)
    assert.equal(handoff(report).keyword,'')
    assert.equal(report.next.action,'check_export')
    assert.deepEqual(report.facts.page.changes,[])
    assert.deepEqual(report.actions.map(task=>task.id),['check_export'])
    assert.equal(snapshot(report).queries,null)
    const after={...before,scope:scope(filter,second)}
    const result=compareInputs('seo',before,after)
    assert.equal(result.sections.queries.state,'skipped',filter)
    assert.equal(result.sections.page.state,'compared')
    assert.equal(reviewSaved(snapshot(seo(base)),seo(after)).sections.queries.state,'skipped')
  }
  for(const value of ['',scope().replace('US','?'),scope().replace('mobile','unknown'),scope().replace('01-07','02-30')]){
    assert.equal(seo({...base,scope:value}).next.action,'check_export')
  }
  const firstTable={gsc,scope:scope('all')},nextTable={gsc,scope:scope('all',second)}
  assert.equal(runWorkflow('queries',firstTable).next.action,'map_page')
  assert.equal(compareInputs('queries',firstTable,nextTable).sections.queries.state,'compared')
  assert.doesNotMatch(runWorkflow('queries',{gsc:gsc.replace('240,5','240,12')}).markdown,/在现有页面补一处/)
})

test('only a complete date contract with the exact URL or path unlocks single-page query evidence',()=>{
  for(const filter of ['/repair',url]){
    const input={...base,scope:scope(filter)}
    const report=seo(input)
    assert.equal(report.facts.queries.pageMatch,true)
    assert.equal(report.focus.keyword,keyword)
    assert.equal(report.next.action,'query_snippet')
    assert.equal(report.next.instruction,report.actions[0].action)
    assert.ok(report.facts.page.changes.length)
    assert.equal(compareInputs('seo',input,{...base,scope:scope(filter,second)}).sections.queries.state,'compared')
  }
  assert.equal(matchesPage(scope('/repair?style=red'),url+'?style=red'),true)
  assert.equal(matchesPage(scope('/repair?style=red'),url+'?style=blue'),false)
  assert.equal(matchesPage(scope('/维修'),'https://studio.example/维修'),true)
  assert.equal(workflowDirectory().inputRules.scope.screenOnly,'queries')
})

test('a 1,000 row export carries a potential limit advisory through comparisons and saved baselines',()=>{
  const rows=Array.from({length:1001},(_,i)=>'cable '+i+',0,240,5')
  const table=n=>header+rows.slice(0,n).join('\n')
  const input={...base,keyword:'cable 0',gsc:table(1000)}
  const report=seo(input)
  assert.equal(report.facts.queries.possibleTruncation,true)
  assert.ok(report.warnings.includes(rowLimit))
  assert.equal(report.facts.queries.eligible,1000)
  for(const n of [999,1001])assert.equal(seo({...input,gsc:table(n)}).facts.queries.possibleTruncation,false)
  const next={...input,scope:scope('/repair',second),gsc:table(20)}
  for(const result of [compareInputs('seo',input,next),reviewSaved(snapshot(report),seo(next))]){
    assert.equal(result.sections.queries.context.possibleTruncation,true)
    assert.ok(comparisonText(result).includes(rowLimit))
  }
})

test('same-count copy edits have bounded raw previews and text-free shelf comparisons',()=>{
  const before={url,page},after={url,page:changed}
  const saved=snapshot(seo(before))
  const raw=compareInputs('seo',before,after)
  const summary=reviewSaved(saved,seo(after))
  for(const key of copy){
    const row=byKey(raw.sections.page,key)
    assert.equal(row.changed,true)
    assert.equal(row.preview.item,1)
    assert.notEqual(row.preview.before,row.preview.after)
    assert.equal(byKey(summary.sections.page,key).changed,true)
    assert.equal(byKey(reviewSaved(saved,seo(before)).sections.page,key).changed,false)
  }
  assert.doesNotMatch(JSON.stringify([saved,summary]),/Spare cable|connector|Black cable|Grey cable|desk\.png|Spare cord|socket/)
  assert.ok(sectionsForDisplay(summary)[0].rows.filter(r=>r.changed).length===3)
  const long=page.replace('connector','A'.repeat(400)+'☀'+'B'.repeat(400))
  const view=byKey(compareInputs('seo',{url,page:long},{url,page:long.replace('☀','☂')}).sections.page,'bodyText').preview
  assert.ok(view.before.includes('☀')&&view.after.includes('☂')&&view.before.length<160)
  const alt=byKey(compareInputs('seo',{url,page:page.replace('alt="Black cable"','')},
    {url,page:page.replace('Black cable','')}).sections.page,'altText')
  assert.deepEqual(alt.preview,{item:1,before:null,after:''})
  const markdown='# Heading\n\nFirst paragraph.\n\n![Open](label.png)'
  const next=markdown.replace('Open','Closed')
  const result=compareInputs('seo',{url,page:markdown},{url,page:next})
  assert.equal(byKey(result.sections.page,'altText').changed,true)
  assert.equal(byKey(result.sections.page,'bodyText').changed,false)
})

test('legacy snapshots remain readable without implying unchanged text, malformed signatures are rejected',()=>{
  const initial=snapshot(seo(base)),legacy=structuredClone(initial)
  delete legacy.page.signatures
  const storage={getItem:()=>JSON.stringify([legacy])}
  assert.deepEqual(readShelf(storage),[legacy])
  const result=reviewSaved(legacy,seo({...base,page:changed}))
  assert.equal(result.sections.page.context.countsOnly,true)
  assert.ok(result.sections.page.rows.every(row=>!copy.includes(row.key)))
  assert.match(comparisonText(result),/旧基线/)
  legacy.queries.scope=scope().replace('US','unknown')
  assert.deepEqual(readShelf(storage),[legacy])
  const older=reviewSaved(legacy,seo({...base,scope:scope('/repair',second)}))
  assert.equal(older.sections.page.state,'compared')
  assert.equal(older.sections.queries.reason,'scope')
  for(const invalid of [{version:3},{extra:'data'},{bodyText:'arbitrary copy'},{h1Text:['a'.repeat(16)]}]){
    const bad=structuredClone(initial)
    Object.assign(bad.page.signatures,invalid)
    assert.deepEqual(readShelf({getItem:()=>JSON.stringify([bad])}),[])
  }
})

test('tracking-only URL changes preserve citation cohorts without broadening landing-page attribution',()=>{
  const input=(suffix,date)=>({...base,url:url+suffix,question:'Does this need a cable?',
    observations:[{engine:'Sample',date,region:'US',mode:'web',answer:'Yes.',citations:[url]}]})
  const a=input('?utm_source=news','2026-02-01'),b=input('?gclid=abc','2026-02-02')
  const report=compareInputs('search',a,b)
  assert.equal(report.sections.citations.state,'compared')
  assert.equal(report.sections.citations.context.smallSample,true)
  assert.equal(report.sections.page.reason,'url')
  assert.equal(report.sections.queries.reason,'url')
  assert.equal(compareInputs('search',a,{...b,url:url+'?variant=red'}).reason,'url')
})

test('all nine locales explain missing page evidence and readable change states',()=>{
  const slots=text=>text.match(/\{\d+\}/g)?.sort()||[]
  for(const [key,values] of Object.entries(evidenceTranslations)){
    assert.equal(values.length,8)
    for(const value of values){assert.ok(value.trim());assert.deepEqual(slots(value),slots(key))}
  }
  const input={...base,scope:scope('all')}
  const saved=snapshot(seo(base)),result=reviewSaved(saved,seo({...base,page:changed}))
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      const report=localReport(seo(input),input)
      assert.equal(report.next.instruction,t(unassigned))
      const view=comparisonText(result)
      assert.ok(view.includes(t('已变化')))
      if(!['zh-CN','zh-TW','ja'].includes(lang))assert.doesNotMatch(report.markdown+view+t(rowLimit),/\p{Script=Han}/u,lang)
    }
  }finally{setLocale('zh-CN')}
})

test('CLI, file and raw paste retain the scope and sample markers of GSC data',async()=>{
  const sample=await dataCommand(['gsc','--sample','--query-csv'],{fetchImpl:assert.fail})
  for(const gsc of [sample,'Report name\n'+sample]){
    assert.equal(runWorkflow('queries',{gsc}).sample,true)
    assert.equal(parseWorkflowInput('queries',JSON.stringify({gsc,sample:false})).sample,true)
  }
  const rows=[{query:keyword,clicks:1,impressions:300,position:5.3}]
  const table=target=>queryCSV(sourceReport('gsc',rows,{start:'2026-01-01',end:'2026-01-07',calendar:Array.from({length:7},(_,i)=>'2026-01-0'+(i+1)),url:target}))
  const site=table()
  const options={url,workflow:'seo',pageFiltered:true}
  const declared=first+' | all | all | /repair'
  assert.throws(()=>importTable(site,options))
  const screening=importTable(site,{workflow:'queries'}).patch
  assert.equal(screening.scope,first+' | all | all | all')
  for(const gsc of [site,screening.gsc,table('https://other.example/repair'),table(url+'-other')]){
    for(const scope of ['',declared]){
      const result=seo({url,page,gsc,scope})
      assert.equal(result.facts.queries.focus.query,keyword)
      assert.notEqual(result.facts.queries.pageMatch,true)
      assert.equal(result.next.action,'check_export')
      assert.deepEqual(result.facts.page.changes,[])
    }
  }
  const target=table(url),verified=importTable(target,options).patch
  assert.ok(verified.scope.endsWith(url))
  for(const gsc of [target,verified.gsc]){
    assert.equal(seo({url,page,gsc}).facts.queries.pageMatch,true)
    assert.equal(seo({url,page,gsc,scope:declared}).facts.queries.pageMatch,true)
    assert.notEqual(seo({url,page,gsc,scope:declared.replace('01-07','02-01')}).facts.queries.pageMatch,true)
    assert.equal(seo({url:'https://other.example/repair',page,gsc}).facts.queries.pageMatch,false)
  }
  const mixed=site+'\n'+target.split('\n')[1]
  assert.throws(()=>importTable(mixed,options))
  assert.throws(()=>seo({url,page,gsc:mixed,scope:declared}))
})

test('unspecified sampling conditions never form a comparable citation cohort',()=>{
  const data=(date,patch)=>({url,page,question:'Which cable do I need?',
    observations:[{engine:'Test',mode:'search',region:'US',date,answer:'Check the connector.',citations:[url],...patch}]})
  for(const patch of [{engine:'unknown'},{mode:'none'},{region:'(not set)'},{region:'未知'}]){
    const report=compareInputs('geo',data('2026-01-01',patch),data('2026-01-02',patch))
    assert.equal(report.sections.citations.state,'skipped')
  }
})
