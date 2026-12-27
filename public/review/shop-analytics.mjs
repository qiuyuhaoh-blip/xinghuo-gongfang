// Daily business aggregates only. The two reports describe different
// attribution rules and are intentionally never joined, even on a common day.
import {parseCSV} from '../lab.mjs'
import {checkCell,checkQuotes} from '../imports/table.mjs'
import {day,requireValid as check} from './input.mjs'

export const shopHeaders=Object.freeze({
  funnel:'day,sessions,sessions_with_cart_additions,sessions_that_reached_checkout,sessions_that_completed_checkout',
  sales:'day,total_sales__any_click,currency,channel'
})
const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
function integer(v){
  check(/^\d{1,15}$/.test(v))
  return Number(v)
}
function amount(v){
  check(/^-?\d{1,12}(?:\.\d{1,6})?$/.test(v))
  const [units,parts='']=v.replace(/^-/,'').split('.')
  return (v.startsWith('-')?-1n:1n)*BigInt(units+parts.padEnd(6,'0'))
}
function sum(values,key){
  return values.reduce((n,r)=>{
    const total=n+r[key]
    check(Number.isSafeInteger(total))
    return total
  },0)
}
function windowFor(rows,source){
  const period={start:rows[0].date,end:rows.at(-1).date,days:rows.length}
  if(source==='sales'){
    const micros=rows.reduce((v,r)=>v+r.micros,0n)
    check(Number.isSafeInteger(Number(micros)))
    return {...period,sales:Number(micros)/1e6}
  }
  const counts=Object.fromEntries(['sessions','cart','checkout','completed'].map(key=>[key,sum(rows,key)]))
  return {...period,...counts,rate:counts.sessions?counts.completed/counts.sessions:null}
}
function parse(text,expected){
  check(typeof text==='string'&&text.length<=1000000)
  const body=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  checkQuotes(body,',')
  const [keys,...records]=parseCSV(body,',')
  const source=Object.keys(shopHeaders).find(k=>shopHeaders[k]===keys.join(',')&&keys.every(v=>!v.includes(',')))
  check(source&&(!expected||source===expected)&&records.length&&records.length<=366)
  const seen=new Set(),scope={}
  const rows=records.map(values=>{
    check(values.length===keys.length)
    const [date,a,b,c,d]=values
    day(date)
    check(!seen.has(date))
    seen.add(date)
    if(source==='funnel'){
      const sessions=integer(a),cart=integer(b),checkout=integer(c),completed=integer(d)
      // Express checkout can bypass the cart. None of these counts is a
      // count of orders, and stage populations do not have to be nested.
      check(Math.max(cart,checkout,completed)<=sessions)
      return {date,sessions,cart,checkout,completed}
    }
    checkCell(c)
    check(/^[A-Z]{3}$/.test(b)&&/^[\p{L}\p{N}][\p{L}\p{N} _./()&-]{0,63}$/u.test(c)&&!c.includes('://'))
    scope.currency??=b
    scope.channel??=c
    check(b===scope.currency&&c===scope.channel)
    return {date,micros:amount(a)}
  }).sort((a,b)=>a.date.localeCompare(b.date))
  const observed=windowFor(rows,source)
  const first=day(observed.start),last=day(observed.end),missingDates=[]
  check(last-first<366)
  for(let n=first;n<=last;n++)if(!seen.has(iso(n)))missingDates.push(iso(n))
  const size=missingDates.length?0:rows.length>=56?28:rows.length>=28?14:0
  const previous=size?windowFor(rows.slice(-2*size,-size),source):null
  const recent=size?windowFor(rows.slice(-size),source):null
  // Channel labels and day rows never need to travel to a report consumer.
  return {source,...scope,observed,missingDates,previous,recent}
}
export function shopAnalytics(text,expected){
  try{return parse(text,expected)}catch{throw Error('invalid_shop_aggregate')}
}
export function shopSummary(text){
  const {channel,...summary}=shopAnalytics(text)
  return {...summary,scope:channel?'one_channel_any_click':'sessions_in_export'}
}
