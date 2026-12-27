import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyTemplate,dailyOrderContext,dailyOrders,dailySummary} from '../public/review/daily-orders.mjs'
import {readFiles} from '../public/review/files.mjs'
import {outcomeHTML,outcomeLines} from '../public/review/outcome-guide.mjs'
import {runReview,reviewText} from '../public/review/index.mjs'
import {reviewResult} from '../public/review/view.mjs'
import {calendarHTML} from '../public/review/follow-panel.mjs'
import {savePlan} from '../public/review/follow-up.mjs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import words from '../public/review/outcome-i18n.mjs'

const url='https://studio.example/guides/light',changedAt='2024-03-01'
const date=n=>new Date(Date.parse(changedAt)+n*86400000).toISOString().slice(0,10)
const scope={url,channel:'organic',market:'GB',device:'mobile',attribution:'last_click',currency:'GBP'}
const days=Array.from({length:84},(_,i)=>i-55)
const headers=dailyTemplate.trim().split(',')
function sheet(replace=()=>({}),offsets=days){
  const line=n=>{
    const row={...scope,date:date(n),sessions:100,orders:n===0?999:n<0?3:4,revenue:n<0?150:120,
      convertingSessions:2,...replace(n)}
    return headers.map(k=>row[k]??'').join(',')
  }
  return dailyTemplate+offsets.map(line).join('\n')
}
const load=(text=sheet(),draft={})=>readFiles([new Blob([text])],draft)
const before={...scope,start:date(-28),end:date(-1),orders:10,revenue:100,sessions:100,convertingSessions:8}
const after={...before,start:date(1),end:date(28)}
const trial=(patch={},first={},extra={})=>runReview({url,changedAt,orders:[{...before,...first},{...after,...patch}],...extra})
const traffic=[{url,start:before.start,end:before.end,market:'GB',device:'mobile',clicks:12,impressions:127,position:3},
  {url,start:after.start,end:after.end,market:'GB',device:'mobile',clicks:8,impressions:141,position:4}]

test('a single 84-day file supplies its own page and a clearly historical cutoff, excluding that day',async()=>{
  const draft=await load(sheet(undefined,[...days].reverse()))
  assert.equal(draft.changedAt,changedAt)
  assert.equal(draft.cutoffSource,'historical')
  assert.equal(draft.url,url)
  assert.deepEqual(draft.orders.map(r=>[r.start,r.end,r.orders]),[
    ['2024-02-02','2024-02-29',84],['2024-03-02','2024-03-29',112]])
  const result=runReview(draft),choice=result.followUp.decision
  assert.equal(result.studied,1)
  assert.equal(choice.historical,true)
  assert.equal(choice.action,'check_value')
  assert.deepEqual(choice.flags,['historical','value_drop'])
  assert.deepEqual(choice.repeat,{start:'2024-03-30',end:'2024-04-26',reviewOn:'2024-04-27'})
  assert.deepEqual(choice.daily.before.weeks,[21,21,21,21])
  assert.deepEqual(choice.daily.after.weeks,[28,28,28,28])
  assert.equal(choice.daily.higher,4)
  const html=reviewResult(result,true,false),text=reviewText(result)
  for(const key of ['organic','last_click','2024-02-29','2024-04-27','退款','历史分隔日','不能证明因果']){
    assert.ok(html.includes(key)&&text.includes(key),key)
  }
  assert.equal(html.match(/class="[^"]*\brvAdvice\b/g).length,1)
  assert.ok(html.includes('1 / 3')&&html.includes('rvOutcomeWeeks'))
  assert.throws(()=>savePlan({setItem:assert.fail},result))
})

test('manual dates win, an absent pivot is fine, other missing dates and mixed sources fail closed',async()=>{
  const draft=await load(sheet(),{changedAt:date(-4)})
  assert.equal(draft.changedAt,date(-4))
  assert.equal(draft.cutoffSource,undefined)
  assert.equal(draft.url,url)
  const previous=await load(sheet(undefined,days.filter(n=>n!==0)))
  assert.equal(previous.changedAt,changedAt)
  await assert.rejects(load(sheet(undefined,days.filter(n=>n!==-1))),/2024-02-29/)
  await assert.rejects(load(sheet(undefined,[...days,-1])),/2024-02-29/)
  await assert.rejects(load(sheet(n=>n===1?{channel:'another_channel'}:{})),e=>!e.message.includes('another_channel'))
  await assert.rejects(load(sheet(n=>n===1?{url:url+'/other'}:{})))
  await assert.rejects(load(sheet(),{url:url+'/different'}))
  assert.throws(()=>dailyOrderContext(sheet(undefined,days.slice(-56))))
  for(const value of ['https://studio.example/account','https://studio.example/p/%FF']){
    const data=sheet(()=>({url:value}))
    assert.throws(()=>dailyOrderContext(data),e=>e.issue?.source==='orders'&&!e.message.includes(value))
    assert.throws(()=>dailyOrders(data,{url:value,changedAt}),e=>e.issue?.source==='orders'&&!e.message.includes(value))
  }
})

test('daily variation and concentrations remain visible, with no invented weekly evidence after a JSON round trip',async()=>{
  const input=await load(sheet(n=>({orders:n<=0?2:n===1?50:n<=14?0:3,convertingSessions:0,revenue:100})))
  const report=runReview(input),d=report.followUp.decision
  assert.equal(d.action,'audit_weeks')
  assert.ok(d.flags.includes('mixed_weeks')&&d.flags.includes('concentrated'))
  assert.equal(d.daily.after.peakDate,date(1))
  assert.deepEqual(d.daily.after.weeks,[50,0,21,21])
  assert.equal(d.daily.after.activeDays,15)
  assert.match(outcomeHTML(report),/2024-03-02 当天/)
  assert.doesNotMatch(JSON.stringify(report),/2024-01-08|2024-01-19/)
  assert.equal(runReview(JSON.parse(JSON.stringify(input))).followUp.decision.daily,null)
  const altered=dailySummary(input.orders)
  altered.before.weeks[0]=999
  assert.equal(dailySummary(input.orders).before.weeks[0],14)
  input.orders[0].channel='another'
  assert.equal(dailySummary(input.orders),null)
  input.orders[0].channel=scope.channel
  input.orders[0].orders++
  assert.equal(dailySummary(input.orders),null)
})

test('a low base never produces a percent lift from zero, and missing measures are distinct from actual zero',async()=>{
  const input=await load(sheet(n=>({orders:n===1?2:0,revenue:null,sessions:null,convertingSessions:null})))
  const report=runReview(input),d=report.followUp.decision
  assert.equal(d.action,'collect_more')
  assert.ok(d.flags.includes('low_sample')&&d.flags.includes('zero_base')&&d.flags.includes('no_denominator'))
  assert.deepEqual(d.missing,['search','positiveSessions','convertingSessions','revenue'])
  const rendered=outcomeLines(report).join('\n')
  assert.match(rendered,/归因订单 0 → 2  \(\+2\)/)
  assert.doesNotMatch(rendered,/Infinity|NaN|订单 0 → 2.*%/)
  assert.equal(trial({orders:0,convertingSessions:0}).followUp.decision.action,'inspect_collapse')
  assert.ok(trial({orders:0,convertingSessions:0}).followUp.decision.flags.includes('decline'))
  assert.equal(trial({convertingSessions:null}).followUp.decision.action,'check_sessions')
  assert.equal(trial({revenue:null}).followUp.decision.action,'check_revenue')
})

test('priorities distinguish lost sales, declining conversion, lower order value and stable periods',()=>{
  for(const [patch,expected] of [[{orders:8},'audit_sales'],[{convertingSessions:6},'audit_conversion'],
    [{orders:12,revenue:80},'check_value'],[{revenue:80},'inspect_value'],[{},'repeat']]){
    const result=trial(patch)
    assert.equal(result.followUp.decision.action,expected)
    assert.ok(outcomeHTML(result).includes(result.followUp.decision.next))
  }
  const multiple=runReview({url,changedAt,orders:[before,after,{...before,channel:'email'},{...after,channel:'email'}]})
  assert.equal(multiple.followUp.decision.action,'split_groups')
  assert.equal(multiple.followUp.decision.repeat,null)
  assert.doesNotMatch(outcomeHTML(multiple),/rvOutcomeMetrics/)
  assert.equal(trial({device:'desktop'}).followUp.decision.action,'verify_scope')
  assert.equal(trial({url:url+'/different'}).followUp.decision.action,'verify_scope')
})

test('GSC and order changes retain separate scope and denominators under matching and mismatched windows',()=>{
  const both=trial({orders:8},{},{search:traffic}),d=both.followUp.decision
  assert.equal(d.action,'audit_sales')
  for(const flag of ['aligned','search_decline','search_gap'])assert.ok(d.flags.includes(flag))
  assert.deepEqual(d.missing,[])
  assert.equal(both.sections.orders.groups[0].after.conversionRate,.08)
  assert.equal(both.sections.search.groups[0].after.ctr,8/141)
  const other=trial({},{},{search:traffic.map(row=>({...row,market:'US'}))})
  assert.ok(other.followUp.decision.flags.includes('mismatch'))
  assert.doesNotMatch(JSON.stringify(other.followUp.decision),/ordersPerClick|searchRevenue/)
  const search=runReview({url,changedAt,search:traffic})
  assert.equal(search.followUp.decision.source,'search')
  assert.equal(search.followUp.decision.next,search.sections.search.next)
  assert.deepEqual(search.followUp.decision.missing,['orders'])
  assert.equal(runReview({url,changedAt}).followUp.decision,undefined)
})

test('exported advice, date planning, weekly summaries and all measurement gaps are legible in nine languages',async()=>{
  const slots=text=>text.match(/\{\d+\}/g)?.sort()||[]
  for(const [key,values] of Object.entries(words)){
    assert.equal(values.length,8)
    for(const text of values){assert.ok(text.trim());assert.deepEqual(slots(text),slots(key))}
  }
  const daily=await load(sheet(n=>({orders:n===1?80:n>1?0:1,convertingSessions:0,revenue:100})))
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      const reports=[runReview(daily),trial({orders:9}),trial({convertingSessions:4}),trial({revenue:null}),
        trial({sessions:null},{},{search:traffic}),runReview({url,changedAt,search:traffic})]
      for(const result of reports){
        const content=outcomeHTML(result)+outcomeLines(result).join('\n')+calendarHTML(changedAt)
        assert.ok(content.includes(t('首轮复查日')))
        assert.doesNotMatch(content,/\{\d+\}|NaN|Infinity/)
        if(!['zh-CN','zh-TW','ja'].includes(lang))assert.doesNotMatch(content,/\p{Script=Han}/u,lang)
      }
    }
  }finally{setLocale('zh-CN')}
})

test('untrusted source names remain inert and the opt-in plan excludes the whole decision',()=>{
  const data='Browsing & "search"'
  const result=trial({channel:data},{channel:data})
  assert.match(outcomeHTML(result),/Browsing &amp; &quot;search&quot;/)
  const storage={getItem:()=>null,setItem(key,value){this.value=value}}
  savePlan(storage,result)
  assert.doesNotMatch(storage.value,/Browsing|orders|attribution|channel|repeat|revenue|decision/)
  const direct=dailyOrders(sheet(),{url,changedAt})
  assert.deepEqual(Object.keys(direct),['kind','rows'])
})

test('rolling imports refresh their own cutoff while manual dates stay locked and expose unused days',async()=>{
  const partial=await load(sheet(undefined,days.slice(0,-7)))
  const refreshed=await load(sheet(),partial)
  const fresh=await load()
  assert.deepEqual(runReview(refreshed),runReview(fresh))
  assert.equal(partial.changedAt,date(-7))
  assert.equal(refreshed.changedAt,changedAt)
  const manual=await load(sheet(),{...partial,cutoffSource:'provided'})
  assert.equal(manual.changedAt,date(-7))
  const report=runReview(manual),decision=report.followUp.decision
  assert.equal(decision.historical,false)
  assert.deepEqual(decision.daily.excluded.after,{days:7,first:date(22),last:date(28)})
  assert.equal(decision.daily.excluded.pivot,true)
  assert.ok(decision.flags.includes('excluded_tail'))
  for(const representation of [outcomeHTML(report),reviewText(report)]){
    assert.ok(representation.includes(date(22))&&representation.includes(date(28)))
    assert.match(representation,/未计入/)
  }
  for(const other of [{search:traffic},{geo:[{}]}]){
    await assert.rejects(load(sheet(),{...partial,...other}),/分隔日/)
  }
  assert.equal((await load(sheet(),{...fresh,search:traffic})).changedAt,changedAt)
  await assert.rejects(load(sheet(undefined,days.slice(-56)),partial))
})

test('a collapse triggers immediate diagnostics even when the second period has few orders',()=>{
  for(const orders of [0,2,20]){
    const report=trial({orders,convertingSessions:0,sessions:2800},{orders:100,sessions:2800})
    const d=report.followUp.decision
    assert.equal(d.action,'inspect_collapse')
    assert.ok(d.flags.includes('order_cliff'))
    assert.equal(d.next,report.sections.orders.next)
    assert.match(report.next,/库存/)
    assert.match(report.next,/结账/)
    assert.ok(outcomeHTML(report).includes(report.next)&&reviewText(report).includes(report.next))
    if(orders===0)assert.ok(d.flags.includes('low_sample'))
  }
  assert.equal(trial({orders:0,convertingSessions:0},{orders:2,convertingSessions:2}).followUp.decision.action,'collect_more')
})

test('remote periods and unfinished calendar dates never produce order change metrics',async()=>{
  const gap=trial({start:'2025-03-02',end:'2025-03-29'})
  assert.equal(gap.sections.orders.state,'waiting')
  assert.equal(gap.sections.orders.groups[0].reason,'gap')
  assert.equal(gap.followUp.decision.repeat,null)
  assert.throws(()=>trial({start:'2099-01-01',end:'2099-01-28'}),e=>e.issue?.record===2)
  await assert.rejects(load(sheet().replace(date(-55),'2099-01-01')),e=>e.issue?.record===1)
  const today=new Intl.DateTimeFormat('sv-SE').format(new Date())
  assert.throws(()=>trial({end:today}))
})

test('a CLI directory follows the same automatic and locked dates as the browser',async t=>{
  const {mkdtempSync,rmSync,writeFileSync}=await import('node:fs')
  const {join}=await import('node:path')
  const {tmpdir}=await import('node:os')
  const {readDirectory}=await import('../connectors/commands.mjs')
  const dir=mkdtempSync(join(tmpdir(),'rolling-review-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  writeFileSync(join(dir,'daily-orders.csv'),sheet())
  for(const cutoffSource of ['historical','provided']){
    const config={url,changedAt:date(-7),cutoffSource}
    writeFileSync(join(dir,'review.json'),JSON.stringify(config))
    assert.deepEqual(runReview(readDirectory(dir)),runReview(await load(sheet(),config)))
  }
})
