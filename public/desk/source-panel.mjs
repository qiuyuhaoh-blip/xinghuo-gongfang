// Reports live in this tab only. A language change can reconstruct the DOM
// without serializing results into a draft, localStorage or a job request.
import {shopAnalytics,shopHeaders} from '../review/shop-analytics.mjs'
import {shopTitles,shopPicker,shopView} from './shop-panel.mjs'
import {esc as e} from '../grimoire.mjs'
import {locale,t} from '../i18n.mjs'
import {day} from '../review/input.mjs'
import {scopeState,scopeEditor,scopeSummary,applyScopes,readControls,readRequest,checkedResponse,readFailure} from './source-read.mjs'
import {parseSource,sourceTemplates,allowQueryCSV,queryCSV,sourceWarnings,sourceReport} from '../review/gsc-sources.mjs'

const names={gsc:'Google Search Console',ga4:'Google Analytics 4',shopify:'Shopify',bing:'Bing Webmaster Tools'}
const labels={clicks:'点击',impressions:'展示',ctr:'点击率',orders:'已支付订单',revenue:'净收款',
  purchases:'购买事件',sessions:'会话数'}
const risks=['truncated','sampled','filtered','empty','export_limit','query_limit','missing_dates']
const x=(key,...args)=>e(t(key,...args))
const button=(key,label,style='minor')=>
  `<button type="button" data-source-action="${key}" class="${style}">${x(label)}</button>`
const picker=(slot,label)=>`<div class="wfField"><label class="wfLoad">${x(label)}
  <input type="file" accept=".csv,.json,text/csv,application/json" data-source-file="${slot}"></label></div>`

const reports=new Map()
let kind='gsc',demo=false,opened=false,generation=0,active
function example(source){
  const text=sourceTemplates[source]
  const earlier=text.replaceAll('2026-01-01','2025-12-30').replaceAll('2026-01-02','2025-12-31')
    .replace('5,240','3,270').replace('100,3,87.50','85,2,70').replace('2,57.50','1,26').replace('8,120','6,125')
  const demoReport=csv=>{
    const report=parseSource(csv,source)
    const dates=source==='gsc'?{calendar:[report.start,report.end],timeZone:'America/Los_Angeles'}:{timeZone:'UTC'}
    return {...sourceReport(source,report.rows,{...report,...dates,sample:true}),localSite:'demo',localFilter:'all'}
  }
  return {current:demoReport(text),prior:demoReport(earlier),confirmed:true}
}

// These reports intentionally omit account IDs. Require an explicit scope
// check even when the returned columns and calendar lengths are identical.
export function compareSources(current,prior,confirmed=false){
  if(!current||!prior)return {state:'missing'}
  if(current.source!==prior.source||!!current.sample!==!!prior.sample||current.url!==prior.url||
    current.totals?.currency!==prior.totals?.currency)return {state:'scope'}
  if(prior.end>=current.start||day(current.end)-day(current.start)!==day(prior.end)-day(prior.start))return {state:'period'}
  if([current,prior].some(r=>!r.totals||r.missingDates.length||r.warnings.some(k=>risks.includes(k))))return {state:'risk'}
  const state=scopeState(current,prior)
  if(state)return {state}
  if([current,prior].some(r=>r.warnings.includes('coverage_unknown')))return {state:'risk'}
  if(!confirmed)return {state:'confirm'}
  const changes={}
  for(const [key,value] of Object.entries(current.totals)){
    if(key==='currency')continue
    const previous=prior.totals[key]
    changes[key]=value==null||previous==null?null:value-previous
  }
  return {state:'compared',changes}
}

const issue={
  scope:'来源、时区、筛选范围、币种或示例类型不同，无法比较。',
  incomplete:'请分别补齐两期范围和日期证据。',
  period:'请使用更早、不重叠且天数相同的期间。',
  risk:'存在缺测或明细限制，已暂停趋势比较。'
}
function format(key,n,currency,delta=false){
  if(n==null)return '—'
  const options={maximumFractionDigits:2,...(delta?{signDisplay:'exceptZero'}:{})}
  if(key==='revenue')Object.assign(options,{style:'currency',currency,currencyDisplay:'code',maximumFractionDigits:6})
  if(key==='ctr'){
    if(delta)return (100*n).toLocaleString(locale(),options)+' pp'
    options.style='percent'
  }
  return n.toLocaleString(locale(),options)
}
function metrics({current,prior},comparison){
  if(!current.totals)return ''
  const {totals}=current
  const values=Object.keys(totals).filter(k=>k!=='currency').map(key=>{
    const label=key==='revenue'&&current.source==='ga4'?'购买收入':labels[key]
    const value=(amount,delta)=>e(format(key,amount,totals.currency,delta))
    const change=comparison.changes?
      `<small>${x('上期')} ${value(prior.totals[key])} · Δ ${value(comparison.changes[key],true)}</small>`:''
    return `<span>${x(label)}<b>${value(totals[key])}</b>${change}</span>`
  })
  return `<div class="v8SourceMetrics rvSearchMetrics">${values.join('')}</div>`
}
function warningList(current,prior){
  const warnings=new Set()
  for(const report of [current,prior].filter(Boolean)){
    for(const label of sourceWarnings(report))warnings.add(x(label))
    if(report.missingDates.length)warnings.add(x('缺少 {0} 的每日汇总，请核对原报表。',report.missingDates.join(', ')))
  }
  return [...warnings].map(message=>`<small>${message}</small>`).join('')
}
function content(options={}){
  const shop=Object.hasOwn(shopTitles,kind)
  const pair=shop||!demo?reports.get(kind)||{}:example(kind)
  const {current,prior,confirmed}=pair
  const compare=compareSources(current,prior,confirmed)
  const period=r=>`<time>${e(r.start)} – ${e(r.end)}</time>`
  const note=issue[compare.state]
  const verify=['confirm','compared'].includes(compare.state)&&!demo?
    `<label class="v8SourceConfirm"><input type="checkbox" data-source-confirm ${confirmed?'checked':''}>
      ${x('我已核对两期属于同一站点、时区及统计范围。')}</label>`:''
  return `<div class="v8SourceControls row">
    <label class="wfField">${x('数据来源')}
      <select data-source-kind>${Object.entries({...names,...shopTitles}).map(([key,name])=>
        `<option value="${key}" ${kind===key?'selected':''}>${Object.hasOwn(shopTitles,key)?'Shopify · '+x(name):name}</option>`).join('')}</select>
    </label>
    ${shop?shopPicker(kind)+button('template','下载空模板','link'):demo?button('live','返回本机报告'):`${picker('current','导入本期 CSV / JSON')}${current?picker('prior','导入上期 CSV / JSON'):''}
      ${button('template','下载空模板','link')}${button('demo','查看双期示例','link')}`}
    </div>
    ${shop||demo?'':readControls(kind,options)}
    <small>${x('仅在当前标签页处理。只导入脱敏汇总，刷新后清空。')}</small>
    ${demo?`<strong class="rvWarning">${x('模拟数据')}</strong>`:''}
    ${current&&shop?shopView(current):current?`<div class="v8SourceResult">
      <div class="row">${x('本期')} ${period(current)} · ${x('{0} 行',current.rows.length)}
        ${prior?` · ${x('上期')} ${period(prior)}`:''}</div>
      ${scopeSummary(current,'current')}${prior?scopeSummary(prior,'prior'):''}
      ${demo?'':scopeEditor(pair)}
      ${verify}
      ${note?`<p class="rvWarning">${x(note)}</p>`:''}
      ${metrics(pair,compare)}
      ${warningList(current,prior)}
      ${demo?'':`<div class="row">${button('json','下载本期 JSON')}<small>${x('仅供本机使用，包含报表和筛选条件。')}</small></div>`}
      ${kind==='gsc'&&allowQueryCSV(current)?`<div class="row">${button('queries','下载本期查询表')}
        <small>${current.url?x('请导入相同网址的搜索流程。'):x('整站表仅用于查询筛选。')}</small></div>`:kind==='gsc'&&current.url?`<small>${x('单页查询表导出已暂停，请先核对日期和数据警告。')}</small>`:''}
    </div>`:''}
    <div class="row">
    ${!demo&&prior?button('remove','移除上期','link'):''}
    ${!demo&&reports.size?button('clear','清除所有本机报告','link'):''}
    </div>
    <small role="status" aria-live="polite"></small>`
}
export function sourcePanel(){
  return `<details class="v8Sources" data-v8-sources ${opened?'open':''}>
    <summary>${x('搜索、会话与订单报告')}</summary>
    <div class="v8SourceBody">${content()}</div></details>`
}
export function mountSources(host,{download,notify,readSource,configureSource}){
  const root=host.querySelector('[data-v8-sources]')
  if(!root)return
  const body=root.querySelector('.v8SourceBody')
  const paint=()=>{body.innerHTML=content({readSource,configureSource})}
  if(readSource||configureSource)paint()
  active?.abort()
  active=null
  const message=key=>{body.querySelector('[role=status]').textContent=t(key)}
  let mount=++generation
  root.ontoggle=()=>{if(root.isConnected)opened=root.open}
  const invalidate=()=>{
    active?.abort()
    active=null
    mount=++generation
    root.removeAttribute('aria-busy')
  }
  const fresh=id=>id===generation&&root.isConnected!==false
  function replace(slot,report){
    const previous=reports.get(kind)
    if(slot==='prior'&&!previous?.current)return
    const next={...previous,[slot]:report,confirmed:false}
    if(previous?.original)next.original={...previous.original,[slot]:report}
    reports.set(kind,next)
    paint()
    message('已在本机读取汇总。')
  }
  async function read(slot){
    if(!readSource||demo||!Object.hasOwn(names,kind))return
    if(slot==='prior'&&!reports.get(kind)?.current){
      body.querySelector('[data-read=consent]').checked=false
      return message('请先读取本期。')
    }
    const id=mount
    let request
    try{
      request=readRequest(kind,body)
      active=new AbortController()
      root.setAttribute('aria-busy','true')
      message('读取中…')
      const response=await readSource(request,active.signal)
      if(fresh(id))replace(slot,checkedResponse(response,request))
    }catch(error){
      if(fresh(id))message(readFailure(request?error.code:error.code==='consent'?'consent':'invalid_input'))
    }finally{
      if(fresh(id)){
        active=null
        root.removeAttribute('aria-busy')
      }
    }
  }
  root.oninput=event=>{
    if(mount!==generation||!event.target.dataset.read||event.target.dataset.read==='consent')return
    if(active)invalidate()
    const consent=body.querySelector('[data-read=consent]')
    if(consent)consent.checked=false
  }
  root.onchange=async event=>{
    const field=event.target
    if(mount!==generation)return
    if(field.hasAttribute('data-source-kind')){
      if(!Object.hasOwn(names,field.value)&&!Object.hasOwn(shopTitles,field.value))return
      if(Object.hasOwn(shopTitles,field.value))demo=false
      invalidate()
      kind=field.value
      paint()
      body.querySelector('[data-source-kind]').focus()
      return
    }
    if(demo)return
    if(field.hasAttribute('data-source-confirm')){
      const pair=reports.get(kind)
      if(!pair?.prior)return
      pair.confirmed=field.checked
      paint()
      body.querySelector('[data-source-confirm]')?.focus()
      return
    }
    const slot=field.dataset.sourceFile
    if(!['current','prior'].includes(slot)||!field.files?.length)return
    const file=field.files[0]
    field.value=''
    invalidate()
    const id=mount
    root.setAttribute('aria-busy','true')
    message('读取中…')
    try{
      if(!file.size||file.size>8000000)throw Error()
      const bytes=await file.arrayBuffer()
      if(!fresh(id))return
      const decode=Object.hasOwn(shopTitles,kind)?shopAnalytics:parseSource
      const report=decode(new TextDecoder('utf-8',{fatal:true}).decode(bytes),kind)
      if(report.sample){message('示例不能导入本机报告。请使用双期示例。');return}
      replace(slot,report)
    }catch{
      if(fresh(id))message('无法导入。请核对来源、模板和文件大小（最多 8 MB）。')
    }finally{if(fresh(id))root.removeAttribute('aria-busy')}
  }
  root.onclick=event=>{
    const key=event.target.closest('[data-source-action]')?.dataset.sourceAction
    if(!key||mount!==generation)return
    if(key==='template')return download(kind+'-template.csv',(shopHeaders[kind]||sourceTemplates[kind]).split('\n')[0]+'\n','text/csv')
    if(key==='json'&&!demo){
      const report=reports.get(kind)?.current
      if(!report||!Object.hasOwn(names,kind))return
      const safe=sourceReport(kind,report.rows,report)
      return download(kind+'-local.json',JSON.stringify(safe),'application/json')
    }
    if(key==='queries'){
      const current=demo?example(kind).current:reports.get(kind)?.current
      try{return download((demo?'sample-':'')+'gsc-queries.csv',queryCSV(current),'text/csv')}
      catch{return message('请缩短日期范围后再导出。')}
    }
    invalidate()
    if(key==='readCurrent'||key==='readPrior')return read(key==='readCurrent'?'current':'prior')
    if(key==='settings'&&!demo&&Object.hasOwn(names,kind)){
      const consent=body.querySelector('[data-read=consent]')
      if(consent)consent.checked=false
      return configureSource?.(kind)
    }
    if(key==='demo'||key==='live')demo=key==='demo'
    const pair=reports.get(kind)
    if(key==='scope'&&!demo&&pair){
      try{reports.set(kind,applyScopes(pair,body))}
      catch{return message('请检查匿名代号、时区及每日日期。')}
    }
    if(key==='resetScope'&&pair?.original)reports.set(kind,{...pair.original,confirmed:false})
    if(key==='remove'&&pair)reports.set(kind,{current:pair.current,...(pair.original?{original:{current:pair.original.current}}:{})})
    if(key==='clear'){
      reports.clear()
      notify?.(t('已清除所有本机报告。'))
    }
    paint()
  }
  return {destroy(){
    if(mount!==generation)return
    generation++
    active?.abort()
    active=null
    root.oninput=root.onchange=root.onclick=root.ontoggle=null
  }}
}
