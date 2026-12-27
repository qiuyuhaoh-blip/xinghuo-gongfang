// Offline observations only. A source link, a name in prose and an operator's
// accuracy label are independent facts. Only checked source panels count.
// Preserve unknown parameters, including their order, duplicates and original
// escaping. Re-serializing URLSearchParams can change a signed URL or a variant.
const tracking=/^(?:utm_[a-z0-9_]+|gclid|dclid|gclsrc|gbraid|wbraid|fbclid|msclkid|srsltid|ttclid|twclid|yclid|mc_cid|mc_eid|igshid|_ga|_gl)$/i
export function normalizeCitationURL(value){
  try{
    if(typeof value!=='string'||!/^https?:\/\/[^/]/iu.test(value)||/[\s\\\p{Cc}\p{Cf}]/u.test(value))throw Error()
    const url=new URL(value)
    if(url.username||url.password)throw Error()
    url.hash=''
    const keep=url.search.slice(1).split('&').filter(param=>{
      try{return !tracking.test(decodeURIComponent(param.split('=',1)[0]))}
      catch{return true}
    })
    url.search=keep.join('&')
    return url.href
  }catch{throw Error('请检查网址，需为不含账号和密码的完整 HTTP(S) 地址。')}
}

// Manual observations have a calendar day, but no guaranteed time zone.
// Validate against the local calendar instead of the UTC date at midnight.
export function observationDateError(value,now=new Date()){
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(Date.parse(value))||
    new Date(value).toISOString().slice(0,10)!==value)return '采样日期须为有效的 YYYY-MM-DD。'
  const localToday=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
  return value>localToday?futureObservation:null
}
// Never resolve tracking/grounding URLs over the network. Only the verified
// final destination can identify the cited page or a competing source.
export function unresolvedSource(value){
  const {hostname,pathname}=new URL(value)
  const host=hostname.replace(/\.$/u,'')
  return host==='vertexaisearch.cloud.google.com'&&/^\/grounding-api-redirect(?:\/|$)/iu.test(pathname)||
    /^(?:www\.)?google\.com$/iu.test(host)&&/^\/url\/?$/iu.test(pathname)||
    /^(?:www\.)?bing\.com$/iu.test(host)&&/^\/ck\/a\/?$/iu.test(pathname)||
    ['t.co','bit.ly','tinyurl.com','goo.gl'].includes(host)
}

export const localCitationMode=/^(?:local(?:[-_ ](?:corpus|model|only))?|offline(?:[-_ ].*)?|本机(?:材料)?|本地(?:模型)?|离线(?:模式)?|離線(?:模式)?)$/iu
export const distinctLabel='不同正文中至少一次引用目标页'
export const futureObservation='采样日期不能晚于本机今天。'
export const pendingDestination='中转链接的最终网址尚未核实。请在本机确认来源，再补入最终网址。'

// Wilson score bounds describe binomial sampling noise only. Repeated model
// outputs can be correlated, so even wide samples do not establish causation.
function reliability(cited,valid,repeatedAnswers){
  const smallSample=valid<10
  if(smallSample||repeatedAnswers)return {smallSample,repeatedAnswers,interval:null}
  const z=1.959963984540054,ratio=cited/valid,denom=1+z*z/valid
  const center=(ratio+z*z/(2*valid))/denom
  const radius=z*Math.sqrt(ratio*(1-ratio)/valid+z*z/(4*valid*valid))/denom
  return {smallSample,repeatedAnswers,interval:{low:cited?Math.max(0,center-radius):0,
    high:cited===valid?1:Math.min(1,center+radius)}}
}

const fold=value=>value.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
// Formatting and reference IDs must not create fictitious independent answers.
// Keep measurements, years in prose, product numbers and original evidence.
const plain=value=>value.replace(/(\*{1,3}|_{2,3}|~~)([^\n*_~]{1,500})\1/gu,'$2')
const answerKey=value=>fold(plain(value).replace(/\[\^?\d{1,4}\](?:\(https?:\/\/[^\s()]+\))?|【\d{1,4}】/gu,''))
const missing=/^(?:[-–—?？]+|n\/?a|none|null|unknown|unspecified|\(?not set\)?|不明|未知|未指定|未填写|未填寫|未設定)?$/iu
export function citationCondition(value){return missing.test(value)?'':value}
const wordPart=/[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{M}\p{N}_]/u
function mentions(value,brand){
  // Avoid counting a brand that only occurs in an explicit URL. Word boundaries
  // apply to alphabetic runs, while CJK words may be adjacent without spaces.
  const prose=fold(plain(value).replace(/\b(?:https?:\/\/|www\.)[^\s<>()\[\]，。；！？、]+/giu,' '))
  for(let start=prose.indexOf(brand);start!==-1;start=prose.indexOf(brand,start+1)){
    const end=start+brand.length
    if(start>0&&wordPart.test(brand[0])&&wordPart.test(prose[start-1]))continue
    if(end<prose.length&&wordPart.test(brand.at(-1))&&wordPart.test(prose[end]))continue
    return true
  }
  return false
}

function classify(urls,target,host){
  const cited=urls.includes(target)
  const domains=new Set()
  let sameSite=false
  for(const url of urls){
    if(url===target)continue
    const domain=new URL(url).hostname
    if(domain===host)sameSite=true
    else domains.add(domain)
  }
  const sourceType=cited?'target':sameSite?'same_site':domains.size?'external':'none'
  return {sourceType,cited,sameSite,externalDomains:[...domains].sort()}
}

function summarize({domains,answerTexts,...group}){
  const popular=(a,b)=>b.count-a.count||(a.domain<b.domain?-1:a.domain>b.domain?1:0)
  const items=Array.from(domains.values())
  const topDomains=items.sort(popular).slice(0,5).map(({domain,count})=>({domain,count}))
  const competitors=items.sort((a,b)=>b.withoutTarget-a.withoutTarget||popular(a,b)).slice(0,5)
  const texts=[...answerTexts.values()]
  // A text can be accompanied by different source lists on different runs.
  // Do not choose an arbitrary first or last source list to represent it.
  const distinctAnswers={valid:texts.length,cited:texts.filter(x=>x.cited).length,
    mixed:texts.filter(x=>x.cited&&x.uncited).length}
  return {...group,distinctAnswers,topDomains,competitors,...reliability(group.cited,group.valid,texts.length<group.valid)}
}

export function citationEvidence(records,question,url,brand,warnings,{text,address}){
  if(!Array.isArray(records)||records.length>100)throw Error('observations 应为同一问题的回答数组，每次最多 100 条。')
  url=normalizeCitationURL(url)
  const seen=new Map(), copies=new Map(),groups=new Map(),observations=[],excluded=[]
  const reviewRows={incorrect:[],unverified:[],mentionedOnly:[],unknown:[]}
  const host=new URL(url).hostname,term=brand?fold(brand):''
  for(const [i,row] of records.entries()){
    const number=i+1
    if(!row||typeof row!=='object'||Array.isArray(row))throw Error('第 '+number+' 条回答格式不正确。')
    const engine=citationCondition(text(row.engine,'engine',100)),date=text(row.date,'date',10)
    const region=citationCondition(text(row.region,'region',80))||'未指定',mode=citationCondition(text(row.mode,'mode',80))||'未指定'
    const answer=text(row.answer,'answer',16000),id=text(row.id,'id',80)
    if(row.question!==undefined&&text(row.question,'question')!==question)throw Error('回答与固定问题不一致，请拆分不同题目。')
    if(row.correct!=null&&typeof row.correct!=='boolean')throw Error('correct 只能是 true、false 或 null。')
    const dateError=date&&observationDateError(date)
    if(dateError)throw Error(dateError)
    if(row.citations!=null&&(!Array.isArray(row.citations)||row.citations.length>100))
      throw Error('citations 须为网址数组，无引用请填 []，未知时省略。')
    const urls=row.citations==null?null:[...new Set(row.citations.map(v=>normalizeCitationURL(address(text(v,'citations',2000)))))]
    const source={engine,date,region,mode}
    const key=JSON.stringify([engine,date,region,mode])
    const correct=row.correct??null
    const missing=[]
    if(!engine)missing.push('engine')
    if(!date)missing.push('date')
    if(!answer)missing.push('answer')
    if(!urls)missing.push('citations')
    else if(urls.some(unresolvedSource)){
      missing.push('citations','destination')
      if(!warnings.includes(pendingDestination))warnings.push(pendingDestination)
    }

    // An explicit ID identifies a repeat within a cohort. A conflicting edit
    // cannot be resolved by taking whichever record happens to come first.
    if(id||!missing.length){
      const content=JSON.stringify([key,answer.normalize('NFC').replace(/\s+/gu,' '),urls?[...urls].sort():null])
      const identifier=id&&JSON.stringify([key,id])
      const match=copies.get(content)
      const prior=(identifier&&seen.get(identifier))||(!id||!match?.id||localCitationMode.test(mode)?match:null)
      const fact={content,correct,id}
      if(identifier)seen.set(identifier,fact)
      if(prior){
        if(prior.content!==content||prior.correct!==correct)throw Error('同一组回答的记录编号或事实标注有冲突，请核对原始记录。')
        if(id&&!prior.id)copies.set(content,fact)
        warnings.push('同组内重复回答已跳过。独立的重复实验请提供不同的 id。')
        continue
      }
      copies.set(content,fact)
    }
    const mentioned=term&&answer?mentions(answer,term):null
    const detail={...source,id:id||null,row:number,mentioned,correct}
    if(answer&&correct===false)reviewRows.incorrect.push(number)
    if(answer&&correct==null)reviewRows.unverified.push(number)
    if(missing.length){
      excluded.push({...detail,sourceType:'unknown',missing})
      reviewRows.unknown.push(number)
      continue
    }
    const signal=classify(urls,url,host)
    if(mentioned&&!signal.cited)reviewRows.mentionedOnly.push(number)
    const group=groups.get(key)||{...source,valid:0,cited:0,mentioned:term?0:null,correct:0,incorrect:0,unverified:0,
      sameSite:0,external:0,none:0,domains:new Map(),answerTexts:new Map()}
    const textKey=answerKey(answer)
    const entry=group.answerTexts.get(textKey)||{cited:false,uncited:false}
    entry[signal.cited?'cited':'uncited']=true
    group.answerTexts.set(textKey,entry)
    group.valid++
    if(signal.cited)group.cited++
    if(mentioned)group.mentioned++
    group[correct==null?'unverified':correct?'correct':'incorrect']++
    // A single answer can cite the target, alternatives on this host and several
    // outside domains. Count each host at most once per answer.
    if(signal.sameSite)group.sameSite++
    if(signal.externalDomains.length)group.external++
    if(!urls.length)group.none++
    for(const domain of signal.externalDomains){
      const item=group.domains.get(domain)||{domain,count:0,withoutTarget:0,together:0,rows:[]}
      item.count++
      item[signal.cited?'together':'withoutTarget']++
      item.rows.push(number)
      group.domains.set(domain,item)
    }
    groups.set(key,group)
    observations.push({...detail,...signal,urls})
  }
  const incomplete=excluded.length
  if(incomplete)warnings.push(incomplete+' 条回答缺少引擎、日期、原文或来源记录，不计入分母。')
  return {status:observations.length?'observed':'unmeasured',brand:brand||null,
    questionType:!term?'unknown':mentions(question,term)?'branded':'unbranded',
    valid:observations.length||null,incomplete,groups:[...groups.values()].map(summarize),
    observations,excluded,reviewRows}
}

// The overview receives the same observations as the workflow. Never return
// answer prose, full source URLs or credentials in its competitor ranking.
export function citationInsights(observations,url){
  const text=(value,key,max=450)=>{
    if(value==null)return ''
    if(typeof value!=='string'||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value))
      throw Error('请检查回答的日期、采样条件、原文与来源。')
    return value.trim().replace(/\r\n?/gu,'\n')
  }
  const question=text(observations?.find?.(r=>r?.question)?.question)
  const result=citationEvidence(observations,question,url,'',[],{text,address:normalizeCitationURL})
  return result.groups.map(({engine,date,region,mode,valid,cited,distinctAnswers,smallSample,repeatedAnswers,interval,competitors})=>
    ({engine,date,region,mode,valid,cited,distinctAnswers,smallSample,repeatedAnswers,interval,competitors}))
}

export const smallSampleNote='每组有效回答不足 10 条时，只看个例，请按原条件多日复测。'
export const repeatedAnswerNote='同组有重复回答文本，仅核对记录数，不能视为独立样本。'
const zh=(key,...values)=>key.replace(/\{(\d+)\}/gu,(_,index)=>values[index])
export function groupDetailLines(group,t=zh,md=value=>value.replace(/[^a-z0-9.:-]/giu,'_')){
  if(!group?.valid)return []
  const pct=value=>(100*value).toFixed(1)+'%'
  const lines=group.interval&&!group.smallSample&&!group.repeatedAnswers?
    [t('目标页引用率 {0} · 95% Wilson 参考区间 {1}–{2} · 回答可能相关',
      pct(group.cited/group.valid),pct(group.interval.low),pct(group.interval.high))]:
    [t('引用目标页')+' '+group.cited+' / '+group.valid]
  if(group.distinctAnswers)lines.push(t(distinctLabel)+' '+group.distinctAnswers.cited+' / '+group.distinctAnswers.valid)
  if(group.smallSample)lines.push(t(smallSampleNote))
  if(group.repeatedAnswers)lines.push(t(repeatedAnswerNote))
  for(const item of group.competitors){
    lines.push(t('对照来源 {0} · 未同时引用目标页 {1} 次 · 共同引用 {2} 次 · 回答序号 {3}',
      md(item.domain),item.withoutTarget,item.together,item.rows.join(', ')))
  }
  if(group.competitors.some(item=>item.withoutTarget))lines.push(t('先核实来源是否为竞品，再核对它回答了哪些条件，以及目标页缺少哪些证据。'))
  lines.push(t('忽略链接片段和已知追踪参数，保留商品变体。事实标注需人工核查。'))
  return lines.map(line=>'- '+line)
}
