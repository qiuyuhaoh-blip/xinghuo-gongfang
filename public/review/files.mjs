import {uniqueKeys} from '../workflow-input.mjs'
import {requireValid,decodeInput,decodeTable,mergeSources,target,validateInput,invalid} from './input.mjs'
import {isDaily,dailyOrders,dailyOrderContext} from './daily-orders.mjs'
import {fromExport,isExport} from './gsc-export.mjs'

// Only a CLI receipt tied to the same target and question may append rows.
// A normal review JSON is a full replacement and always goes through preview.
export function readReviewJSON(text,original,receiptOnly=false){
  let data
  try{uniqueKeys(text);data=JSON.parse(text)}catch{throw Error(invalid)}
  if(!receiptOnly&&data?.source!=='local-corpus')return decodeInput(text)
  requireValid(data?.source==='local-corpus'&&data.ok===true&&data.usesModel===true&&
    Object.keys(data).every(k=>['source','url','rows','ok','usesModel'].includes(k)))
  requireValid(Array.isArray(data.rows)&&data.rows.length>0&&data.rows.length<=2)
  requireValid(target(data.url)===target(original.url))
  const question=original.question?.trim()||original.geo?.[0]?.question||data.rows[0]?.question
  for(const row of data.rows){
    requireValid(row?.mode==='local-corpus'&&row.region==='local'&&row.question===question&&
      typeof row.engine==='string'&&row.engine.startsWith('Ollama/')&&Array.isArray(row.citations)&&
      typeof row.answer==='string'&&!!row.answer&&!Object.hasOwn(row,'correct'))
  }
  return validateInput({...original,question,geo:[...original.geo||[],...data.rows]})
}

// Route by content, not by filename. Files from a single selection must
// validate together before the in-memory draft can be replaced.
export async function readFiles(files,original){
  requireValid(files.length>0&&files.length<=5&&files.reduce((n,f)=>n+f.size,0)<=8000000)
  const texts=await Promise.all(files.map(async file=>new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())))
  if(files.length===1&&(/\.json$/i.test(files[0].name)||texts[0].trimStart().startsWith('{')))return readReviewJSON(texts[0],original)
  const daily=texts.find(isDaily)
  if(daily&&(files.length===1||original.cutoffSource==='historical'))original=dailyOrderContext(daily,original)
  if(!original.url||!original.changedAt)throw Error('先填网址和日期，再选择表格。')
  const native=[],tables=[]
  for(const text of texts){
    if(isDaily(text))tables.push(dailyOrders(text,original))
    else if(isExport(text))native.push(text)
    else tables.push(decodeTable(text))
  }
  if(native.length)tables.push(fromExport(native,original))
  return mergeSources(original,tables)
}
