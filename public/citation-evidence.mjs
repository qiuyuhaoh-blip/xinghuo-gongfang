// Offline observations only. A source link, a name in prose and an operator's
// accuracy label are independent facts. Only checked source panels count.
const fold=value=>value.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
const wordPart=/[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{M}\p{N}_]/u
function mentions(value,brand){
  // Avoid counting a brand that only occurs in an explicit URL. Word boundaries
  // apply to alphabetic runs, while CJK words may be adjacent without spaces.
  const prose=fold(value).replace(/\b(?:https?:\/\/|www\.)[^\s<>()\[\]，。；！？、]+/gu,' ')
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

function topDomains(counts){
  return Array.from(counts,([domain,count])=>({domain,count}))
    .sort((a,b)=>b.count-a.count||(a.domain<b.domain?-1:a.domain>b.domain?1:0)).slice(0,5)
}

export function citationEvidence(records,question,url,brand,warnings,{text,address}){
  if(!Array.isArray(records)||records.length>100)throw Error('observations 应为同一问题的回答数组，每次最多 100 条。')
  const seen=new Map(), groups=new Map(), observations=[], excluded=[]
  const reviewRows={incorrect:[],unverified:[],mentionedOnly:[],unknown:[]}
  const host=new URL(url).hostname,term=brand?fold(brand):''
  for(const [i,row] of records.entries()){
    const number=i+1
    if(!row||typeof row!=='object'||Array.isArray(row))throw Error('第 '+number+' 条回答格式不正确。')
    const engine=text(row.engine,'engine',100),date=text(row.date,'date',10)
    const region=text(row.region,'region',80)||'未指定',mode=text(row.mode,'mode',80)||'未指定'
    const answer=text(row.answer,'answer',16000),id=text(row.id,'id',80)
    if(row.question!==undefined&&text(row.question,'question')!==question)throw Error('回答与固定问题不一致，请拆分不同题目。')
    if(row.correct!=null&&typeof row.correct!=='boolean')throw Error('correct 只能是 true、false 或 null。')
    if(date&&(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))
      throw Error('采样日期须为有效的 YYYY-MM-DD。')
    if(row.citations!=null&&(!Array.isArray(row.citations)||row.citations.length>100))
      throw Error('citations 须为网址数组，无引用请填 []，未知时省略。')
    const urls=row.citations==null?null:[...new Set(row.citations.map(v=>address(text(v,'citations',2000))))]
    const source={engine,date,region,mode}
    const key=JSON.stringify([engine,date,region,mode])
    const correct=row.correct??null
    const missing=[]
    if(!engine)missing.push('engine')
    if(!date)missing.push('date')
    if(!answer)missing.push('answer')
    if(!urls)missing.push('citations')

    // An explicit ID identifies a repeat within a cohort. A conflicting edit
    // cannot be resolved by taking whichever record happens to come first.
    if(id||!missing.length){
      const content=[answer,urls?[...urls].sort():null]
      const fingerprint=JSON.stringify([key,id||content])
      const version=JSON.stringify([content,correct])
      if(seen.has(fingerprint)){
        if(seen.get(fingerprint)!==version)throw Error('同一组回答的记录编号或事实标注有冲突，请核对原始记录。')
        warnings.push('同组内重复回答已跳过。独立的重复实验请提供不同的 id。')
        continue
      }
      seen.set(fingerprint,version)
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
      sameSite:0,external:0,none:0,domains:new Map()}
    group.valid++
    if(signal.cited)group.cited++
    if(mentioned)group.mentioned++
    group[correct==null?'unverified':correct?'correct':'incorrect']++
    // A single answer can cite the target, alternatives on this host and several
    // outside domains. Count each host at most once per answer.
    if(signal.sameSite)group.sameSite++
    if(signal.externalDomains.length)group.external++
    if(!urls.length)group.none++
    for(const domain of signal.externalDomains)group.domains.set(domain,(group.domains.get(domain)||0)+1)
    groups.set(key,group)
    observations.push({...detail,...signal,urls})
  }
  const incomplete=excluded.length
  if(incomplete)warnings.push(incomplete+' 条回答缺少引擎、日期、原文或来源记录，不计入分母。')
  return {status:observations.length?'observed':'unmeasured',brand:brand||null,
    questionType:!term?'unknown':mentions(question,term)?'branded':'unbranded',
    valid:observations.length||null,incomplete,groups:[...groups.values()].map(({domains,...group})=>({...group,topDomains:topDomains(domains)})),
    observations,excluded,reviewRows}
}
