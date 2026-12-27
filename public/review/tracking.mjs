import {normalizeCitationURL,unresolvedSource} from '../citation-evidence.mjs'
// A file is one fixed panel of questions and two independently scoped reports.
// Source URLs and evidence identifiers are consumed locally and never exported.
import {clean,day,requireValid as check,target} from './input.mjs'
import {uniqueKeys} from '../workflow-input.mjs'

const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
function keys(object,fields){
  check(object && Object.getPrototypeOf(object)===Object.prototype)
  const names=fields.split(' ')
  check(names.length===Object.keys(object).length&&names.every(key=>Object.hasOwn(object,key)))
}
function label(v,max=180){
  const text=clean(v,max)
  check(text.length>0)
  return text
}
function code(v){
  check(v===label(v,96))
  check(/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(v))
  return v
}
function count(v){
  check(v===null||Number.isSafeInteger(v)&&v>=0)
  return v
}
function makePanel(items,site){
  check(Array.isArray(items)&&items.length>0&&items.length<=50)
  const panel=new Map(),seen=new Set()
  for(const item of items){
    keys(item,'id question url')
    const id=code(item.id),question=label(item.question,450),url=target(item.url)
    check(!panel.has(id)&&!seen.has(question)&&new URL(url).origin===site.origin)
    seen.add(question)
    panel.set(id,{id,question,url,checked:0,cited:0,exact:0})
  }
  return panel
}

function observations(round,site,panel,proofs,asOf){
  const {start,end,answers,observedAt}=round
  check(Array.isArray(answers)&&answers.length<=panel.size)
  if(observedAt===null)check(answers.length===0)
  else check(day(observedAt)>=day(start)&&day(observedAt)<=day(end)+1&&day(observedAt)<=asOf)
  const ids=new Set()
  let checked=0,cited=0,exact=0
  for(const item of answers){
    keys(item,'id proof sources')
    const {id,proof,sources}=item
    check(panel.has(id)&&!ids.has(id)&&!proofs.has(code(proof)))
    ids.add(id)
    proofs.add(proof)
    // null is an unavailable or incomplete source list. An empty list is an
    // explicit operator confirmation that there were no citations.
    if(sources===null)continue
    check(Array.isArray(sources)&&sources.length<=100)
    const urls=sources.map(source=>{
      const normalized=normalizeCitationURL(label(source,2000)),u=new URL(normalized)
      // Retain variant-specific distinctions. Reject private parameters even
      // though source URLs are discarded immediately after counting.
      for(const key of u.searchParams.keys())check(/^(?:variant|size|color|colour|sku|lang|page)$/i.test(key))
      const path=u.origin+u.pathname
      target(path)
      return normalized
    })
    if(urls.some(unresolvedSource))continue
    const q=panel.get(id)
    checked++
    q.checked++
    if(urls.some(url=>new URL(url).origin===site.origin)){cited++;q.cited++}
    if(urls.includes(q.url)){exact++;q.exact++}
  }
  const evidence=checked===panel.size?'checked':answers.length?'partial':'missing'
  return {checked,cited,exact,evidence,planned:panel.size}
}

function business(row){
  const sessions=count(row.sessions),converted=count(row.converted),orders=count(row.orders),net=row.net
  check(converted===null||sessions!==null&&converted<=sessions)
  check(net===null||Number.isFinite(net)&&Math.abs(net)<1e10&&Math.round(net*10000)/10000===net)
  const conversion=sessions&&converted!==null?converted/sessions:null
  const sparse=sessions!==null&&sessions<30||orders!==null&&orders<5
  const attributionGap=converted!==null&&orders!==null&&orders!==converted
  return {sessions,converted,orders,net,conversion,sparse,attributionGap}
}

// Read windows backwards from the latest closed week. Missing revenue
// invalidates only the revenue figure, not a separately measured funnel.
function rollingWindows(rounds){
  const end=rounds.at(-1).end
  const windows=[]
  for(const weeks of [4,8,12]){
    const rows=rounds.slice(-weeks)
    const start=rows[0].start
    if(rows.length!==weeks||day(end)-day(start)!==weeks*7-1)break
    const sum=(key,scale=1)=>{
      if(rows.some(row=>row[key]===null))return null
      const units=rows.reduce((n,row)=>n+Math.round(row[key]*scale),0)
      check(Number.isSafeInteger(units))
      return units/scale
    }
    const totals=business({sessions:sum('sessions'),converted:sum('converted'),orders:sum('orders'),net:sum('net',10000)})
    windows.push({weeks,start,end,...totals,planned:sum('planned'),checked:sum('checked'),cited:sum('cited'),exact:sum('exact')})
  }
  return windows
}

export function readTracking(text){
  check(typeof text==='string'&&text.length<=2**21&&new TextEncoder().encode(text).byteLength<=2**21)
  const data=JSON.parse(text)
  uniqueKeys(text)
  keys(data,'sample asOf site engine mode region channel trafficScope scope timezone currency questions rounds')
  const site=new URL(target(data.site)),asOf=day(data.asOf)
  check(site.pathname==='/'&&typeof data.sample==='boolean')
  check(data.sample||!/(^|\.)(example|test|invalid)$|(^|\.)example\.(com|org|net)$/i.test(site.hostname))
  check(typeof data.currency==='string'&&/^[A-Z]{3}$/.test(data.currency))
  const timezone=label(data.timezone,100)
  const clock=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'})
  const parts=Object.fromEntries(clock.formatToParts(new Date()).map(p=>[p.type,p.value]))
  check(data.sample||asOf<=day([parts.year,parts.month,parts.day].join('-')))
  const panel=makePanel(data.questions,site),proofs=new Set()
  check(Array.isArray(data.rounds)&&data.rounds.length>0&&data.rounds.length<=156)
  let prior=null,gaps=0,complete=0
  const rounds=data.rounds.map(raw=>{
    keys(raw,'start end observedAt answers sessions converted orders net')
    const {start,end,observedAt}=raw
    const from=day(start),to=day(end)
    check(to===from+6&&to<asOf)
    if(prior!==null){
      const distance=from-prior
      check(distance>0&&distance%7===0)
      gaps+=distance/7-1
    }
    prior=from
    const signals=observations(raw,site,panel,proofs,asOf)
    const metrics=business(raw)
    if(signals.evidence==='checked'&&[metrics.sessions,metrics.converted,metrics.orders,metrics.net].every(v=>v!==null))complete++
    return {start,end,observedAt,...signals,...metrics}
  })
  const a=rounds.at(-2),b=rounds.at(-1)
  const comparable=!!a&&a.evidence==='checked'&&b.evidence==='checked'&&
    day(b.start)-day(a.start)===7&&day(b.observedAt)-day(a.observedAt)===7
  return {sample:data.sample,site:site.href,asOf:data.asOf,timezone,currency:data.currency,
    engine:label(data.engine),mode:label(data.mode),region:label(data.region),channel:label(data.channel),
    trafficScope:label(data.trafficScope),scope:label(data.scope),rounds,questions:[...panel.values()],
    comparable,windows:rollingWindows(rounds),progress:{gaps,complete,due:iso(day(b.end)+8)}}
}

export function demoTracking(){
  return JSON.stringify({
    sample:true,asOf:'2026-01-25',site:'https://desk.example/',engine:'Demo AI',mode:'Web',region:'GB',
    channel:'Demo AI',trafficScope:'Worldwide human visits',scope:'Online store, last click',
    timezone:'Europe/London',currency:'GBP',
    questions:[{id:'a',question:'How should I light a reading desk?',url:'https://desk.example/guide'},
      {id:'b',question:'Which lamps suit a compact desk?',url:'https://desk.example/lamps'}],
    rounds:[
      {start:'2026-01-04',end:'2026-01-10',observedAt:'2026-01-11',sessions:36,converted:1,orders:1,net:48,
        answers:[{id:'a',proof:'proof-1',sources:[]},{id:'b',proof:'proof-2',sources:['https://other.example/lamps']}]},
      {start:'2026-01-11',end:'2026-01-17',observedAt:'2026-01-18',sessions:40,converted:2,orders:3,net:130,
        answers:[{id:'a',proof:'proof-3',sources:['https://desk.example/guide#top','https://desk.example/guide']},
          {id:'b',proof:'proof-4',sources:['https://desk.example/guide']}]}
    ]
  },null,2)
}
