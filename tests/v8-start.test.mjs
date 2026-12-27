import assert from 'node:assert/strict'
import {test} from 'node:test'
import {selectPort,localURL} from '../launch.mjs'
test('only a foreign service on an implicit port permits fallback',async()=>{
  const foreign=()=>{throw Object.assign(Error('other'),{code:'OTHER_LISTENER'})}
  const next=await selectPort(undefined,url=>url===localURL()?foreign():false)
  assert.deepEqual(next,{url:localURL('4331'),reuse:false})
  await assert.rejects(selectPort('4330',foreign),/other/)
  await assert.rejects(selectPort(undefined,()=>{throw Error('edition')}),/edition/)
  await assert.rejects(selectPort(undefined,foreign),/other/)
})
