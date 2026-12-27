// Server-only, read-only Search Analytics. Configuration is never supplied
// by a request. No discovery, token refresh, persistent cache or background sync.
import {checkURL} from '../site/url.mjs'

const endpoint='https://www.googleapis.com/webmasters/v3/sites/'
const allowed=new Set(['url','changedAt','days','market','device'])
const byteLimit=65536
const timeoutMs=20000
const day=86400000
const iso=ms=>new Date(ms).toISOString().slice(0,10)
const todayPT=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles'}).format(new Date())
const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value)

class SearchError extends Error {
  constructor(code){
    super(code)
    this.name='SearchError'
    this.code=code
    this.retryable=['network','timeout','rate_limited'].includes(code)
  }
}

function requireThat(value,code='invalid_response'){
  if(!value)throw new SearchError(code)
}

function publicPage(raw){
  // URL parsing discards dot segments and fragments. Reject them before
  // normalization so a caller cannot silently change the requested page.
  requireThat(typeof raw==='string'&&!/[\s?#]/u.test(raw)&&
    !/(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(raw),'invalid_input')
  try{return checkURL(raw)}catch{throw new SearchError('invalid_input')}
}

function configuration(env){
  try{
    const value=env.XINGHUO_GSC_PROPERTY,token=env.XINGHUO_GSC_TOKEN
    if(typeof value!=='string'||typeof token!=='string'||token.length>4096||
      !/^[A-Za-z0-9._~+/-]+=*$/.test(token))return null
    if(value.startsWith('sc-domain:')){
      const domain=value.slice(10)
      const parsed=publicPage('https://'+domain+'/')
      if(parsed.hostname!==domain)return null
      return {domain,property:value,token}
    }
    const prefix=publicPage(value)
    return {prefix,property:prefix.href,token}
  }catch{return null}
}

// Only syntax is checked here. Google verifies token expiry and access
// rights when the user explicitly asks to synchronize a page.
export function searchReady(env=process.env){
  return !!configuration(env)
}

function matchProperty(page,{domain,prefix}){
  if(domain)return page.hostname===domain||page.hostname.endsWith('.'+domain)
  const path=prefix.pathname.endsWith('/')?prefix.pathname:prefix.pathname+'/'
  return page.origin===prefix.origin&&(page.pathname===prefix.pathname||page.pathname.startsWith(path))
}

// Server only. Resolve the explicit property locally before any network call.
export function searchContext(url,env=process.env){
  const config=configuration(env)
  requireThat(config,'not_configured')
  const page=publicPage(url)
  requireThat(matchProperty(page,config),'property_mismatch')
  return {url:page.href,property:config.property,token:config.token}
}

// A query breakdown may be property-wide. Exact-page requests always use
// the original URL and property checks before any access token is sent.
export function queryContext(url,env){
  if(url!==undefined)return searchContext(url,env)
  const config=configuration(env)
  requireThat(config,'not_configured')
  return {property:config.property,token:config.token}
}

function filter(value,pattern){
  if(value===undefined||value==='')return 'all'
  requireThat(typeof value==='string'&&pattern.test(value),'invalid_input')
  return value.toLowerCase()==='all'?'all':value.toUpperCase()
}

// Dates are calendar labels, not elapsed hours in the machine's time zone.
function periods(changedAt,raw=28){
  requireThat(typeof changedAt==='string'&&/^\d{4}-\d\d-\d\d$/.test(changedAt)&&
    changedAt>='2000-01-01'&&changedAt<=todayPT(),'invalid_dates')
  const at=Date.parse(changedAt)
  requireThat(Number.isFinite(at)&&iso(at)===changedAt,'invalid_dates')
  const days=typeof raw==='string'&&/^\d{1,2}$/.test(raw)?Number(raw):raw
  requireThat(Number.isInteger(days)&&days>=1&&days<=90,'invalid_dates')
  return [[-days,-1],[1,days]].map(([from,to])=>({start:iso(at+from*day),end:iso(at+to*day),days}))
}

function validate(input,config){
  requireThat(object(input)&&Object.keys(input).every(key=>allowed.has(key)),'invalid_input')
  const page=publicPage(input.url)
  requireThat(matchProperty(page,config),'property_mismatch')
  const market=filter(input.market,/^[a-z]{3}$/i)
  const device=filter(input.device,/^(?:mobile|desktop|tablet|all)$/i)
  return {target:{url:page.href,market,device},periods:periods(input.changedAt,input.days)}
}

async function readRows(response,calendar){
  const {status}=response
  if(status===401)throw new SearchError('unauthorized')
  if(status===403)throw new SearchError('forbidden')
  if(status===429)throw new SearchError('rate_limited')
  if(status===408||status>=500)throw new SearchError('network')
  requireThat(status===200&&!response.redirected&&response.body)
  requireThat(/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||''))
  const declared=response.headers.get('content-length')
  if(declared)requireThat(Number(declared)<=byteLimit,'too_large')
  const chunks=[]
  let length=0
  for await(const chunk of response.body){
    length+=chunk.byteLength
    requireThat(length<=byteLimit,'too_large')
    chunks.push(chunk)
  }
  let data
  try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))}
  catch{throw new SearchError('invalid_response')}
  requireThat(object(data)&&!('error' in data))
  if(!calendar&&data.responseAggregationType!==undefined)
    requireThat(['auto','byPage'].includes(data.responseAggregationType))
  // Empty repeated fields can be omitted by Google's JSON serializer.
  if(!Object.hasOwn(data,'rows'))return []
  requireThat(Array.isArray(data.rows))
  return data.rows
}

async function query({property,token},body,{fetchImpl,signal}){
  const calendar=body.dimensions[0]==='date'
  const fields=calendar?'rows(keys)':'rows(keys,clicks,impressions,position),responseAggregationType'
  const url=new URL(endpoint+encodeURIComponent(property)+'/searchAnalytics/query')
  url.searchParams.set('fields',fields)
  signal.throwIfAborted()
  const response=await fetchImpl(url.href,{
    method:'POST',redirect:'manual',credentials:'omit',cache:'no-store',signal,
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({type:'web',dataState:'final',aggregationType:'auto',...body})
  })
  try{return await readRows(response,calendar)}
  finally{
    if(response.body&&!response.bodyUsed)response.body.cancel().catch(()=>{})
  }
}

// Only request date keys, without query/page/country/device breakdowns or
// property-wide metrics. A missing date cannot establish a zero for the page.
async function availableDates(ranges,request){
  const startDate=ranges[0].start,endDate=ranges[1].end
  const rows=await request({startDate,endDate,dimensions:['date'],rowLimit:2*ranges[0].days+1})
  const dates=new Set()
  for(const row of rows){
    requireThat(Array.isArray(row?.keys)&&row.keys.length===1)
    const date=row.keys[0]
    requireThat(typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&date>=startDate&&date<=endDate&&
      Number.isFinite(Date.parse(date))&&iso(Date.parse(date))===date&&!dates.has(date))
    dates.add(date)
  }
  return dates
}

const equals=(dimension,expression)=>({dimension,operator:'equals',expression})
async function pageMetrics({start,end},{url,market,device},request){
  const filters=[equals('page',url)]
  if(market!=='all')filters.push(equals('country',market))
  if(device!=='all')filters.push(equals('device',device))
  const rows=await request({startDate:start,endDate:end,dimensions:[],
    dimensionFilterGroups:[{groupType:'and',filters}]})
  if(!rows.length)return null
  requireThat(rows.length===1&&object(rows[0]))
  const {keys,clicks,impressions,position}=rows[0]
  requireThat(keys===undefined||Array.isArray(keys)&&!keys.length)
  requireThat(Number.isSafeInteger(clicks)&&Number.isSafeInteger(impressions)&&clicks>=0&&impressions>=clicks)
  requireThat(position==null||Number.isFinite(position)&&(position>0||!impressions&&position===0))
  return {clicks,impressions,position:impressions?position??null:null}
}

async function collect({target,periods},request){
  const dates=await availableDates(periods,request)
  const rows=[],windows=[]
  for(const {start,end,days} of periods){
    const coveredDays=[...dates].filter(date=>start<=date&&date<=end).length
    const complete=coveredDays===days
    const metrics=complete?await pageMetrics({start,end},target,request):null
    const span={start,end,coveredDays}
    if(!complete){
      const first=Date.parse(start)
      span.missingDates=Array.from({length:days},(_,i)=>iso(first+i*day)).filter(date=>!dates.has(date))
    }
    if(metrics){
      rows.push({...target,start,end,...metrics})
      windows.push({...span,state:'observed'})
    }else windows.push({...span,state:'unmeasured',reason:complete?'no_rows':'coverage'})
  }
  return {source:'gsc',rows,windows}
}

export async function fetchSearch(input,{env=process.env,fetchImpl=fetch,signal}={}){
  const config=configuration(env)
  requireThat(config,'not_configured')
  const args=validate(input,config)
  const timeout=AbortSignal.timeout(timeoutMs)
  const combined=signal?AbortSignal.any([signal,timeout]):timeout
  const request=body=>query(config,body,{fetchImpl,signal:combined})
  let cancel
  try{
    combined.throwIfAborted()
    const interrupted=new Promise((_,reject)=>{
      cancel=()=>reject(new SearchError('aborted'))
      combined.addEventListener('abort',cancel,{once:true})
    })
    const result=await Promise.race([collect(args,request),interrupted])
    combined.throwIfAborted()
    return result
  }catch(error){
    if(signal?.aborted)throw new SearchError('aborted')
    if(timeout.aborted)throw new SearchError('timeout')
    if(error instanceof SearchError)throw error
    throw new SearchError('network')
  }finally{
    if(cancel)combined.removeEventListener('abort',cancel)
  }
}
