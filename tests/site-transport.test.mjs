import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {gzipSync,brotliCompressSync,deflateSync} from 'node:zlib'
import {connectionOptions,readBody} from '../site/transport.mjs'

const signal=new AbortController().signal
const stream=(buffer,headers={})=>{
  const source=Readable.from([buffer.subarray(0,2),buffer.subarray(2)])
  source.headers=headers
  return source
}
test('new TLS connection uses only the validated IP, leaves Host/SNI to the URL and sends no credentials',()=>{
  const address={family:4,address:'93.184.216.34'}
  const opts=connectionOptions({address,signal,robots:false})
  assert.equal(opts.agent,false)
  assert.equal(opts.rejectUnauthorized,true)
  assert.equal(opts.signal,signal)
  assert.equal(opts.autoSelectFamily,false)
  assert.deepEqual(Object.keys(opts.headers).sort(),['Accept','Accept-Encoding','Connection','User-Agent'])
  assert.match(opts.headers['User-Agent'],/^XinghuoAudit\//)
  const results=[]
  for(const all of [true,false]){
    opts.lookup('store.example',{all},(...args)=>results.push(args))
  }
  assert.deepEqual(results,[[null,[address]],[null,address.address,address.family]])
})

test('decoded and compressed budgets are independently enforced without truncating HTML',async()=>{
  const data=Buffer.from('<article>中文 🌱</article>'.repeat(60))
  for(const [encoding,encode] of [['identity',x=>x],['gzip',gzipSync],['br',brotliCompressSync],['deflate',deflateSync]]){
    const buffer=encode(data)
    const make=()=>stream(buffer,{'content-encoding':encoding})
    assert.deepEqual(await readBody(make(),{maxBytes:data.length,signal}),data)
    await assert.rejects(readBody(make(),{maxBytes:data.length-1,signal}),{code:'too_large'})
    await assert.rejects(readBody(make(),{maxBytes:buffer.length-1,signal}),{code:'too_large'})
  }
  await assert.rejects(readBody(stream(data,{'content-length':'5000'}),{maxBytes:2000,signal}),{code:'too_large'})
  await assert.rejects(readBody(stream(data,{'content-encoding':'unhandled'}),{maxBytes:2000,signal}),{code:'network'})
})

test('cancelled stream does not return a partial document',async()=>{
  const controller=new AbortController()
  const input=new Readable({read(){}})
  input.headers={}
  const receiving=readBody(input,{signal:controller.signal,maxBytes:1200})
  input.push(Buffer.from('incomplete'))
  controller.abort()
  await assert.rejects(receiving,{name:'AbortError'})
  assert.ok(input.destroyed)
})
