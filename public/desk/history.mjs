// Opt-in, device-local baselines. Persist projections, never workflow reports.
// Full comparisons (including copy, goals and AI cohorts) require both inputs.
import {pageCounts,comparePageCounts,compareQueryMetrics,queryPeriod} from '../comparison.mjs'
import {validSignatures} from '../page-evidence.mjs'
import {evaluateJourney,compareJourneys} from '../journey.mjs'

const shelfKey='xinghuo.review.v1'
const limit=8
const reviewDelay=28*86400000
const ensure=ok=>{if(!ok)throw Error('snapshot')}
const natural=n=>Number.isSafeInteger(n)&&n>=0
const keyOf=(workflow,url)=>workflow+'|'+url
function exact(row,fields){
  ensure(row&&Object.getPrototypeOf(row)===Object.prototype&&
    Object.keys(row).length===fields.length&&fields.every(key=>Object.hasOwn(row,key)))
}

// This offline check never resolves a hostname. Like the public-page reader,
// require a dotted DNS name, exclude local suffixes, and reject all IP literals.
const domain=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const local=/\.(?:localhost|local|internal|localdomain|lan|private|arpa|onion|invalid|test|home|corp|intranet)$/
const privateWords=new Set([
  'account accounts myaccount user users customer customers profile profiles private admin',
  'auth oauth oauth2 login logout signin signout signup register password passcode reset resetpassword',
  'recover recovery confirm verify activate invite unsubscribe session sessions token tokens secret secrets',
  'order orders cart checkout checkouts pay payment payments paylink paylinks paynow invoice invoices billing wallet receipt',
  'cuenta compte konto conta pagamento paiement pago zahlung 账户 帳戶 账号 帳號 重置 支付 付款 结账 結帳 订单 訂單 アカウント 決済 계정 결제'
].join(' ').split(' '))
const phone=/(?:\p{Nd}[\s().-]*){7}/u
function privatePath(path){
  if(/[%?#@=;:&\\\p{Cc}\p{Cf}]/u.test(path)||phone.test(path))return true
  const words=path.toLowerCase().replace(/(check|log|sign)[-_\s]+(outs?|in|up)/gu,'$1$2')
  if(words.split(/[^\p{L}\p{N}]+/u).some(word=>privateWords.has(word)))return true
  // Keep descriptive hyphenated product names. Opaque IDs, UUIDs and long
  // mixed-case tokens have no place in a list of public review targets.
  if(/[a-z0-9_]{32,}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/i.test(path))return true
  return (path.match(/[\w-]{32,}/g)||[]).some(slug=>/[A-Z]/.test(slug)&&/[a-z]/.test(slug)&&/\d/.test(slug))
}
export function publicAddress(value){
  if(typeof value!=='string'||value.length>2000||!/^https?:\/\//i.test(value)||/[?#@\s\\]/u.test(value))return false
  const url=new URL(value)
  if(url.href!==value||url.port||url.username||url.password||url.hostname.length>253||
    !domain.test(url.hostname)||local.test(url.hostname)||/%2f/i.test(url.pathname))return false
  // Decode exactly once. A remaining percent sign can conceal a second
  // encoding layer. Ordinary international page slugs still round-trip.
  const path=decodeURIComponent(url.pathname).normalize('NFKC')
  return !privatePath(path)
}

// Filters and queries are the only free text on the shelf. If a value looks
// like contact information, a credential or a brand, drop the whole section.
function label(value,brand,limit){
  if(typeof value!=='string'||!value.trim()||value.length>limit)return false
  const folded=value.normalize('NFKC').toLowerCase()
  const words=s=>s.replace(/[^\p{L}\p{N}]/gu,'')
  return /^[\p{L}\p{M}\p{N}\p{Zs}.,'’()\-_]+$/u.test(folded)&&
    !phone.test(folded)&&!/\b(?:password|token|secret|api[_-]?key|bearer)\b|[a-z0-9_-]{32,}/iu.test(folded)&&
    (!brand||!words(folded).includes(words(brand.normalize('NFKC').toLowerCase())))
}
// Older shelves could contain placeholder markets or devices. Preserve their
// page counts, then recheck query comparability under the current rules.
function safeScope(scope,url,brand,group=false,legacy=false){
  if(typeof scope!=='string'||scope.length>2400||!queryPeriod(scope,{legacy})||/[\p{Cc}\p{Cf}]/u.test(scope))return false
  const [,market,device,path]=scope.split('|').map(x=>x.trim())
  if(!label(market,brand,48)||!label(device,brand,48))return false
  if(group)return /^\/(?!\/)[^?#@\\]+\/$/u.test(path)&&url.startsWith(new URL(path,url).href)
  return path===url||path===new URL(url).pathname
}

function focusQuery(q,url,brand){
  if(q?.pageMatch!==true||!q.focus||q.band==='duplicate'||q.business?.blocked||
     !safeScope(q.scope,url,brand)||!label(q.focus.query,brand,160))return null
  const {query,clicks,impressions,position}=q.focus
  return {scope:q.scope,query,clicks,impressions,position,...(q.possibleTruncation?{possibleTruncation:true}:{}),
    ...(q.coverage?{coverage:{...q.coverage}}:{})}
}
function shopping(j,url,brand){
  if(!j||!safeScope(j.scope,url,brand,j.kind==='group'))return null
  const {scope,sessions,kind,landingType}=j
  const counts=Object.fromEntries(Object.entries(j.counts).filter(([,n])=>n!==null))
  return {scope,sessions,kind,landingType,counts}
}

function restoreJourney(j,url){
  exact(j,['scope','sessions','kind','landingType','counts'])
  ensure(safeScope(j.scope,url,null,j.kind==='group'))
  const {scope,sessions,kind,landingType,counts}=j
  const result=evaluateJourney({...counts,scope,sessions,kind,landingType},url)
  exact(counts,Object.keys(result.counts).filter(key=>result.counts[key]!==null))
  return result
}

// Validate the same allowlist on write and read. A corrupt or obsolete record
// cannot supply arbitrary display strings, override the URL or add raw material.
function checked(item){
  exact(item,['key','url','workflow','at','page','queries','journey'])
  const {key,url,workflow,at,page,queries:q,journey:j}=item
  ensure(['search','seo'].includes(workflow)&&publicAddress(url)&&key===keyOf(workflow,url))
  ensure(natural(at)&&Number.isFinite(new Date(at+reviewDelay).getTime()))
  const fields=['format','hasHead','gate','h1','missingAlt','invalidJsonLd']
  const legacy=!Object.hasOwn(page,'signatures')
  if(!legacy){
    ensure(validSignatures(page.signatures)&&(page.signatures.version===1||[2,4].includes(page.signatures.version)===page.hasHead))
    fields.push('signatures')
  }
  exact(page,fields)
  ensure(['HTML','Markdown','纯文本'].includes(page.format)&&typeof page.hasHead==='boolean'&&
    [null,'noindex','canonical'].includes(page.gate)&&[page.h1,page.missingAlt,page.invalidJsonLd].every(natural))
  if(q!==null){
    exact(q,['scope','query','clicks','impressions','position',...(q.possibleTruncation===true?['possibleTruncation']:[]),...(q.coverage?['coverage']:[])])
    if(q.coverage){
      exact(q.coverage,['sourceRows','omitted','listedPages'])
      const {sourceRows,omitted,listedPages}=q.coverage
      ensure([sourceRows,omitted,listedPages].every(n=>natural(n)&&n<=25000)&&
        listedPages>0&&sourceRows>omitted&&(sourceRows>=1000)===(q.possibleTruncation===true))
    }
    ensure(label(q.query,null,160)&&safeScope(q.scope,url,null,false,legacy)&&natural(q.clicks)&&natural(q.impressions)&&
      q.impressions>0&&q.clicks<=q.impressions&&(q.position===null||Number.isFinite(q.position)&&q.position>0))
  }
  if(j!==null)restoreJourney(j,url)
  return item
}

export function snapshot(report,at=Date.now()){
  ensure(report?.sample===false&&report.status==='review'&&report.facts.page)
  const {workflow,focus:{url},facts}=report
  ensure(publicAddress(url))
  const brand=facts.citations?.brand
  return checked({key:keyOf(workflow,url),url,workflow,at,page:pageCounts(facts.page),
    queries:focusQuery(facts.queries,url,brand),journey:shopping(facts.journey,url,brand)})
}

function decode(raw){
  if(typeof raw!=='string'||!raw||raw.length>128000)return []
  let list
  try{list=JSON.parse(raw)}catch{return []}
  if(!Array.isArray(list))return []
  const valid=new Map()
  for(const entry of list){
    try{
      checked(entry)
      if(!valid.has(entry.key))valid.set(entry.key,entry)
      if(valid.size===limit)break
    }catch{ /* Ignore individual corrupt entries. */ }
  }
  return [...valid.values()]
}
export function readShelf(storage){
  try{return decode(storage.getItem(shelfKey))}catch{return []}
}
export function saveItem(storage,snap){
  checked(snap)
  const rest=decode(storage.getItem(shelfKey)).filter(row=>row.key!==snap.key)
  storage.setItem(shelfKey,JSON.stringify([snap,...rest].slice(0,limit)))
}
export function forgetItem(storage,key){
  const rest=decode(storage.getItem(shelfKey)).filter(row=>row.key!==key)
  if(rest.length)storage.setItem(shelfKey,JSON.stringify(rest))
  else storage.removeItem(shelfKey)
}

function queryMetrics(q){
  if(!q)return null
  const {scope,query,clicks,impressions,position}=q
  return {scope,pageMatch:true,coverage:q.coverage,possibleTruncation:q.possibleTruncation===true,focus:{query,clicks,impressions,position,ctr:clicks/impressions}}
}
export function reviewSaved(saved,report){
  try{
    const before=checked(saved),after=snapshot(report)
    if(before.key!==after.key)return null
    const {url,workflow}=after
    const sections={page:comparePageCounts(before.page,after.page)}
    const current=report.facts.queries
    if(current&&current.pageMatch!==true)sections.queries={state:'skipped',reason:current.pageMatch===false?'target':'unassigned'}
    else if(before.queries||after.queries||current)
      sections.queries=compareQueryMetrics(queryMetrics(before.queries),queryMetrics(after.queries))
    if(before.journey||after.journey||report.facts.journey)
      sections.journey=compareJourneys(before.journey&&restoreJourney(before.journey,url),after.journey&&restoreJourney(after.journey,url),url)
    const comparable=Object.values(sections).some(section=>section.state==='compared')
    return {schemaVersion:1,kind:'comparison',usesModel:false,sample:false,workflow,url,
      status:comparable?'review':'waiting',sections}
  }catch{return null}
}
