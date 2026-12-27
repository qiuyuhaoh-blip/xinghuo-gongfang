// Local browser bridge. Authorization state is never serialized with a job.
import {randomBytes} from 'node:crypto'
import {openSync,closeSync,fstatSync,readFileSync,writeFileSync,constants} from 'node:fs'
import {join} from 'node:path'
import {publicAddress} from '../public/desk/history.mjs'
import {fetchSource} from './data-providers.mjs'

const names={
  bing:['XINGHUO_BING_SITE','XINGHUO_BING_KEY'],
  shopify:['XINGHUO_SHOPIFY_SHOP','XINGHUO_SHOPIFY_TOKEN'],
  ga4:['XINGHUO_GA4_PROPERTY','XINGHUO_GA4_TOKEN'],
  gsc:['XINGHUO_GSC_PROPERTY','XINGHUO_GSC_TOKEN']
}
const failures=new Set(['invalid_input','invalid_dates','shopify_dates','not_configured','network','forbidden',
  'unauthorized','rate_limited','too_large','invalid_response','timeout','aborted','property_mismatch'])
function requireThat(ok,code='invalid_input'){if(!ok)throw Object.assign(Error(code),{code})}
function scopeKey(dir){
  // Only the opaque comparison key survives a restart. Never put it in a report.
  const path=join(dir,'source-scope.key')
  try{writeFileSync(path,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})}
  catch(e){if(e.code!=='EEXIST')throw e}
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const s=fstatSync(fd)
    requireThat(s.isFile()&&s.size===64&&(process.platform==='win32'||!(s.mode&0o077)),'not_configured')
    const key=readFileSync(fd,'utf8')
    requireThat(/^[a-f0-9]{64}$/.test(key),'not_configured')
    return key
  }finally{closeSync(fd)}
}
export function workspaceSource({dir,analytics,google,env=process.env,reader=fetchSource}){
  const sessions=new Map(),shutdown=new AbortController()
  const configured=k=>names[k].every(name=>!!env[name])
  const auth=k=>k==='ga4'?analytics:k==='gsc'?google:null
  function drop(k){
    const s=sessions.get(k)
    if(s){clearTimeout(s.timer);s.abort.abort();sessions.delete(k)}
  }
  async function setup(k,input){
    const {action}=input,fields=Object.keys(input).sort().join(',')
    if(configured(k)){
      requireThat(action==='status'&&fields==='action')
      return {state:'configured'}
    }
    const provider=auth(k)
    if(provider)return provider.action(input)
    if(action==='connect'){
      const {account,secret}=input
      requireThat(fields==='account,action,secret'&&typeof account==='string'&&typeof secret==='string'&&
        /^[a-zA-Z0-9._~+/-]{1,4096}={0,2}$/.test(secret))
      if(k==='shopify')requireThat(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/.test(account))
      else requireThat(account.startsWith('https://')&&publicAddress(account))
      drop(k)
      const [name,key]=names[k]
      sessions.set(k,{values:{[name]:account,[key]:secret},abort:new AbortController(),
        expires:Date.now()+1800000,timer:setTimeout(()=>drop(k),1800000).unref()})
    }else{
      requireThat(fields==='action'&&['disconnect','status'].includes(action))
      if(action==='disconnect')drop(k)
    }
    const s=sessions.get(k)
    return s?{state:'ready',minutes:Math.ceil((s.expires-Date.now())/60000)}:{state:'idle'}
  }
  async function read(k,{confirm,...input},res){
    requireThat(confirm===true&&Object.keys(input).every(key=>['start','end','url','channel'].includes(key)))
    if(sessions.get(k)?.expires<=Date.now())drop(k)
    const provider=auth(k),s=sessions.get(k)
    const values=configured(k)?env:provider?.environment()||s?.values
    requireThat(values&&names[k].every(name=>!!values[name]),'not_configured')
    const local=Object.fromEntries(names[k].map(name=>[name,values[name]]))
    local.XINGHUO_SCOPE_KEY=env.XINGHUO_SCOPE_KEY||scopeKey(dir)
    const cancel=new AbortController()
    const signal=AbortSignal.any([cancel.signal,shutdown.signal,provider?.requestSignal?.(),s?.abort.signal].filter(Boolean))
    const stop=()=>cancel.abort()
    res.once('close',stop)
    try{
      const report=await reader(k,input,{env:local,signal})
      requireThat(!signal.aborted,'aborted')
      return {report}
    }finally{res.removeListener('close',stop)}
  }
  async function handle(path,body,res,send){
    try{
      requireThat(body&&Object.getPrototypeOf(body)===Object.prototype&&typeof body.source==='string'&&Object.hasOwn(names,body.source))
      const {source,...input}=body
      const reply=path==='/api/sources/setup'?await setup(source,input):await read(source,input,res)
      if(!res.destroyed)send(200,reply)
    }catch(e){
      if(!res.destroyed)send(400,{code:failures.has(e?.code)?e.code:'invalid_response'})
    }
  }
  return {handle,close(){shutdown.abort();analytics.close();for(const k of sessions.keys())drop(k)}}
}
