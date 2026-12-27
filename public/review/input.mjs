// Strict, shared file boundary. Never infer a page or an attribution model
// from a filename. A failed import cannot partially replace an earlier batch.
import {atRecord} from './issues.mjs'
import {uniqueKeys} from '../workflow-input.mjs'
import {parseCSV} from '../lab.mjs'
import {checkQuotes} from '../imports/table.mjs'

export const invalid='请核对文件、列名、数值和目标网址。仅导入脱敏汇总或已核对的回答。'
export const columns={
  search:'start,end,url,market,device,clicks,impressions,position',
  orders:'start,end,url,channel,device,market,attribution,sessions,orders,revenue,currency,convertingSessions',
  geo:'date,engine,region,mode,question,answer,citations,correct,id'
}
const required={search:['url','start','end','market','device','clicks','impressions'],
  orders:['url','start','end','market','device','attribution','channel','orders','currency'],
  geo:['date','engine','region','mode','question','answer','citations']}
const keys=Object.keys(columns)
export const requireValid=value=>{if(!value)throw Error(invalid)}
export function clean(value,max=2400){
  requireValid(typeof value==='string'&&value.length<=max)
  const text=value.trim().normalize('NFKC')
  requireValid(!/[\p{Cc}\p{Cf}]|@|%(?:25)*40|^\s*[=+]|(?:secret|password|token|api[_-]?key)\s*[:=]|\bBearer\s+\S+/iu.test(text))
  return value.trim()
}
export function day(s){
  requireValid(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s)
  return Date.parse(s)/86400000
}
export function target(s){
  try{
    const raw=clean(s,2000)
    requireValid(/^https?:\/\/[^/\s]+/i.test(raw)&&!/[?#\s\\]/.test(raw))
    const url=new URL(raw)
    requireValid(!url.username&&!url.password&&!url.port&&url.hostname.includes('.'))
    return url.href
  }catch{throw Error(invalid)}
}
function checkedKeys(kind,names){
  const allow=columns[kind].split(',')
  requireValid(names.every(name=>allow.includes(name))&&new Set(names).size===names.length&&required[kind].every(k=>names.includes(k)))
}
export function validateRows(kind,rows){
  requireValid(Object.hasOwn(columns,kind)&&Array.isArray(rows)&&rows.length<=(kind==='geo'?2500:500))
  rows.forEach((row,index)=>atRecord(kind,index,()=>{
    requireValid(row&&Object.getPrototypeOf(row)===Object.prototype)
    const names=Object.keys(row)
    if(kind==='geo'&&!names.includes('citations'))names.push('citations')
    checkedKeys(kind,names)
    for(const [key,value] of Object.entries(row)){
      if(value==null)continue
      if(key==='citations'&&Array.isArray(value)){
        requireValid(value.length<=100)
        value.forEach(item=>clean(item,2000))
      }else if(typeof value==='string'){
        const text=key==='answer'?value.replace(/[\r\n\t]/g,' '):value
        clean(text,['answer','citations'].includes(key)?16000:2400)
      }else requireValid(Number.isFinite(value)||key==='correct'&&typeof value==='boolean')
    }
  }))
  return rows
}
export function validateInput(input){
  requireValid(input&&Object.getPrototypeOf(input)===Object.prototype&&
    Object.keys(input).every(k=>[...keys,'url','changedAt','question','brand','sample','cutoffSource'].includes(k)))
  const url=target(input.url)
  day(input.changedAt)
  if(Object.hasOwn(input,'cutoffSource'))requireValid(['historical','provided'].includes(input.cutoffSource))
  if(input.sample!=null)requireValid(typeof input.sample==='boolean')
  if(input.question!=null)clean(input.question,450)
  if(input.brand!=null)clean(input.brand,120)
  for(const kind of keys)if(Object.hasOwn(input,kind))validateRows(kind,input[kind])
  return {...input,url}
}
export function decodeInput(text){
  try{
    requireValid(text.length<=8_000_000)
    uniqueKeys(text)
    return validateInput(JSON.parse(text))
  }catch(error){throw error.issue?error:Error(invalid)}
}
export function decodeTable(text){
  try{
    requireValid(typeof text==='string'&&text.length<=4_000_000)
    const body=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
    const header=body.split('\n',1)[0]
    const delimiter=header.includes('\t')?'\t':','
    checkQuotes(body,delimiter)
    const [fields,...data]=parseCSV(body,delimiter)
    const kind=keys.find(key=>required[key].every(k=>fields.includes(k)))
    requireValid(kind&&data.length)
    checkedKeys(kind,fields)
    const rows=data.map((row,index)=>atRecord(kind,index,()=>{
      requireValid(row.length===fields.length)
      return Object.fromEntries(fields.map((key,i)=>[key,row[i]]))
    }))
    return {kind,rows:validateRows(kind,rows)}
  }catch(error){throw error.issue?error:Error(invalid)}
}
export function mergeSources(original,sources){
  const patch={}
  for(const {kind,rows} of sources){
    requireValid(Object.hasOwn(columns,kind)&&!Object.hasOwn(patch,kind))
    patch[kind]=validateRows(kind,rows)
  }
  return {...original,...patch}
}
