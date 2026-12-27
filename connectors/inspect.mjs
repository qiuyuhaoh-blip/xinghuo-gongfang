// One read-only request for a single index snapshot. No submission or live crawl.
import {searchContext} from './search-console.mjs'
import {projectInspection} from '../public/review/inspection.mjs'
import {uniqueKeys} from '../public/workflow-input.mjs'

const endpoint=new URL('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect')
endpoint.searchParams.set('fields','inspectionResult(indexStatusResult(verdict,lastCrawlTime,robotsTxtState,indexingState,pageFetchState,googleCanonical))')
const byteLimit=65536
class InspectionError extends Error{
  constructor(code='invalid_response'){
    super(code)
    this.name='InspectionError'
    this.code=code
    this.retryable=['rate_limited','network','timeout'].includes(code)
  }
}
function check(ok,code){if(!ok)throw new InspectionError(code)}

async function read(response,url){
  const {status,body,headers}=response
  if(status===401)throw new InspectionError('unauthorized')
  if(status===403)throw new InspectionError('forbidden')
  if(status===429)throw new InspectionError('rate_limited')
  if(status===408||status>=500)throw new InspectionError('network')
  check(!response.redirected&&status===200&&body&&/^application\/json(?:\s*;|$)/i.test(headers.get('content-type')||''))
  check(Number(headers.get('content-length'))<=byteLimit,'too_large')
  const chunks=[]
  let size=0
  for await(const chunk of body){
    size+=chunk.byteLength
    check(size<=byteLimit,'too_large')
    chunks.push(chunk)
  }
  try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))
    uniqueKeys(text)
    const data=JSON.parse(text)
    check(!('error' in data)&&Object.getPrototypeOf(data.inspectionResult)===Object.prototype)
    const {indexStatusResult={}}=data.inspectionResult
    return projectInspection(url,indexStatusResult)
  }catch{throw new InspectionError()}
}

async function request({url,property,token},fetchImpl,signal){
  const response=await fetchImpl(endpoint.href,{
    method:'POST',redirect:'manual',credentials:'omit',cache:'no-store',signal,
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({inspectionUrl:url,siteUrl:property})
  })
  try{return await read(response,url)}
  finally{if(response.body&&!response.bodyUsed)response.body.cancel().catch(()=>{})}
}

export async function inspectPage(input,{env=process.env,fetchImpl=fetch,signal}={}){
  check(input&&Object.getPrototypeOf(input)===Object.prototype&&Object.keys(input).length===1&&
    Object.hasOwn(input,'url'),'invalid_input')
  const config=searchContext(input.url,env)
  check(config.property.startsWith('sc-domain:')||config.property.endsWith('/'),'not_configured')
  const timeout=AbortSignal.timeout(15000)
  const combined=signal?AbortSignal.any([timeout,signal]):timeout
  let cancel
  try{
    combined.throwIfAborted()
    const interrupted=new Promise((_,reject)=>{
      cancel=()=>reject(new InspectionError('aborted'))
      combined.addEventListener('abort',cancel,{once:true})
    })
    const result=await Promise.race([request(config,fetchImpl,combined),interrupted])
    combined.throwIfAborted()
    return result
  }catch(error){
    if(signal?.aborted)throw new InspectionError('aborted')
    if(timeout.aborted)throw new InspectionError('timeout')
    if(error instanceof InspectionError)throw error
    throw new InspectionError('network')
  }finally{
    if(cancel)combined.removeEventListener('abort',cancel)
  }
}
