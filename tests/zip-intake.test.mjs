import test from 'node:test'
import assert from 'node:assert/strict'
import {crc32,deflateRawSync,inflateRawSync} from 'node:zlib'
import {inspectSearchZip,mountZip,resetZip,zipIntake} from '../public/desk/zip-intake.mjs'
import translations from '../public/desk/zip-i18n.mjs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import {runWorkflow} from '../public/workflow.mjs'
import {pastedQueries,importTable} from '../public/imports/index.mjs'
import {parseWorkflowInput} from '../public/workflow-input.mjs'
import {localReport} from '../public/workflow-report.mjs'
import {runBatch,batchText} from '../public/batch.mjs'
import {snapshot,reviewSaved} from '../public/desk/history.mjs'
import {compareInputs} from '../public/comparison.mjs'
import {comparisonText} from '../public/comparison-view.mjs'
import {openGSCArchive} from '../public/review/gsc-import.mjs'

const url='https://lighting.example/lamp'
const labels='Clicks,Impressions,CTR,Position'
const days='Date,'+labels+'\n2026-01-01,4,10,40%,6\n2026-01-02,6,10,60%,8'
const site='Filter,Value\nSearch type,Web (text-based)\nDate,"Jan 1, 2026-Jan 2, 2026"\nCountry,United Kingdom\nDevice,Mobile'
const page=site+'\nPage,'+url
const pages='Top pages,'+labels+'\n'+url+',10,20,50%,7'
const terms='Top queries,'+labels+'\nreading lamp,2,5,40%,8\n"desk lamp, white",1,10,10%,4'
const word=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b}
const long=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
function archive({filters=site,urls=pages,chart=days,queries=terms,method=0,extra=[]}={}){
  const list=[filters,urls,chart,...queries===null?[]:[queries],...extra]
  const records=[],index=[]
  let offset=0
  for(const [i,body] of list.entries()){
    const name=Buffer.from('report-'+i+'.csv'),data=Buffer.from('\ufeff'+body)
    const packed=method?deflateRawSync(data):data
    const common=Buffer.concat([word(20),word(0x800),word(method),long(0),long(crc32(data)),
      long(packed.length),long(data.length),word(name.length),word(0)])
    const local=Buffer.concat([long(0x04034b50),common,name,packed])
    records.push(local)
    index.push(Buffer.concat([long(0x02014b50),word(20),common,Buffer.alloc(10),long(offset),name]))
    offset+=local.length
  }
  const central=Buffer.concat(index)
  return Buffer.concat([...records,central,long(0x06054b50),long(0),word(list.length),word(list.length),
    long(central.length),long(offset),word(0)])
}

test('site ZIP separates three measurement scopes and never invents query-to-page attribution',async()=>{
  const urls=pages+'\n'+url+'-other,12,100,12%,7\n'+url+'?hidden=yes,1,50,2%,6'
  const result=await inspectSearchZip(archive({urls,method:8,extra:['Device,'+labels+'\nPhone,1,2,50%,9']}),
    {inflateRaw:(bytes,size)=>inflateRawSync(bytes,{maxOutputLength:size})})
  assert.equal(result.summary.kind,'site')
  assert.equal(result.summary.url,null)
  assert.equal(result.summary.clicks,10)
  assert.equal(result.summary.impressions,20)
  assert.equal(result.summary.listedPages,3)
  assert.equal(result.summary.pages.length,2)
  assert.equal(result.findPages(url).rows[0].url,url)
  assert.equal(result.queryCount,2)
  assert.deepEqual(result.queries[0],{query:'desk lamp, white',clicks:1,impressions:10,position:4})
  assert.doesNotMatch(JSON.stringify(result),/hidden|Phone|Filter,Value/)
  const {workflow,input}=result.propose({query:0})
  assert.equal(workflow,'queries')
  assert.equal(input.keyword,'desk lamp, white')
  assert.equal(input.url,undefined)
  assert.equal(input.scope,'2026-01-01..2026-01-02 | United Kingdom | Mobile | all')
  const reassigned=input.scope.replace('all',url)
  assert.equal(pastedQueries(input.gsc,reassigned,url).scope,input.scope)
  assert.notEqual(runWorkflow('search',{...input,scope:reassigned,url}).facts.queries.pageMatch,true)
  assert.deepEqual(result.propose({page:0}),{workflow:'search',input:{url:url+'-other'}})
  assert.throws(()=>result.propose({page:1,query:0}))
  assert.throws(()=>result.propose({page:2}))
  assert.throws(()=>result.propose({query:-1}))
  assert.throws(()=>result.propose({url}))
  const lone=await inspectSearchZip(archive())
  assert.equal(lone.propose().workflow,'queries')
})
test('exact page keeps absolute origin, market, device, dates and query-table metadata after editing',async()=>{
  const result=await inspectSearchZip(archive({filters:page}))
  assert.equal(result.summary.kind,'page')
  assert.equal(result.summary.days,2)
  assert.equal(result.summary.position,7)
  const {workflow,input}=result.propose()
  assert.equal(workflow,'search')
  assert.equal(input.url,url)
  assert.equal(input.scope,'2026-01-01..2026-01-02 | United Kingdom | Mobile | '+url)
  assert.equal(runWorkflow('search',input).facts.queries.pageMatch,true)
  assert.equal(runWorkflow('search',{...input,url:'https://elsewhere.example/lamp'}).facts.queries.pageMatch,false)
  assert.throws(()=>result.propose({page:0}))
  input.scope='all'
  assert.notEqual(result.propose().input.scope,input.scope)
})
test('private and unusable query text stays out of the preview and the workflow, empty queries stay unmeasured',async()=>{
  const unsafe=['test@example.invalid','+SUM(A2)','https://desk.example/','postcode 123456789012',
    'token=fixture','<unsafe>','summary','"private\naddress"','\u200bhidden']
  const queries=[terms,...unsafe.map(q=>q+',1,10,10%,3'),'no volume,0,0,—,—'].join('\n')
  const result=await inspectSearchZip(archive({queries}))
  assert.equal(result.omitted,unsafe.length+1)
  assert.equal(result.usableQueries,2)
  assert.doesNotMatch(JSON.stringify([result.queries,result.propose()]),/private|hidden|unsafe|fixture|SUM|123456789012/)
  for(const missing of [null,'Top queries,'+labels,'Top queries,'+labels+'\nempty,0,0,—,—']){
    const empty=await inspectSearchZip(archive({queries:missing}))
    assert.equal(empty.canImport,false)
    assert.throws(()=>empty.propose())
    assert.deepEqual(empty.propose({page:0}).input,{url})
  }
})
test('unknown filters, query conflicts and broken archives fail without revealing cell contents',async()=>{
  for(const patch of [
    {filters:site+'\nQuery,private'},{filters:page,urls:pages.replace(url,url+'-other')},
    {queries:terms+'\nreading lamp,1,4,25%,2'},{queries:terms+'\nwrong,4,2,200%,2'},
    {queries:terms.replace('40%','36%')},{extra:[terms]}
  ]){
    await assert.rejects(inspectSearchZip(archive(patch)),e=>!/private|lamp|wrong/.test(e.message))
  }
  await assert.rejects(inspectSearchZip(archive({chart:days.split('\n').slice(0,2).join('\n')})),
    e=>e.code==='missing_dates'&&e.missingDates[0]==='2026-01-02')
  const broken=archive()
  broken[50]^=1
  await assert.rejects(inspectSearchZip(broken),e=>e.code==='invalid_archive')
  // The older three-table path never treats optional query text as an input.
  assert.equal((await openGSCArchive(archive({queries:terms+'\nunknown'}))).summary.clicks,10)
})
test('1,000-query export keeps all approved rows but displays only five representatives',async()=>{
  const queries=['Top queries,'+labels,...Array.from({length:1000},(_,i)=>'lighting '+i+',1,10,10%,6')].join('\n')
  const result=await inspectSearchZip(archive({queries}))
  assert.equal(result.queryCount,1000)
  assert.equal(result.queries.length,5)
  assert.deepEqual(result.warnings,['queries_export_limit'])
  assert.equal(runWorkflow('queries',result.propose().input).facts.queries.rows,1000)
})

test('ZIP origin and omissions survive file, workflow, batch, translations and both comparison paths',async()=>{
  const queries=['Top queries,'+labels,...Array.from({length:1000},(_,i)=>
    (i<32?'skip'+i+'@example.invalid':'reading lamp '+i)+',1,10,10%,6')].join('\n')
  const zip=await inspectSearchZip(archive({queries,filters:page}))
  const source=zip.propose().input
  const before={...source,page:'# Desk lamps\n\nA lamp with an adjustable arm.'}
  const after=JSON.parse(JSON.stringify(before).replaceAll('2026-01-01','2026-01-03').replaceAll('2026-01-02','2026-01-04'))
  const coverage={sourceRows:1000,omitted:32,listedPages:1}
  assert.doesNotMatch(JSON.stringify(source),/example.invalid/)
  const {input}=parseWorkflowInput('seo',JSON.stringify(before))
  const imported=importTable(input.gsc,{workflow:'seo',url})
  assert.deepEqual(imported.summary.queryCoverage,coverage)
  assert.equal(imported.patch.gsc,input.gsc)
  const current=runWorkflow('seo',after)
  const report=runWorkflow('seo',input),q=report.facts.queries
  assert.equal(q.rows,968)
  assert.equal(q.skipped,32)
  assert.equal(q.possibleTruncation,true)
  assert.deepEqual(q.coverage,coverage)
  assert.match(report.markdown,/原始查询表达到 1,000 行/)
  assert.match(report.markdown,/32 行已在导入时略过/)
  const batch=runBatch(JSON.stringify([{id:'check',workflow:'seo',input}]))
  assert.deepEqual(batch.items[0].queries.coverage,coverage)
  assert.match(batchText(batch),/32 行已在导入时略过/)
  const snap=snapshot(report)
  assert.deepEqual(snap.queries.coverage,coverage)
  for(const comparison of [compareInputs('seo',input,after),reviewSaved(snap,current)]){
    const context=comparison.sections.queries.context
    assert.equal(context.possibleTruncation,true)
    assert.deepEqual(context.coverage[0].coverage,coverage)
    assert.match(comparisonText(comparison),/32 行已在导入时略过/)
  }
  assert.throws(()=>parseWorkflowInput('seo',JSON.stringify({...input,gsc:input.gsc.replace('"32","1"\n','"0","1"\n')})))
  assert.throws(()=>runWorkflow('seo',{...input,gsc:input.gsc.split('\n').slice(0,-1).join('\n')}))
  const corrupt=structuredClone(snap)
  corrupt.queries.coverage.extra='sensitive'
  assert.equal(reviewSaved(corrupt,current),null)
  try{
    setLocale('en')
    const translated=localReport(report,input)
    assert.match(translated.markdown,/32 rows were omitted at import/)
    assert.match(translated.markdown,/original query export reached 1,000/)
  }finally{setLocale('zh-CN')}
})

test('local URL lookup and paging use the entire safe list while summary and page-only handoff stay minimal',async()=>{
  const extra=Array.from({length:998},(_,i)=>url+'-'+i+',1,100,1%,5')
  const deep=url+'-%E7%81%AF'
  const urls=['Top pages,'+labels,...extra,deep+',1,10,10%,5',url+'?secret=hidden,1,50,2%,4'].join('\n')
  const result=await inspectSearchZip(archive({urls}))
  assert.equal(result.summary.pages.length,10)
  assert.doesNotMatch(JSON.stringify(result),/E7%81%AF|hidden/)
  assert.equal(result.findPages('').count,999)
  assert.equal(result.findPages('',10).rows[0].index,10)
  assert.equal(result.findPages('hidden').count,0)
  assert.equal(result.findPages('灯').rows[0].index,998)
  assert.equal(result.findPages('/lamp-灯').rows[0].index,998)
  assert.equal(result.findPages(deep).rows[0].url,deep)
  assert.throws(()=>{result.findPages(deep).rows[0].url=url})
  assert.deepEqual(result.propose({page:998}),{workflow:'search',input:{url:deep}})
  assert.throws(()=>result.propose({page:999}))
  const report=runWorkflow('queries',result.propose().input)
  assert.equal(report.facts.queries.possibleTruncation,false)
  assert.match(report.markdown,/原始页面表达到 1,000 行/)
})

function panel({getInput=()=>({}),apply=()=>true}={}){
  const status={focus(){}},body={innerHTML:zipIntake(),querySelector:()=>null},file={value:'',files:[]}
  const pick={focus(){},click(){}}
  const fields={'[data-zip-status]':status,'[data-zip-preview]':body,'[data-zip-file]':file,'[data-zip-action=pick]':pick}
  const root={isConnected:true,querySelector:key=>fields[key],removeAttribute(){},setAttribute(){}}
  const host={querySelector:key=>key==='[data-zip-intake]'?root:null}
  const applied=[]
  mountZip(host,{getInput,apply:patch=>{applied.push(patch);return apply(patch)},notify(){}})
  const click=async(zipAction,selection={})=>root.onclick({target:{closest:()=>({dataset:{zipAction,...selection}})}})
  const upload=async data=>{
    file.files=[data instanceof Uint8Array?new Blob([data]):data]
    await file.onchange()
  }
  return {root,click,upload,applied,status,body}
}

test('preview stays local until explicit confirmation, applies only selected fields and honors rejection',async()=>{
  resetZip()
  let allow=false
  const p=panel({apply:()=>allow})
  await p.upload(archive())
  assert.equal(p.applied.length,0)
  await p.click(undefined,{zipPage:'0'})
  assert.equal(p.applied.length,0)
  await p.click('apply')
  assert.deepEqual(p.applied,[{workflow:'search',input:{url}}])
  assert.match(zipIntake(),/data-zip-action="apply"/)
  await p.click(undefined,{zipQuery:'0'})
  allow=true
  await p.click('apply')
  assert.equal(p.applied[1].workflow,'queries')
  assert.equal(p.applied[1].input.keyword,'desk lamp, white')
  assert.doesNotMatch(zipIntake(),/data-zip-action="apply"|desk lamp/)
  await p.upload(archive({filters:page}))
  await p.click('cancel')
  assert.equal(p.applied.length,2)
  assert.equal(p.body.innerHTML,'')
  assert.doesNotMatch(zipIntake(),/lighting\.example/)
})
test('edits and async races cannot replace a draft or resurrect a cancelled preview',async()=>{
  resetZip()
  const draft={keyword:'first'}
  const p=panel({getInput:()=>draft})
  await p.upload(archive())
  draft.keyword='second'
  await p.click('apply')
  assert.equal(p.applied.length,0)
  assert.equal(draft.keyword,'second')
  assert.equal(p.status.textContent,t('预览后材料已修改，请重新选择文件以免覆盖。'))
  for(const action of ['cancel','reset','replace']){
    const def=Promise.withResolvers()
    const pending=p.upload({size:15,arrayBuffer:()=>def.promise})
    if(action==='cancel')await p.click('cancel')
    if(action==='reset')resetZip()
    if(action==='replace')await p.upload(archive({filters:page}))
    def.resolve(Uint8Array.from(archive()).buffer)
    await pending
    if(action==='replace')assert.match(zipIntake(),/data-zip-action="apply"/)
    else assert.doesNotMatch(zipIntake(),/data-zip-action="apply"/)
  }
  await p.upload(new Uint8Array([1,2,3]))
  assert.doesNotMatch(zipIntake(),/data-zip-action="apply"|lighting\.example/)
  assert.equal(p.applied.length,0)
  await p.upload(archive())
  resetZip()
  assert.equal(p.body.innerHTML,'')
  await p.click('apply')
  assert.equal(p.applied.length,0)
})
test('remount preserves sanitized pending choices across languages and detaches old controls',async()=>{
  resetZip()
  const slots=s=>s.match(/\{\d+\}/g)?.sort()||[]
  for(const [key,values] of Object.entries(translations)){
    assert.equal(values.length,8,key)
    for(const value of values)assert.deepEqual(slots(value),slots(key))
  }
  const first=panel()
  await first.upload(archive())
  await first.click(undefined,{zipQuery:'1'})
  let last
  try{
    for(const code of Object.keys(languages)){
      setLocale(code)
      last=panel()
      const html=zipIntake()
      assert.match(html,/reading lamp/)
      assert.match(html,/aria-pressed="true"/)
      if(!/^(zh|ja)/.test(code))assert.doesNotMatch(html,/\p{Script=Han}/u)
    }
    await first.click('apply')
    assert.equal(first.applied.length,0)
    await last.click('apply')
    assert.equal(last.applied[0].input.keyword,'reading lamp')
  }finally{setLocale('zh-CN');resetZip()}
})
