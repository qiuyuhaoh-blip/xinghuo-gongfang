// Describe one cohort at a time. Daily variation is descriptive. Neither
// matching dates nor parallel movement links a search click to an order.
import {locale,t} from '../i18n.mjs'
import {esc as e} from '../grimoire.mjs'
import {orderTerms as L} from './orders.mjs'
import {dailySummary} from './daily-orders.mjs'
import {day} from './input.mjs'

const labels={
  inspect_collapse:L.collapse,
  verify_scope:L.scope,
  split_groups:L.split,
  check_value:L.revenueDrop,
  inspect_value:L.inspectValue,
  inspect_path:L.inspectPath,
  inspect_traffic:L.inspectTraffic,
  verify_receipts:'按商品核对两期实收、优惠和退款，查看平均每笔归因收入。',
  audit_sales:'订单下降。先核对退款、缺货和归因窗口，再按同一渠道排查流量和结账环节。',
  audit_conversion:'购买会话占比下降。先在同类设备上走一遍商品入口、加购和结账，核对每一步的记录。',
  audit_weeks:'先核对异常周的促销、库存和活动记录，再用同一口径观察一轮。',
  collect_more:L.sparse,
  check_sessions:'补齐两期同来源的落地会话与购买会话。核实之前，先看订单笔数。',
  check_revenue:'补齐两期同币种的归因收入，核对退款和折扣，再评估订单价值。',
  repeat:L.observe
}
const notices={
  low_sample:L.sparse,
  decline:'本期归因订单减少。',
  value_drop:'本期归因收入下降。',
  lower_conversion:'购买会话占比下降。',
  mixed_weeks:'四组周对比有升有降。总量变化未持续出现在每周。',
  no_denominator:'缺少正数会话分母，无法计算购买会话占比。',
  zero_base:'上期订单为零，仅显示笔数变化。',
  mismatch:'搜索和订单的日期、市场或设备范围未对齐。请分别查看。',
  aligned:'日期、市场和设备相同。搜索点击与订单仍需分别核对。',
  historical:'历史分隔日并不代表实际改动。'
}
const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
const pair=section=>section?.state==='compared'&&section.groups.length===1?section.groups[0]:null
const windows=group=>[group.before,group.after].map(w=>[w.start,w.end])
function repeatPeriod(group){
  if(!group)return null
  const first=day(group.after.end)+1,last=first+day(group.after.end)-day(group.after.start)
  if(last>=day('9999-12-31'))return null
  return {start:iso(first),end:iso(last),reviewOn:iso(last+1)}
}
const known=value=>typeof value==='string'&&value.trim()&&!/^(?:[-–—?]+|n\/?a|unknown|none|null|未指定|未知|未测|\(?not set\)?)$/iu.test(value.trim())
function sameFilters(orders,search){
  const a=orders.scope,b=search.before
  return ['market','device'].every(key=>known(a[key])&&known(b[key])&&
    a[key].trim().toLowerCase()===b[key].trim().toLowerCase())&&
    ['before','after'].every(side=>orders[side].start===search[side].start&&orders[side].end===search[side].end)
}
function orderChoice(group,daily){
  const {delta,lowSample}=group
  if(group.orderCliff)return 'inspect_collapse'
  if(lowSample)return 'collect_more'
  if(delta.revenue<0&&delta.orders>0)return 'check_value'
  if(delta.orders<0)return 'audit_sales'
  if(delta.conversionRate<0)return 'audit_conversion'
  if(delta.revenuePerSession<0)return 'inspect_value'
  if(delta.revenue<0)return 'verify_receipts'
  if(delta.orders>0&&delta.ordersPer100!=null&&delta.ordersPer100<=0)return 'inspect_traffic'
  if(delta.ordersPer100<0)return 'inspect_path'
  if(daily?.mixed||daily?.concentrated)return 'audit_weeks'
  if(delta.conversionRate==null)return 'check_sessions'
  if(delta.revenue==null)return 'check_revenue'
  return 'repeat'
}

// Keep the machine decision independent of any active locale. Only the short
// human-readable next step is translated alongside existing section advice.
export function outcomeDecision({sections,cutoffSource,orderRows}){
  const sales=sections.orders,traffic=sections.search
  const orders=pair(sales),search=pair(traffic)
  const daily=orders?dailySummary(orderRows):null
  const missing=[],flags=[]
  const historical=cutoffSource==='historical'
  if(historical)flags.push('historical')
  if(!orders)missing.push('orders')
  if(!search)missing.push('search')
  if(search?.delta.clicks<0)flags.push('search_decline')
  if(search?.delta.impressions>0&&search.delta.clicks<=0)flags.push('search_gap')
  if(orders){
    const {before,after,delta}=orders
    if(orders.orderCliff)flags.push('order_cliff')
    if(daily?.excluded.after)flags.push('excluded_tail')
    if(orders.lowSample)flags.push('low_sample')
    if(delta.orders<0)flags.push('decline')
    if(delta.revenue<0)flags.push('value_drop')
    if(delta.conversionRate<0)flags.push('lower_conversion')
    if(!before.orders)flags.push('zero_base')
    if(!before.sessions||!after.sessions){
      flags.push('no_denominator')
      missing.push('positiveSessions')
    }
    for(const key of ['convertingSessions','revenue'])if(before[key]==null||after[key]==null)missing.push(key)
    if(daily?.mixed)flags.push('mixed_weeks')
    if(daily?.concentrated)flags.push('concentrated')
  }
  if(orders&&search)flags.push(sameFilters(orders,search)?'aligned':'mismatch')
  let action,source
  if(orders){
    action=orderChoice(orders,daily)
    source='orders'
  }else if(orderRows?.length||sales.groups.length||sales.state==='review'){
    action=sales.groups.filter(g=>g.state==='compared').length>1?'split_groups':'verify_scope'
    source='orders'
  }else if(search||traffic.state==='review'){
    action=search?'review_search':'verify_search'
    source='search'
  }else return null
  const next=labels[action]?t(labels[action]):traffic.next
  const group=source==='orders'?orders:search
  return {source,action,next,historical,flags,missing,repeat:repeatPeriod(group),daily}
}

const labelsForMissing={orders:L.orders,search:'Google Search Console',positiveSessions:L.sessions,
  convertingSessions:L.convertingSessions,revenue:L.revenue}
const labelsForMetric={orders:L.orders,revenue:L.revenue,conversionRate:L.conversionRate,
  sessions:L.sessions,clicks:'点击',impressions:'展示',ctr:'点击率',position:'平均排名'}
const number=(n,options={})=>new Intl.NumberFormat(locale(),options).format(n)
function metric(group,key){
  const {before,after,delta}=group
  const rate=key==='conversionRate'||key==='ctr'
  const money=key==='revenue'
  const show=(n,change=false)=>{
    if(n==null)return t(L.unknown)
    const options={maximumFractionDigits:money?4:2,...(change?{signDisplay:'exceptZero'}:{})}
    if(money)Object.assign(options,{style:'currency',currency:group.scope.currency,currencyDisplay:'code'})
    if(rate&&!change)options.style='percent'
    if(rate&&change)return number(n*100,options)+' '+t(L.points)
    return number(n,options)
  }
  const a=before[key],b=after[key],d=delta[key]
  const percent=key==='orders'&&a>0?' · '+number(d/a,{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'}):''
  return {label:t(labelsForMetric[key]),before:show(a),after:show(b),delta:show(d,true)+percent,
    decreased:key!=='position'&&d<0}
}
function describe(report){
  const decision=report.followUp?.decision
  if(!decision)return null
  const {source,flags,missing,daily,repeat}=decision
  const orders=pair(report.sections.orders),search=pair(report.sections.search)
  const group=source==='orders'?orders:search
  const scope=group?.scope??group?.before
  const labels={channel:'渠道',market:'市场或地区',device:'设备',attribution:'归因方式'}
  const context=scope?Object.entries(labels).filter(([key])=>scope[key]).map(([key,label])=>t(label)+' · '+scope[key]):[]
  const periods=group?windows(group).map(pair=>pair.join(' – ')):[]
  const keys=orders?['orders','revenue','sessions','conversionRate']:['clicks','impressions','ctr','position']
  const metrics=group?keys.map(k=>metric(group,k)):[]
  const notes=flags.filter(code=>notices[code]).map(code=>
    t(code==='low_sample'&&orders?.orderCliff?'样本较小，暂不推断趋势。':notices[code]))
  if(daily){
    for(const edge of [daily.excluded?.before,daily.excluded?.after]){
      if(edge)notes.unshift(t('未计入窗口的记录共 {0} 天（{1} 至 {2}）。',edge.days,edge.first,edge.last))
    }
    if(daily.excluded?.pivot)notes.push(t('分隔日 {0} 的记录未计入。',report.changedAt))
    for(const w of [daily.before,daily.after]){
      if(w.peakShare>=0.5)notes.push(t('{0} 当天占该期订单的 {1}，请核实是否有短期活动。',w.peakDate,
        number(w.peakShare,{style:'percent',maximumFractionDigits:1})))
    }
  }
  if(orders?.after.conversionRate!=null&&orders.before.conversionRate!=null){
    const n=orders.after.sessions
    notes.push(t('本期每个购买会话相当于 {0} 个百分点。',number(100/n,{maximumSignificantDigits:3})))
  }
  if(orders&&search){
    const traffic=metric(search,'clicks')
    const [a,b]=windows(search).map(window=>window.join(' – '))
    notes.push('Google Search Console · '+[search.before.market,search.before.device,a+' → '+b,
      traffic.label+' '+traffic.before+' → '+traffic.after,t('展示')+' '+number(search.before.impressions)+' → '+number(search.after.impressions)].join(' · '))
    if(flags.includes('search_decline')||flags.includes('search_gap'))notes.push(report.sections.search.next)
  }
  const gaps=missing.map(key=>t(labelsForMissing[key])).join(' · ')
  const when=repeat?t('下一段同口径观察期 {0} – {1}，请从 {2} 起核对已更新的报表。',repeat.start,repeat.end,repeat.reviewOn):''
  return {decision,periods,context,metrics,notes,gaps,when}
}
const activity=daily=>t('有订单的天数 {0}/28 → {1}/28。四组周对比中，{2} 组上升，{3} 组下降。',
  daily.before.activeDays,daily.after.activeDays,daily.higher,daily.lower)
export function outcomeLines(report){
  const view=describe(report)
  if(!view)return []
  const {decision,periods,context,metrics,notes,gaps,when}=view
  const {daily}=decision
  return [t('优先处理')+' · '+decision.next,context.join(' · '),periods.join(' → '),
    ...metrics.map(m=>m.label+' '+m.before+' → '+m.after+'  ('+m.delta+')'),
    ...(daily?[t('每周归因订单')+' '+daily.before.weeks.join(' / ')+' → '+daily.after.weeks.join(' / '),activity(daily)]:[]),
    ...notes,gaps&&t('待补充')+' · '+gaps,when,t(L.limits)].filter(Boolean)
}
function weekTable(daily){
  const max=Math.max(1,...daily.before.weeks,...daily.after.weeks)
  const row=(label,w)=>'<tr><th scope="row">'+e(t(label))+'</th>'+w.weeks.map(n=>
    '<td>'+e(number(n))+'<meter min="0" max="'+max+'" value="'+n+'" aria-hidden="true"></meter></td>').join('')+'</tr>'
  return '<div class="rvOutcomeWeeks"><table><caption>'+e(t('每周归因订单'))+'</caption>'+
    '<thead><tr><th scope="col">'+e(t('归因订单'))+'</th>'+[1,2,3,4].map(n=>'<th scope="col">#'+n+'</th>').join('')+
    '</tr></thead><tbody>'+row('上期',daily.before)+row('本期',daily.after)+'</tbody></table><small>'+e(activity(daily))+'</small></div>'
}
export function outcomeHTML(report){
  const view=describe(report)
  if(!view)return ''
  const {decision,periods,context,metrics,notes,gaps,when}=view
  const badges=context.map(value=>'<span>'+e(value)+'</span>').join('')
  const cards=metrics.map(m=>'<div><dt>'+e(m.label)+'</dt><dd>'+e(m.after)+'<small>'+e(t('上期'))+
    ' '+e(m.before)+'</small><small'+(m.decreased?' class="rvWarning"':'')+'>Δ '+e(m.delta)+'</small></dd></div>').join('')
  const source=decision.source==='orders'?t(L.orders):'Google Search Console'
  return '<section class="rvOutcome" aria-label="'+e(t('优先处理'))+'">'+
    '<div class="rvOutcomePrimary rvAdvice"><div class="row spread"><b>'+e(t('优先处理'))+' · '+e(source)+'</b>'+
    '<span>'+e(t('可比项目'))+' '+e(report.studied)+' / 3</span></div><p>'+e(decision.next)+'</p></div>'+
    (badges?'<div class="rvOutcomeScope">'+badges+'</div>':'')+
    (periods.length?'<div class="rvOutcomeDates">'+e(t('上期'))+' '+e(periods[0])+' → '+e(t('本期'))+' '+e(periods[1])+'</div>':'')+
    (cards?'<dl class="rvOutcomeMetrics">'+cards+'</dl>':'')+
    (decision.daily?weekTable(decision.daily):'')+
    (notes.length?'<ul>'+notes.map((note,i)=>
      '<li'+(i===0&&decision.daily?.excluded?.after?' class="rvWarning"':'')+'>'+e(note)+'</li>').join('')+'</ul>':'')+
    (gaps?'<small>'+e(t('待补充'))+' · '+e(gaps)+'</small>':'')+
    (when?'<p class="rvOutcomeWhen">'+e(when)+'</p>':'')+
    '<small>'+e(t(L.limits))+'</small></section>'
}
