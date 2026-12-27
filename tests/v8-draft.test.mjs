import test from 'node:test'
import assert from 'node:assert/strict'
import {saveDraft,loadDraft,discardDraft} from '../public/desk/draft.mjs'
const store=()=>{
 const entries=new Map()
 return {entries,setItem:(k,v)=>entries.set(k,v),getItem:k=>entries.get(k),removeItem:k=>entries.delete(k)}
}
test('tab drafts keep only validated workflow input and expire at 12 hours',()=>{
 const s=store(),input={url:'https://shop.example/test',page:'模拟法庭'}
 assert.equal(saveDraft(s,'seo',{input,result:{note:'ignored'}},10),true)
 assert.deepEqual(loadDraft(s,'seo',20).input,input)
 assert.equal(loadDraft(s,'search',20),null)
 assert.ok(![...s.entries.values()][0].includes('ignored'))
 assert.equal(loadDraft(s,'seo',10+12*3600000),null)
 assert.equal(s.entries.size,0)
})
test('sample, changes in evidence attribution and malformed fields cannot replace a good draft',()=>{
 const s=store(),input={url:'https://shop.example/test',page:'Example'}
 saveDraft(s,'search',{input})
 for(const state of [{input:{...input,sample:true}},{input:{...input,token:'private'}},{input,binding:{url:'https://shop.example/else'}}])assert.throws(()=>saveDraft(s,'search',state))
 assert.deepEqual(loadDraft(s,'search').input,input)
 discardDraft(s,'search')
 assert.equal(s.entries.size,0)
})
