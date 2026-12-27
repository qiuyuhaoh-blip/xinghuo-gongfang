import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeApp} from '../server.mjs'
import {auditReports} from '../public/desk/audit.mjs'

test('authentication, origin, input size and concurrency are enforced before a public-page read',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'workbench-api-'))
  const {promise,resolve}=Promise.withResolvers()
  const started=Promise.withResolvers()
  let calls=0
  const server=makeApp({dir,audit:async input=>{
    calls++
    started.resolve()
    if(calls===1)await promise
    if(calls===2)throw Error('private host details')
    return {url:input.url,pages:[]}
  }})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{resolve();server.close();server.closeAllConnections();rmSync(dir,{recursive:true,force:true})})
  const origin='http://127.0.0.1:'+server.address().port
  const key=(await (await fetch(origin)).text()).match(/name="guild" content="([a-f0-9]+)"/)[1]
  const target={url:'https://store.example/',limit:4}
  const post=(data=target,headers={})=>fetch(origin+'/api/audit',{method:'POST',
    headers:{'X-Guild':key,'Content-Type':'application/json',origin,...headers},body:JSON.stringify(data)})
  assert.equal((await post(target,{'X-Guild':''})).status,403)
  assert.equal((await post(target,{origin:'https://other.example'})).status,403)
  assert.equal((await post({...target,headers:{}})).status,400)
  assert.equal((await post({url:'x'.repeat(8192)})).status,413)
  assert.equal(calls,0)
  const current=post()
  await started.promise
  assert.equal((await post()).status,409)
  resolve()
  assert.equal((await current).status,200)
  assert.deepEqual(await (await post()).json(),{code:'network'})
  assert.equal((await post()).status,200)
  assert.equal(calls,3)
})
test('no answer can be attached to an automatically proposed or redirected question',()=>{
  const url='https://store.example/'
  const capture={url,pages:[{url,page:'<h1>Desk</h1>'}]}
  const observations=[{answer:'Prior evidence',citations:[]}]
  assert.throws(()=>auditReports(capture,{url,observations}))
  capture.pages[0].url=url+'new'
  assert.throws(()=>auditReports(capture,{url,question:'Chair?',observations}))
})
