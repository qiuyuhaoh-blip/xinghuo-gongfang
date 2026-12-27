import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {buildUI,writeRepresentation} from '../ui-assets.mjs'
import {dictionary} from '../public/translations.mjs'

const root=new URL('../public/',import.meta.url)
const read=name=>readFileSync(new URL(name,root),'utf8')
const manifest=new Set(JSON.parse(read('../runtime.json')).browser)
const app=buildUI(fileURLToPath(root),manifest)
test('local UI packs only declared styles in order and leaves session replacement per request',()=>{
  const linked=[...read('index.html').matchAll(/<link rel="stylesheet" href="\/(.*?)">/g)].map(m=>m[1])
  assert.ok(linked.length>1)
  assert.equal(app.index.match(/rel="stylesheet"/g).length,1)
  assert.match(app.index,/SESSION_KEY/)
  assert.equal(app.get('workbench.css').body.toString(),linked.map(read).join('\n'))
  for(const name of ['index.html','../package.json','missing.svg','/app.mjs','guild.sqlite','__proto__'])assert.equal(app.get(name),null)
  assert.throws(()=>buildUI(fileURLToPath(root),new Set(['index.html'])))
})
test('one standard-edition dictionary has the same strings as the offline and CLI sources',()=>{
  const source=app.get('translations.mjs').body.toString()
  const literal=source.match(/^export const dictionary=Object.assign\(Object.create\(null\),JSON.parse\((.*)\)\)\s*$/)
  assert.ok(literal)
  assert.deepEqual(JSON.parse(JSON.parse(literal[1])),{...dictionary})
})
test('only static bodies reuse compression and dynamic boot responses remain isolated',()=>{
  function respond(item,encoding){
    const headers={}
    const res={setHeader(k,v){headers[k]=v}}
    return writeRepresentation({headers:{'accept-encoding':encoding}},res,(status,body,type)=>({headers,body,type,status}),item)
  }
  const asset=app.get('translations.mjs')
  assert.equal(respond(asset,'gzip;q=0').headers['Content-Encoding'],undefined)
  const compressed=respond(asset,'gzip, deflate')
  assert.equal(compressed.status,200)
  assert.equal(compressed.headers['Content-Encoding'],'gzip')
  assert.equal(compressed.headers.Vary,'Accept-Encoding')
  assert.deepEqual(gunzipSync(compressed.body),asset.body)
  assert.equal(respond(asset,'gzip').body,compressed.body)
  const payload={body:Buffer.alloc(2048,1),type:'application/json'}
  respond(payload,'gzip')
  assert.equal(payload.compressed,undefined)
  payload.body=Buffer.alloc(2048,2)
  assert.deepEqual(gunzipSync(respond(payload,'gzip').body),payload.body)
})
