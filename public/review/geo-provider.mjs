// Pure import boundary shared by the offline build and the opt-in Node client.
// Keep only the final answer and its explicit citation annotations. Retrieval
// candidates, reasoning, metadata and unrelated provider fields stay out.
import {parseWorkflowInput,uniqueKeys} from '../workflow-input.mjs'
import {normalizeCitationURL} from '../citation-evidence.mjs'

export const geoResponseLimit=2_000_000
const invalid='请检查回答的日期、采样条件、原文与来源。'
const requireValue=ok=>{if(!ok)throw Error(invalid)}
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
function field(value,max){
  requireValue(typeof value==='string'&&value.trim()&&value.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(value))
  return value.trim()
}
function source(raw){
  const url=normalizeCitationURL(field(raw,2000))
  const parsed=new URL(url)
  for(const key of parsed.searchParams.keys()){
    requireValue(!/^(?:access_token|auth|authorization|password|secret|key|api[-_]?key|token|signature|x-amz-signature)$/i.test(key))
  }
  return url
}
function importedPatch(obj,question){
  requireValue(Object.keys(obj).every(key=>['question','observations'].includes(key)))
  requireValue(Array.isArray(obj.observations)&&obj.observations.length>0)
  const fixed=field(obj.question,450)
  requireValue(!question||fixed===question)
  const {input}=parseWorkflowInput('geo',JSON.stringify(obj))
  const observations=input.observations.map(item=>{
    requireValue(item.engine?.trim()&&item.date&&item.answer?.trim())
    const row={...item,question:fixed}
    if(item.citations)row.citations=[...new Set(item.citations.map(source))]
    return row
  })
  return {question:fixed,observations}
}
function responsePatch(obj,question,region){
  requireValue(question&&obj.object==='response'&&obj.status==='completed'&&!obj.error&&!obj.incomplete_details)
  if(Object.hasOwn(obj,'question'))requireValue(field(obj.question,450)===question)
  if(Object.hasOwn(obj,'input')){
    let prompt=obj.input
    if(Array.isArray(prompt)){
      requireValue(prompt.length===1&&prompt[0]?.role==='user')
      prompt=prompt[0].content
      if(Array.isArray(prompt)){
        requireValue(prompt.length===1&&prompt[0]?.type==='input_text')
        prompt=prompt[0].text
      }
    }
    requireValue(field(prompt,450)===question)
  }
  requireValue(/^resp_[\w-]{1,75}$/.test(field(obj.id,80)))
  const model=field(obj.model,80)
  requireValue(/^[a-z0-9._:-]+$/i.test(model))
  requireValue(Number.isFinite(obj.created_at)&&obj.created_at>0&&obj.created_at<253402300800)
  const date=new Date(obj.created_at*1000).toISOString().slice(0,10)
  requireValue(Array.isArray(obj.output)&&obj.output.length<=250&&obj.output.every(record))
  const calls=obj.output.filter(item=>item.type==='web_search_call')
  requireValue(calls.length&&calls.every(item=>item.status==='completed'))
  const messages=obj.output.filter(item=>item.type==='message'&&item.phase!=='commentary')
  requireValue(messages.length===1)
  const message=messages[0]
  requireValue(message.role==='assistant'&&message.status==='completed'&&Array.isArray(message.content))
  const texts=[],links=new Set()
  let checked=true
  for(const part of message.content){
    requireValue(part?.type==='output_text'&&typeof part.text==='string'&&part.text.trim())
    texts.push(part.text)
    if(part.annotations==null){checked=false;continue}
    requireValue(Array.isArray(part.annotations)&&part.annotations.length<=100)
    for(const note of part.annotations){
      requireValue(record(note))
      // Unknown annotation types can carry other evidence. Never label that
      // panel as a verified empty web citation list.
      if(note.type!=='url_citation'){checked=false;continue}
      links.add(source(note.url))
    }
  }
  const row={engine:'OpenAI/'+model,date,region,mode:'Responses/web_search',id:obj.id,
    question,answer:texts.join('\n'),correct:null}
  if(checked)row.citations=[...links]
  return importedPatch({question,observations:[row]},question)
}

// Only local parsing. A supplied question labels the original request because
// a Responses API result does not ordinarily contain its input.
export function importGeoResponse(rawText,{question,region,providerOnly=false}={}){
  try{
    requireValue(typeof rawText==='string'&&rawText.length<=geoResponseLimit&&
      new TextEncoder().encode(rawText).length<=geoResponseLimit)
    const body=rawText.replace(/^\uFEFF/u,'')
    const obj=JSON.parse(body)
    uniqueKeys(body)
    requireValue(record(obj))
    const fixed=question==null||question===''?'':field(question,450)
    if(!providerOnly&&Object.hasOwn(obj,'observations'))return importedPatch(obj,fixed)
    const place=region?field(region,80):'provider-default'
    requireValue(!/[<>@]|:\/\/|www\./iu.test(place))
    return responsePatch(obj,fixed,place)
  }catch{throw Error(invalid)}
}
