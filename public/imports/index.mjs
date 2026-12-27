// Shared import boundary. Never mutate the current workflow. The caller may
// apply the returned patch only after the user has reviewed the scope.
import {queryRows} from '../lab.mjs'
import {evaluateJourney} from '../journey.mjs'
import {validateProductFacts} from '../product-facts.mjs'
import {readTable,check,checkCell,boolean,messages} from './table.mjs'
import {dimensions} from './mapping.mjs'

export {detectTable,byteLimit} from './table.mjs'
export {templates,samples} from './mapping.mjs'

const workflows={
  search:['gsc','journey','productFacts'],seo:['gsc','journey','productFacts'],
  queries:['gsc'],geo:['productFacts']
}
const date=value=>/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&
  new Date(value).toISOString().slice(0,10)===value
const empty=/^(?:[-–—]+|n\/a|unknown|null|\(not set\)|未知|未测)$/iu
function address(value,base){
  check(typeof value==='string'&&value.length<=2000,'page')
  checkCell(value)
  check(!/[\s\\#|]|(?:^|\/)(?:\.|%2e){1,2}(?:\/|[?#]|$)/iu.test(value)&&
    (/^https?:\/\/[^/]/i.test(value)||base&&/^\/(?!\/)/.test(value)),'page')
  let link
  try{link=new URL(value,base)}catch{throw Error(messages.page)}
  check(!link.username&&!link.password,'page')
  return link.href
}
function scopeFields(options,kind){
  const axis=kind==='gsc'?'market':'channel'
  const {scope}=options
  const values={}
  if(scope){
    check(typeof scope==='string','scope')
    const parts=scope.split('|').map(s=>s.trim())
    const [period,filter,device,path]=parts
    const [start,end,...rest]=period.split('..')
    check(parts.length===4&&parts.every(Boolean)&&!rest.length&&start&&end,'scope')
    Object.assign(values,{start,end,[axis]:filter,device,path})
  }
  for(const k of ['start','end',axis,'device']){
    const v=options[k]
    if(v==null||v==='')continue
    check(typeof v==='string'&&(!values[k]||values[k]===v.trim()),'scope')
    values[k]=v.trim()
  }
  return {values,axis}
}
function scoped(table,options,workflow){
  const {kind,hasPage,records}=table
  const {values,axis}=scopeFields(options,kind)
  const single=workflow!=='queries'||hasPage||options.pageFiltered===true
  const url=single?address(options.url):null
  if(kind==='gsc'&&single&&!hasPage)check(options.pageFiltered===true,'filtered')
  if(values.path){
    if(single)check(address(values.path,url)===url,'page')
    else check(/^(?:all|site|whole site|全站)$/iu.test(values.path),'page')
  }
  const selected=hasPage?records.filter(row=>address(row.path,url)===url):records
  check(selected.length,'page')
  for(const k of ['start','end',axis,'device']){
    const cells=new Set(selected.map(row=>row[k]).filter(Boolean))
    check(cells.size<=1&&(!cells.size||selected.every(row=>row[k])),'scope')
    const [current]=cells
    check(!current||!values[k]||current===values[k],'scope')
    if(current)values[k]=current
  }
  if(!single&&!Object.keys(values).length)return {selected,scope:''}
  const {start,end,device}=values
  check(date(start)&&date(end)&&start<=end,'scope')
  for(const v of [values[axis],device]){
    check(v&&v.length<=120&&!v.includes('|')&&!empty.test(v),'scope')
    checkCell(v)
  }
  const path=single?new URL(url).pathname+new URL(url).search:'all'
  const scope=[start+'..'+end,values[axis],device,path].join(' | ')
  check(scope.length<=(kind==='gsc'?450:2400),'scope')
  return {selected,scope}
}

const total=(rows,key)=>{
  const value=rows.reduce((sum,row)=>sum+row[key],0)
  check(Number.isSafeInteger(value),'queries')
  return value
}
function search(table,selected,scope){
  const cols=['query','clicks','impressions','position'].filter(key=>table.columns.includes(key))
  // Keep localized numeric headers. The canonical CSV format lets queryRows
  // retain the export's original grouping and decimal conventions.
  const cells=values=>values.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')
  const gsc=[cells(cols.map(k=>table.headers[table.columns.indexOf(k)])),
    ...selected.map(row=>cells(cols.map(k=>row[k])))].join('\n')
  check(gsc.length<=1_000_000,'size')
  let rows
  const warnings=[]
  try{rows=queryRows(gsc,warnings)}catch{throw Error(messages.queries)}
  check(!warnings.length&&rows.length===selected.length,'queries')
  // Reject repeated source keys. When formatting alone makes two original
  // keys coincide, keep both rows. The workflow blocks them as ambiguous.
  check(new Set(selected.map(v=>v.originalQuery??v.query)).size===rows.length,'queries')
  const collisions=rows.length-new Set(rows.map(v=>v.query)).size
  for(const r of rows){
    check(r.query&&r.query.length<=450&&r.clicks!==null&&r.impressions!==null&&r.clicks<=r.impressions,'queries')
  }
  return {patch:{gsc,scope},summary:{scope,...(table.normalized?{normalized:table.normalized}:{}),...(collisions?{collisions}:{}),clicks:total(rows,'clicks'),impressions:total(rows,'impressions')}}
}

function sessionCount(value){
  const raw=value.normalize('NFKC')
  check(/^\d+$|^[1-9]\d{0,2}([, ])\d{3}(?:\1\d{3})*$/.test(raw),'rows')
  const count=Number(raw.replaceAll(/[, ]/g,''))
  check(Number.isSafeInteger(count),'rows')
  return count
}
const stages=['viewedProductSessions','viewedCollectionSessions','anyCommerceSessions',
  'addToCartSessions','checkoutSessions','completedSessions','bounces']
function journey(selected,scope,options){
  check(selected.length===1,'one')
  const [row]=selected
  const result={scope,sessions:sessionCount(row.sessions)}
  const type=row.landingType?.toLowerCase()
  const inferred=/^(?:product|商品页|商品)$/.test(type)?'product':
    /^(?:guide|article|blog article|文章|指南页)$/.test(type)?'guide':null
  check(!inferred||!options.landingType||options.landingType===inferred,'scope')
  result.landingType=options.landingType||inferred||'other'
  for(const key of stages){
    const value=row[key]
    if(value&&!empty.test(value))result[key]=sessionCount(value)
  }
  const {counts,missing}=evaluateJourney(result,options.url)
  return {patch:{journey:result},summary:{scope,sessions:result.sessions,counts,missing}}
}

const list=cell=>cell?cell.split(/[|｜]/u).map(v=>v.trim()):[]
function catalog(rows,options){
  check(rows.length<=20,'product')
  const items=rows.map(row=>{
    const item={name:row.name,source:row.source,options:list(row.options),
      optionsComplete:boolean(row.optionsComplete??''),aliases:list(row.aliases),measurements:[]}
    check(!item.optionsComplete||item.options.length>0,'product')
    check(!row.unit||['mm','cm','m','in'].includes(row.unit),'product')
    for(const [key,raw] of Object.entries(row)){
      const [dimension,suffix]=key.split('_')
      if(!Object.hasOwn(dimensions,dimension)||!raw)continue
      const unit=suffix||row.unit
      check((!suffix||!row.unit||row.unit===suffix)&&unit&&/^\d+(?:[.,]\d+)?$/.test(raw),'product')
      item.measurements.push({dimension,unit,value:Number(raw.replace(',','.'))})
    }
    return item
  })
  const facts={items,optionTerms:[...new Set(rows.flatMap(r=>list(r.optionTerms)))]}
  if(options.target)checkCell(options.target)
  if(options.target||items.length===1)facts.target=options.target||items[0].name
  let productFacts
  try{productFacts=validateProductFacts(facts)}catch{throw Error(messages.product)}
  return {patch:{productFacts},summary:{models:items.length,target:productFacts.target??null,
    complete:items.filter(item=>item.optionsComplete).length,
    measurements:items.reduce((n,item)=>n+item.measurements.length,0)}}
}

export function importTable(text,options={}){
  const table=readTable(text)
  const {kind,rows,sample}=table
  const workflow=options.workflow??'search'
  check(Object.hasOwn(workflows,workflow)&&workflows[workflow].includes(kind),'workflow')
  let mapped,matched=rows
  if(kind==='productFacts')mapped=catalog(table.records,options)
  else{
    const {selected,scope}=scoped(table,options,workflow)
    mapped=kind==='gsc'?search(table,selected,scope):journey(selected,scope,options)
    matched=selected.length
  }
  if(sample)mapped.patch.sample=true
  return {kind,rows,matched,...mapped}
}
