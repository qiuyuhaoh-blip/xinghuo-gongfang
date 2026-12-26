// Evidence is supplied locally. Never fetch sources or turn a missing fact
// into a negative claim. Accuracy labels belong to the separate citation audit.
const dimensions={
  width:['宽度',/\b(?:width|wide)\b|宽度?|寬度?/u],
  length:['长度',/\blength\b|\blong\b(?!\s+(?:does|do|will|to|before|until|for|after|should|would|can))|长度|長度|多长|多長/u],
  height:['高度',/\b(?:height|tall|high)\b|高度|多高/u],
  depth:['深度',/\b(?:depth|deep)\b|深度|多深/u],
  diameter:['直径',/\bdiameter\b|直径|直徑/u],
  thickness:['厚度',/\b(?:thickness|thick)\b|厚度|多厚/u]
}
const units={mm:1,cm:10,m:1000,in:25.4}
const fold=s=>s.normalize('NFKC').toLowerCase().replace(/[-‐‑–—\s]+/gu,' ').trim()
const labelError='请检查商品名称、别名和选项。名称须能唯一确定一款商品。'
const shapeError='请检查 productFacts 字段。items 须含 1 至 20 款商品，每款提供 name 和 source。'
const sourceError='请使用简短来源编号或不含账号、参数和片段的公开 HTTP(S) 网址。'
const sizeError='请检查尺寸字段。每个维度只填一个正数，单位使用 mm、cm、m 或 in。'
const ensure=(condition,message=shapeError)=>{if(!condition)throw Error(message)}
function record(value,keys,message){
  ensure(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>keys.includes(k)),message)
}
function label(value,limit=120,message=labelError){
  ensure(typeof value==='string'&&value.length<=limit&&fold(value)&&!/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(value),message)
  return value.trim()
}
function list(values=[],max,convert,message){
  ensure(Array.isArray(values)&&values.length<=max,message)
  return values.map(value=>convert(value))
}
function source(raw){
  const value=label(raw,600,sourceError)
  if(/^[\p{L}\p{N}_][\p{L}\p{N}_. -]{0,119}$/u.test(value))return value
  ensure(/^https?:\/\/[^/?#\s]+/iu.test(value)&&!/[\\?#@\s]/u.test(value)&&URL.canParse(value),sourceError)
  return value
}
function dimension(key){
  ensure(typeof key==='string'&&Object.hasOwn(dimensions,key),sizeError)
  return key
}
function measurement(raw){
  record(raw,['dimension','unit','value'],sizeError)
  const {unit,value}=raw
  ensure(typeof unit==='string'&&Object.hasOwn(units,unit)&&Number.isFinite(value)&&value>0&&Number.isFinite(value*units[unit]),sizeError)
  return {dimension:dimension(raw.dimension),value,unit}
}

export function validateProductFacts(value){
  record(value,['items','target','requested','optionTerms'])
  const names=new Map()
  const items=list(value.items,20,row=>{
    record(row,['name','aliases','source','options','optionsComplete','measurements'])
    const name=label(row.name),aliases=list(row.aliases,8,label,labelError)
    for(const term of [name,...aliases]){
      const key=fold(term)
      ensure(!names.has(key)||names.get(key)===row,labelError)
      names.set(key,row)
    }
    ensure(row.optionsComplete===undefined||typeof row.optionsComplete==='boolean')
    ensure(!row.optionsComplete||Array.isArray(row.options))
    const options=list(row.options,32,label,labelError)
    const measurements=list(row.measurements,6,measurement,sizeError)
    ensure(new Set(measurements.map(x=>x.dimension)).size===measurements.length,sizeError)
    return {name,aliases,source:source(row.source),options,optionsComplete:row.optionsComplete??false,measurements}
  })
  ensure(items.length)
  const result={items,optionTerms:list(value.optionTerms,64,label,labelError)}
  if(value.target!==undefined){
    const target=names.get(fold(label(value.target)))
    ensure(target,labelError)
    result.target=target.name.trim()
  }
  if(value.requested!==undefined){
    result.requested=list(value.requested,6,dimension,sizeError)
    ensure(new Set(result.requested).size===result.requested.length,sizeError)
  }
  return result
}

// Longest literal aliases win. Hyphens, case and spacing are normalized.
// Latin boundaries keep a short name from matching part of another word.
const word=String.raw`[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{M}\p{N}_]`
const part=new RegExp(word,'u')
function matcher(map){
  const alternatives=[...map.keys()].sort((a,b)=>b.length-a.length).map(term=>{
    const escaped=term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
    return (part.test(term[0])?'(?<!'+word+')':'')+escaped+(part.test(term.at(-1))?'(?!'+word+')':'')
  })
  if(!alternatives.length)return ()=>[]
  const re=new RegExp(alternatives.join('|'),'gu')
  return text=>[...new Set(Array.from(text.matchAll(re),m=>map.get(m[0])))]
}
function optionKey(text){
  return fold(text).replace(/([a-z]{2,}[a-rt-z]| (?:on|in))s$/u,'$1')
}
function catalog(items,optionTerms){
  const names=new Map(),options=new Map(),terms=new Map()
  for(const item of items){
    for(const alias of [item.name,...item.aliases])names.set(fold(alias),item)
    for(const option of item.options)options.set(optionKey(option),option)
  }
  for(const option of optionTerms)options.set(optionKey(option),option)
  for(const [key,option] of options){
    terms.set(fold(option),key)
    terms.set(key,key)
    if(/(?:[a-z]{3}| (?:on|in))$/u.test(key)&&!key.endsWith('s'))terms.set(key+'s',key)
  }
  return {identify:matcher(names),matchOptions:matcher(terms),options}
}

// Recognize direct English and Chinese assertions only. A denial, a question,
// an uncertain statement or an ambiguous subject must not become evidence.
const uncertain=/\b(?:no|never|not|without|neither|nor|unavailable|unknown|unclear|unconfirmed|unsure|may|might|could|if|whether|cannot|unlikely|check|ask|confirm|verify|unspecified|instead|only if)\b|n['’]t\b|[?？]|不|否|[无無]|没|未|可能|[询詢][问問]|核[实實]|[确確][认認]|[如若]果/u
const alternative=/\b(?:different|another|separate|alternative|other) (?:model|design|item|product|style|listing|set|kit|bundle|pack|package)s?\b|(?:另(?:外)?(?:一[个個]?)?|其他|不同的?)(?:款|种|種|型号|型號|套|組合|组合)/u
const original=/\b(?:the original|this same) (?:model|design|item|product|style|listing|set|kit|bundle|pack|package)\b|原款|本款/u
const positive=/\b(?:choose|select|order(?:ed)?|pick|includes?|offers?|provides?|features?|comes? with|available|supports?|has|have|with|comes? in|can get|can buy|comes? as|ships? with)\b|可[以供]?[选選]|提供|支持|[带帶]有|[配附]有|包含|可[订訂][购購]/u
const unitAliases={mm:'mm',cm:'cm',m:'m',in:'in','"':'in','″':'in',inch:'in',inches:'in','毫米':'mm','厘米':'cm','公分':'cm','英寸':'in','米':'m'}
const sizePattern=/\b(\d+(?:\.\d+)?)\s*(mm\b|cm\b|m\b|in(?:ch(?:es)?)?\b|["″]|毫米|厘米|公分|英寸|米)/gu
function observedSizes(clause){
  const values=[]
  for(const m of clause.matchAll(sizePattern)){
    const before=clause.slice(0,m.index),after=clause.slice(m.index+m[0].length)
    // Avoid apparent precision on ranges and fractions.
    if(/[\d/]\s*$|\d\s*(?:to|至|~)\s*$/u.test(before)||/^\s*(?:to|至|~)\s*\d/u.test(after))continue
    const left=before.replace(/(?:\s*(?:is|of|measures|at|:|为|為|是|约|約))?\s*$/u,'')
    const right=after.replace(/^\s*(?:in\s+)?/u,'')
    const nearby=Object.entries(dimensions).filter(([, [,pattern]])=>{
      const prefix=left.match(pattern)
      return prefix&&prefix.index+prefix[0].length===left.length||right.match(pattern)?.index===0
    })
    if(nearby.length===1&&Number.isFinite(Number(m[1])))values.push({dimension:nearby[0][0],observed:{value:Number(m[1]),unit:unitAliases[m[2]]}})
  }
  return values
}
// Keep adjacent qualifications together without attaching the next sentence:
// "available, but not for this model" differs from an unconditional offer.
function* assertions(answer){
  for(const sentence of answer.split(/(?<=[?!。！？;；])|(?<=\.)(?=\s|$)/u)){
    const parts=sentence.split(/[,，]|\s+(?:but|however|whereas)\s+|但(?:是)?/u).map(s=>s.trim()).filter(Boolean)
    for(const [i,clause] of parts.entries())yield [clause,parts[i+1]??'']
  }
}
function excepts(next,current,identify){
  if(!/^(?:not\b|except\b|不适用|不適用|不包含|不包括)/u.test(next))return false
  const names=identify(next)
  return names.length?names.includes(current):/\b(?:this|that|the same|the original|the current) (?:model|design|item|product|style|listing|set|kit|bundle|pack|package)\b|本款|这款|這款/u.test(next)
}
function requestedDimensions(question){
  const prompt=question.replace(/(?<!\bhow )\b(?:long|wide|high|deep|thick|tall)\b/gu,'')
  return Object.keys(dimensions).filter(key=>dimensions[key][1].test(prompt))
}
export function productFactEvidence(value,{question='',observations=[]}={}){
  const data=validateProductFacts(value)
  const {items,optionTerms}=data
  const {identify,matchOptions,options}=catalog(items,optionTerms)
  const prompt=fold(question),subjects=identify(prompt)
  const explicit=items.find(x=>x.name===data.target)
  const targetMismatch=!!explicit&&subjects.length>0&&!subjects.includes(explicit)
  const target=targetMismatch?null:explicit??(subjects.length===1?subjects[0]:null)
  const requested=data.requested??requestedDimensions(prompt)
  const measurements=target?.measurements??[]
  const missing=requested.filter(key=>!measurements.some(x=>x.dimension===key))
  const findings=[],reviewRows=[],optionMatches=[]
  const listed=new Map(items.map(item=>[item,new Map(item.options.map(v=>[optionKey(v),v]))]))
  for(const [index,observation] of observations.entries()){
    if(targetMismatch||!observation?.answer)continue
    const row=index+1,seen=new Set(),matched=new Set()
    let current=target
    function flag(details){
      const key=JSON.stringify([current.name,details])
      if(seen.has(key))return
      if(!seen.size)reviewRows.push(row)
      seen.add(key)
      findings.push({row,item:current.name,source:current.source,...details})
    }
    const answer=fold(observation.answer.replace(/(?:https?:\/\/|www\.)[^\s<>()]+/giu,' '))
    for(const [clause,next] of assertions(answer)){
      const named=identify(clause)
      // An unnamed alternative no longer refers to the question's target.
      // Keep that scope for subsequent clauses until the subject is explicit.
      if(alternative.test(clause)&&(!named.length||named.includes(target)))current=null
      else if(named.length)current=named.length===1?named[0]:null
      else if(original.test(clause))current=target
      if(!current||uncertain.test(clause)||excepts(next,current,identify))continue
      if(positive.test(clause)){
        for(const key of matchOptions(clause)){
          const recorded=listed.get(current).get(key)
          if(recorded){
            // A matching option is evidence for this one phrase only. The
            // same answer may include another claim that still needs review.
            const id=JSON.stringify([current.name,key])
            if(!matched.has(id))optionMatches.push({row,item:current.name,option:recorded,source:current.source})
            matched.add(id)
            continue
          }
          const supportedBy=items.filter(item=>item!==current&&listed.get(item).has(key)).map(item=>item.name)
          flag({code:current.optionsComplete?'option_conflict':'option_unverified',option:options.get(key),supportedBy})
        }
      }
      for(const {dimension,observed} of observedSizes(clause)){
        const expected=current.measurements.find(x=>x.dimension===dimension)??null
        if(expected){
          const actual=observed.value*units[observed.unit],reference=expected.value*units[expected.unit]
          if(Math.abs(actual-reference)<=reference*1e-9)continue
        }
        flag({code:expected?'measurement_conflict':'measurement_unverified',dimension,observed,expected})
      }
    }
  }
  return {target:target?.name??null,targetMismatch,source:target?.source??null,options:target?.options??null,
    optionsComplete:target?.optionsComplete??null,requested,measurements,missing,findings,reviewRows,optionMatches,
    needsReview:!target||missing.length>0||reviewRows.length>0}
}

const reasons={
  option_conflict:'不在已核完整选项中',option_unverified:'选项尚无依据',
  measurement_conflict:'尺寸与记录不符',measurement_unverified:'尺寸尚无依据'
}
const size=x=>x.value+' '+x.unit
export function productFactLines(result,t=key=>key){
  if(!result)return []
  const lines=[result.targetMismatch?t('问题与指定款式不符，请确认款式后重新检查。'):
    result.target?[t('核对款式'),result.target,result.source].join(' · '):t('请指定唯一款式后再核对。')]
  if(result.optionsComplete||result.options?.length){
    const title=t(result.optionsComplete?'已核完整选项':'已有依据的选项（可能不完整）')
    lines.push(title+' · '+(result.options.join(' / ')||t('无可选项')))
  }
  const dim=key=>t(dimensions[key][0])
  for(const entry of result.measurements)lines.push([t('实测记录'),dim(entry.dimension),size(entry)].join(' · '))
  if(result.missing.length)lines.push(t('待补尺寸')+' · '+result.missing.map(dim).join(' / '))
  for(const f of result.findings.slice(0,20)){
    const claim=f.option??(dim(f.dimension)+' '+size(f.observed))
    const parts=['#'+f.row,f.item,claim,t(reasons[f.code]),f.source]
    if(f.expected)parts.push(t('实测记录')+' '+size(f.expected))
    if(f.supportedBy?.length)parts.push(t('另有依据的款式')+' '+f.supportedBy.join(' / '))
    lines.push(parts.join(' · '))
  }
  if(result.findings.length>20)lines.push(t('仅显示前 20 项，完整明细见 JSON。'))
  lines.push(t('仅筛查中英文直接表述。请按回答序号核实具体款式、选项与尺寸，未标出风险不能证明回答正确。'))
  return lines
}
