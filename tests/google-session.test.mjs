import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync,writeFileSync,rmSync,symlinkSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createGoogleSession} from '../connectors/google-session.mjs'
import {makeApp} from '../server.mjs'
import {once} from 'node:events'

const scope='https://www.googleapis.com/auth/webmasters.readonly'
const installed={client_id:'12345-demo.apps.googleusercontent.com',client_secret:'fictional-test-value'}
const property='https://desk.example/'
const credential='temp-test-secret'
function start(t,mutate=x=>x){
  const dir=mkdtempSync(join(tmpdir(),'search-auth-'))
  const file=join(dir,'google-desktop.json')
  const calls=[]
  let expires=10000
  const session=createGoogleSession({dir,now:()=>expires,fetchImpl:async (url,options)=>{
    calls.push({url:String(url),...options})
    assert.equal(options.redirect,'manual')
    if(String(url)==='https://oauth2.googleapis.com/token')
      return Response.json(mutate({access_token:credential,expires_in:900,token_type:'Bearer',scope}))
    assert.equal(new URL(url).pathname,'/webmasters/v3/sites')
    assert.equal(options.headers.Authorization,'Bearer '+credential)
    return Response.json({siteEntry:[{siteUrl:property,permissionLevel:'siteOwner'},
      {siteUrl:'https://unverified.example/',permissionLevel:'siteUnverifiedUser'},
      {siteUrl:'sc-domain:desk.example',permissionLevel:'siteRestrictedUser'},
      {siteUrl:'https://localhost/',permissionLevel:'siteFullUser'}]})
  }})
  const config=()=>writeFileSync(file,JSON.stringify({installed}),{mode:0o600})
  t.after(()=>{session.close();rmSync(dir,{recursive:true,force:true})})
  return {dir,file,calls,session,config,expire:()=>{expires+=1000000}}
}
async function authorize(s){
  const result=await s.action({action:'start'})
  const auth=new URL(result.url)
  const params=auth.searchParams
  assert.equal(auth.origin,'https://accounts.google.com')
  assert.equal(params.get('scope'),scope)
  assert.equal(params.get('code_challenge_method'),'S256')
  assert.equal(params.get('access_type'),'online')
  assert.ok(!result.url.includes(installed.client_secret))
  assert.match(params.get('redirect_uri'),/^http:\/\/127\.0\.0\.1:\d+\/$/)
  return {params,callback:(state=params.get('state'),extra='code=test-code')=>fetch(params.get('redirect_uri')+'?state='+state+'&'+extra)}
}

test('desktop client stays server-side and fixed. Missing, symlink and web clients cannot start',async t=>{
  const {dir,file,session,calls}=start(t)
  assert.equal((await session.action({action:'start'})).state,'setup')
  writeFileSync(join(dir,'other'),JSON.stringify({installed}))
  symlinkSync(join(dir,'other'),file)
  assert.equal((await session.action({action:'start'})).state,'invalid_client')
  rmSync(file)
  writeFileSync(file,JSON.stringify({web:installed}))
  assert.equal((await session.action({action:'start'})).state,'invalid_client')
  await assert.rejects(session.action({action:'start',token:'untrusted'}))
  assert.equal(calls.length,0)
})
test('one-use loopback flow requires correct state and PKCE, verified selection, explicit disconnect and expiry',async t=>{
  const {session,config,calls,expire,dir}=start(t)
  config()
  const {params,callback}=await authorize(session)
  assert.equal((await callback('different')).status,400)
  assert.equal((await callback(undefined,'code=a&code=b')).status,400)
  assert.equal(calls.length,0)
  const response=await callback()
  assert.equal(response.status,200)
  assert.doesNotMatch(await response.text(),/test-code|temp-test-secret|desk\.example/)
  const exchange=new URLSearchParams(calls[0].body)
  assert.equal(exchange.get('client_secret'),installed.client_secret)
  assert.equal(createHash('sha256').update(exchange.get('code_verifier')).digest('base64url'),params.get('code_challenge'))
  assert.equal(calls.length,2)
  const status=await session.action({action:'status'})
  assert.deepEqual(status.sites,[property,'sc-domain:desk.example'])
  assert.deepEqual(session.environment(),{})
  await assert.rejects(session.action({action:'select',property:'https://other.example/'}))
  const ready=await session.action({action:'select',property})
  assert.equal(ready.state,'ready')
  assert.doesNotMatch(JSON.stringify([status,ready]),/temp-test-secret|fictional-test-value|test-code/)
  assert.equal(session.environment().XINGHUO_GSC_TOKEN,credential)
  assert.deepEqual(readdirSync(dir),['google-desktop.json'])
  expire()
  assert.deepEqual(session.environment(),{})
  assert.equal((await session.action({action:'status'})).state,'expired')
  await session.action({action:'disconnect'})
  assert.deepEqual(session.environment(),{})
})
test('broader scopes and declined authorization do not create a live connection',async t=>{
  const {session,config,calls}=start(t,x=>({...x,scope:scope+' other'}))
  config()
  const first=await authorize(session)
  await first.callback()
  assert.equal(calls.length,1)
  assert.deepEqual(session.environment(),{})
  const second=await authorize(session)
  await second.callback(undefined,'error=access_denied')
  assert.equal((await session.action({action:'status'})).state,'failed')
  assert.equal(calls.length,1)
})
test('local Google route requires an authenticated same-origin POST, bounded input, never raw secrets',async t=>{
  const {dir,session,config}=start(t)
  config()
  const server=makeApp({dir,google:session})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+server.address().port
  const key=(await (await fetch(origin)).text()).match(/name="guild" content="([^"]+)"/)[1]
  const post=(payload,headers={})=>fetch(origin+'/api/google',{method:'POST',body:JSON.stringify(payload),headers:{
    'content-type':'application/json','x-guild':key,origin,...headers}})
  assert.equal((await post({action:'status'},{origin:'https://other.example'})).status,403)
  assert.equal((await post({action:'status'},{'x-guild':'wrong'})).status,403)
  assert.equal((await post({action:'status',other:'a'.repeat(8500)})).status,413)
  assert.equal((await post({action:'start',client_secret:'bad'})).status,400)
  const begin=await (await post({action:'start'})).json()
  const q=new URL(begin.url).searchParams
  await fetch(q.get('redirect_uri')+'?state='+q.get('state')+'&code=test-code')
  const connected=await (await post({action:'select',property})).json()
  assert.equal(connected.state,'ready')
  const boot=await (await fetch(origin+'/api/boot',{headers:{'x-guild':key}})).json()
  assert.ok(boot.searchReady&&boot.inspectionReady)
  assert.doesNotMatch(JSON.stringify([boot,connected]),/temp-test-secret|fictional-test-value/)
  await post({action:'disconnect'})
  assert.deepEqual(session.environment(),{})
})

test('switching sites, disconnect and expiry cancel in-flight requests for the prior property',async t=>{
  const {session,config,expire}=start(t)
  config()
  for(const end of ['disconnect','expiry']){
    const login=await authorize(session)
    await login.callback()
    await session.action({action:'select',property})
    const first=session.requestSignal()
    assert.equal(first.aborted,false)
    await session.action({action:'select',property:'sc-domain:desk.example'})
    assert.equal(first.aborted,true)
    const second=session.requestSignal()
    assert.equal(second.aborted,false)
    if(end==='expiry'){expire();session.environment()}
    else await session.action({action:'disconnect'})
    assert.equal(second.aborted,true)
    assert.deepEqual(session.environment(),{})
  }
})
