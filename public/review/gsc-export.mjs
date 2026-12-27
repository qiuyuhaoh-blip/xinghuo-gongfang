// Resolve the three Search Console CSVs by schema, never by
// filename. Validate the entire export before selecting the two time windows.
import {parseCSV} from '../lab.mjs'
import {publicAddress} from '../desk/history.mjs'
import {checkQuotes} from '../imports/table.mjs'
import {clean,day,invalid,requireValid,target} from './input.mjs'
import {queryAllowed} from './gsc-sources.mjs'

const headers=new Map([
  ['Filter,Value','filters'],['过滤条件,值','filters'],['筛选条件,值','filters'],['过滤器,值','filters'],
  ['Top pages,Clicks,Impressions,CTR,Position','pages'],
  ['Date,Clicks,Impressions,CTR,Position','dates']
])
for(const name of ['热门网页','热门页面','最热门的网页','日期']){
  for(const clicks of ['点击次数','点击量'])for(const impressions of ['展示次数','展示量']){
    for(const ctr of ['点击率','CTR'])for(const position of ['排名','平均排名']){
      headers.set([name,clicks,impressions,ctr,position].join(','),name==='日期'?'dates':'pages')
    }
  }
}
const filters=new Map([
  ['Search type','search'],['搜索类型','search'],['Page','page'],['网页','page'],['页面','page'],
  ['Date','date'],['日期','date'],['Country','market'],['国家/地区','market'],['国家/地域','market'],
  ['Device','device'],['设备','device']
])
const web=/^(?:Web(?: \(text-based\))?|网页(?:[（(]基于文本[)）])?|网页搜索)$/iu
const relativeRange=/^(?:Last [1-9]\d? (?:days?|months?)|(?:过去|最近)\s*[1-9]\d?\s*(?:天|个月))$/iu
const months='january february march april may june july august september october november december'.split(' ')
const device=/^(?:desktop|mobile|tablet|all|桌面设备|桌面|电脑|移动设备|手机|平板电脑|所有设备)$/iu
const incomplete='数据不完整，原有搜索数据已保留。'
const covered=ok=>{if(!ok)throw Error(incomplete)}

// Never pass a localized date through Date.parse. The shared day() validator
// checks real calendar dates after conversion to unambiguous ISO notation.
function checkCalendar(series,first,last){
  // A GSC export spans months. Never expand arbitrary centuries from input.
  covered(first<=last&&last-first<3660)
  const missingDates=[]
  for(let n=first;n<=last;n++)if(!series.has(n))missingDates.push(iso(n))
  if(missingDates.length)throw Object.assign(Error(incomplete),{code:'missing_dates',missingDates})
}
function checkRange(value,min,max,series){
  requireValid(value)
  if(relativeRange.test(value)){
    checkCalendar(series,min,max)
    const count=/(\d+)\s*(?:days?|天)$/iu.exec(value)
    if(count)covered(Number(count[1])===max-min+1)
    return
  }
  const isoDate=(y,m,d)=>[y,String(m).padStart(2,'0'),d.padStart(2,'0')].join('-')
  const normalized=value.replace(/([a-z]{3,9})\.?\s+(\d{1,2}),\s*(\d{4})/giu,(_,name,d,y)=>{
    const token=name.toLowerCase()
    const m=months.findIndex(month=>month===token||month.slice(0,3)===token||token==='sept'&&month==='september')
    requireValid(m>=0)
    return isoDate(y,m+1,d)
  }).replace(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/gu,(_,y,m,d)=>isoDate(y,m,d))
  const dates=/^(\d{4}-\d{2}-\d{2})\s*(?:-|–|—|至|到|~|～|to)\s*(\d{4}-\d{2}-\d{2})$/iu.exec(normalized)
  requireValid(dates)
  const first=day(dates[1]),last=day(dates[2])
  covered(first<=min&&last>=max)
  checkCalendar(series,first,last)
}

export function isExport(text){
  const first=text.trimStart().split(/[\r\n]/,1)[0]
  const fields=parseCSV(first,',')[0]
  return !!fields&&headers.has(fields.join(','))
}

function table(text){
  requireValid(typeof text==='string'&&text.length<=4_000_000)
  const body=text.replace(/^\uFEFF/u,'').replace(/\r\n?/gu,'\n')
  checkQuotes(body,',')
  const [fields,...rows]=parseCSV(body,',')
  requireValid(fields&&fields.every(k=>!k.includes(',')))
  const kind=headers.get(fields.join(','))
  requireValid(kind&&rows.length&&rows.every(row=>row.length===fields.length))
  return {kind,rows}
}

function scope(rows,min,max,series){
  const selected=new Map()
  for(const [name,input] of rows){
    const key=filters.get(name)
    requireValid(key&&!selected.has(key))
    selected.set(key,clean(input,key==='page'?2000:60))
  }
  requireValid(web.test(selected.get('search')))
  checkRange(selected.get('date'),min,max,series)
  const url=selected.has('page')?target(selected.get('page')):null
  if(url)requireValid(displayable(selected.get('page'),new URL(url)))
  const market=selected.get('market')??'all'
  const screen=selected.get('device')??'all'
  requireValid(/^[\p{L}][\p{L}\p{M} .’'()-]{0,59}$/u.test(market)&&device.test(screen))
  return {url,market,device:screen}
}

// Use the precision printed in each cell. A value of 5 has a wider
// rounding interval than 5.00, even when both parse to the same number.
function halfUnit(text){
  const dot=text.indexOf('.')
  return dot<0?0.5:0.5*10**(dot+1-text.length)
}
function consistent(actual,reported,tolerance){
  const drift=Number.EPSILON*Math.max(1,actual,reported)*8
  return Math.abs(actual-reported)<=tolerance+drift
}

function measures([,c,i,ctr,p]){
  const clicks=Number(c),impressions=Number(i)
  requireValid([c,i].every(x=>/^\d+$/u.test(x)&&Number.isSafeInteger(Number(x)))&&clicks<=impressions)
  const decimal=/^\d+(?:\.\d+)?$/u
  const empty=x=>['','-','—','--'].includes(x)
  const pct=ctr.replace(/%$/u,'')
  requireValid((decimal.test(pct)&&Number(pct)<=100)||(!impressions&&empty(ctr)))
  if(impressions)covered(consistent(100*clicks/impressions,Number(pct),halfUnit(pct)))
  else requireValid(empty(ctr)||Number(pct)===0)
  const position=!impressions&&empty(p)?0:Number(p)
  requireValid((decimal.test(p)||!impressions&&empty(p))&&Number.isFinite(position)&&
    (impressions?position>0:position===0))
  return {clicks,impressions,position}
}

// The optional Queries table has already been identified by its complete
// header. Its rows are never added to the chart or attributed to a listed URL.
export function exportQueries(text){
  const body=text.replace(/\r\n?/g,'\n')
  checkQuotes(body,',')
  const [, ...records]=parseCSV(body,',')
  const rows=[],seen=new Set()
  for(const cells of records){
    requireValid(cells.length===5)
    const values=measures(cells),query=cells[0]
    requireValid(!seen.has(query))
    seen.add(query)
    if(!queryAllowed(query)||!values.impressions||
      /^(?:(?:grand )?total|summary|合计|总计|汇总|總計|總和|共计|全部|合計|総計|전체|합계|총계|gesamt|gesamtsumme|insgesamt|total général|total general|total geral)(?:$|[:：])/iu.test(query))continue
    requireValid(values.position>=1&&values.position<=Number.MAX_SAFE_INTEGER)
    rows.push({query,...values})
  }
  return {rows,queryCount:records.length,omitted:records.length-rows.length}
}

const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
function summarize(series,first,last,dimensions){
  let clicks=0,impressions=0,weighted=0
  for(let n=first;n<=last;n++){
    const record=series.get(n)
    covered(record)
    clicks+=record.clicks
    impressions+=record.impressions
    weighted+=record.impressions*record.position
  }
  // The chart contains rounded daily positions. Weight by impressions, so a
  // day with no impressions contributes neither a rank nor a denominator.
  requireValid(Number.isSafeInteger(clicks)&&Number.isSafeInteger(impressions)&&Number.isFinite(weighted))
  return {start:iso(first),end:iso(last),...dimensions,clicks,impressions,
    position:impressions?weighted/impressions:null}
}

function parseExport(texts){
  requireValid(Array.isArray(texts)&&texts.length===3)
  const tables=new Map()
  for(const text of texts){
    const {kind,rows}=table(text)
    requireValid(!tables.has(kind))
    tables.set(kind,rows)
  }
  const series=new Map()
  let min=Infinity,max=-Infinity,positionError=0
  for(const row of tables.get('dates')){
    const n=day(row[0]),record=measures(row)
    covered(!series.has(n))
    series.set(n,record)
    positionError+=record.impressions*halfUnit(row[4])
    min=Math.min(min,n)
    max=Math.max(max,n)
  }
  const dimensions=scope(tables.get('filters'),min,max,series)
  const totals=summarize(series,min,max,dimensions)
  const pages=tables.get('pages')
  // Whole-property chart counts need not equal the sum of listed URLs.
  // Only an explicit page filter establishes a single-page export.
  if(dimensions.url){
    requireValid(pages.length===1&&target(pages[0][0])===dimensions.url&&
      displayable(pages[0][0],new URL(dimensions.url)))
    const page=measures(pages[0])
    covered(page.clicks===totals.clicks&&page.impressions===totals.impressions)
    // The page and the individual chart days are rounded independently.
    // Compare their intervals after weighting each day by its impressions.
    if(page.impressions)covered(consistent(totals.position,page.position,
      positionError/page.impressions+halfUnit(pages[0][4])))
  }
  return {series,dimensions,totals,pages}
}

function checked(fn){
  try{return fn()}
  catch(error){
    if(error?.code==='missing_dates')throw error
    throw Error(error?.message===incomplete?incomplete:invalid)
  }
}

export function fromExport(texts,options){
  return checked(()=>{
    const url=target(options.url),cutoff=day(options.changedAt)
    const {series,dimensions}=parseExport(texts)
    requireValid(dimensions.url===url)
    covered(series.has(cutoff))
    return {kind:'search',rows:[summarize(series,cutoff-28,cutoff-1,dimensions),
      summarize(series,cutoff+1,cutoff+28,dimensions)]}
  })
}

const sensitive=/(?:^|[/_.-])(?:accounts?|auth|oauth2?|sessions?|token|api|admin|private|users?|customers?|orders?|checkouts?|payment|cart|login|sign[_-]?in|password|secret|invite|preview|callback|redirect)(?:[/_.-]|$)/i

// Never strip a query and credit its measurements to a different page.
// Suppressed URLs contribute only to the number of rows in the source table.
function displayable(raw,address){
  if(address.protocol!=='https:'||raw.length>2000||/[@?#]/u.test(raw))return false
  try{
    if(!publicAddress(address.href))return false
    const path=decodeURIComponent(raw.replace(/^https:\/\/[^/]+/iu,'')).normalize('NFKC')
    return !/[\\%?#&;=@:\p{Cc}\p{Cf}]/u.test(path)&&!sensitive.test(path)&&
      path.split('/').every(part=>!part.startsWith('.')&&
        (!/^[a-z0-9_-]{40,}$/i.test(part)||/^[a-z]{1,20}(?:-[a-z]{1,20}){3,}$/.test(part)))&&!/%2f/iu.test(raw)
  }catch{return false}
}

export function summarizeExport(texts,{onPages}={}){
  return checked(()=>{
    const {series,totals,pages}=parseExport(texts)
    const listed=[],seen=new Set(),hosts=new Set()
    for(const row of pages){
      const raw=row[0],metrics=measures(row)
      requireValid(/^https?:\/\/[^/]/iu.test(raw)&&!/[\\\s\p{Cc}\p{Cf}]/u.test(raw))
      const address=new URL(raw)
      requireValid(!seen.has(address.href))
      seen.add(address.href)
      const visible=displayable(raw,address)
      if(totals.url)requireValid(visible)
      if(!visible)continue
      hosts.add(address.hostname.replace(/^www\./,''))
      listed.push({url:address.href,...metrics,position:metrics.impressions?metrics.position:null})
    }
    // Without a property identifier, unrelated hosts cannot be joined safely.
    requireValid(hosts.size<=1)
    listed.sort((a,b)=>b.impressions-a.impressions||b.clicks-a.clicks)
    // Only an active local intake may search the remaining approved URLs.
    // The serializable summary and growth review keep their top-ten boundary.
    onPages?.(listed)
    return {kind:totals.url?'page':'site',...totals,days:series.size,listedPages:pages.length,
      ...(pages.length>=1000?{warnings:['pages_export_limit']}:{}),pages:listed.slice(0,10)}
  })
}
