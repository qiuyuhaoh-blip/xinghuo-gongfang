import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runWorkflow,handoff} from '../public/workflow.mjs'
import {parseWorkflowInput} from '../public/workflow-input.mjs'
import {compareInputs} from '../public/comparison.mjs'
import {comparisonText,outcomeSummary} from '../public/comparison-view.mjs'
import {localReport} from '../public/workflow-report.mjs'
import {languages,setLocale} from '../public/i18n.mjs'

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8')
const header='Top queries,Clicks,Impressions,Position\n'
const query=(rows,extra={})=>runWorkflow('queries',{gsc:header+rows,...extra})
const url='https://studio.example/classes/weekend'
const page='<html><head><title>Pottery</title></head><body><main><h1>Pottery classes</h1><p>The weekend pottery class starts at 10 a.m. every Saturday. Beginners are welcome.</p></main></body></html>'
const question='When does the weekend pottery class start?'

test('triage looks beyond zero clicks and records the exact reasons and thresholds',()=>{
  const rows=['tiny,0,2,87','weekend,9,8400,4.1','how,0,9000,11','unranked,0,77,','broad,0,18000,62',
    'strong,90,1800,6','repeat,0,800,2','repeat,0,300,4'].join('\n')
  const q=query(rows).facts.queries
  assert.deepEqual(q.limits,{minImpressions:50,maxCtr:1})
  assert.equal(q.focus.query,'weekend')
  assert.deepEqual(q.queue.map(r=>r.band),['snippet','content','position','visibility','monitor','sample','duplicate','duplicate'])
  assert.equal(query(rows,{keyword:'tiny'}).facts.queries.band,'sample')
  assert.equal(query(rows,{keyword:'repeat'}).next.action,'check_export')
  assert.equal(query('boundary,1,100,10').facts.queries.band,'snippet')
  assert.equal(query('boundary,1,100,10',{maxCtr:'0,99'}).facts.queries.band,'monitor')
  assert.equal(query('boundary,1,100,10',{minImpressions:'101'}).facts.queries.band,'sample')
  for(const extra of [{minImpressions:'0'},{minImpressions:'7.5'},{maxCtr:'101'},{maxCtr:'-1'},{maxCtr:'1e2'}]){
    assert.throws(()=>query(rows,extra),/CTR/)
  }
})

test('a selected query below the 25-row preview becomes the exact focus without duplicating it',()=>{
  const q=query(Array.from({length:60},(_,i)=>'q'+i+',1,'+(900-i)+',4').join('\n'),{keyword:'q59'}).facts.queries
  assert.equal(q.eligible,60)
  assert.equal(q.queue.length,25)
  assert.equal(q.queue[0].query,'q59')
  assert.equal(q.top[0].query,'q59')
  assert.equal(new Set(q.queue.map(r=>r.query)).size,25)
})

test('a wrong page or repeated query suspends copy suggestions and prevents attribution',()=>{
  const input={url,page,scope:'2026-01-01..2026-01-28 | US | mobile | /different',gsc:header+'pottery,1,300,5'}
  const r=runWorkflow('seo',input)
  assert.equal(r.next.action,'check_export')
  assert.equal(r.facts.queries.pageMatch,false)
  assert.equal(r.focus.keyword,null)
  assert.deepEqual(r.facts.page.changes,[])
  const compared=compareInputs('seo',input,{...input,scope:input.scope.replace('01-01..2026-01-28','01-29..2026-02-25')})
  assert.equal(compared.sections.queries.reason,'target')
  assert.equal(compared.sections.page.state,'compared')
  assert.equal(runWorkflow('seo',{...input,scope:'',gsc:input.gsc+'\npottery,0,600,3'}).next.action,'check_export')
  const low=runWorkflow('seo',{url,page,scope:'2026-01-01..2026-01-28 | US | mobile | /classes/weekend',gsc:header+'trial,0,3,4'})
  assert.equal(low.next.action,'observe')
  assert.deepEqual(low.facts.page.changes,[])
  assert.doesNotMatch(handoff(low).goal,/依据报告列一处/)
})

test('candidate copy retains time conditions and skips button or price fragments',()=>{
  const suggestions=html=>runWorkflow('seo',{url,page:html}).facts.page.changes
  assert.equal(suggestions(page)[0].after,'The weekend pottery class starts at 10 a.m. every Saturday.')
  for(const fragment of ['Buy now','Checkout','$42','立即购买','加入购物车']){
    assert.deepEqual(suggestions(page.replace(/<p>.*?<\/p>/,'<p>'+fragment+'</p>')),[])
  }
})

test('GEO distinguishes technical exclusion, incomplete observations, unverified answers and a citation gap',()=>{
  const base={page,url,question}
  const obs={date:'2026-01-01',engine:'Example',answer:'Saturday',correct:true}
  const act=changes=>runWorkflow('geo',{...base,...changes}).next.action
  assert.equal(act({page:page.replace('</head>','<meta name="robots" content="noindex"></head>')}),'check_indexing')
  assert.equal(act({observations:[obs]}),'check_sources')
  assert.equal(act({observations:[{...obs,citations:[],correct:null}]}),'verify_sources')
  assert.equal(act({observations:[{...obs,citations:[]}]}),'citation_gap')
  assert.equal(act({observations:[{...obs,correct:false}]}),'verify_claim')
  const report=runWorkflow('geo',{...base,observations:[{...obs,answer:'Private answer sentinel',citations:['https://outside.example/post?hidden=sentinel']}]})
  assert.match(report.markdown,/outside\.example/)
  assert.doesNotMatch(handoff(report).material,/sentinel/)
})

const fixtures=['queries','before','after'].map((key,i)=>{
  const file=key+'.json'
  return parseWorkflowInput(i?'search':'queries',read('examples/marketing/'+file),file).input
})
test('both published tutorials reproduce the three downloadable inputs and business decision',()=>{
  for(const file of ['docs/营销实战.md','docs/en/marketing.md']){
    const blocks=Array.from(read(file).matchAll(/^```json\n([\s\S]*?)^```$/gm),m=>JSON.parse(m[1]))
    assert.deepEqual(blocks,fixtures)
  }
  const [screen,before,after]=fixtures
  assert.ok(fixtures.every(input=>input.sample))
  assert.equal(runWorkflow('queries',screen).facts.queries.focus.query,'weekend pottery class')
  const report=compareInputs('search',before,after)
  const {outcomes,citations}=report.sections
  assert.deepEqual(citations.rows[0],{key:'cited',before:1,after:2})
  assert.equal(citations.context.beforeN,3)
  assert.equal(citations.context.afterN,3)
  assert.deepEqual(outcomes.followUp,{action:'inspect_path',sessionDelta:20,convertingDelta:0,rateDeltaPoints:-0.5})
  assert.match(outcomeSummary(report).counts,/3 \/ 100 .*3 \/ 120/)
  for(const lang of Object.keys(languages)){
    setLocale(lang)
    const text=comparisonText(report)+'\n'+localReport(runWorkflow('search',before),before).markdown
    if(!['zh-TW','zh-CN','ja'].includes(lang))assert.doesNotMatch(text.replaceAll('星火工坊',''),/\p{Script=Han}/u)
  }
  setLocale('zh-CN')
})

test('the follow-up distinguishes channel volume from a page issue and declines unmatched windows',()=>{
  const [,before,after]=fixtures
  const result=patch=>compareInputs('search',before,{...after,...patch})
  const volume=result({sessions:'50',convertingSessions:'2'})
  assert.equal(volume.sections.outcomes.followUp.action,'inspect_channel')
  const mismatch=result({goal:'another_goal'})
  assert.equal(mismatch.sections.outcomes.reason,'outcomeGoal')
  assert.equal(outcomeSummary(mismatch),null)
  assert.equal(mismatch.sections.citations.state,'compared')
})
