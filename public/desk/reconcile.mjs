// Totals are independently validated. Search clicks have a different denominator
// from analytics sessions, so do not divide or join these rows on a keyword.
import {parseSource,reportZone} from '../review/gsc-sources.mjs'
import {pageOrders,dailyTemplate} from '../review/daily-orders.mjs'
import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'

const requireMatch=(ok,reason)=>{if(!ok)throw Error(reason)}
const scope='请核对落地页、时区、日期和渠道。'
const coverage='请补齐每日记录，并检查截断或抽样警告。'
const badOrders='请检查订单日表的日期、网址、渠道、市场、设备和币种。'
const badFiles='请选择同一落地页的 GSC 和 GA4 报告。'
export function reconcilePage({ga4,gsc,orders,timeZone}){
  const g=parseSource(gsc,'gsc'),a=parseSource(ga4,'ga4')
  requireMatch(!!g.sample===!!a.sample&&!!a.scopeId&&!!g.scopeId&&!!g.url&&g.url===a.url&&
    a.channel==='Organic Search'&&a.timeZone&&g.timeZone===a.timeZone&&
    reportZone(timeZone)===a.timeZone&&g.start===a.start&&g.end===a.end,scope)
  requireMatch([g,a].every(r=>r.totals&&!r.missingDates.length&&
    r.warnings.every(code=>['query_scope','analytics_scope'].includes(code))),coverage)
  let paid
  try{paid=pageOrders(orders,{...a,currency:a.totals.currency})}catch{throw Error(badOrders)}
  return {sample:!!g.sample,url:g.url,start:g.start,end:g.end,zone:a.timeZone,
    clicks:g.totals.clicks,sessions:a.totals.sessions,purchases:a.totals.purchases,...paid}
}
export function pageExample(){
  const timeZone='America/Los_Angeles',start='2026-01-01',end='2026-01-02',url='https://bookshop.example/desk'
  const range={start,end,timeZone,url,sample:true}
  return {timeZone,
    gsc:JSON.stringify({...range,source:'gsc',scopeId:'a'.repeat(64),calendar:[start,end],
      rows:[{query:'reading lamp',clicks:9,impressions:120,position:3}]}),
    ga4:JSON.stringify({...range,source:'ga4',scopeId:'b'.repeat(64),channel:'Organic Search',
      rows:[start,end].map(date=>({date,sessions:6,purchases:2,revenue:45,currency:'USD'}))}),
    orders:dailyTemplate+[start,end].map((date,i)=>[date,url,'Organic Search','all','all','last click',6,1+i,45,'USD',1+i].join(',')).join('\n')}
}
const x=key=>e(t(key))
const files={gsc:'GSC · JSON',ga4:'GA4 · JSON',orders:'CSV'}
export function reconcilePanel(){
  return `<details class="v8Sources pageJoin" data-join>
    <summary>${x('按落地页核对搜索与订单')}</summary>
    <p>${x('选择同一网址与期间的两份工坊报告和订单日表。')}</p>
    <small>GA4 · Organic Search　/　CSV · channel = Organic Search · device = all · market = all</small>
    <div class="joinFiles">${Object.entries(files).map(([k,v])=>`<label class="wfField">${k==='orders'?x('订单日表')+' · ':''}${v}
      <input data-join-file="${k}" type="file" accept="${k==='orders'?'.csv':'.json'}"></label>`).join('')}
      <label class="wfField">${x('订单时区')}<input autocomplete="off" spellcheck="false" data-join-zone placeholder="America/Los_Angeles"></label></div>
    <div class="row">${[['run','核对范围'],['demo','运行书店示例'],['template','下载空模板'],['clear','清空']].map(([k,title])=>
      `<button type="button" class="minor" data-join-action="${k}">${x(title)}</button>`).join('')}</div>
    <div role="status" aria-live="polite" data-join-result></div>
  </details>`
}
export function mountReconcile(host,download){
  const root=host.querySelector('[data-join]')
  if(!root)return
  const out=root.querySelector('[data-join-result]'),zone=root.querySelector('[data-join-zone]')
  let revision=0
  const reset=()=>{revision++;out.replaceChildren()}
  root.onchange=root.oninput=reset
  root.onclick=async event=>{
    const action=event.target.closest('[data-join-action]')?.dataset.joinAction
    if(!action)return
    if(action==='template')return download('daily-orders.csv',dailyTemplate,'text/csv')
    reset()
    if(action==='clear'){
      for(const input of root.querySelectorAll('input'))input.value=''
      return
    }
    const turn=revision
    try{
      const demo=action==='demo',payload=demo?pageExample():{timeZone:zone.value.trim()}
      if(!demo){
        for(const k of Object.keys(files)){
          const f=root.querySelector('[data-join-file="'+k+'"]').files[0]
          requireMatch(f&&f.size>0&&f.size<=8000000,k==='orders'?badOrders:badFiles)
          try{payload[k]=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())}
          catch{throw Error(k==='orders'?badOrders:badFiles)}
          if(revision!==turn||!root.isConnected)return
        }
        requireMatch(payload.timeZone,scope)
      }
      const r=reconcilePage(payload)
      requireMatch(demo===r.sample,badFiles)
      const warning=r.sessionCheck==='mismatch'?t('日表与 GA4 有 {0} 天的会话数不同。请先核对统计范围。',r.sessionMismatchDays):
        r.sessionCheck==='incomplete'?t('日表会话数据不全，无法核对。'):''
      const revenue=r.orderRevenue==null?t('未测'):r.orderRevenue+' '+r.currency
      out.innerHTML=`<div class="v8SourceResult"><strong>${demo?x('模拟数据')+' · ':''}${e(r.url)}</strong>
      <small>${r.start} – ${r.end} · ${e(r.zone)} · ${e(r.attribution)}</small>
      <div class="v8SourceMetrics">${[['查询表点击',r.clicks],['会话数',r.sessions],['购买事件',r.purchases],['归因订单',r.orders]].map(([key,value])=>
        `<span>${key==='会话数'||key==='购买事件'?'GA4 · ':''}${x(key)}<b>${value}</b></span>`).join('')}</div>
      <small>${x('订单日表')} · ${x('落地会话')} ${e(r.orderSessions??t('未测'))} · ${x('归因收入')} ${e(revenue)}</small>
      ${warning?'<p class="rvWarning">'+e(warning)+'</p>':''}
      <small>${x('搜索点击、自然搜索会话和归因订单口径不同，不能归给单个词或回答。')}</small></div>`
    }catch(error){
      if(turn===revision&&root.isConnected)out.textContent=t([scope,coverage,badOrders,badFiles].includes(error.message)?error.message:badFiles)
    }
  }
}
