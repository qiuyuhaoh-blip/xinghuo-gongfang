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
    requireValue(!/^(?:access_token|refresh_token|auth|authorization|password|secret|key|api[-_]?key|token|signature|x-amz-(?:signature|credential|security-token)|email|phone|session|sessionid)$/i.test(key))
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
function captureDate(iso,manual){
  if(iso!=null){
    requireValue(typeof iso==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/u.test(iso))
    requireValue(new Date(iso.slice(0,10)).toISOString().slice(0,10)===iso.slice(0,10))
    const date=new Date(iso).toISOString().slice(0,10)
    requireValue(!manual||manual===date)
    return date
  }
  return field(manual,10)
}
function nativeRow(obj,question,region,engine,model,mode,date,id){
  requireValue(question&&!obj.error&&!obj.errors&&!obj.incomplete_details)
  if(obj.question!=null)requireValue(field(obj.question,450)===question)
  requireValue(/^[a-z0-9._:-]+$/i.test(field(model,80)))
  const row={engine:engine+'/'+model,date,region,mode,question,correct:null}
  if(id!=null){
    requireValue(/^[\w.:-]+$/u.test(field(id,80)))
    row.id=id
  }
  return row
}
function geminiPatch(obj,question,region,date){
  const row=nativeRow(obj,question,region,'Gemini',obj.modelVersion,'GenerateContent/grounding',
    captureDate(obj.createTime,date),obj.responseId)
  requireValue(Array.isArray(obj.candidates)&&obj.candidates.length===1&&!obj.promptFeedback?.blockReason)
  const candidate=obj.candidates[0]
  requireValue(candidate?.finishReason==='STOP'&&candidate.content?.role==='model')
  const parts=candidate.content.parts
  requireValue(Array.isArray(parts)&&parts.length>0&&parts.length<=250)
  row.answer=parts.filter(part=>part?.thought!==true).map(part=>{
    requireValue(typeof part?.text==='string'&&part.text.trim())
    return part.text
  }).join('\n')
  const {groundingChunks:chunks,groundingSupports:supports}=candidate.groundingMetadata??{}
  // Only indices attached to the answer count. Search candidates alone
  // cannot establish whether any page was cited.
  if(supports!=null){
    requireValue(Array.isArray(supports)&&supports.length<=500)
    const links=new Set()
    let known=!!supports.length||!chunks?.length
    for(const support of supports){
      const indices=support?.groundingChunkIndices
      if(!Array.isArray(indices)||!indices.length){known=false;continue}
      requireValue(Array.isArray(chunks)&&chunks.length<=500&&indices.length<=100)
      for(const index of indices){
        requireValue(Number.isInteger(index)&&index>=0&&index<chunks.length)
        if(!chunks[index]?.web?.uri){known=false;continue}
        links.add(source(chunks[index].web.uri))
      }
    }
    if(known)row.citations=[...links]
  }
  return importedPatch({question,observations:[row]},question)
}
function sonarPatch(obj,question,region,date){
  requireValue(typeof obj.model==='string'&&/^sonar(?:-[\w.-]+)?$/i.test(obj.model))
  if(obj.created!=null)requireValue(Number.isSafeInteger(obj.created)&&obj.created>0)
  const row=nativeRow(obj,question,region,'Perplexity',obj.model,'Sonar',
    captureDate(obj.created==null?null:new Date(obj.created*1000).toISOString(),date),obj.id)
  requireValue(Array.isArray(obj.choices)&&obj.choices.length===1)
  const choice=obj.choices[0]
  requireValue(choice?.finish_reason==='stop'&&choice.message?.role==='assistant'&&!choice.message.refusal)
  row.answer=choice.message.content
  requireValue(typeof row.answer==='string'&&!/<think\b/iu.test(row.answer))
  if(obj.citations!=null){
    requireValue(Array.isArray(obj.citations)&&obj.citations.length<=100)
    // The citations list is distinct from search_results. When the answer
    // explicitly lists indices, avoid counting unreferenced entries.
    const urls=obj.citations.map(source)
    const refs=[...row.answer.matchAll(/\[(\d+)\]/gu)].map(match=>Number(match[1])-1)
    requireValue(refs.every(i=>i>=0&&i<urls.length))
    row.citations=refs.length?[...new Set(refs.map(i=>urls[i]))]:urls
  }
  return importedPatch({question,observations:[row]},question)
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
export function importGeoResponse(rawText,{question,region,date,providerOnly=false}={}){
  try{
    requireValue(typeof rawText==='string'&&rawText.length<=geoResponseLimit&&
      new TextEncoder().encode(rawText).length<=geoResponseLimit)
    const body=rawText.replace(/^\uFEFF/u,'')
    const obj=JSON.parse(body)
    uniqueKeys(body)
    requireValue(record(obj))
    const fixed=question==null||question===''?'':field(question,450)
    const types=['observations','output','candidates','choices'].filter(key=>Object.hasOwn(obj,key))
    requireValue(types.length===1&&(!providerOnly||types[0]==='output'))
    if(types[0]==='observations'){
      const patch=importedPatch(obj,fixed)
      requireValue(!date||patch.observations.every(row=>row.date===date))
      return patch
    }
    const place=region?field(region,80):'provider-default'
    requireValue(!/[<>@]|:\/\/|www\./iu.test(place))
    if(types[0]==='candidates')return geminiPatch(obj,fixed,place,date)
    if(types[0]==='choices')return sonarPatch(obj,fixed,place,date)
    const patch=responsePatch(obj,fixed,place)
    requireValue(!date||patch.observations[0].date===date)
    return patch
  }catch{throw Error(invalid)}
}
