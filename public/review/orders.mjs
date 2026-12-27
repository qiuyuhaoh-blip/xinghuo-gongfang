// Compare attributed order aggregates, never session-event counts. No browser,
// network, currency conversion, or store account dependencies.
import {atRecord} from './issues.mjs'

export const orderExample=`start,end,url,channel,device,market,attribution,sessions,orders,revenue,currency,convertingSessions
2026-01-04,2026-01-31,https://desk.example/guides/lighting,organic,mobile,US,last_click,400,12,720,USD,11
2026-02-02,2026-03-01,https://desk.example/guides/lighting,organic,mobile,US,last_click,800,18,990,USD,16
`

export const orderTerms=Object.freeze({
  fields:'订单表只接受汇总列，请检查列名和格式。',
  dates:'请使用有效日期 YYYY-MM-DD，结束日不能早于开始日。',
  unfinished:'订单只接受已结束的自然日，请检查今天及未来的日期。',
  gap:'两期必须紧邻分隔日。前期截至前一天，后期从次日开始。',
  collapse:'归因订单骤降。请立即核对采集、支付与结账、库存及归因配置，再判断原因。',
  target:'请填写完整的公开网页地址，不要带账号、参数或片段。',
  counts:'请使用非负整数。购买会话数不能超过落地会话数或订单数。',
  amount:'收入用小数点，最多保留四位小数。币种用三位字母代码，金额未知时留空。',
  waiting:'等待可比的订单数据',
  needed:'请提供目标网址、生效日期和两期已归因的订单汇总。',
  windows:'生效日不计入任一期。前后各提供一行等长时段的汇总。',
  scope:'核对目标页、渠道、设备、市场、归因方式和币种，两期必须一致。',
  ambiguous:'同组同长度有多个候选时段，请只保留一对。未自动选择或相加。',
  missing:'缺少明确的归因订单数，不能用购买会话或结账次数代替。',
  skipped:'有数据未参与对比',
  matched:'已对比 {0} 组归因订单',
  groups:'各组独立展示，不合计重叠时段或不同口径的结果。',
  context:'{0} 天 · {1} 至 {2} → {3} 至 {4}',
  limits:'前后变化不能证明因果。请核对退款、促销、库存和归因窗口。',
  sparse:'至少一期不足 30 次会话或 5 笔订单，样本较小。先扩大观察窗口。',
  incomplete:'缺少收入或有效会话分母，相关指标保留未测。',
  sessions:'落地会话',orders:'归因订单',revenue:'归因收入',ordersPer100:'每百次会话订单数',
  revenuePerOrder:'平均每笔归因收入',
  noOrderBase:'至少一期的订单数为零，两期平均每笔归因收入均保留未测。',
  revenueDrop:'订单增加，但归因总收入下降。先核对实收金额、退款、折扣和商品组合。',
  revenuePerSession:'每次会话收入',convertingSessions:'购买会话',conversionRate:'购买会话占比',
  points:'百分点',unknown:'未测',
  inspectTraffic:'订单增加，但每百次会话订单数没有上升。先核对流量构成和落地后的购买路径。',
  inspectValue:'每次会话收入下降。先核对折扣、退款和商品组合，再考虑扩大投入。',
  inspectPath:'每百次会话订单数下降。按设备核对商品入口、加购和结账记录。',
  observe:'保留改动记录，用相同口径再核对一个等长时段和实际订单。',
  split:'分别检查各组的订单和每次会话收入，再决定下一项测试。'
})
const L=orderTerms
const fields=['url','channel','device','market','attribution','currency']
const columns=new Set([...fields,'start','end','sessions','orders','convertingSessions','revenue'])
const chinese=(key,...values)=>key.replace(/\{(\d+)\}/gu,(_,i)=>values[i])
const unknown=/^(?:[-–—?]+|n\/?a|null|none|unknown|undefined|\(not set\)|未指定|未知|未测|不明)$/iu
const missing=value=>value==null||typeof value==='string'&&(!value.trim()||unknown.test(value.trim()))
const day=86400000

// A standalone CSV has no timezone. Use the local calendar unless a
// reconciled report supplies its own validated source timezone.
export function orderToday(timeZone){
  const now=new Date()
  if(!timeZone)return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
  const parts=new Intl.DateTimeFormat('en',{year:'numeric',month:'2-digit',day:'2-digit',timeZone}).formatToParts(now)
  return ['year','month','day'].map(key=>parts.find(p=>p.type===key).value).join('-')
}
function date(value,error){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/u.test(value)||
    !Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)error(L.dates)
  return value
}
function address(value,error){
  if(typeof value!=='string'||value.length>2000||!/^https?:\/\/[^/]/iu.test(value)||
    /[\s?#@\\\p{Cc}\p{Cf}]|%(?:25)*(?:23|3f|40)|(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/iu.test(value))error(L.target)
  let url
  try{url=new URL(value)}catch{error(L.target)}
  if(url.username||url.password)error(L.target)
  return url.href
}
function dimension(value,error){
  if(missing(value))return null
  if(typeof value!=='string'||value.length>120||
    /[<>@|\p{Cc}\p{Cf}\u2028\u2029]|^\s*[+=]|(?:token|secret|password|api[_-]?key)\s*[:=]/iu.test(value.normalize('NFKC')))error(L.fields)
  return value.trim()
}
function numeric(value,money,error){
  if(missing(value))return null
  const pattern=money?/^-?\d+(?:\.\d{1,4})?$/u:/^\d+$/u
  if(!['string','number'].includes(typeof value)||!pattern.test(String(value).trim())||
    Math.abs(Number(value))>(money?450000000000:Number.MAX_SAFE_INTEGER))error(money?L.amount:L.counts)
  return Number(value)
}

function parse(row,error,today){
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(key=>!columns.has(key)))error(L.fields)
  const start=date(row.start,error),end=date(row.end,error)
  if(end<start)error(L.dates)
  if(end>=today)error(L.unfinished)
  const scope={url:address(row.url,error)}
  for(const key of fields.slice(1))scope[key]=dimension(row[key],error)
  if(scope.currency){
    if(!/^[A-Za-z]{3}$/u.test(scope.currency))error(L.amount)
    scope.currency=scope.currency.toUpperCase()
  }
  const value={start,end}
  for(const k of ['sessions','orders','convertingSessions','revenue'])value[k]=numeric(row[k],k==='revenue',error)
  const {orders,sessions,convertingSessions,revenue}=value
  if(convertingSessions!=null&&[sessions,orders].some(n=>n!=null&&convertingSessions>n))error(L.counts)
  value.ordersPer100=sessions&&orders!=null?100*orders/sessions:null
  value.revenuePerSession=sessions&&revenue!=null?revenue/sessions:null
  value.conversionRate=sessions&&convertingSessions!=null?convertingSessions/sessions:null
  return {scope,days:(Date.parse(end)-Date.parse(start))/day+1,value}
}

// Keep the currency's standard precision and up to four input decimals.
// Formatting here never rounds the inputs used by the calculated metrics.
function currencyFormat(currency){
  const formatter=new Intl.NumberFormat('en',{style:'currency',currency,useGrouping:false,maximumFractionDigits:4})
  return value=>formatter.formatToParts(value).filter(p=>p.type!=='currency'&&p.type!=='literal')
    .map(p=>p.value).join('')+' '+currency
}
function display(key,value,money,change,t){
  if(value==null)return t(L.unknown)
  const positive=change&&value>0?'+':''
  if(key==='conversionRate')return positive+(100*value).toFixed(2)+(change?' '+t(L.points):'%')
  if(key==='revenue'||key==='revenuePerSession'||key==='revenuePerOrder')return positive+money(value)
  return positive+(key==='ordersPer100'?value.toFixed(2):String(value))
}
function describe(group,t){
  const {scope,before,after,days}=group
  return [scope.market,scope.channel,scope.device,scope.attribution,scope.currency,
    t(L.context,days,before.start,before.end,after.start,after.end)].join(' · ')
}

function followUp(delta){
  if(delta.orders>0&&delta.revenue!=null&&delta.revenue<0)return L.revenueDrop
  if(delta.orders>0&&delta.ordersPer100!=null&&delta.ordersPer100<=0)return L.inspectTraffic
  if(delta.revenuePerSession<0)return L.inspectValue
  if(delta.ordersPer100<0)return L.inspectPath
  return L.observe
}
function compare(bucket,t){
  const {scope,days,first,second,overlap}=bucket
  const skip=reason=>({scope,days,state:'waiting',reason})
  if(first.length>1||second.length>1)return skip('ambiguous')
  if(overlap||first.length!==1||second.length!==1)return skip('windows')
  const [before]=first,[after]=second
  if(Date.parse(after.start)-Date.parse(before.end)!==2*day)return skip('gap')
  if(before.orders==null||after.orders==null)return skip('missing')
  const delta={}
  const keys=['sessions','orders','ordersPer100','revenue','revenuePerSession','revenuePerOrder']
  const money=currencyFormat(scope.currency)
  const comparable=[before,after].every(v=>v.revenue!=null&&v.orders>0)
  for(const period of [before,after])period.revenuePerOrder=comparable?period.revenue/period.orders:null
  if(before.convertingSessions!=null||after.convertingSessions!=null)keys.push('convertingSessions','conversionRate')
  const metrics=keys.map(key=>{
    const format=(v,change=false)=>display(key,v,money,change,t)
    delta[key]=before[key]==null||after[key]==null?null:
      Number((after[key]-before[key]).toFixed(key==='revenue'?4:12))
    return {label:t(L[key]),before:format(before[key]),after:format(after[key]),delta:format(delta[key],true)}
  })
  const lowSample=[before,after].some(v=>v.sessions!=null&&v.sessions<30||v.orders<5)
  // Triage heuristic only. A zero can be a broken measurement. Keep the
  // low-sample flag, but do not tell the merchant to wait before checking.
  const orderCliff=before.orders>=5&&after.orders<=before.orders/5
  return {scope,days,state:'compared',before,after,delta,metrics,lowSample,orderCliff,
    next:t(orderCliff?L.collapse:lowSample?L.sparse:followUp(delta))}
}

// Each cohort and period length is independent. Never pool overlapping slices,
// silently choose the closest period or turn unobserved values into zeros.
export function reviewOrders(rows=[],{url,changedAt}={},t=chinese){
  const error=message=>{throw Error(t(message))}
  if(!Array.isArray(rows)||rows.length>25000)error(L.fields)
  const wait=(reason,groups=[],warnings=[])=>({state:'waiting',headline:t(L.waiting),explanation:t(reason),
    next:t(reason===L.windows?L.scope:L.windows),metrics:[],groups,warnings})
  if(!rows.length||missing(url)||missing(changedAt))return wait(L.needed)
  const target=address(url,error),change=date(changedAt,error)
  const buckets=new Map(),notes=new Set(),today=orderToday()
  for(const [index,row] of rows.entries()){
    const {scope,days,value}=atRecord('orders',index,()=>parse(row,error,today))
    if(scope.url!==target||Object.values(scope).includes(null)){notes.add(L.scope);continue}
    const key=JSON.stringify([scope,days])
    if(!buckets.has(key))buckets.set(key,{scope,days,first:[],second:[],overlap:false})
    const group=buckets.get(key)
    if(value.end<change)group.first.push(value)
    else if(value.start>change)group.second.push(value)
    else group.overlap=true
  }
  const groups=Array.from(buckets.values(),group=>compare(group,t))
  const matched=groups.filter(g=>g.state==='compared')
  const scopedWarnings=[]
  for(const g of groups){
    if(g.reason)notes.add(L[g.reason])
    else{
      if(g.orderCliff){
        if(matched.length>1)scopedWarnings.push(describe(g,t)+' · '+t(L.collapse))
      }else if(g.lowSample)notes.add(L.sparse)
      if(followUp(g.delta)===L.revenueDrop){
        if(matched.length>1)scopedWarnings.push(describe(g,t)+' · '+t(L.revenueDrop))
        else if(g.lowSample)notes.add(L.revenueDrop)
      }
      if(g.before.orders===0||g.after.orders===0)notes.add(L.noOrderBase)
      if(g.delta.revenuePerSession==null)notes.add(L.incomplete)
    }
  }
  if(!matched.length){
    const reason=[L.ambiguous,L.missing,L.scope,L.gap,L.windows].find(k=>notes.has(k))||L.needed
    if(buckets.size>1)notes.add(L.scope)
    notes.delete(reason)
    return wait(reason,groups,Array.from(notes,n=>t(n)))
  }
  const single=matched.length===1,skipped=matched.length!==groups.length||notes.has(L.scope)
  const metrics=matched.flatMap(g=>single?[...g.metrics]:g.metrics.map(m=>({...m,label:describe(g,t)+' · '+m.label})))
  notes.add(L.limits)
  if(skipped)notes.add(L.skipped)
  return {state:skipped?'review':'compared',headline:t(L.matched,matched.length),
    explanation:single?describe(matched[0],t):t(L.groups),next:single?matched[0].next:t(L.split),
    metrics,groups,warnings:[...Array.from(notes,n=>t(n)),...scopedWarnings]}
}
