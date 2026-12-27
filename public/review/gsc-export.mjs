// Resolve the three single-page Search Console CSVs by schema, never by
// filename. Validate the entire export before selecting the two time windows.
import {parseCSV} from '../lab.mjs'
import {checkQuotes} from '../imports/table.mjs'
import {clean,day,invalid,requireValid,target} from './input.mjs'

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
function checkRange(value,min,max){
  requireValid(value)
  if(relativeRange.test(value))return
  const isoDate=(y,m,d)=>[y,String(m).padStart(2,'0'),d.padStart(2,'0')].join('-')
  const normalized=value.replace(/([a-z]{3,9})\.?\s+(\d{1,2}),\s*(\d{4})/giu,(_,name,d,y)=>{
    const token=name.toLowerCase()
    const m=months.findIndex(month=>month===token||month.slice(0,3)===token||token==='sept'&&month==='september')
    requireValid(m>=0)
    return isoDate(y,m+1,d)
  }).replace(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/gu,(_,y,m,d)=>isoDate(y,m,d))
  const dates=/^(\d{4}-\d{2}-\d{2})\s*(?:-|–|—|至|到|~|～|to)\s*(\d{4}-\d{2}-\d{2})$/iu.exec(normalized)
  requireValid(dates)
  covered(day(dates[1])===min&&day(dates[2])===max)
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

function scope(rows,url,min,max){
  const selected=new Map()
  for(const [name,input] of rows){
    const key=filters.get(name)
    requireValid(key&&!selected.has(key))
    selected.set(key,clean(input,key==='page'?2000:60))
  }
  requireValid(web.test(selected.get('search')))
  checkRange(selected.get('date'),min,max)
  requireValid(target(selected.get('page'))===url)
  const market=selected.get('market')??'all'
  const screen=selected.get('device')??'all'
  requireValid(/^[\p{L}][\p{L}\p{M} .’'()-]{0,59}$/u.test(market)&&device.test(screen))
  return {url,market,device:screen}
}

function measures([,c,i,ctr,p]){
  const clicks=Number(c),impressions=Number(i)
  requireValid([c,i].every(x=>/^\d+$/u.test(x)&&Number.isSafeInteger(Number(x)))&&clicks<=impressions)
  const decimal=/^\d+(?:\.\d+)?$/u
  const empty=x=>['','-','—','--'].includes(x)
  const pct=ctr.replace(/%$/u,'')
  requireValid((decimal.test(pct)&&Number(pct)<=100)||(!impressions&&empty(ctr)))
  const position=!impressions&&empty(p)?0:Number(p)
  requireValid((decimal.test(p)||!impressions&&empty(p))&&Number.isFinite(position)&&
    (impressions?position>0:position===0))
  return {clicks,impressions,position}
}

const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
function summarize(series,first,dimensions){
  let clicks=0,impressions=0,weighted=0
  for(let n=first;n<first+28;n++){
    const record=series.get(n)
    covered(record)
    clicks+=record.clicks
    impressions+=record.impressions
    weighted+=record.impressions*record.position
  }
  // The chart contains rounded daily positions. Weight by impressions, so a
  // day with no impressions contributes neither a rank nor a denominator.
  requireValid(Number.isFinite(weighted))
  return {start:iso(first),end:iso(first+27),...dimensions,clicks,impressions,
    position:impressions?weighted/impressions:null}
}

export function fromExport(texts,options){
  try{
    requireValid(Array.isArray(texts)&&texts.length===3)
    const url=target(options.url),cutoff=day(options.changedAt)
    const tables=new Map()
    for(const text of texts){
      const {kind,rows}=table(text)
      requireValid(!tables.has(kind))
      tables.set(kind,rows)
    }
    const pages=tables.get('pages')
    requireValid(pages.length===1&&target(pages[0][0])===url)
    const totals=measures(pages[0])
    const series=new Map()
    let clicks=0,impressions=0,min=Infinity,max=-Infinity
    for(const row of tables.get('dates')){
      const n=day(row[0]),record=measures(row)
      covered(!series.has(n))
      series.set(n,record)
      min=Math.min(min,n)
      max=Math.max(max,n)
      clicks+=record.clicks
      impressions+=record.impressions
    }
    const dimensions=scope(tables.get('filters'),url,min,max)
    covered(series.size===max-min+1&&series.has(cutoff))
    covered(clicks===totals.clicks&&impressions===totals.impressions)
    return {kind:'search',rows:[summarize(series,cutoff-28,dimensions),summarize(series,cutoff+1,dimensions)]}
  }catch(error){
    throw Error(error?.message===incomplete?incomplete:invalid)
  }
}
