// Desktop OAuth uses a separate, single-use IPv4 loopback receiver. Neither
// OAuth credentials nor provider errors are sent to the workbench page.
import {createHash,randomBytes} from 'node:crypto'
import {createServer} from 'node:http'
import {constants,openSync,fstatSync,closeSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {once} from 'node:events'
import {searchReady} from './search-console.mjs'
import {uniqueKeys} from '../public/workflow-input.mjs'

const searchScope='https://www.googleapis.com/auth/webmasters.readonly'
const tokenURL='https://oauth2.googleapis.com/token'
const sitesURL='https://www.googleapis.com/webmasters/v3/sites?fields=siteEntry(siteUrl,permissionLevel)'
const verified=new Set(['siteRestrictedUser','siteFullUser','siteOwner'])
const check=value=>{if(!value)throw Error('invalid_google_session')}
const random=()=>randomBytes(32).toString('base64url')

function desktopClient(dir){
  const fd=openSync(join(dir,'google-desktop.json'),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const stat=fstatSync(fd)
    check(stat.isFile()&&stat.size>0&&stat.size<16384)
    const raw=readFileSync(fd,'utf8')
    check(Buffer.byteLength(raw)===stat.size)
    uniqueKeys(raw)
    const parsed=JSON.parse(raw)
    check(!parsed.web&&parsed.installed)
    const {client_id,client_secret}=parsed.installed
    check(typeof client_id==='string'&&/^[a-z\d-]{5,230}\.apps\.googleusercontent\.com$/i.test(client_id))
    check(typeof client_secret==='string'&&/^[A-Za-z0-9._~-]{8,500}$/.test(client_secret))
    return {client_id,client_secret}
  }finally{closeSync(fd)}
}

async function provider(request,url,options,signal){
  const response=await request(url,{...options,signal,redirect:'manual',cache:'no-store',credentials:'omit'})
  const max=256*1024
  try{
    check(response.status===200&&!response.redirected&&response.body)
    check(/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))
    check(Number(response.headers.get('content-length')||0)<=max)
    const chunks=[]
    let size=0
    for await(const chunk of response.body){
      size+=chunk.length
      check(size<=max)
      chunks.push(chunk)
    }
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))
    uniqueKeys(raw)
    const value=JSON.parse(raw)
    check(value&&typeof value==='object'&&!('error' in value))
    return value
  }finally{if(response.body&&!response.bodyUsed)await response.body.cancel().catch(()=>{})}
}

async function exchange(task,code,fetchImpl){
  const signal=AbortSignal.any([task.cancel.signal,AbortSignal.timeout(20000)])
  const access=await provider(fetchImpl,tokenURL,{
    method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({...task.client,code,redirect_uri:task.redirect,
      code_verifier:task.verifier,grant_type:'authorization_code'}).toString()
  },signal)
  check(access.token_type==='Bearer'&&access.scope===task.scope)
  check(Number.isInteger(access.expires_in)&&access.expires_in>60)
  const token=access.access_token
  if(task.property){
    check(typeof token==='string'&&/^[a-zA-Z0-9._~+/-]{1,4096}={0,2}$/.test(token))
    return {sites:[task.property],token,ttl:(Math.min(3600,access.expires_in)-30)*1000}
  }
  const env=property=>({XINGHUO_GSC_TOKEN:token,XINGHUO_GSC_PROPERTY:property})
  check(searchReady(env('https://desk.example/')))
  const list=await provider(fetchImpl,sitesURL,{headers:{Authorization:'Bearer '+token}},signal)
  const entries=list.siteEntry??[]
  check(Array.isArray(entries)&&entries.length<=2000)
  const sites=[...new Set(entries.filter(x=>verified.has(x?.permissionLevel)&&typeof x.siteUrl==='string'&&
    (x.siteUrl.startsWith('sc-domain:')||x.siteUrl.endsWith('/'))&&searchReady(env(x.siteUrl))).map(x=>x.siteUrl))]
  return {sites,token,ttl:(Math.min(3600,access.expires_in)-30)*1000}
}

function reply(res,status){
  res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'no-referrer',
    'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    'X-Content-Type-Options':'nosniff',Connection:'close'})
  res.end('<!doctype html><meta charset="utf-8"><title>星火工坊</title><h1>星火工坊</h1>'+
    (status===200?'<p>请返回星火工坊选择站点。 Return to the app to choose a property.</p>':
      '<p>授权未完成，请返回星火工坊。 Return to the app to check authorization.</p>'))
}

export function createGoogleSession({dir,fetchImpl=fetch,now=Date.now,analytics=false}){
  const scope=analytics?'https://www.googleapis.com/auth/analytics.readonly':searchScope
  let pending=null,active=null,state='idle',expiry
  const folder=process.platform==='darwin'
  function reset(next='idle'){
    clearTimeout(expiry)
    if(pending){
      pending.cancel.abort()
      pending.server.close()
      pending=null
    }
    active?.requests?.abort()
    active=null
    state=next
  }
  function status(){
    if(active&&active.expires<=now())reset('expired')
    return active?{state,sites:active.sites,property:active.property,
      minutes:Math.ceil((active.expires-now())/60000)}:{state,folder}
  }
  function environment(){
    if(status().state!=='ready')return {}
    if(analytics)return {XINGHUO_GA4_TOKEN:active.token,XINGHUO_GA4_PROPERTY:active.property}
    return {XINGHUO_GSC_TOKEN:active.token,XINGHUO_GSC_PROPERTY:active.property}
  }
  async function finish(task,req,res){
    if(task!==pending||!task.redirect||task.used||req.method!=='GET'||req.headers.host!==task.host||
      !req.url.startsWith('/?')||req.url.length>8192)return reply(res,400)
    const q=new URL(req.url,task.redirect).searchParams
    if(q.getAll('state').length!==1||q.get('state')!==task.state||q.getAll('code').length>1)return reply(res,400)
    task.used=true
    task.server.close()
    try{
      check(!q.has('error')&&q.get('code')&&q.get('code').length<=4096)
      const {sites,token,ttl}=await exchange(task,q.get('code'),fetchImpl)
      check(task===pending)
      pending=null
      clearTimeout(expiry)
      if(!sites.length){state='no_sites';return reply(res,400)}
      state='choose'
      active={sites,token,expires:now()+ttl,property:null}
      expiry=setTimeout(()=>reset('expired'),ttl).unref()
      reply(res,200)
    }catch{
      if(task===pending)reset('failed')
      reply(res,400)
    }
  }
  async function begin(property){
    check(!pending&&!active)
    let client
    try{client=desktopClient(dir)}
    catch(error){reset(error.code==='ENOENT'?'setup':'invalid_client');return status()}
    const task={client,scope,property,verifier:random(),state:random(),cancel:new AbortController()}
    const server=task.server=createServer({requestTimeout:8000,headersTimeout:5000},
      (req,res)=>finish(task,req,res).catch(()=>res.destroy()))
    pending=task
    state='waiting'
    try{
      server.listen(0,'127.0.0.1')
      await once(server,'listening')
      check(pending===task)
      task.host='127.0.0.1:'+server.address().port
      task.redirect='http://'+task.host+'/'
      expiry=setTimeout(()=>reset('expired'),180000).unref()
      const query=new URLSearchParams({client_id:client.client_id,redirect_uri:task.redirect,
        response_type:'code',scope,state:task.state,access_type:'online',prompt:'select_account',
        code_challenge:createHash('sha256').update(task.verifier).digest('base64url'),code_challenge_method:'S256'})
      return {state,url:'https://accounts.google.com/o/oauth2/v2/auth?'+query}
    }catch{
      if(pending===task)reset('failed')
      return status()
    }
  }
  async function action(input){
    check(input&&Object.getPrototypeOf(input)===Object.prototype&&Object.hasOwn(input,'action'))
    status()
    if(input.action==='select'){
      check(Object.keys(input).length===2&&active?.sites.includes(input.property))
      active.requests?.abort()
      active.requests=new AbortController()
      active.property=input.property
      state='ready'
      return status()
    }
    if(analytics&&input.action==='start'){
      check(Object.keys(input).length===2&&typeof input.property==='string'&&/^[1-9]\d{0,19}$/.test(input.property))
      return begin(input.property)
    }
    check(Object.keys(input).length===1)
    if(input.action==='start')return begin()
    if(input.action==='disconnect')reset()
    else if(input.action==='folder'&&folder)await promisify(execFile)('/usr/bin/open',[resolve(dir)],{timeout:5000})
    else check(input.action==='status')
    return status()
  }
  return {action,environment,requestSignal:()=>active?.requests?.signal,close:()=>reset()}
}
