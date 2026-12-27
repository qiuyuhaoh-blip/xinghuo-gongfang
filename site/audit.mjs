// A single explicitly requested public site, one link level, no credentials.
// This module has no dependencies on the UI, model, persistence or CLI.
import {lookup} from 'node:dns/promises'
import {setTimeout as pause} from 'node:timers/promises'
import {AuditError,checkURL,chooseAddress} from './url.mjs'
import {discover} from './discovery.mjs'
import {parseRobots} from './robots.mjs'
import {checkType,requestPage} from './transport.mjs'

export {AuditError}
export const siteLimits=Object.freeze({
  defaultPages:4,maxPages:6,pageBytes:1_000_000,totalBytes:3_000_000,robotsBytes:512_000,
  totalMs:35_000,requestMs:8_000,delayMs:500,redirects:3
})

function parseInput(input){
  if(!input||typeof input!=='object'||Array.isArray(input)||
    Object.keys(input).some(k=>!['url','limit'].includes(k)))throw new AuditError('invalid_url')
  const {url,limit=siteLimits.defaultPages}=input
  if(!Number.isInteger(limit)||limit<1||limit>siteLimits.maxPages)throw new AuditError('invalid_limit')
  return {start:checkURL(url),limit}
}

// Race non-cancellable DNS lookups too. Late results cannot trigger a request.
async function bounded(signal,task){
  if(signal.aborted)throw signal.reason
  let onAbort
  const cancelled=new Promise((_,reject)=>{
    onAbort=()=>reject(signal.reason)
    signal.addEventListener('abort',onAbort,{once:true})
  })
  try{return await Promise.race([task(),cancelled])}
  finally{signal.removeEventListener('abort',onAbort)}
}

function publicError(error,signal){
  if(signal?.aborted)return new AuditError('aborted')
  if(error instanceof AuditError)return error
  return new AuditError(error?.name==='TimeoutError'?'timeout':'network')
}

function headerRules(value){
  const directives=[]
  for(const field of [value].flat()){
    if(typeof field!=='string')continue
    const rule=field.trim().toLowerCase().replace(/^\*\s*:\s*/,'')
    const agent=rule.match(/^([\w-]+)\s*:/)?.[1]
    if(agent&&!['max-snippet','max-image-preview','max-video-preview','unavailable_after'].includes(agent))continue
    directives.push(...rule.split(',').map(x=>x.trim()))
  }
  const none=directives.includes('none')
  return {noindex:none||directives.includes('noindex'),nofollow:none||directives.includes('nofollow')}
}

function readText(response,robots,maxBytes){
  const {headers={},body}=response
  checkType(headers,robots)
  if(typeof body!=='string'&&!Buffer.isBuffer(body))throw new AuditError(robots?'robots':'not_html')
  const bytes=Buffer.byteLength(body)
  if(bytes>maxBytes)throw new AuditError('too_large')
  const charset=robots?'utf-8':headers['content-type'].match(/;\s*charset\s*=\s*["']?([\w.-]+)/i)?.[1]||'utf-8'
  let text
  try{text=typeof body==='string'?body:new TextDecoder(charset,{fatal:true}).decode(body)}
  catch{throw new AuditError(robots?'robots':'not_html')}
  if(text.length>maxBytes)throw new AuditError('too_large')
  if(!robots&&(!text.trim()||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)))throw new AuditError('not_html')
  // A successful status can still contain a verification interstitial. Stop
  // without following its scripts, solving a challenge or treating it as SEO.
  if(!robots&&/<title[^>]*>\s*(?:just a moment\.*|security check|verify you are human|attention required!?[^<]{0,50})\s*<\/title>/i.test(text)
      &&/\/cdn-cgi\/challenge-platform\/|\b(?:cf-chl-|challenge-form|g-recaptcha|h-captcha)/i.test(text))
    throw Object.assign(new AuditError('not_html'),{stop:true})
  return {text,bytes}
}

function createReader(start,address,deadline,{request=requestPage,sleep=pause,signal}){
  let sent=false,redirects=0
  const visited=new Set()
  async function read(initial,policy,maxBytes){
    const robots=!policy
    let url=initial
    while(true){
      if(visited.has(url.href))throw new AuditError('redirect')
      if(policy&&!policy.allows(url.pathname))throw new AuditError('robots')
      visited.add(url.href)
      if(sent){
        const ms=Math.max(siteLimits.delayMs,policy?.delay||0)
        if(ms>siteLimits.requestMs)throw new AuditError('robots')
        await bounded(deadline,()=>sleep(ms,undefined,{signal:deadline}))
      }
      sent=true
      const timeout=AbortSignal.any([deadline,AbortSignal.timeout(siteLimits.requestMs)])
      let response
      try{
        response=await bounded(timeout,()=>request(url,{address,robots,signal:timeout,maxBytes}))
      }catch(error){throw publicError(timeout.aborted?timeout.reason:error,signal)}
      const {status,headers={}}=response
      if(status===429)throw new AuditError('rate_limited',status)
      if([301,302,303,307,308].includes(status)){
        if(++redirects>siteLimits.redirects)throw new AuditError('redirect',status)
        try{url=checkURL(headers.location,{base:url,origin:start.origin,robots})}
        catch{throw new AuditError('redirect',status)}
        continue
      }
      if(robots&&(status===404||status===410))return {text:''}
      if(status!==200)throw new AuditError(robots?'robots':'http',status)
      return {url,status,...headerRules(headers['x-robots-tag']),...readText(response,robots,maxBytes)}
    }
  }
  return {read,visited}
}

function mustStop({code,status,stop}){
  return stop||['rate_limited','timeout','too_large','network'].includes(code)||
    code==='http'&&(status===401||status===403||status>=500)
}

// The dependencies argument is an in-process test seam. HTTP clients only
// supply the first argument. No untrusted code selects a resolver or transport.
export async function auditSite(input,deps={}){
  const {start,limit}=parseInput(input)
  const {signal,lookup:resolve=lookup}=deps
  const deadline=AbortSignal.any([AbortSignal.timeout(siteLimits.totalMs),...(signal?[signal]:[])])
  const pages=[],errors=[]
  const coverage={attempted:0,discovered:1,skipped:0,bytes:0}
  let stop=null
  try{
    const dns=AbortSignal.any([deadline,AbortSignal.timeout(siteLimits.requestMs)])
    const address=chooseAddress(await bounded(dns,()=>resolve(start.hostname,{all:true,verbatim:true})))
    const {read,visited}=createReader(start,address,deadline,deps)
    const robots=await read(new URL('/robots.txt',start),null,siteLimits.robotsBytes)
    const policy=parseRobots(robots.text)
    const queue=[start]
    for(const candidate of queue){
      if(coverage.attempted>=limit)break
      if(visited.has(candidate.href))continue
      const bytesLeft=siteLimits.totalBytes-coverage.bytes
      if(bytesLeft<=0){stop='too_large';break}
      coverage.attempted++
      try{
        const result=await read(candidate,policy,Math.min(bytesLeft,siteLimits.pageBytes))
        const {url,text:page,bytes,status,noindex:headerNoindex}=result
        pages.push({url:url.href,page,status,bytes,headerNoindex})
        coverage.bytes+=bytes
        if(pages.length===1&&!result.nofollow&&limit>1){
          const links=discover(page,url,policy).filter(link=>!visited.has(link.href))
          queue.push(...links)
          coverage.discovered+=links.length
        }
      }catch(error){
        const failure=publicError(error,signal)
        if(!pages.length||failure.code==='aborted')throw failure
        errors.push({code:failure.code,...(failure.status?{status:failure.status}:{})})
        if(mustStop(failure)){stop=failure.code;break}
      }
    }
  }catch(error){throw publicError(error,signal)}
  coverage.skipped=coverage.discovered-coverage.attempted
  return {url:start.href,limit,pages,coverage,errors,stop}
}
