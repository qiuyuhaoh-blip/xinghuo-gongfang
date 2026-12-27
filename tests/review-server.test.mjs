import assert from 'node:assert/strict'
import test from 'node:test'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeApp} from '../server.mjs'

test('sync requires local session and consent, keeps a fixed payload and never relays provider errors',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'review-sync-'))
  let requests=0
  const server=makeApp({dir,sync:async()=>{
    requests++
    throw Object.assign(Error('sensitive upstream response'),{code:'unauthorized'})
  }})
  t.after(()=>{
    server.closeAllConnections()
    server.close()
    rmSync(dir,{recursive:true,force:true})
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const html=await (await fetch(origin)).text()
  const key=html.match(/<meta name="guild" content="([^"]+)"/)[1]
  const base={url:'https://shop.example/a',changedAt:'2025-12-02'}
  const post=(body,extra={})=>fetch(origin+'/api/sync',{method:'POST',body:JSON.stringify(body),
    headers:{origin,'content-type':'application/json','x-guild':key,...extra}})
  assert.equal((await post(base,{'x-guild':'expired'})).status,403)
  assert.equal((await post(base,{origin:'https://another.example'})).status,403)
  assert.equal((await post({...base,orders:[]})).status,400)
  assert.equal((await post({...base,question:'Q'.repeat(9000)})).status,413)
  assert.equal(requests,0)
  const res=await post(base)
  assert.equal(res.status,400)
  assert.equal(res.headers.get('cache-control'),'no-store')
  assert.deepEqual(await res.json(),{code:'unauthorized'})
  assert.equal(requests,1)
})
