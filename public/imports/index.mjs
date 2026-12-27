// Shared import boundary. Never mutate the current workflow. The caller may
// apply the returned patch only after the user has reviewed the scope.
import {queryRows,parseCSV} from '../lab.mjs'
import {matchesPage,queryPeriod} from '../evidence-scope.mjs'
import {evaluateJourney} from '../journey.mjs'
import {validateProductFacts} from '../product-facts.mjs'
import {readTable,check,checkCell,boolean,messages} from './table.mjs'
import {dimensions,matchColumns} from './mapping.mjs'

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
const siteOnly=value=>/^(?:all|site|whole site|全站)$/iu.test(value)
const metadata=['start','end','market','device','path']
const coverageColumns=['exportQueries','exportOmitted','exportPages']

// Transport only counts alongside the scope. Re-check all copies so a partial
// edit, an appended export or a filtered table cannot silently reset coverage.
function coverageOf({columns,records}){
  if(!coverageColumns.some(k=>columns.includes(k)))return null
  const [sourceRows,omitted,listedPages]=coverageColumns.map(k=>{
    const value=records[0][k]
    check(typeof value==='string'&&/^(?:0|[1-9]\d{0,4})$/.test(value)&&
      Number(value)<=25000&&records.every(row=>row[k]===value),'queries')
    return Number(value)
  })
  check(listedPages>0&&sourceRows===records.length+omitted,'queries')
  return {sourceRows,omitted,listedPages}
}

// The free-text input also accepts native exports with up to eight preamble
// lines. When a table carries scope or sample columns, use the same strict
// parser as file import. A manually typed scope cannot override these columns.
function structuredTable(text){
  if(!text)return null
  const body=text.replace(/^\uFEFF/u,'').replace(/\r\n?/g,'\n')
  const lines=body.split('\n',9)
  for(const [index,line] of lines.entries()){
    if(line.length>8000)continue
    for(const delimiter of [',','\t',';']){
      if(!line.includes(delimiter))continue
      let headers
      try{headers=parseCSV(line,delimiter)[0]}catch{continue}
      const match=headers&&matchColumns(headers)
      if(match?.kind!=='gsc')continue
      if(!match.columns.some(k=>k==='sample'||metadata.includes(k)||coverageColumns.includes(k)))return null
      return readTable(body.slice(lines.slice(0,index).join('\n').length+(index?1:0)))
    }
  }
  return null
}

export function pastedQueries(text,scope,url){
  const table=structuredTable(text)
  if(!table)return null
  const {sample,columns,records}=table
  const queryCoverage=coverageOf(table)
  const result=scope=>({sample,scope,...(queryCoverage?{queryCoverage}:{})})
  const supplied=queryPeriod(scope)?scopeFields({scope},'gsc').values:{}
  const values={...supplied}
  for(const key of metadata){
    if(!columns.includes(key))continue
    const cells=new Set(records.map(row=>row[key]))
    check(cells.size===1,key==='path'?'page':'scope')
    const [cell]=cells
    if(key==='path'&&siteOnly(cell)){
      values.path='all'
      continue
    }
    if(key==='path'&&!cell)return result('')
    if(!cell)continue
    if(supplied[key]&&cell!==supplied[key]){
      if(key!=='path'||!matchesPage(scope,url)||!matchesPage(scope.replace(/[^|]+$/u,()=>cell),url))
        return result('')
    }
    values[key]=cell
  }
  const {start,end,market,device,path}=values
  const effective=metadata.every(key=>values[key])?[start+'..'+end,market,device,path].join(' | '):''
  check(effective.length<=450,'scope')
  return result(effective)
}

function scoped(table,options,workflow){
  const {kind,hasPage,records}=table
  const {values,axis}=scopeFields(options,kind)
  // A known property total cannot be relabelled by checking “page filtered”.
  const site=kind==='gsc'&&hasPage&&records.some(row=>siteOnly(row.path))
  if(site)check(workflow==='queries'&&options.pageFiltered!==true&&records.every(row=>siteOnly(row.path)),'page')
  const single=workflow!=='queries'||hasPage&&!site||options.pageFiltered===true
  const url=single?address(options.url):null
  if(kind==='gsc'&&single&&!hasPage)check(options.pageFiltered===true,'filtered')
  if(values.path){
    if(single)check(address(values.path,url)===url,'page')
    else check(siteOnly(values.path),'page')
  }
  const selected=hasPage&&!site?records.filter(row=>address(row.path,url)===url):records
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
  // Preserve an explicit origin from a page report even after the user
  // edits the target URL. A relative path remains relative by design.
  const absolute=kind==='gsc'&&(selected.some(row=>row.path?.includes('://'))||values.path?.includes('://'))
  const path=!single?'all':absolute?url:new URL(url).pathname+new URL(url).search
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
  // Retain explicit provenance in the editable table as well as the scope
  // field. Editing one control must not reassign a site export to a page.
  const queryCoverage=coverageOf(table)
  if(queryCoverage)check(selected.length===table.records.length,'page')
  const cols=['query','clicks','impressions','position',...metadata,...coverageColumns,'sample'].filter(key=>table.columns.includes(key))
  const validated=scopeFields({scope},'gsc').values
  // Keep localized numeric headers. The canonical CSV format lets queryRows
  // retain the export's original grouping and decimal conventions.
  const cells=values=>values.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')
  const gsc=[cells(cols.map(k=>table.headers[table.columns.indexOf(k)])),
    ...selected.map(row=>cells(cols.map(k=>validated[k]??row[k])))].join('\n')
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
  return {patch:{gsc,scope},summary:{scope,...(queryCoverage?{queryCoverage}:{}),...(table.normalized?{normalized:table.normalized}:{}),...(collisions?{collisions}:{}),clicks:total(rows,'clicks'),impressions:total(rows,'impressions')}}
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
