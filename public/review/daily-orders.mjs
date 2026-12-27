// One aggregate row per calendar day. No row-level orders, no inference from
// checkout events, no combining different traffic or attribution scopes.
import {t} from '../i18n.mjs'
import {publicAddress} from '../desk/history.mjs'
import {parseCSV} from '../lab.mjs'
import {checkQuotes} from '../imports/table.mjs'
import {clean,day,target} from './input.mjs'
import {atRecord} from './issues.mjs'
import {orderTerms as terms,orderToday} from './orders.mjs'

export const dailyTemplate='date,url,channel,device,market,attribution,sessions,orders,revenue,currency,convertingSessions\n'
const dimensions=['url','channel','device','market','attribution','currency']
const measures=['orders','sessions','convertingSessions','revenue']
const labels={date:'日期',url:'目标网址',channel:'渠道',device:'设备',market:'市场或地区',attribution:'归因方式',
  currency:'币种',orders:terms.orders,sessions:terms.sessions,convertingSessions:terms.convertingSessions,revenue:terms.revenue}
const headings={
  date:['day','日期','日','统计日期'],
  url:['page','page url','landing page','landing page url','目标网址','网址','页面','页面网址','落地页','落地页网址','落地页 URL','着陆页','着陆页网址'],
  channel:['traffic channel','referring channel','渠道','流量渠道','来源渠道','引荐渠道'],
  device:['device type','设备','设备类型','设备类别'],
  market:['region','country','country/region','市场','地区','国家','国家/地区','市场或地区'],
  attribution:['attribution model','attribution method','归因','归因方式','归因模型','归因口径'],
  currency:['currency code','币种','货币','币种代码','货币代码'],
  sessions:['landing sessions','会话','会话数','落地会话','落地会话数','访问会话数'],
  orders:['attributed orders','order count','订单','订单数','订单笔数','归因订单','归因订单数','已归因订单'],
  revenue:['net sales','attributed revenue','收入','销售额','净销售额','归因收入','营收'],
  convertingSessions:['sessions with purchases','sessions with a purchase','purchasing sessions','购买会话','购买会话数','转化会话数']
}
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\s_-]/gu,'')
const aliases=new Map(Object.entries(headings).flatMap(([k,names])=>[k,...names].map(name=>[normalize(name),k])))
const missing=/^(?:|[-–—?]+|n\/?a|null|none|unknown|undefined|\(not set\)|未指定|未知|未测|不明)$/iu
const problem='每日订单表仅接受脱敏汇总。请按模板核对格式，移除多余或重复列。'
const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
const delimiter=text=>text.split('\n',1)[0].includes('\t')?'\t':','
// Mark only diagnostics built from dictionary entries, fixed field labels or
// validated dates. The directory reader discards unclassified parser errors.
function fail(message){
  throw Object.assign(Error(message),{issue:{source:'orders'}})
}
function bad(key,detail){
  const message=t('请核对每日汇总中的「{0}」。',t(labels[key]))
  fail(detail?message+' '+t(detail):message)
}
function canonical(fields){
  return fields.map(s=>aliases.get(normalize(s)))
}

export function isDaily(text){
  if(typeof text!=='string')return false
  try{
    const line=text.slice(0,8000).trimStart().split(/[\r\n]/u,1)[0]
    const fields=canonical(parseCSV(line,delimiter(line))[0])
    return fields.includes('date')&&(fields.includes('orders')||fields.includes('attribution'))
  }catch{return false}
}

function readTable(text){
  let fields,rows
  try{
    if(typeof text!=='string'||text.length>4_000_000||text.includes('\uFFFD'))throw Error()
    const body=text.replace(/^\uFEFF/u,'').replace(/\r\n?/gu,'\n')
    const sep=delimiter(body)
    checkQuotes(body,sep)
    const [header,...records]=parseCSV(body,sep)
    fields=canonical(header)
    rows=records
  }catch{fail(t(problem))}
  if(fields.includes(undefined)||new Set(fields).size!==fields.length)fail(t(problem))
  for(const key of ['date',...dimensions,'orders']){
    if(!fields.includes(key))fail(t('缺少必填列 {0}。',t(labels[key])))
  }
  return {fields,rows}
}

function date(s){
  try{return day(s)}catch{bad('date',terms.dates)}
}
function dimension(key,value){
  if(missing.test(value))bad(key)
  try{
    if(key==='url'){
      if(/%(?:25)*(?:23|3f|40)|(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/iu.test(value))bad(key)
      const url=target(value)
      if(!publicAddress(url))bad(key)
      return url
    }
    clean(value,120)
    if(/[<>|\u2028\u2029]/u.test(value.normalize('NFKC')))bad(key)
  }catch{bad(key,key==='url'?terms.target:null)}
  if(key!=='currency')return value
  if(!/^[a-z]{3}$/iu.test(value))bad(key,terms.amount)
  return value.toUpperCase()
}

// Exact fixed-point arithmetic through the whole window, including refunds.
// Convert to the shared order schema only after all 28 days have been added.
const limit=4500000000000000n
function amount(value){
  if(!/^-?\d{1,12}(?:\.\d{1,4})?$/u.test(value))bad('revenue',terms.amount)
  const [whole,fraction='']=value.replace(/^-/u,'').split('.')
  const units=BigInt(whole+fraction.padEnd(4,'0'))
  if(units>limit)bad('revenue',terms.amount)
  return value.startsWith('-')?-units:units
}
function metrics(row){
  const values={}
  for(const key of measures){
    const value=row[key]??''
    if(missing.test(value)){
      if(key==='orders')bad(key,terms.missing)
      values[key]=null
    }else if(key==='revenue')values[key]=amount(value)
    else{
      if(!/^\d+$/u.test(value)||!Number.isSafeInteger(Number(value)))bad(key,terms.counts)
      values[key]=Number(value)
    }
  }
  const {sessions,orders,convertingSessions}=values
  if(convertingSessions!=null&&(convertingSessions>orders||sessions!=null&&convertingSessions>sessions))
    bad('convertingSessions',terms.counts)
  return values
}

// Never infer an actual launch date. A blank form uses the latest complete
// 28-day pair only as a historical comparison. The full parser below still
// checks every row and rejects gaps, duplicates and mismatched dimensions.
export function dailyOrderContext(text,original={}){
  const locked=original.changedAt&&original.cutoffSource!=='historical'
  if(original.url&&locked)return original
  const {fields,rows}=readTable(text)
  const dateColumn=fields.indexOf('date'),urlColumn=fields.indexOf('url')
  let first=Infinity,last=-Infinity
  let url=original.url?dimension('url',original.url):null
  rows.forEach((values,index)=>atRecord('orders',index,()=>{
    if(values.length!==fields.length)fail(t(problem))
    const next=dimension('url',values[urlColumn])
    if(url&&url!==next)fail(t('各天的「{0}」必须一致。',t(labels.url)))
    url=next
    const n=date(values[dateColumn])
    first=Math.min(first,n)
    last=Math.max(last,n)
  }))
  if(!url)bad('url',terms.target)
  if(locked)return {...original,url}
  if(last-first<56)fail(t('日表不足以自动分期。请补齐前后各 28 天的记录，或填写实际分隔日。'))
  const changedAt=iso(last-28)
  if(original.changedAt!==changedAt&&(original.search?.length||original.geo?.length))
    fail(t('自动分隔日已改变。请先移除原搜索与引用数据，或手动指定分隔日。'))
  return {...original,url,changedAt,cutoffSource:'historical'}
}

// Weekly aggregates exist only for the exact validated in-memory pair.
// They cannot be supplied through arbitrary input JSON or revive daily rows.
const summaries=new WeakMap()
export function dailySummary(rows){
  const summary=summaries.get(rows)
  if(!summary||rows.length!==2||rows.some((r,i)=>
    Object.entries(summary.windows[i]).some(([key,value])=>r[key]!==value)))return null
  return structuredClone(summary.stats)
}
function orderStats(series,start){
  const days=Array.from({length:28},(_,i)=>series.get(start+i).orders)
  const weeks=Array.from({length:4},(_,i)=>days.slice(i*7,i*7+7).reduce((a,b)=>a+b,0))
  const peak=Math.max(...days),orders=weeks.reduce((a,b)=>a+b,0)
  return {weeks,activeDays:days.filter(n=>n>0).length,peak,
    peakDate:peak?iso(start+days.indexOf(peak)):null,peakShare:orders?peak/orders:null}
}

function windowTotal(series,start,scope){
  const result={...scope,start:iso(start),end:iso(start+27)}
  const rows=Array.from({length:28},(_,i)=>{
    const n=start+i
    if(!series.has(n))fail(t('缺少 {0} 的每日汇总，请核对原报表。',iso(n)))
    return series.get(n)
  })
  for(const key of measures){
    if(rows.some(row=>row[key]===null)){
      result[key]=null
      continue
    }
    const money=key==='revenue'
    const sum=rows.reduce((total,row)=>total+row[key],money?0n:0)
    if(money?(sum>limit||sum < -limit):!Number.isSafeInteger(sum))
      fail(t('「{0}」合计超出范围，请核对原报表。',t(labels[key])))
    result[key]=money?Number(sum)/10000:sum
  }
  return result
}

export function dailyOrders(text,{url,changedAt}={}){
  const cutoff=date(changedAt),today=orderToday()
  const scope={url:dimension('url',url)}
  const {fields,rows}=readTable(text)
  const series=new Map()
  rows.forEach((values,index)=>atRecord('orders',index,()=>{
    if(values.length!==fields.length)fail(t(problem))
    const row=Object.fromEntries(fields.map((key,i)=>[key,values[i]]))
    const n=date(row.date)
    if(row.date>=today)fail(t(terms.unfinished))
    if(series.has(n))fail(t('日期 {0} 重复，请按天汇总后重试。',iso(n)))
    for(const key of dimensions){
      const value=dimension(key,row[key])
      if(scope[key]!=null&&value!==scope[key])fail(t('各天的「{0}」必须一致。',t(labels[key])))
      scope[key]=value
    }
    series.set(n,metrics(row))
  }))
  const result=[windowTotal(series,cutoff-28,scope),windowTotal(series,cutoff+1,scope)]
  const before=orderStats(series,cutoff-28),after=orderStats(series,cutoff+1)
  const changes=after.weeks.map((count,index)=>count-before.weeks[index])
  const higher=changes.filter(n=>n>0).length,lower=changes.filter(n=>n<0).length
  const excluded={before:null,after:null,pivot:series.has(cutoff)}
  for(const n of series.keys()){
    if(Math.abs(n-cutoff)<=28)continue
    const side=n<cutoff?'before':'after',key=iso(n)
    const edge=excluded[side]??={days:0,first:key,last:key}
    edge.days++
    if(key<edge.first)edge.first=key
    if(key>edge.last)edge.last=key
  }
  summaries.set(result,{windows:result.map(row=>({...row})),
    stats:{before,after,higher,lower,excluded,mixed:higher>0&&lower>0,
      concentrated:[before,after].some(w=>w.peakShare>=0.5)}})
  return {kind:'orders',rows:result}
}

// A single complete calendar for cross-report reconciliation. Use the same
// validators as the two-window review, including duplicate and private fields.
export function pageOrders(csv,{url,start,end,channel,currency,timeZone,rows:analytics=[]}){
  const {fields,rows}=readTable(csv)
  const first=date(start),last=date(end)
  const scope={url,channel,currency,market:'all',device:'all'}
  const seen=new Set()
  const byDay=new Map(analytics.map(r=>[r.date,r.sessions]))
  let orders=0,orderSessions=0,sessionMismatchDays=0,revenue=0n
  if(end>=orderToday(timeZone))fail(t(terms.unfinished))
  if(first>last||rows.length!==last-first+1)fail(t(problem))
  for(const values of rows){
    if(values.length!==fields.length)fail(t(problem))
    const row=Object.fromEntries(fields.map((key,i)=>[key,values[i]]))
    const n=date(row.date)
    if(n<first||n>last||seen.has(n))fail(t(problem))
    seen.add(n)
    for(const key of dimensions){
      const value=dimension(key,row[key])
      if(scope[key]!==undefined&&value!==scope[key])bad(key)
      scope[key]=value
    }
    const value=metrics(row)
    orders+=value.orders
    if(value.sessions!==null&&byDay.has(row.date)&&value.sessions!==byDay.get(row.date))sessionMismatchDays++
    orderSessions=orderSessions===null||value.sessions===null?null:orderSessions+value.sessions
    revenue=revenue===null||value.revenue===null?null:revenue+value.revenue
    if(!Number.isSafeInteger(orders)||orderSessions!==null&&!Number.isSafeInteger(orderSessions))fail(t(problem))
  }
  if(revenue!==null&&(revenue>limit||revenue < -limit))fail(t(problem))
  const incomplete=orderSessions===null||byDay.size!==seen.size
  const sessionCheck=sessionMismatchDays?'mismatch':incomplete?'incomplete':'aligned'
  return {orders,attribution:scope.attribution,orderSessions,sessionCheck,sessionMismatchDays,
    orderRevenue:revenue===null?null:Number(revenue)/10000,currency}
}
