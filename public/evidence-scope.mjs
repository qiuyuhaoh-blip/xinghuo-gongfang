// Parse the measurement contract once for query triage, commercial screening
// and comparisons. A free-form label can identify a table, never a landing URL.
const unknown=/^(?:[-–—?]+|n\/?a|none|null|unknown|undefined|unspecified|\(?not set\)?|未指定|未知|未测|未測|不明|미지정|desconocido|inconnu|unbekannt|desconhecido)$/iu

export function queryPeriod(scope,{legacy=false}={}){
  if(typeof scope!=='string'||/[\p{Cc}\p{Cf}]/u.test(scope))return null
  const tokens=scope.split('|').map(s=>s.trim())
  if(tokens.length!==4||tokens.some(s=>!s||!legacy&&unknown.test(s)))return null
  const dates=tokens[0].match(/^(\d{4}-\d\d-\d\d)\.\.(\d{4}-\d\d-\d\d)$/)?.slice(1)
  if(!dates||!dates.every(s=>Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s))return null
  const [start,end]=dates.map(s=>Date.parse(s))
  return start<=end?{start,end,filters:JSON.stringify(tokens.slice(1))}:null
}

// null = attribution unavailable (including whole-site exports).
// false = an explicit filter resolves to another page.
export function matchesPage(scope,url){
  if(!url||!queryPeriod(scope))return null
  const filter=scope.split('|')[3].trim()
  if(!/^(?:https?:\/\/[^/]|\/(?!\/))/iu.test(filter)||/[\s\\#*]/u.test(filter)||
     /\/(?:\.|%2e){1,2}(?:[/?]|$)/iu.test(filter)||/%(?![\da-f]{2})/iu.test(filter))return null
  try{
    const target=new URL(url),link=new URL(filter,target)
    if(link.username||link.password||!['http:','https:'].includes(link.protocol))return null
    target.hash=''
    return link.href===target.href
  }catch{return null}
}

export const unassigned='查询仅用于筛选。请按目标页精确过滤后重新导出，填写日期、市场、设备和完整网址或路径，再判断是否改稿。'
export const rowLimit='查询表恰有 1,000 行，可能已达导出上限。请核对筛选范围，不要把可见行当作全量。'
export const queryLimitNote='原始查询表达到 1,000 行，明细可能不完整。'
export const pageLimitNote='原始页面表达到 1,000 行，明细可能不完整。'
export const omittedNote='{0} 行已在导入时略过，不计入当前筛选。'
export function coverageNotes({possibleTruncation,coverage},translate=(text,n)=>text.replace('{0}',n)){
  const notes=[]
  if(possibleTruncation)notes.push(translate(coverage?queryLimitNote:rowLimit))
  if(coverage?.listedPages>=1000)notes.push(translate(pageLimitNote))
  if(coverage?.omitted)notes.push(translate(omittedNote,coverage.omitted))
  return notes
}
