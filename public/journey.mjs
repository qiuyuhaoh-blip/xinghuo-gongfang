// Counts represent distinct sessions containing each event. The sets can
// overlap, so neither subtraction nor multiplication yields a customer path.
const stages={
  viewedProductSessions:'浏览商品的会话',viewedCollectionSessions:'浏览集合的会话',
  anyCommerceSessions:'浏览商品或集合的会话（去重）',bounces:'跳出会话',
  addToCartSessions:'加购会话',checkoutSessions:'进入结账的会话',completedSessions:'完成购买的会话'
}
const keys=Object.keys(stages)
export const journeyLabels=Object.freeze({
  journey:'落地后的购买路径',sessions:'落地会话总数',pageScope:'单页统计',
  groupScope:'路径分组汇总，不能归给单页',...stages,
  ...Object.fromEntries(keys.map(k=>[k+'Rate',stages[k]+' (%)']))
})
export const journeyErrors=Object.freeze({
  fields:'请检查购买路径字段。只接受指定的范围和会话数，不接受事件次数。',
  counts:'请填写非负整数会话数，每项不能超过落地会话数。缺失指标请省略。',
  union:'去重会话数不能小于任一分项，也不能超过两个分项之和。',
  scope:'请按日期起止、渠道及筛选条件、设备、落地路径的顺序填写，用竖线分隔。',
  target:'单页须匹配完整网址及参数。分组须用包含该页、以斜杠结尾的非根路径。'
})
export const journeyReasons=Object.freeze({
  journeyMissing:'至少一期缺少购买路径数据。',
  journeyTarget:'请使用相同的落地页类型和相同的单页或分组范围。',
  journeyFilters:'请保持渠道、设备和其他会话筛选条件一致。',
  journeyDates:'两期须按先后顺序排列，天数相同且互不重叠。',
  journeyZero:'至少一期没有落地会话，无法比较各环节占比。'
})
export const journeyActions=Object.freeze({
  collect_sessions:'没有落地会话。核对渠道和落地路径筛选，再检查会话追踪。',
  collect_stages:'补齐商品浏览、加购、结账和购买会话。缺失项保持未测。',
  check_events:'核对事件记录和快捷购买路径。各环节可能出现在不同会话中。',
  test_product_links:'先检查商品入口。在相关内容旁测试一个直达商品的链接，复查商品浏览占比和加购会话。',
  test_cart:'已有商品浏览，未记录加购。按设备实测选项、库存和加购按钮，核对事件。',
  test_checkout:'有加购，未记录进入结账。检查购物车的费用说明、结账入口和追踪。',
  test_completion:'有结账，未记录购买。核对支付、配送限制和购买事件。',
  repeat_window:'保留当前版本，用同样的筛选条件和等长时段复查各环节。'
})
export const journeyNotes=Object.freeze({
  independent:'各项均占落地会话总数，可能重叠。无法推断先后顺序或流失人数。',
  discovery:'若商品浏览占比不高于 5% 且无加购，优先排查入口。5% 仅用于排序。',
  sparse:'不足 30 次落地会话。先核实记录，扩大样本后再判断。',
  unknown:'未测'
})

const allowed=new Set(['scope','kind','landingType','sessions',...keys])
const requireField=(ok,key)=>{if(!ok)throw Error(journeyErrors[key])}
const unknown=/^(?:[-–—?]+|n\/?a|null|none|unknown|\(not set\)|未指定|未知|未测|不明)$/iu
const unsafe=/[\u0000-\u001f\u007f\u2028\u2029]/u

function address(value,base){
  requireField(typeof value==='string'&&value.length<=2400&&!/[\s\\]/u.test(value)&&!unsafe.test(value),'target')
  const absolute=/^https?:\/\/[^/]/i.test(value)
  requireField(absolute||base&&/^\/(?!\/)/.test(value),'target')
  const path=value.split(/[?#]/,1)[0]
  requireField(!/(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(path),'target')
  let result
  try{result=new URL(value,base)}catch{throw Error(journeyErrors.target)}
  requireField(!result.username&&!result.password,'target')
  result.hash=''
  return result
}
function readScope(scope,kind,url){
  requireField(typeof scope==='string'&&scope.length<=2400&&!unsafe.test(scope),'scope')
  const parts=scope.split('|').map(s=>s.trim())
  requireField(parts.length===4&&parts.every(v=>v&&!unknown.test(v)),'scope')
  const [period,channel,device,path]=parts
  const dates=period.match(/^(\d{4}-\d\d-\d\d)\.\.(\d{4}-\d\d-\d\d)$/)?.slice(1)
  requireField(dates?.every(d=>Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d),'scope')
  const [start,end]=dates.map(d=>Date.parse(d))
  requireField(start<=end,'scope')
  const page=address(url)
  requireField(!path.includes('#'),'target')
  const target=address(path,page)
  if(kind==='group'){
    requireField(/^\/(?!\/)[^?#]+\/$/.test(path)&&!/%2f|%5c/i.test(path)&&page.pathname.startsWith(target.pathname),'target')
  }else requireField(target.href===page.href,'target')
  return {target:target.href,start,end,channel,device}
}

// Heuristics order checks, never attribute a sale to a keyword or estimate
// lost orders. A verified zero is required to diagnose a missing stage.
function diagnose(sessions,counts,landingType){
  const {viewedProductSessions:product,anyCommerceSessions:any,addToCartSessions:cart,
    checkoutSessions:checkout,completedSessions:paid}=counts
  if(!sessions)return ['no_sessions','collect_sessions']
  if((landingType==='product'&&(product===0||any===0))||
     (cart===0&&(checkout>0||paid>0))||(checkout===0&&paid>0))return ['verify_events','check_events']
  if(checkout>0&&paid===0)return ['completion','test_completion']
  if(cart>0&&checkout===0)return ['checkout','test_checkout']
  if(cart===0){
    if(landingType!=='product'&&(any===0||product!==null&&product/sessions<=0.05))return ['product_discovery','test_product_links']
    if(product>0)return ['add_to_cart','test_cart']
  }
  if(paid>0)return ['monitor','repeat_window']
  return ['measure','collect_stages']
}
export function evaluateJourney(raw,url){
  if(raw===undefined)return null
  requireField(raw&&typeof raw==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(raw))&&
    Object.keys(raw).every(k=>allowed.has(k)),'fields')
  const {kind='page',scope,landingType='other',sessions}=raw
  requireField(['page','group'].includes(kind)&&['guide','product','other'].includes(landingType),'fields')
  const {target}=readScope(scope,kind,url)
  requireField(Number.isSafeInteger(sessions)&&sessions>=0,'counts')
  const counts={},rates={},missing=[]
  for(const key of keys){
    const value=raw[key]??null
    requireField(value===null||Number.isSafeInteger(value)&&value>=0&&value<=sessions,'counts')
    counts[key]=value
    if(value===null)missing.push(key)
    rates[key]=value!==null&&sessions?value/sessions:null
  }
  const {anyCommerceSessions:union,viewedProductSessions:p,viewedCollectionSessions:c}=counts
  if(union!==null)requireField(union>=Math.max(p??0,c??0)&&(p===null||c===null||union<=p+c),'union')
  const [diagnosis,action]=diagnose(sessions,counts,landingType)
  return {kind,scope:scope.trim(),target,landingType,sessions,counts,rates,missing,
    diagnosis,action,lowSample:sessions>0&&sessions<30}
}

const skip=reason=>({state:'skipped',reason})
export function compareJourneys(a,b,url){
  if(!a||!b)return skip('journeyMissing')
  if(a.kind!==b.kind||a.landingType!==b.landingType||a.target!==b.target)return skip('journeyTarget')
  let first,second
  try{
    first=readScope(a.scope,a.kind,url)
    second=readScope(b.scope,b.kind,url)
  }catch(error){
    return skip(error.message===journeyErrors.target?'journeyTarget':'journeyFilters')
  }
  if(first.target!==a.target||second.target!==b.target)return skip('journeyTarget')
  if(first.channel!==second.channel||first.device!==second.device)return skip('journeyFilters')
  if(first.end>=second.start||first.end-first.start!==second.end-second.start)return skip('journeyDates')
  if(!a.sessions||!b.sessions)return skip('journeyZero')
  const rows=[{key:'sessions',before:a.sessions,after:b.sessions}],missing=[]
  for(const key of keys){
    const before=a.counts[key],after=b.counts[key]
    if(before===null||after===null){missing.push(key);continue}
    rows.push({key,before,after},{key:key+'Rate',before:before/a.sessions,after:after/b.sessions})
  }
  return {state:'compared',context:{kind:a.kind,beforeScope:a.scope,afterScope:b.scope,lowSample:a.lowSample||b.lowSample},rows,missing}
}

// Return plain text. The caller escapes it for the selected output format.
export function journeyLines(result,t=k=>k){
  if(!result)return []
  const {kind,scope,sessions,counts,rates,lowSample,diagnosis,action}=result
  const label=k=>t(journeyLabels[k])
  const lines=[label(kind==='group'?'groupScope':'pageScope')+' · '+scope,
    label('sessions')+' '+sessions,t(journeyActions[action])]
  if(lowSample)lines.push(t(journeyNotes.sparse))
  if(diagnosis==='product_discovery')lines.push(t(journeyNotes.discovery))
  for(const key of keys){
    const rate=rates[key]
    const value=counts[key]===null?t(journeyNotes.unknown):rate===null?String(counts[key]):
      counts[key]+' / '+sessions+' ('+(rate*100).toFixed(2)+'%)'
    lines.push(label(key)+' · '+value)
  }
  lines.push(t(journeyNotes.independent))
  return lines
}
