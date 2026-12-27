import {outcomeDecision} from './outcome-guide.mjs'
import {day,requireValid} from './input.mjs'
import {publicAddress} from '../desk/history.mjs'

// These are collection dates, never proof that a store edit shipped or that
// the provider has finalized a day. No timer, background requests or model.
const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
const sources=['orders','search','geo']
export function planWindows(changedAt){
  const pivot=day(changedAt)
  requireValid(changedAt>='0001-01-29'&&changedAt<='9999-12-02')
  return {before:[iso(pivot-28),iso(pivot-1)],after:[iso(pivot+1),iso(pivot+28)],reviewOn:iso(pivot+29)}
}
export function followUp({changedAt,sections,cutoffSource,orderRows}){
  const calendar=planWindows(changedAt)
  const decision=outcomeDecision({sections,cutoffSource,orderRows})
  return {...calendar,...(decision?{decision}:{}),tasks:sources.map(source=>({
    source,state:sections[source].state,action:sections[source].next
  }))}
}
export function planState(item,today){
  if(item.done)return 'reviewed'
  return day(today)<day(planWindows(item.changedAt).reviewOn)?'collecting':'due'
}

// A separate opt-in calendar. No source rows, account identifiers, copy,
// free-form labels, money or answers can pass through this projection.
const key='xinghuo.checkpoints.v1'
const limit=12
const same=(a,b)=>a.url===b.url&&a.changedAt===b.changedAt
function verify(item){
  requireValid(item&&Object.getPrototypeOf(item)===Object.prototype&&Object.keys(item).length===4&&Object.hasOwn(item,'done')&&typeof item.done==='boolean'&&
    Object.hasOwn(item,'url')&&Object.hasOwn(item,'changedAt')&&Object.hasOwn(item,'states')&&
    Array.isArray(item.states)&&item.states.length===sources.length&&item.states.every(v=>['waiting','review','compared'].includes(v)))
  requireValid(publicAddress(item.url))
  planWindows(item.changedAt)
  return item
}
export function readPlans(storage){
  const raw=storage.getItem(key)
  if(raw===null)return []
  requireValid(typeof raw==='string'&&raw.length<=40000)
  const rows=JSON.parse(raw)
  requireValid(Array.isArray(rows)&&rows.length<=limit)
  const clean=rows.map(verify)
  requireValid(clean.every((row,i)=>clean.findIndex(other=>same(row,other))===i))
  return clean.sort((a,b)=>a.changedAt.localeCompare(b.changedAt))
}
export function savePlan(storage,report){
  requireValid(report.kind==='review'&&report.sample===false&&report.cutoffSource!=='historical')
  const entry=verify({done:false,url:report.url,changedAt:report.changedAt,states:sources.map(k=>report.sections[k].state)})
  const remaining=readPlans(storage).filter(x=>!same(x,entry))
  if(remaining.length>=limit)throw Error('full')
  storage.setItem(key,JSON.stringify([...remaining,entry]))
}
export function markReviewed(storage,item,done){
  const rows=readPlans(storage)
  const match=rows.find(x=>same(x,item))
  requireValid(match&&typeof done==='boolean')
  match.done=done
  storage.setItem(key,JSON.stringify(rows))
}
export function removePlan(storage,item){
  const remaining=readPlans(storage).filter(x=>!same(x,item))
  if(remaining.length)storage.setItem(key,JSON.stringify(remaining))
  else storage.removeItem(key)
}
export function clearPlans(storage){storage.removeItem(key)}
