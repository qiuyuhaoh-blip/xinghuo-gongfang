// Commercial rules are opt-in. They only screen the rows a user supplied.
// Exact query evidence and phrase matching deliberately use different keys.
export const businessErrors=Object.freeze({
  gsc:'商业筛选需要同时提供查询表。',
  fields:'请检查商业筛选字段，至少提供一条词组规则或近期记录。',
  terms:'每组最多 100 个不重复的词组，每个限 1 至 120 个字符。',
  recent:'最多 5000 条近期记录。精确查询不能重复，展示次数须为非负整数。未测请省略。',
  conflict:'同一查询的分期展示与查询表总数冲突。请复核日期、筛选条件和展示次数。',
  scope:'近期时段须在查询表时段内，截止日和三项筛选条件须相同。',
  prior:'前期须与近期等长、紧邻且筛选条件相同。填写前期展示时需提供前期范围。'
})

const check=(condition,code)=>{if(!condition)throw Error(businessErrors[code])}
const fieldsOnly=(v,allowed)=>v&&typeof v==='object'&&!Array.isArray(v)&&
  Object.keys(v).every(key=>allowed.includes(key))
const plain=(v,limit)=>typeof v==='string'&&v.trim().length>0&&v.length<=limit&&
  !/[\u0000-\u001f\u007f\u2028\u2029]/u.test(v)
const count=v=>Number.isSafeInteger(v)&&v>=0

// Keep symbols such as '+' literal. Separate Han, kana and Hangul characters
// so a multi-character phrase can match inside a sentence without spaces.
const normalize=s=>s.normalize('NFKC').toLowerCase()
  .replace(/[\s\p{Pd}.,:;!?/，。！？、：；“”"'‘’()[\]{}]+/gu,' ').trim()
const cjk=/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Hangul}]/u
const splitCjk=s=>s.replace(/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Hangul}]/gu,' $& ')
  .replace(/ +/g,' ').trim()

function terms(list){
  if(list===undefined)return []
  check(Array.isArray(list)&&list.length<=100,'terms')
  const seen=new Set()
  return Array.from(list,v=>{
    check(plain(v,120),'terms')
    const key=splitCjk(normalize(v))
    check(key&&!seen.has(key),'terms')
    seen.add(key)
    return v.trim()
  })
}

function period(value,code){
  check(plain(value,2400),code)
  const parts=value.split('|').map(x=>x.trim())
  check(parts.length===4&&parts.every(x=>x&&!/^(?:[-–—?]+|n\/?a|null|unknown|未指定|未知|未测)$/iu.test(x)),code)
  const dates=parts[0].match(/^(\d{4}-\d\d-\d\d)\.\.(\d{4}-\d\d-\d\d)$/)?.slice(1)
  check(dates?.every(day=>Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day),code)
  const [start,end]=dates.map(Date.parse)
  check(start<=end,code)
  return {start,end,filters:JSON.stringify(parts.slice(1))}
}

export function validateBusiness(input,scope){
  if(input===undefined)return
  check(fieldsOnly(input,['excludeTerms','buyTerms','recentScope','priorScope','recent']),'fields')
  const excludeTerms=terms(input.excludeTerms),buyTerms=terms(input.buyTerms)
  const {recentScope,priorScope,recent}=input
  if(recent===undefined){
    check(!Object.hasOwn(input,'recentScope')&&!Object.hasOwn(input,'priorScope')&&
      (excludeTerms.length||buyTerms.length),'fields')
    return {excludeTerms,buyTerms}
  }
  check(Array.isArray(recent)&&recent.length>0&&recent.length<=5000,'recent')
  const all=period(scope,'scope'),now=period(recentScope,'scope')
  check(now.start>=all.start&&now.end===all.end&&now.filters===all.filters,'scope')
  if(priorScope!==undefined){
    const prior=period(priorScope,'prior')
    check(prior.end+86400000===now.start&&prior.end-prior.start===now.end-now.start&&
      prior.filters===now.filters,'prior')
  }
  const keys=new Set()
  const items=Array.from(recent,row=>{
    check(fieldsOnly(row,['query','impressions','priorImpressions'])&&plain(row.query,450)&&
      count(row.impressions),'recent')
    const query=row.query.trim()
    check(!keys.has(query),'recent')
    keys.add(query)
    const item={query,impressions:row.impressions}
    if(Object.hasOwn(row,'priorImpressions')){
      check(count(row.priorImpressions),'recent')
      check(priorScope!==undefined,'prior')
      item.priorImpressions=row.priorImpressions
    }
    return item
  })
  return {excludeTerms,buyTerms,recentScope:recentScope.trim(),...(priorScope?{priorScope:priorScope.trim()}:{}),recent:items}
}

const compile=items=>items.map(term=>{
  const key=splitCjk(normalize(term))
  // A one-character rule is too broad to match inside a longer CJK word.
  return {term,needle:' '+key+' ',standalone:cjk.test(key)&&Array.from(key).length===1}
})
const match=(items,key,words)=>items.find(item=>(item.standalone?words:key).includes(item.needle))?.term??null
const order=['prioritize','investigate','observe','hold']
const paused=new Set(['excluded','duplicate','inactive'])

// Input is already sorted by search triage, which breaks ties within a tier.
// Screen the full table here, before the UI's 25-row limit is applied.
export function screenBusiness(data,ranked,pageMatch){
  const rules=validateBusiness(data.business,data.scope)
  const negative=compile(rules.excludeTerms),positive=compile(rules.buyTerms)
  const evidence=new Map(rules.recent?.map(item=>[item.query,item]))
  const start=rules.recentScope&&period(data.scope,'scope').start
  const samePeriod=rules.recentScope&&period(rules.recentScope,'scope').start===start
  const priorStart=rules.priorScope&&period(rules.priorScope,'prior').start
  const containsPrior=rules.priorScope&&priorStart>=start
  const counts={excluded:0,inactive:0,active:0,unknown:0,duplicate:0}
  const kept=[],suppressed=[]
  let selected=null
  for(const row of ranked){
    const {query,band}=row
    const normalized=normalize(query),words=' '+normalized+' ',key=' '+splitCjk(normalized)+' '
    const excludeTerm=match(negative,key,words),buyTerm=match(positive,key,words)
    const item=band==='duplicate'?undefined:evidence.get(query)
    evidence.delete(query)
    if(item){
      // A partly overlapping prior period may include impressions from outside
      // the query table. It cannot be added to the in-scope count.
      const prior=containsPrior?(item.priorImpressions??0):0
      check(item.impressions<=row.impressions-prior&&
        (!samePeriod||item.impressions===row.impressions)&&
        (priorStart!==start||item.priorImpressions==null||prior+item.impressions===row.impressions),'conflict')
    }
    const status=excludeTerm?'excluded':band==='duplicate'?'duplicate':
      !item?'unknown':item.impressions?'active':'inactive'
    counts[status]++
    const hold=paused.has(status)
    const priority=hold||pageMatch===false?'hold':
      !['snippet','content'].includes(band)?'observe':
      buyTerm&&status==='active'?'prioritize':'investigate'
    const reasons=status===band?[status]:[status,band]
    if(buyTerm)reasons.push('buyer_term')
    if(pageMatch===false)reasons.push('page_mismatch')
    const summary={query,band,status,priority,excludeTerm,buyTerm,reasons,
      recentImpressions:item?.impressions??null,priorImpressions:item?.priorImpressions??null}
    if(!selected&&data.keyword===query)selected=summary
    if(hold)suppressed.push(summary)
    else kept.push({row,summary})
  }
  kept.sort(({summary:a},{summary:b})=>order.indexOf(a.priority)-order.indexOf(b.priority)||
    Number(!!b.buyTerm)-Number(!!a.buyTerm)||Number(b.status==='active')-Number(a.status==='active'))
  const pick=data.keyword?kept.find(x=>x.summary===selected):kept[0]
  const preview=(pick?[pick,...kept.filter(x=>x!==pick)]:kept).slice(0,25)
  const blocked=!pick
  const reason=blocked?(data.keyword?selected?.status??'not_found':'no_candidates'):
    pageMatch===false?'page_mismatch':null
  const first=selected&&paused.has(selected.status)?selected:null
  const result={
    priority:pick?.summary.priority??'hold',blocked,reason,focus:pick?.summary??null,
    total:ranked.length,counts,unmatched:evidence.size,
    recentScope:rules.recentScope??null,priorScope:rules.priorScope??null,
    queue:preview.map(x=>x.summary),
    suppressed:(first?[first,...suppressed.filter(x=>x!==first)]:suppressed).slice(0,25)
  }
  return {best:pick?.row,queue:preview.map(x=>x.row),eligible:kept.length,business:result}
}

export const businessLabels=Object.freeze({
  prioritize:'优先核实买家需求与落地页',
  investigate:'先核实购买意向和近期需求',
  observe:'保留观察，暂缓改写',
  hold:'暂停选词，先核查排除条件或数据范围',
  summary:'有效行 {0} · 已排除 {1} · 近期零展示 {2} · 重复行 {3} · 近期有展示 {4} · 近期未知 {5}',
  recent:'近期展示',
  prior:'前期展示',
  unmatched:'有 {0} 条近期记录未匹配有效查询，已忽略。',
  note:'买家词由用户指定。缺少近期记录时保留未知，不能据此推断成交。',
  buyer:'命中买家词',
  unknown:'未测量',
  exclusion:'命中排除词',
  dormant:'近期零展示',
  repeated:'查询重复',
  truncated:'仅展示前 {0} 条暂停记录。',
  excluded:'指定查询命中排除词，已暂停。',
  inactive:'指定查询近期展示为零，已暂停。',
  duplicate:'指定查询重复，需核实筛选范围。',
  not_found:'指定查询不在有效行中。',
  no_candidates:'暂无可用候选词。'
})

const zh=(key,...args)=>key.replace(/\{(\d+)\}/g,(_,n)=>args[n])
export function businessLines(result,t=zh){
  if(!result)return []
  const {counts:c,focus,reason}=result,L=businessLabels
  const lines=[t(L[result.priority]),t(L.summary,result.total,c.excluded,c.inactive,c.duplicate,c.active,c.unknown)]
  if(reason&&Object.hasOwn(L,reason))lines.push(t(L[reason]))
  if(focus?.buyTerm)lines.push(t(L.buyer)+' · '+focus.buyTerm)
  for(const prefix of ['prior','recent']){
    const scope=result[prefix+'Scope']
    if(!scope)continue
    const row=focus??(reason==='inactive'?result.suppressed[0]:null)
    const n=row?.[prefix+'Impressions']
    lines.push(t(L[prefix])+' · '+(row?(n??t(L.unknown))+' · ':'')+scope)
  }
  if(result.unmatched)lines.push(t(L.unmatched,result.unmatched))
  lines.push(t(L.note))
  return lines
}

// The local UI can disclose excluded queries for operator review. Keep this
// display separate from the Markdown report sent to an optional model.
export function suppressedLines(result,t=zh){
  if(!result?.suppressed?.length)return []
  const {suppressed,counts}=result,L=businessLabels
  const lines=suppressed.map(row=>{
    const details=[row.query]
    if(row.status==='excluded')details.push(t(L.exclusion),row.excludeTerm)
    else if(row.status==='duplicate')details.push(t(L.repeated))
    else{
      details.push(t(L.dormant))
      if(row.priorImpressions!=null)details.push(t(L.prior)+' '+row.priorImpressions)
      details.push(t(L.recent)+' '+row.recentImpressions)
    }
    return details.join(' · ')
  })
  if(counts.excluded+counts.inactive+counts.duplicate>lines.length)lines.push(t(L.truncated,lines.length))
  return lines
}
