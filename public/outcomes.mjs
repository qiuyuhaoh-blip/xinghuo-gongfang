// Count sessions that contained at least one goal event. A session may contain
// many events, so event counts and search clicks are never valid denominators.
export const outcomeLimits=Object.freeze({goal:120,sessions:16,convertingSessions:16,outcomeScope:2400})

export const outcomeErrors=Object.freeze({
  fields:'请一起填写转化目标、两项会话数和会话统计范围。未知时将四项都留空。',
  goal:'请填写明确的转化目标，最多 120 个字符。',
  counts:'会话数须填写非负整数，请去掉分隔符、小数和单位。',
  exceeded:'含转化的会话数不能超过落地会话数。请确认统计的是会话而非事件次数。',
  scope:'请按示例填写有效日期、渠道、设备和落地页路径，四段用竖线分隔。',
  target:'会话统计范围的落地页必须与目标网址一致，包括查询参数。'
})

const unknown=/^(?:[-–—?]+|n\/?a|null|none|unknown|(?:\(not set\))|未指定|未知|未测|不明)$/iu
const unsupported=/[\u0000-\u001f\u007f\u2028\u2029]/u
const requireField=(ok,key)=>{if(!ok)throw Error(outcomeErrors[key])}

function address(raw,base){
  requireField(typeof raw==='string'&&raw.length<=2400&&!/[\s\\]/u.test(raw),'target')
  const absolute=/^https?:\/\/[^/]/i.test(raw)
  requireField(absolute||(base&&/^\/(?!\/)/.test(raw)),'target')
  let parsed
  try{parsed=new URL(raw,base)}catch{throw Error(outcomeErrors.target)}
  requireField(!parsed.username&&!parsed.password,'target')
  parsed.hash=''
  return parsed.href
}

function windowFor(scope,url){
  const parts=scope.split('|').map(v=>v.trim())
  requireField(parts.length===4&&parts.every(v=>v&&!unknown.test(v)),'scope')
  const [period,channel,device,path]=parts
  const dates=period.match(/^(\d{4}-\d\d-\d\d)\.\.(\d{4}-\d\d-\d\d)$/)?.slice(1)
  requireField(dates?.every(day=>Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day),'scope')
  const [start,end]=dates.map(Date.parse)
  requireField(start<=end,'scope')
  requireField(address(path,url)===url,'target')
  return {start,end,channel,device}
}

export function evaluateOutcomes(raw,url){
  const fields={}
  for(const [key,limit] of Object.entries(outcomeLimits)){
    const input=raw[key]===undefined?'':raw[key]
    const error=key==='goal'?'goal':key==='outcomeScope'?'scope':'counts'
    requireField(typeof input==='string'&&input.length<=limit&&!unsupported.test(input),error)
    fields[key]=input.trim()
  }
  const values=Object.values(fields)
  if(!values.some(Boolean))return null
  requireField(values.every(Boolean),'fields')
  const {goal,outcomeScope:scope}=fields
  requireField(!unknown.test(goal),'goal')
  const count=key=>{
    requireField(/^\d+$/.test(fields[key])&&Number.isSafeInteger(Number(fields[key])),'counts')
    return Number(fields[key])
  }
  const sessions=count('sessions'),convertingSessions=count('convertingSessions')
  requireField(convertingSessions<=sessions,'exceeded')
  const target=address(url)
  windowFor(scope,target)
  return {url:target,goal,sessions,convertingSessions,rate:sessions?convertingSessions/sessions:null,scope}
}

const skip=reason=>({state:'skipped',reason})
export function compareOutcomes(a,b,url){
  if(!a||!b)return skip('outcomeMissing')
  if(a.goal!==b.goal)return skip('outcomeGoal')
  let first,second
  try{
    const target=address(url)
    if(a.url!==target||b.url!==target)return skip('outcomeTarget')
    first=windowFor(a.scope,target)
    second=windowFor(b.scope,target)
  }catch(error){
    return skip(error.message===outcomeErrors.target?'outcomeTarget':'outcomeFilters')
  }
  if(first.channel!==second.channel||first.device!==second.device)return skip('outcomeFilters')
  if(first.end>=second.start||first.end-first.start!==second.end-second.start)return skip('outcomeDates')
  if(!a.sessions||!b.sessions)return skip('outcomeZero')
  const rows=['sessions','convertingSessions','rate'].map(key=>({key,before:a[key],after:b[key]}))
  // Use only this section's denominator. No joins to individual search terms or AI answers.
  const sessionDelta=b.sessions-a.sessions,convertingDelta=b.convertingSessions-a.convertingSessions
  const action=sessionDelta>0&&convertingDelta<=0?'inspect_path':
    sessionDelta<0&&convertingDelta<0&&b.rate>=a.rate?'inspect_channel':
    b.rate<a.rate?'inspect_path':'repeat_window'
  const followUp={action,sessionDelta,convertingDelta,rateDeltaPoints:Number(((b.rate-a.rate)*100).toFixed(8))}
  return {state:'compared',context:{goal:a.goal,beforeScope:a.scope,afterScope:b.scope},rows,followUp}
}
