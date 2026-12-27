// One offline boundary for CLI results and local aggregate CSVs. Never infer
// a landing page, a purchase session or an attributed order from a site total.
import {parseCSV} from '../lab.mjs'
import {publicAddress} from '../desk/history.mjs'
import {checkCell,checkQuotes} from '../imports/table.mjs'
import {uniqueKeys} from '../workflow-input.mjs'
import {day} from './input.mjs'

const fields={
  ga4:'date,sessions,purchases,revenue,currency',
  shopify:'date,orders,revenue,currency',
  bing:'date,clicks,impressions',
  gsc:'start,end,query,clicks,impressions,position'
}
export const sourceTemplates=Object.freeze({
  ga4:fields.ga4+'\n2026-01-01,100,3,87.50,USD\n2026-01-02,80,2,42,USD',
  shopify:fields.shopify+'\n2026-01-01,2,57.50,USD\n2026-01-02,1,24,USD',
  bing:fields.bing+'\n2026-01-01,8,120\n2026-01-02,0,0',
  gsc:fields.gsc+'\n2026-01-01,2026-01-02,reading lamp,5,240,8.2\n2026-01-01,2026-01-02,desk lamp,2,170,12.1'
})
const warningText={
  coverage_unknown:['仅有查询汇总，无法核实每日覆盖。','A query summary cannot verify daily coverage.'],
  truncated:['返回的明细不完整，暂停比较。','The provider returned partial results. Comparison paused.'],
  empty:['没有可核对的记录，不能当作零。','No records were returned. This does not establish zero.'],
  missing_dates:['日期不完整，合计仅含有记录的日期。','Some dates are missing. Totals cover observed days only.'],
  query_scope:['仅统计返回的查询词，匿名查询或较低频词可能缺失。','Totals cover returned queries only. Anonymous and lower-volume terms may be omitted.'],
  export_limit:['已达到 1,000 行。网页端导出可能只含部分明细。','At least 1,000 rows. A web export may contain only part of the detail.'],
  query_limit:['达到本机行数上限，请缩短日期范围。','Local row limit reached. Try a shorter date range.'],
  filtered:['已跳过可能含有隐私信息或不适合表格的查询词。','Potentially sensitive or unsafe search terms were omitted.'],
  analytics_scope:['GA4 购买事件不能用作成交会话数。','GA4 purchase events do not count converting sessions.'],
  sampled:['GA4 数据经过抽样或隐私阈值处理。','GA4 reports sampling, thresholding or other data loss.'],
  order_scope:['按 UTC 下单日统计已支付或部分退款订单，仅反映当前净收款。','Paid and partially refunded orders by UTC creation date. Amounts reflect current net receipts.'],
  site_scope:['Bing 站点汇总包含多种搜索渠道，不代表单页表现。','Bing site totals cover multiple search verticals and do not measure an individual page.']
}
export function sourceWarnings(report,english=false){
  return report.warnings.map(code=>warningText[code][english?1:0])
}
const invalid=()=>Object.assign(Error('invalid_input'),{code:'invalid_input'})
const ensure=ok=>{if(!ok)throw invalid()}
const object=v=>v&&Object.getPrototypeOf(v)===Object.prototype
const exact=(row,keys)=>object(row)&&Object.keys(row).length===keys.length&&keys.every(k=>Object.hasOwn(row,k))
const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
export function sourceRange(start,end){
  const first=day(start),last=day(end)
  ensure(start>='2000-01-01'&&first<=last&&last-first<366)
  return {first,last}
}
// Origin identifiers are opaque. Do not accept account names, credentials or
// arbitrary API filters in a report. UTC and IANA civil zones are distinct.
export function reportZone(value){
  ensure(typeof value==='string'&&value.length<=64&&/^(?:UTC|[A-Za-z_]+(?:\/[A-Za-z0-9_+.-]+){1,3})$/.test(value))
  try{return new Intl.DateTimeFormat('en',{timeZone:value}).resolvedOptions().timeZone}
  catch{throw invalid()}
}
export const gaChannels=Object.freeze(['Organic Search','Paid Search','Organic Social','Paid Social',
  'Direct','Referral','Email','Cross-network','Display','Affiliates','Audio','SMS','Organic Shopping',
  'Paid Shopping','Organic Video','Paid Video','Paid Other','Mobile Push Notifications','Unassigned'])
export function queryAllowed(value){
  try{
    if(typeof value!=='string'||!value.trim()||value.length>450)return false
    const text=value.trim().normalize('NFKC')
    checkCell(text)
    return !/^[+\-=@]|(?:https?:\/\/|www\.)|\b(?:\d[\s().-]*){9,}\b|[a-z0-9_-]{36,}/iu.test(text)
  }catch{return false}
}
function count(value){
  if(typeof value==='string')ensure(/^\d{1,16}$/.test(value))
  const n=typeof value==='string'?Number(value):value
  ensure(Number.isSafeInteger(n)&&n>=0)
  return n
}
function decimal(value){
  ensure(typeof value==='number'||typeof value==='string'&&/^-?\d+(?:\.\d+)?$/.test(value))
  const n=Number(value)
  ensure(Number.isFinite(n)&&Math.abs(n)<1e10)
  return n
}
function checkedRow(source,row){
  const keys=fields[source].split(',').filter(k=>k!=='start'&&k!=='end')
  ensure(exact(row,keys))
  const out={}
  for(const k of keys){
    const value=row[k]
    if(k==='date'){day(value);out.date=value}
    else if(k==='query'){ensure(queryAllowed(value));out.query=value.trim()}
    else if(k==='currency'){
      ensure(typeof value==='string'&&/^[A-Z]{3}$/.test(value))
      out.currency=value
    }else if(k==='revenue'){
      const n=decimal(value)
      ensure(Number.isSafeInteger(Math.round(n*1e6))&&Math.abs(n-Math.round(n*1e6)/1e6)<1e-9)
      out.revenue=n
    }else if(k==='position'){
      const n=value===null||value===''?null:decimal(value)
      ensure(out.impressions?n>0:n==null||n===0)
      out.position=n||null
    }else out[k]=count(value)
  }
  if('clicks' in out)ensure(out.clicks<=out.impressions)
  return out
}
function sum(rows,field,scale=1){
  let total=0
  for(const row of rows){
    total+=Math.round(row[field]*scale)
    ensure(Number.isSafeInteger(total))
  }
  return total/scale
}
function aggregates(source,rows){
  if(!rows.length)return null
  if(source==='bing'||source==='gsc'){
    const clicks=sum(rows,'clicks'),impressions=sum(rows,'impressions')
    return {clicks,impressions,ctr:impressions?clicks/impressions:null}
  }
  const currency=rows[0].currency
  ensure(rows.every(row=>row.currency===currency))
  const counts=source==='ga4'?{sessions:sum(rows,'sessions'),purchases:sum(rows,'purchases')}:{orders:sum(rows,'orders')}
  return {...counts,revenue:sum(rows,'revenue',1e6),currency}
}
export function sourceReport(source,records,{start,end,url,channel,scopeId,timeZone,calendar,warnings=[],sample=false}={}){
  ensure(Object.hasOwn(fields,source)&&Array.isArray(records)&&records.length<=25000&&typeof sample==='boolean')
  const {first,last}=sourceRange(start,end)
  const queries=source==='gsc',seen=new Set(),missingDates=[]
  if(scopeId!==undefined)ensure(typeof scopeId==='string'&&/^[0-9a-f]{64}$/.test(scopeId))
  const ga=source==='ga4'&&!!scopeId
  if(url!==undefined)ensure((queries||ga)&&typeof url==='string'&&url.startsWith('https://')&&publicAddress(url))
  if(channel!==undefined)ensure(ga&&gaChannels.includes(channel))
  if(timeZone!==undefined){
    timeZone=reportZone(timeZone)
    if(queries)ensure(timeZone==='America/Los_Angeles')
    if(source==='shopify')ensure(timeZone==='UTC')
  }
  if(calendar!==undefined)ensure(queries&&Array.isArray(calendar)&&calendar.length<=last-first+1)
  ensure(Array.isArray(warnings)&&warnings.length<=12&&warnings.every(code=>typeof code==='string'&&Object.hasOwn(warningText,code)))
  const notices=new Set(warnings.filter(code=>['query_limit','filtered','export_limit','sampled','truncated'].includes(code)))
  notices.add({ga4:'analytics_scope',shopify:'order_scope',bing:'site_scope',gsc:'query_scope'}[source])
  const rows=records.map(record=>{
    const row=checkedRow(source,record)
    const key=queries?row.query:row.date
    ensure(!seen.has(key)&&(queries||key>=start&&key<=end))
    seen.add(key)
    return row
  })
  if(queries&&calendar===undefined)notices.add('coverage_unknown')
  else{
    const available=queries?new Set(calendar):seen
    if(queries){
      ensure(available.size===calendar.length&&calendar.every(k=>day(k)>=first&&day(k)<=last))
      calendar=[...calendar].sort()
    }else rows.sort((a,b)=>a.date.localeCompare(b.date))
    for(let n=first;n<=last;n++)if(!available.has(iso(n)))missingDates.push(iso(n))
    if(missingDates.length)notices.add('missing_dates')
  }
  if(!rows.length)notices.add('empty')
  return {source,start,end,...(scopeId?{scopeId}:{}),...(timeZone?{timeZone}:{}),
    ...(url?{url}:{}),...(channel?{channel}:{}),...(calendar?{calendar}:{}),...(sample?{sample:true}:{}),rows,
    totals:aggregates(source,rows),warnings:[...notices],missingDates}
}

function csv(text,expected){
  const body=text.replace(/\r\n?/g,'\n')
  checkQuotes(body,',')
  const [keys,...rows]=parseCSV(body,',')
  const source=Object.keys(fields).find(k=>fields[k]===keys.join(',')&&keys.every(x=>!x.includes(',')))
  ensure(source&&(!expected||source===expected)&&rows.length>0&&rows.length<=25000)
  const range={warnings:[]},records=[]
  for(const values of rows){
    ensure(values.length===keys.length)
    const row=Object.fromEntries(keys.map((key,i)=>[key,values[i]]))
    if(source==='gsc'){
      range.start??=row.start
      range.end??=row.end
      ensure(row.start===range.start&&row.end===range.end)
      delete row.start
      delete row.end
    }else{
      if(!range.start||range.start>row.date)range.start=row.date
      if(!range.end||range.end<row.date)range.end=row.date
    }
    records.push(row)
  }
  if(source==='gsc'&&rows.length>=1000)range.warnings.push('export_limit')
  return sourceReport(source,records,range)
}
export function parseSource(text,source){
  try{
    ensure(typeof text==='string'&&text.length<=8000000&&new TextEncoder().encode(text).length<=8000000)
    const body=text.replace(/^\uFEFF/u,'').trim()
    if(!body.startsWith('{'))return csv(body,source)
    uniqueKeys(body)
    const input=JSON.parse(body)
    ensure(object(input)&&typeof input.source==='string'&&(!source||source===input.source)&&
      Object.keys(input).every(k=>['source','start','end','rows','warnings','totals','missingDates','sample','url','channel','timeZone','scopeId','calendar'].includes(k)))
    const report=sourceReport(input.source,input.rows,input)
    // Do not trust supplied derived fields or let them hide arbitrary values.
    if('totals' in input)ensure(input.totals===report.totals||report.totals&&exact(input.totals,Object.keys(report.totals))&&
      Object.keys(report.totals).every(k=>input.totals[k]===report.totals[k]))
    if('missingDates' in input)ensure(JSON.stringify(input.missingDates)===JSON.stringify(report.missingDates))
    return report
  }catch{throw invalid()}
}
export function allowQueryCSV(report){
  // A flat page-scoped file has no place to preserve day or quality warnings.
  return report.source==='gsc'&&report.rows.length>0&&(!report.url||
    report.warnings.every(code=>code==='query_scope'))
}
export function queryCSV(report){
  const data=sourceReport(report.source,report.rows,report)
  ensure(allowQueryCSV(data))
  const keys=['query','clicks','impressions','position','start','end','market','device','path','sample']
  const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"'
  const lines=data.rows.map(row=>{
    const values={...row,start:data.start,end:data.end,market:'all',device:'all',path:data.url||'all',sample:!!data.sample}
    return keys.map(k=>quote(values[k])).join(',')
  })
  const result=[keys.join(','),...lines].join('\n')
  ensure(result.length<=1000000&&new TextEncoder().encode(result).length<=4000000)
  return result
}
