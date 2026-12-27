import {panels,validatePanel} from './diagnostics.mjs'
import {outcomeLimits} from './outcomes.mjs'
import {workflows,sampleInput} from './workflow.mjs'

export const inputByteLimit=8_000_000
const invalid='请检查输入 JSON 的字段、类型或长度。'
const wrongFlow='请切换到文件对应的搜索流程，再导入输入 JSON。'
const sizeError='请使用不超过 8 MB 的 UTF-8 输入 JSON。'
const requireValue=(ok,message=invalid)=>{if(!ok)throw Error(message)}
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const hasText=(v,limit=450)=>typeof v==='string'&&v.length<=limit&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v)
const responseFields=new Set(['engine','date','region','mode','answer','citations','correct','id','question'])
const lengths={...outcomeLimits,url:2000,page:1_000_000,gsc:1_000_000,brand:120,engine:100,region:80,mode:80,id:80,answer:16_000,date:10}
const example=sampleInput('search')

function validAddress(value){
  if(!hasText(value,2000)||!/^https?:\/\/\S+$/i.test(value.trim()))return false
  try{
    const url=new URL(value)
    return !url.username&&!url.password
  }catch{return false}
}

// JSON.parse retains only the last of two identical keys. Check the original keys
// before a conflicting field can silently overwrite a user's exported material.
export function uniqueKeys(text){
  const seen=[]
  for(let i=0;i<text.length;i++){
    if(text[i]==='{'){seen.push(new Set());continue}
    if(text[i]==='}'){seen.pop();continue}
    if(text[i]!=='"')continue
    const start=i++
    while(i<text.length&&text[i]!=='"'){if(text[i]==='\\')i++;i++}
    let j=i+1
    while(j<text.length&&/\s/.test(text[j]))j++
    if(text[j]!==':')continue
    const key=JSON.parse(text.slice(start,i+1)),fields=seen.at(-1)
    requireValue(fields&&!fields.has(key),'输入 JSON 含重复字段，请检查原文件。')
    fields.add(key)
  }
}

function checkObservation(row,question){
  requireValue(object(row))
  for(const [key,value] of Object.entries(row)){
    requireValue(responseFields.has(key))
    if(key==='correct'){requireValue(value===null||typeof value==='boolean');continue}
    if(key==='citations'){
      requireValue(Array.isArray(value)&&value.length<=100&&value.every(validAddress))
      continue
    }
    requireValue(hasText(value,lengths[key]))
    if(key==='question')requireValue(typeof question==='string'&&value.trim()===question.trim(),'回答与固定问题不一致，请拆分不同题目。')
    if(key==='date'&&value)requireValue(/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value,'采样日期须为有效的 YYYY-MM-DD。')
    // Single-line controls would silently drop newlines.
    if(key!=='answer')requireValue(!/[\r\n]/.test(value))
  }
}

// This is a draft import. Allow missing required fields, never run the analyst,
// and accept only fields that are representable by the current workflow.
export function parseWorkflowInput(id,text,filename=''){
  requireValue(Object.hasOwn(workflows,id),wrongFlow)
  requireValue(typeof text==='string'&&text.length<=inputByteLimit&&new TextEncoder().encode(text).length<=inputByteLimit,sizeError)
  const tag=filename.match(/^(search|geo|seo|queries)\.input(?: \(\d+\))?\.json$/i)?.[1]
  requireValue(!tag||tag.toLowerCase()===id,wrongFlow)
  requireValue(!/\.result(?: \(\d+\))?\.json$/i.test(filename),'请选择输入 JSON，结果 JSON 无法还原原始材料。')
  let data
  try{data=JSON.parse(text)}catch{throw Error(sizeError)}
  requireValue(object(data))
  requireValue(!Object.hasOwn(data,'facts')&&!Object.hasOwn(data,'steps'),'请选择输入 JSON，结果 JSON 无法还原原始材料。')
  const allowed=workflows[id].inputs
  for(const [key,value] of Object.entries(data)){
    requireValue(Object.hasOwn(allowed,key),Object.hasOwn(workflows.search.inputs,key)?wrongFlow:invalid)
    if(Object.hasOwn(panels,key))continue
    if(key==='sample'||key==='headerNoindex'){requireValue(typeof value==='boolean');continue}
    if(key==='observations'){
      requireValue(Array.isArray(value)&&value.length<=100)
      value.forEach(row=>checkObservation(row,data.question))
      continue
    }
    requireValue(hasText(value,lengths[key]))
    if(key!=='page'&&key!=='gsc')requireValue(!/[\r\n]/.test(value))
    if(key==='url'&&value.trim())requireValue(validAddress(value),'请检查网址，需为不含账号和密码的完整 HTTP(S) 地址。')
  }
  requireValue(Object.keys(panels).some(k=>Object.hasOwn(data,k))||Object.values(data).some(v=>typeof v==='string'&&v.trim()||Array.isArray(v)&&v.some(row=>Object.keys(row).length)))
  uniqueKeys(text)
  for(const key of Object.keys(panels))validatePanel(key,data)
  const sample=data.sample===true||data.url?.trim()===example.url||data.page===example.page||data.gsc===example.gsc||
    [data.page,data.gsc,data.scope].some(value=>/模拟/.test(value?.slice(0,500)))
  return {input:data,sample}
}

export async function readWorkflowInput(id,file){
  requireValue(file.size>0&&file.size<=inputByteLimit&&/\.json$/i.test(file.name),sizeError)
  let text
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}
  catch{throw Error(sizeError)}
  return parseWorkflowInput(id,text,file.name)
}
