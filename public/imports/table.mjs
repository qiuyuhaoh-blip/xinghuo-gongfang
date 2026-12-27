import {parseCSV} from '../lab.mjs'
import {matchColumns} from './mapping.mjs'

export const byteLimit=4_000_000
export const messages={
  size:'请选择 UTF-8 CSV 或 TSV，最多 4 MB、100 万字符。',
  header:'请使用查询、落地会话或商品模板，每列只出现一次。',
  privacy:'仅导入模板中的汇总列。请移除客户资料、凭据和额外列。',
  rows:'表格有误。请核对行列、引号及数值，最多 25,000 行。',
  workflow:'请先切换到与表格匹配的流程。',
  sample:'请分开导入示例和实际数据。',
  filtered:'这张查询表没有网址。请确认已按目标页过滤，或改用查询筛选。',
  scope:'请核对统计起止日期、地区或渠道及设备。各行须使用相同范围。',
  page:'请填写完整目标网址，并检查表中是否有完全匹配的落地页。',
  one:'一个落地页只能有一行汇总会话，请先合并同一范围的数据。',
  queries:'请检查每行查询、点击、展示与排名，移除合计和重复查询。',
  product:'请按款式分行，检查来源、选项、实测尺寸与单位。最多 20 款。'
}
export const check=(ok,key)=>{if(!ok)throw Error(messages[key])}

// Never echo a cell in errors. Reject unsupported columns even if other
// columns are usable. Use normalized text for screening, never for output.
export function checkCell(cell){
  const text=cell.normalize('NFKC')
  check(!/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(text)&&cell.length<=2400,'rows')
  check(!/^[=+]|^-(?![-–—]*$|\d)|[<>@]|%(?:25)*40|\b(?:bearer|basic)\s+[a-z0-9._-]{12,}|(?:password|secret|api[_-]?key|token|session[_-]?id|access[_-]?token)\s*[=:]/iu.test(text),'privacy')
  check(!/(?:^|\D)\d{10,19}(?:$|\D)|(?:^|\s)\+?\d{1,3}[- ]?\(?\d{3}\)?[ -]\d{3}[ -]\d{4}\b/u.test(text),'privacy')
}

export function boolean(cell){
  const value=cell.trim().toLowerCase()
  if(['yes','true','1','是','已核实'].includes(value))return true
  if(['no','false','0','否',''].includes(value))return false
  throw Error(messages.rows)
}

// The shared parser tolerates text after a closing quote. During import
// "3"4 must never be accepted as 34, even when the row width still matches.
export function checkQuotes(body,delimiter){
  if(!body.includes('"'))return
  let state='start'
  for(let i=0;i<body.length;i++){
    const c=body[i]
    if(state==='quoted'){
      if(c!=='"')continue
      if(body[i+1]==='"'){i++;continue}
      state='end'
    }else if(c===delimiter||c==='\n')state='start'
    else if(c==='"'){
      check(state==='start','rows')
      state='quoted'
    }else if(c!==' '){
      check(state!=='end','rows')
      state='plain'
    }
  }
  check(state!=='quoted','rows')
}

// Some exports wrap long searches inside a single quoted field. Only this
// dimension allows soft breaks. Check both joined and separated forms so
// wrapping cannot mask an address, a private token or a spreadsheet formula.
function queryText(cell){
  if(!/[\n\u200b]/u.test(cell))return cell
  const clean=cell.replaceAll('\u200b','')
  for(const line of clean.split('\n'))checkCell(line.trim())
  checkCell(clean.replaceAll('\n','').trim())
  return clean.replace(/[ \t]*\n[\n ]*/gu,' ').trim()
}

// Parse once with the same CSV reader as the local workbench. The first
// non-empty line must be a header, never arbitrary customer metadata.
export function readTable(text){
  check(typeof text==='string'&&text.length>0&&text.length<=1_000_000&&
    new TextEncoder().encode(text).length<=byteLimit,'size')
  const body=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/^(?:[ \t]*\n)+/u,'')
  const header=body.split('\n',1)[0]
  check(header&&header.length<=8000,'header')
  for(const delimiter of [',','\t',';']){
    if(!header.includes(delimiter))continue
    let columns
    try{columns=parseCSV(header,delimiter)[0]}catch{continue}
    if(!columns?.length)continue
    const match=matchColumns(columns)
    if(!match)continue
    const {kind,columns:keys}=match
    check(keys.every(Boolean),'privacy')
    check(new Set(keys).size===keys.length,'header')
    checkQuotes(body,delimiter)
    let data
    try{data=parseCSV(body,delimiter)}catch{throw Error(messages.rows)}
    const [headers,...rows]=data
    check(rows.length>0&&headers.length===keys.length,'rows')
    let sample,normalized=0
    const query=keys.indexOf('query')
    const records=rows.map(row=>{
      check(row.length===keys.length,'rows')
      const original=row[query]
      if(kind==='gsc'&&query>=0){
        const clean=queryText(row[query])
        if(clean!==row[query])normalized++
        row[query]=clean
      }
      row.forEach(checkCell)
      const record=Object.fromEntries(keys.map((key,i)=>[key,row[i]]))
      if(query>=0&&record.query!==original)record.originalQuery=original
      const fictional=boolean(record.sample??'')
      check(sample===undefined||sample===fictional,'sample')
      sample=fictional
      return record
    })
    return {kind,columns:keys,hasPage:keys.includes('path'),sample,rows:records.length,headers,records,normalized}
  }
  throw Error(messages.header)
}

export function detectTable(text){
  const {kind,columns,hasPage,sample,rows,records}=readTable(text)
  const blank=columns.filter(key=>records.every(row=>!row[key]))
  return {kind,columns,hasPage,sample,rows,blank}
}
