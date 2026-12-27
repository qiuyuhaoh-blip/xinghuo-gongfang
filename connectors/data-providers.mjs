// Server-only. Endpoints, projections, credentials and request bodies are
// selected here. CSVs and browser input cannot supply a URL to fetch.
import {createHmac,randomBytes} from 'node:crypto'
import {checkURL} from '../site/url.mjs'
import {publicAddress} from '../public/desk/history.mjs'
import {queryContext} from './search-console.mjs'
import {gaChannels,queryAllowed,sourceRange,sourceReport} from '../public/review/gsc-sources.mjs'

const day=86400000
const date=n=>new Date(n).toISOString().slice(0,10)
const object=x=>!!x&&Object.getPrototypeOf(x)===Object.prototype
class DataError extends Error{
  constructor(code){super(code);this.code=code}
}
function requireThat(ok,code='invalid_response'){if(!ok)throw new DataError(code)}
function credential(value){
  requireThat(typeof value==='string'&&/^[a-zA-Z0-9._~+/-]{1,4096}={0,2}$/.test(value),'not_configured')
  return value
}
const bearer=token=>({Authorization:'Bearer '+credential(token)})
const json='application/json'
function transport(fetchImpl,signal){
  let remaining=16_000_000
  return async(url,headers,body)=>{
    signal.throwIfAborted()
    const init={redirect:'manual',credentials:'omit',cache:'no-store',signal,method:body?'POST':'GET',
      headers:{Accept:json,...headers}}
    if(body){
      init.headers['Content-Type']=json
      init.body=JSON.stringify(body)
    }
    let response
    try{response=await fetchImpl(url,init)}catch{throw new DataError('network')}
    try{
      const {status}=response
      if(status===401||status===403)throw new DataError(status===401?'unauthorized':'forbidden')
      if(status===429)throw new DataError('rate_limited')
      if(status>=500||status===408)throw new DataError('network')
      requireThat(status===200&&!response.redirected&&response.body&&
        /^application\/(?:json|graphql-response\+json)(?:\s*;|$)/i.test(response.headers.get('content-type')||''))
      const limit=Math.min(remaining,2_000_000)
      const declared=response.headers.get('content-length')
      if(declared)requireThat(Number(declared)<=limit,'too_large')
      const chunks=[]
      let size=0
      for await(const chunk of response.body){
        signal.throwIfAborted()
        size+=chunk.byteLength
        requireThat(size<=limit,'too_large')
        chunks.push(chunk)
      }
      remaining-=size
      const result=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))
      requireThat(object(result)&&!('error' in result)&&!('errors' in result))
      return result
    }finally{
      if(response.body&&!response.bodyUsed)response.body.cancel().catch(()=>{})
    }
  }
}

// A short account number or public hostname must not be recoverable from a
// report by hashing a list of candidates. No disk key or credentials required.
const processKey=randomBytes(32)
function scopeId(env,source,account){
  const key=env.XINGHUO_SCOPE_KEY??processKey
  requireThat(key===processKey||typeof key==='string'&&key.length>=32&&key.length<=512,'not_configured')
  return createHmac('sha256',key).update(JSON.stringify([source,account])).digest('hex')
}
function gaFilter(url,channel){
  const expressions=[]
  const eq=(fieldName,value)=>expressions.push({filter:{fieldName,stringFilter:{matchType:'EXACT',value,caseSensitive:true}}})
  if(url!==undefined){
    try{
      requireThat(publicAddress(url)&&url.startsWith('https://'))
      const page=new URL(url)
      eq('hostName',page.hostname)
      eq('landingPage',page.pathname)
    }catch{throw new DataError('invalid_input')}
  }
  if(channel!==undefined){
    requireThat(gaChannels.includes(channel),'invalid_input')
    eq('sessionDefaultChannelGroup',channel)
  }
  if(!expressions.length)return {}
  return {dimensionFilter:expressions.length===1?expressions[0]:{andGroup:{expressions}}}
}
async function ga4({start,end,url,channel},env,request){
  const property=env.XINGHUO_GA4_PROPERTY
  requireThat(typeof property==='string'&&/^[1-9]\d{0,19}$/.test(property),'not_configured')
  const scope=scopeId(env,'ga4',property)
  const metrics=['sessions','ecommercePurchases','purchaseRevenue']
  const data=await request('https://analyticsdata.googleapis.com/v1beta/properties/'+property+':runReport',
    bearer(env.XINGHUO_GA4_TOKEN),{
      dateRanges:[{startDate:start,endDate:end}],dimensions:[{name:'date'}],metrics:metrics.map(name=>({name})),
      ...gaFilter(url,channel),keepEmptyRows:true,limit:'366',orderBys:[{dimension:{dimensionName:'date'}}]
    })
  const list=data.rows??[],meta=data.metadata
  const count=data.rowCount??0
  requireThat(Array.isArray(list)&&Number.isSafeInteger(count)&&count>=list.length&&count<=366&&list.length<=366&&
    data.dimensionHeaders?.length===1&&data.dimensionHeaders[0].name==='date'&&
    data.metricHeaders?.length===3&&metrics.every((name,i)=>data.metricHeaders[i].name===name)&&object(meta))
  const rows=list.map(row=>{
    requireThat(row.dimensionValues?.length===1&&row.metricValues?.length===3)
    const label=row.dimensionValues[0].value
    requireThat(typeof label==='string'&&/^\d{8}$/.test(label))
    const [sessions,purchases,amount]=row.metricValues.map(item=>item.value)
    requireThat(typeof amount==='string'&&/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(amount))
    const revenue=Math.round(Number(amount)*1e6)/1e6
    return {date:label.slice(0,4)+'-'+label.slice(4,6)+'-'+label.slice(6),
      sessions,purchases,revenue,currency:meta.currencyCode}
  })
  const warnings=meta.subjectToThresholding||meta.samplingMetadatas?.length||meta.dataLossFromOtherRow?['sampled']:[]
  if(count>list.length||meta.dataLossFromOtherRow)warnings.push('truncated')
  return sourceReport('ga4',rows,{start,end,warnings,scopeId:scope,timeZone:meta.timeZone,url,channel})
}

// The query is fixed and requests neither buyer fields nor order identifiers.
// Cursors are used transiently to validate pagination, never returned.
const ordersQuery=`query LocalPaidOrders($after: String, $filter: String!) {
  shop { currencyCode }
  orders(first: 100, after: $after, query: $filter, sortKey: CREATED_AT) {
    pageInfo { hasNextPage endCursor }
    edges { cursor node { createdAt test cancelledAt displayFinancialStatus
      netPaymentSet { shopMoney { amount currencyCode } } } }
  }
}`
const financialStates=new Set(['AUTHORIZED','EXPIRED','PAID','PARTIALLY_PAID','PARTIALLY_REFUNDED','PENDING','REFUNDED','VOIDED'])
function instant(value){
  requireThat(typeof value==='string'&&
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.test(value))
  const label=value.slice(0,10)
  requireThat(date(Date.parse(label))===label&&Number.isFinite(Date.parse(value)))
  return Date.parse(value)
}
async function shopify({start,end},env,request,now){
  const host=env.XINGHUO_SHOPIFY_SHOP
  requireThat(typeof host==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/.test(host),'not_configured')
  const scope=scopeId(env,'shopify',host)
  const headers={'X-Shopify-Access-Token':credential(env.XINGHUO_SHOPIFY_TOKEN)}
  const first=Date.parse(start),exclusive=Date.parse(end)+day
  // A standard read_orders grant covers only the rolling last 60 days.
  requireThat(first>=now-60*day&&exclusive<=now,'shopify_dates')
  const filter="created_at:>='"+start+"T00:00:00Z' AND created_at:<'"+date(exclusive)+"T00:00:00Z'"
  const daily=new Map(),seen=new Set()
  for(let at=first;at<exclusive;at+=day)daily.set(date(at),{orders:0,micros:0})
  let after=null,currency,pages=0
  do{
    requireThat(++pages<=100,'too_large')
    const result=await request('https://'+host+'/admin/api/2026-10/graphql.json',headers,
      {query:ordersQuery,variables:{after,filter}})
    const {orders,shop}=result.data
    requireThat(!result.extensions?.search?.some(item=>item.warnings?.length))
    currency??=shop.currencyCode
    requireThat(shop.currencyCode===currency&&Array.isArray(orders.edges)&&orders.edges.length<=100&&
      typeof orders.pageInfo?.hasNextPage==='boolean')
    for(const {cursor,node} of orders.edges){
      requireThat(typeof cursor==='string'&&cursor.length>0&&cursor.length<=2048&&!seen.has(cursor))
      seen.add(cursor)
      const at=instant(node.createdAt)
      requireThat(first<=at&&at<exclusive&&typeof node.test==='boolean'&&financialStates.has(node.displayFinancialStatus))
      if(node.cancelledAt!==null)requireThat(instant(node.cancelledAt)>=at)
      if(node.test||node.cancelledAt!==null||!['PAID','PARTIALLY_REFUNDED'].includes(node.displayFinancialStatus))continue
      const {amount,currencyCode}=node.netPaymentSet.shopMoney
      requireThat(currencyCode===currency&&typeof amount==='string'&&/^\d+(?:\.\d{1,6})?$/.test(amount))
      const bucket=daily.get(date(at))
      bucket.orders++
      bucket.micros+=Math.round(Number(amount)*1e6)
      requireThat(Number.isSafeInteger(bucket.micros))
    }
    if(!orders.pageInfo.hasNextPage)break
    after=orders.pageInfo.endCursor
    requireThat(orders.edges.length>0&&after===orders.edges.at(-1).cursor)
    requireThat(seen.size<10000,'too_large')
  }while(after)
  const rows=[...daily].map(([date,{orders,micros}])=>({date,orders,revenue:micros/1e6,currency}))
  return sourceReport('shopify',rows,{start,end,scopeId:scope,timeZone:'UTC'})
}

function bingDay(raw){
  requireThat(typeof raw==='string')
  // WCF timestamps already encode a UTC instant. Restore the supplied wall
  // clock offset once to avoid moving an observation to the preceding day.
  const match=/^\/Date\((\d{1,14})(?:([+-])(\d\d)(\d\d))?\)\/$/.exec(raw)
  if(!match){
    requireThat(/^\d{4}-\d\d-\d\d(?:T00:00:00(?:\.0+)?(?:Z|[+-]\d\d:\d\d)?)?$/.test(raw))
    const label=raw.slice(0,10)
    requireThat(date(Date.parse(label))===label)
    return label
  }
  const [,ms,sign,h='0',m='0']=match
  requireThat(+h<=14&&+m<60)
  return date(Number(ms)+(sign==='-'?-1:1)*(+h*60+ +m)*60000)
}
async function bing({start,end},env,request){
  let site
  try{
    const raw=env.XINGHUO_BING_SITE
    requireThat(typeof raw==='string'&&!/[?#]/u.test(raw))
    site=checkURL(raw)
    requireThat(publicAddress(site.href))
  }catch{throw new DataError('not_configured')}
  const scope=scopeId(env,'bing',site.href)
  const endpoint=new URL('https://ssl.bing.com/webmaster/api.svc/json/GetRankAndTrafficStats')
  endpoint.searchParams.set('siteUrl',site.href)
  endpoint.searchParams.set('apikey',credential(env.XINGHUO_BING_KEY))
  const data=await request(endpoint.href,{})
  requireThat(Array.isArray(data.d)&&data.d.length<=10000)
  const rows=data.d.map(item=>({date:bingDay(item.Date),clicks:item.Clicks,impressions:item.Impressions}))
    .filter(row=>row.date>=start&&row.date<=end)
  return sourceReport('bing',rows,{start,end,scopeId:scope})
}

async function gsc({start,end,url},env,request){
  const context=queryContext(url,env)
  if(context.url){
    let allowed=false
    try{allowed=publicAddress(context.url)}catch{}
    requireThat(allowed,'invalid_input')
  }
  const scope=scopeId(env,'gsc',context.property)
  const endpoint='https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(context.property)+
    '/searchAnalytics/query?fields=rows(keys,clicks,impressions,position),responseAggregationType'
  const base={startDate:start,endDate:end,type:'web',dataState:'final',dimensions:['query'],aggregationType:'auto'}
  if(context.url)base.dimensionFilterGroups=[{groupType:'and',filters:[
    {dimension:'page',operator:'equals',expression:context.url}]}]
  const rows=[],warnings=new Set(),seen=new Set()
  const rowLimit=1000
  for(let startRow=0;startRow<25000;startRow+=rowLimit){
    const data=await request(endpoint,bearer(context.token),{...base,rowLimit,startRow})
    const list=data.rows===undefined?[]:data.rows
    requireThat(Array.isArray(list)&&list.length<=rowLimit&&
      (data.responseAggregationType===undefined||['auto',context.url?'byPage':'byProperty'].includes(data.responseAggregationType)))
    for(const item of list){
      requireThat(Array.isArray(item.keys)&&item.keys.length===1&&typeof item.keys[0]==='string')
      const query=item.keys[0].trim()
      requireThat(!seen.has(query))
      seen.add(query)
      if(!queryAllowed(query)||query.includes(context.token)){warnings.add('filtered');continue}
      rows.push({query,clicks:item.clicks,impressions:item.impressions,position:item.position??null})
    }
    if(list.length<rowLimit)break
    if(startRow+rowLimit===25000)warnings.add('query_limit')
  }
  // Query rows do not establish coverage. Request only the date keys with
  // the very same page filter. Missing days remain unknown, never inferred zero.
  const dates=await request(endpoint.replace('keys,clicks,impressions,position','keys'),bearer(context.token),
    {...base,dimensions:['date'],rowLimit:366})
  const list=dates.rows??[]
  requireThat(Array.isArray(list)&&list.length<=366&&
    (dates.responseAggregationType===undefined||['auto',context.url?'byPage':'byProperty'].includes(dates.responseAggregationType)))
  const calendar=list.map(row=>{
    requireThat(Array.isArray(row.keys)&&row.keys.length===1)
    return row.keys[0]
  })
  return sourceReport('gsc',rows,{start,end,url:context.url,warnings:[...warnings],calendar,
    scopeId:scope,timeZone:'America/Los_Angeles'})
}

const services={ga4,shopify,bing,gsc}
export async function fetchSource(source,input,{env=process.env,fetchImpl=fetch,signal,now=Date.now()}={}){
  requireThat(typeof source==='string'&&Object.hasOwn(services,source)&&object(input)&&
    Object.keys(input).every(k=>k==='start'||k==='end'||k==='url'&&['ga4','gsc'].includes(source)||
      k==='channel'&&source==='ga4'),'invalid_input')
  try{sourceRange(input.start,input.end)}catch{throw new DataError('invalid_dates')}
  requireThat(input.end<=date(now),'invalid_dates')
  const deadline=AbortSignal.timeout(30000)
  const abort=signal?AbortSignal.any([signal,deadline]):deadline
  try{
    const report=await services[source](input,env,transport(fetchImpl,abort),now)
    // A report can contain today's partial row even when every date is present.
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:report.timeZone||'UTC'}).format(now)
    requireThat(input.end<today,'invalid_dates')
    requireThat(Buffer.byteLength(JSON.stringify(report))<=8_000_000,'too_large')
    return report
  }catch(error){
    if(signal?.aborted)throw new DataError('aborted')
    if(deadline.aborted)throw new DataError('timeout')
    if(error instanceof DataError)throw error
    if(error?.name==='SearchError'&&['not_configured','property_mismatch','invalid_input'].includes(error.code))
      throw new DataError(error.code)
    throw new DataError('invalid_response')
  }
}
