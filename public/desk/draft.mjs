// Only the active tab may opt in. Never include results, file handles, account
// settings, raw provider envelopes, pending requests or another workflow.
import {parseWorkflowInput} from '../workflow-input.mjs'
import {commitEditors} from '../diagnostic-editor.mjs'
import {normalizeTarget} from './audit.mjs'
const key=id=>'xinghuo.session.v8.'+id
const ttl=12*3600000
export function discardDraft(storage,id){
  storage.removeItem(key(id))
}
export function saveDraft(storage,id,state,now=Date.now()){
  const draft={input:{...state.input},editors:state.editors}
  commitEditors(draft)
  const input=draft.input
  if(!Object.values(input).some(v=>typeof v==='string'?v.trim():Array.isArray(v)?v.length:v&&typeof v==='object')){
    discardDraft(storage,id)
    return false
  }
  if(input.url)input.url=normalizeTarget(input.url)
  if(state.binding?.url&&state.binding.url!==input.url||
     state.binding?.question&&input.observations?.length&&state.binding.question!==input.question?.trim())throw Error('target')
  const raw=JSON.stringify(input)
  if(parseWorkflowInput(id,raw).sample)throw Error('sample')
  storage.setItem(key(id),JSON.stringify({at:now,raw}))
  return true
}
export function loadDraft(storage,id,now=Date.now()){
  const entry=storage.getItem(key(id))
  if(!entry)return null
  try{
    const {raw,at}=JSON.parse(entry)
    if(!Number.isSafeInteger(at)||at>now||now-at>=ttl)throw Error()
    const {input,sample}=parseWorkflowInput(id,raw)
    if(!sample)return {at,input}
  }catch{/* Old, malformed or incomplete data is never applied. */}
  discardDraft(storage,id)
  return null
}
