import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,rmSync,writeFileSync,readdirSync,readFileSync} from 'node:fs'
import {makeApp} from '../server.mjs'
import {createGoogleSession} from '../connectors/google-session.mjs'

function scratch(t){
  const dir=mkdtempSync(join(tmpdir(),'workspace-check-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}
test('GA4 uses a separate desktop read-only scope and a short-lived property selection',async t=>{
  const dir=scratch(t)
  writeFileSync(join(dir,'google-desktop.json'),JSON.stringify({installed:{
    client_id:'12345-demo.apps.googleusercontent.com',client_secret:'fictional-secret'
  }}))
  const scope='https://www.googleapis.com/auth/analytics.readonly'
  const session=createGoogleSession({dir,analytics:true,fetchImpl:async url=>{
    assert.equal(url,'https://oauth2.googleapis.com/token')
    return Response.json({token_type:'Bearer',access_token:'local-only-test',expires_in:900,scope})
  }})
  t.after(()=>session.close())
  await assert.rejects(session.action({action:'start',property:'bad'}))
  const q=new URL((await session.action({action:'start',property:'12345'})).url).searchParams
  assert.equal(q.get('scope'),scope)
  const resp=await fetch(q.get('redirect_uri')+'?state='+q.get('state')+'&code=test-code')
  assert.equal(resp.status,200)
  const ready=await session.action({action:'select',property:'12345'})
  assert.equal(ready.state,'ready')
  assert.equal(session.environment().XINGHUO_GA4_PROPERTY,'12345')
  assert.ok(!JSON.stringify(ready).includes('local-only-test'))
  const signal=session.requestSignal()
  await session.action({action:'disconnect'})
  assert.ok(signal.aborted)
  assert.deepEqual(session.environment(),{})
})
test('workspace read requires confirmation and session, never echoes keys or remote diagnostics',async t=>{
  const dir=scratch(t),calls=[]
  const server=makeApp({dir,sourceEnv:{},sourceReader:async (kind,input,{env,signal})=>{
    calls.push({kind,input,env,signal})
    if(input.start==='bad')throw Error(env.XINGHUO_BING_KEY)
    return {source:kind,rows:[]}
  }})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+server.address().port
  const key=(await (await fetch(origin)).text()).match(/name="guild" content="([^"]+)"/)[1]
  const post=(path,body,headers={})=>fetch(origin+'/api/sources/'+path,{method:'POST',body:JSON.stringify(body),
    headers:{'content-type':'application/json','x-guild':key,origin,...headers}})
  const setup={action:'connect',source:'bing',account:'https://desk.example/',secret:'private-test-value'}
  const request={source:'bing',start:'2026-02-01',end:'2026-02-03',confirm:true}
  assert.equal((await post('setup',setup,{origin:'https://other.example'})).status,403)
  assert.equal((await post('read',request,{'x-guild':'bad'})).status,403)
  assert.equal((await post('setup',{...setup,source:'shopify'})).status,400)
  assert.equal((await post('read',{...request,secret:setup.secret})).status,400)
  assert.equal((await post('read',{...request,confirm:false})).status,400)
  assert.equal(calls.length,0)
  assert.deepEqual(await (await post('setup',setup)).json(),{state:'ready',minutes:30})
  assert.equal((await (await post('read',request)).json()).report.source,'bing')
  assert.equal(calls[0].env.XINGHUO_BING_KEY,setup.secret)
  assert.ok(calls[0].env.XINGHUO_SCOPE_KEY.length>=32)
  assert.deepEqual(calls[0].input,{start:request.start,end:request.end})
  assert.deepEqual(await (await post('read',{...request,start:'bad'})).json(),{code:'invalid_response'})
  await post('setup',{action:'disconnect',source:'bing'})
  assert.ok(calls[0].signal.aborted)
  assert.equal((await post('read',request)).status,400)
  for(const name of readdirSync(dir))assert.ok(!readFileSync(join(dir,name)).includes(setup.secret))
})
