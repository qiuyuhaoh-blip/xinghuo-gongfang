// Offline observations only. Group by collection conditions before choosing
// comparison dates. Neither a prepared prompt nor a missing panel is a sample.
import {atRecord} from './issues.mjs'
import {citationEvidence,citationCondition,normalizeCitationURL,smallSampleNote,repeatedAnswerNote,distinctLabel,
  localCitationMode,observationDateError,futureObservation,pendingDestination} from '../citation-evidence.mjs'

export const geoExample=[
  'date,engine,region,mode,question,answer,citations,correct,id',
  '2026-01-20,Demo,GB,Search,How do I position a reading lamp?,Birch Books suggests checking glare.,NONE,true,b1',
  '2026-01-20,Demo,GB,Search,How do I position a reading lamp?,Check the page from your seat.,https://desk.example/reference,,b2',
  '2026-02-12,Demo,GB,Search,How do I position a reading lamp?,Read the Birch Books guide.,https://desk.example/guides/lighting#desk,true,a1',
  '2026-02-12,Demo,GB,Search,How do I position a reading lamp?,Move the shade to reduce reflections.,[],true,a2'
].join('\n')

const zh=(key,...values)=>key.replace(/\{(\d+)\}/g,(_,n)=>values[n])
const invalid='请检查回答的日期、采样条件、原文与来源。'
const conflict='同一组回答的记录编号或事实标注有冲突，请核对原始记录。'
const dateError='采样日期须为有效的 YYYY-MM-DD。'
const check=(ok,key=invalid)=>{if(!ok)throw Error(key)}
const obj=value=>value&&typeof value==='object'&&!Array.isArray(value)

function field(value,key,max=450){
  if(value==null)return ''
  const unsafe=key==='answer'?/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u:/[\p{Cc}\u2028\u2029]/u
  check(typeof value==='string'&&value.length<=max&&!unsafe.test(value))
  return value.trim().replace(/\r\n?/gu,'\n')
}
function condition(value,key,max){
  const text=field(value,key,max)
  check(!/[<>@]|:\/\/|www\.|[\u202a-\u202e\u2066-\u2069]/iu.test(text))
  return citationCondition(text)
}
function date(value){
  check(typeof value==='string'&&/^\d{4}-\d\d-\d\d$/.test(value)&&
    Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value,dateError)
  return value
}
function address(value){
  try{return normalizeCitationURL(field(value,'url',2000))}
  catch{throw Error(invalid)}
}
function panel(value){
  if(value==null)return null
  if(typeof value==='string'){
    const text=value.trim()
    if(!text)return null
    if(/^(?:none|\[\s*\])$/i.test(text))return []
    value=text.split('|')
  }
  check(Array.isArray(value)&&value.length<=100)
  return [...new Set(value.map(address))].sort()
}
function accuracy(value){
  if(value==null||value==='')return null
  if(typeof value==='boolean')return value
  check(typeof value==='string')
  const code=value.trim().toLowerCase()
  if(['','null','unknown'].includes(code))return null
  check(code==='true'||code==='false')
  return code==='true'
}

function prepare(rows,opts){
  const target=address(opts.url),question=field(opts.question,'question')||field(rows[0]?.question,'question')
  const changedAt=date(opts.changedAt),brand=field(opts.brand,'brand',120)
  check(question,'先固定问题和目标网址。')
  const groups=new Map()
  let ignored=0
  rows.forEach((raw,index)=>atRecord('geo',index,()=>{
    check(obj(raw))
    check(question===field(raw.question,'question'),'回答与固定问题不一致，请拆分不同题目。')
    if(raw.url!=null)check(address(raw.url)===target,'目标网址不同。')
    const day=raw.date
    const problem=observationDateError(day)
    if(problem)throw Error(problem)
    if(day===changedAt){ignored++;return}
    const engine=condition(raw.engine,'engine',100)
    const region=condition(raw.region,'region',80),mode=condition(raw.mode,'mode',80)
    const key=JSON.stringify([engine,region,mode])
    if(!groups.has(key))groups.set(key,{engine,region,mode,days:new Map(),ids:new Map()})
    const {days,ids}=groups.get(key)
    if(!days.has(day))days.set(day,[])
    const batch=days.get(day)
    check(batch.length<100,'同一组每天最多 100 条回答，整表最多 2,500 条。')
    const answer=field(raw.answer,'answer',16000),citations=panel(raw.citations),correct=accuracy(raw.correct)
    const id=field(raw.id,'id',80)
    // Reject an ID reused across review dates. Within a round the same engine
    // as flow geo owns deduplication, row references and conflict detection.
    if(id){
      check(!ids.has(id)||ids.get(id)===day,conflict)
      ids.set(id,day)
    }
    batch.push({engine,region,mode,date:day,id,answer,citations,correct,row:index+1})
  }))
  return {target,question,brand,changedAt,groups,ignored}
}

function round(day,rows,{question,target,brand}){
  // Reuse the workflow's exact-target and Unicode mention rules, then
  // project only counters and input row numbers into the exported review.
  const result=citationEvidence(rows,question,target,brand,[],{text:field,address})
  const group=result.groups[0]
  const original=indices=>indices.map(i=>rows[i-1].row)
  return {date:day,valid:group?.valid??0,missing:result.incomplete,cited:group?.cited??null,
    duplicates:rows.length-result.observations.length-result.incomplete,
    pendingDestinations:result.excluded.filter(r=>r.missing.includes('destination')).length,
    distinctAnswers:group?.distinctAnswers??null,
    citedRate:group?group.cited/group.valid:null,
    smallSample:group?.smallSample??null,repeatedAnswers:group?.repeatedAnswers??null,interval:group?.interval??null,
    outsideWithoutTarget:group?result.observations.filter(r=>!r.cited&&r.externalDomains.length).length:null,
    mentionedOnly:group&&brand?result.reviewRows.mentionedOnly.length:null,
    incorrect:group?.incorrect??null,unverified:group?.unverified??null,
    reviewRows:{missing:original(result.reviewRows.unknown),incorrect:original(result.reviewRows.incorrect),
      unverified:original(result.reviewRows.unverified)}}
}

// Explicitly marked offline trials can be compared against other offline
// trials only. The engine name alone does not establish the retrieval mode.
const signals=['cited','mentionedOnly','incorrect','unverified']
function compare(group,data){
  const {engine,region,mode,days}=group
  const rounds=[...days.keys()].sort().map(day=>round(day,days.get(day),data))
  // Never silently skip a newer, incomplete round to show a cleaner result.
  const before=rounds.filter(r=>r.date<data.changedAt).at(-1)??null
  const after=rounds.at(-1).date>data.changedAt?rounds.at(-1):null
  const complete=engine&&region&&mode&&before?.valid&&after?.valid&&!before.missing&&!after.missing
  const reasons=[]
  if(!complete)reasons.push('incomplete')
  if(before?.smallSample||after?.smallSample)reasons.push('small_sample')
  if(before?.repeatedAnswers||after?.repeatedAnswers)reasons.push('repeated_answers')
  const rateComparisonAllowed=!reasons.length
  const delta=rateComparisonAllowed?Object.fromEntries(signals.map(key=>[
    key+'Rate',before[key]==null||after[key]==null?null:after[key]/after.valid-before[key]/before.valid
  ])):null
  return {engine,region,mode,local:localCitationMode.test(mode),before,after,rounds,delta,
    rateComparisonAllowed,rateComparisonBlockedBy:reasons,state:complete?'compared':'review'}
}

function display(group,brand,t){
  const {before,after,engine,region,mode}=group
  const name=[engine,region,mode].map(s=>s||t('未指定')).join(' · ')
  const label=key=>name+' · '+t(key)
  const fields=[['cited','引用目标页'],...(brand?[['mentionedOnly','仅提及未引目标页']]:[]),
    ['incorrect','有误的回答'],['unverified','待核的回答']]
  const metrics=[{label:label('采样日期'),before:before?.date||'—',after:after?.date||'—',delta:'—'}]
  const range=r=>r?.interval?[r.interval.low,r.interval.high].map(x=>(100*x).toFixed(1)+'%').join('–'):t('未测')
  if(before?.interval||after?.interval)
    metrics.push({label:label('引用率 · 95% Wilson 参考区间'),before:range(before),after:range(after),delta:'—'})
  for(const [key,title] of fields){
    const value=r=>r?.valid?r[key]+' / '+r.valid:t('未测')
    let delta='—'
    if(group.rateComparisonAllowed){
      const points=Math.round(group.delta[key+'Rate']*10000)/100
      delta=t('{0} 个百分点',(points>0?'+':'')+points)
    }
    metrics.push({label:label(title),before:value(before),after:value(after),delta})
  }
  const distinct=r=>r?.distinctAnswers?r.distinctAnswers.cited+' / '+r.distinctAnswers.valid:t('未测')
  metrics.push({label:label(distinctLabel),before:distinct(before),after:distinct(after),delta:'—'})
  const external=r=>r?.valid?r.outsideWithoutTarget+' / '+r.valid:t('未测')
  metrics.push({label:label('引用站外来源但未引用目标页'),before:external(before),after:external(after),delta:'—'})
  if(before?.missing||after?.missing)metrics.push({label:label('未计入分母'),
    before:before?String(before.missing):'—',after:after?String(after.missing):'—',delta:'—'})
  return metrics
}

function report(data,t){
  const {question,brand,changedAt,ignored}=data
  const groups=[...data.groups.values()].map(g=>compare(g,data))
  const duplicates=groups.flatMap(g=>g.rounds).reduce((n,r)=>n+r.duplicates,0)
  const compared=groups.filter(g=>g.state==='compared'),count=compared.length
  const latest=groups.flatMap(g=>[g.before,g.after]).filter(Boolean)
  const incomplete=latest.some(r=>r.missing)
  const unscoped=groups.some(g=>!g.engine||!g.region||!g.mode)
  const state=count?'compared':latest.some(r=>r.valid)?'review':'waiting'
  const warnings=[]
  if(groups.some(g=>g.local))warnings.push(t('本机材料测试只反映给定材料的使用情况，不能代表在线平台的引用。'))
  if(latest.some(r=>r.smallSample))warnings.push(t(smallSampleNote))
  if(latest.some(r=>r.repeatedAnswers))warnings.push(t(repeatedAnswerNote))
  if(latest.some(r=>r.pendingDestinations))warnings.push(t(pendingDestination))
  if(ignored)warnings.push(t('已排除分隔日的 {0} 条记录。',ignored))
  if(duplicates)warnings.push(t('同组同日重复的 {0} 条回答只计一次。',duplicates))
  if(unscoped)warnings.push(t('引擎、地区或模式不同或未填写。'))
  if(incomplete)warnings.push(t('先补齐回答的来源记录。没有核实的来源不要填成零引用。'))
  const flagged=latest.flatMap(r=>[...r.reviewRows.incorrect,...r.reviewRows.missing])
  const checkRows=[...new Set(flagged)].sort((a,b)=>a-b)
  if(checkRows.length)warnings.push(t('优先核对以下数据行（不含表头） {0}',
    checkRows.slice(0,10).join(', ')+(checkRows.length>10?' …':'')))
  if(count&&count<groups.length)warnings.push(t('仅对照资料完整的组，各组独立计算。'))
  const headline=count?t(compared.every(g=>g.local)?'本机材料复测可对照 {0} 组':'已有 {0} 组同题引用可对照',count):
    state==='review'?t('保留已测结果，尚无可比的两期'):t('记录 AI 回答')
  const explanation=groups.length?t('每组取分隔日前后各自最新一次采样。分母为已核来源的回答数，差异不能证明因果。'):
    t('段落匹配仅供选材。没有真实回答和来源记录时，AI 引用保持未测。')
  const uncited=compared.filter(g=>!g.local&&g.after.cited===0)
  const next=latest.some(r=>r.reviewRows.incorrect.length)?t('按序号回看回答与来源，优先纠正已标错的事实。'):
    incomplete?t('先补齐回答的来源记录。没有核实的来源不要填成零引用。'):
    unscoped?t('引擎、地区或模式不同或未填写。'):
    latest.some(r=>r.unverified)&&count?t('逐条回看实际回答与来源面板，检查引用是否支持该说法。'):
    uncited.some(g=>g.after.mentionedOnly)?t('有组提到品牌却未引用目标页。检查该页能否直接回答原问题，并在答案旁标明依据。'):
    uncited.length?t('有组未引用目标页。对照回答的来源与目标页，找出漏答的条件，补齐可核实的事实后复测。'):
    t('用同一问题、引擎、模式和地区重新采样，单独记录引用、错误事实和转介。')
  const nextSample=(groups.length?groups:question?[{}]:[]).map(g=>({
    question,engine:g.engine||null,region:g.region||null,mode:g.mode||null,local:g.local??null,
    after:g.after?.date||changedAt||null,required:['date','engine','region','mode','question','answer','citations']
  }))
  return {state,headline,explanation,next,metrics:groups.flatMap(g=>display(g,brand,t)),groups,warnings,nextSample}
}

export function reviewGeo(rows=[],options={},t=zh){
  try{
    check(Array.isArray(rows)&&obj(options))
    check(rows.length<=2500,'同一组每天最多 100 条回答，整表最多 2,500 条。')
    if(!rows.length)return report({groups:new Map(),question:field(options.question,'question'),
      changedAt:options.changedAt?date(options.changedAt):null},t)
    return report(prepare(rows,options),t)
  }catch(error){
    // Validation errors are fixed literals. Unexpected errors, including a
    // URL parser failure, may contain input and must not pass through.
    const allowed=[invalid,conflict,dateError,futureObservation,'先固定问题和目标网址。','回答与固定问题不一致，请拆分不同题目。',
      '目标网址不同。','同一组每天最多 100 条回答，整表最多 2,500 条。']
    const safe=Error(t(allowed.includes(error.message)?error.message:invalid))
    if(error.issue)safe.issue=error.issue
    throw safe
  }
}
