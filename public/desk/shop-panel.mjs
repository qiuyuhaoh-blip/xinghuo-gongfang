import {esc as e} from '../grimoire.mjs'
import {locale,t} from '../i18n.mjs'
import {shopHeaders} from '../review/shop-analytics.mjs'

const x=key=>e(t(key))
export const shopTitles={sales:'任意点击归因销售额',funnel:'结账漏斗'}
export function shopPicker(kind){
  return `<div class="wfField"><label class="wfLoad">${x('导入文件')}
    <input type="file" accept=".csv,text/csv" data-source-file="current">
    </label></div><small>${e(shopHeaders[kind])}</small>`
}
export function shopView(report){
  const {source,channel,observed,previous,recent,currency,missingDates}=report
  const funnel=source==='funnel'
  const fields=funnel?{sessions:'会话数',cart:'加购会话',checkout:'到达结账',completed:'结账完成',rate:'会话转化率'}:{sales:'任意点击归因销售额'}
  const fmt=(k,n)=>{
    const options=k==='rate'?{style:'percent',maximumFractionDigits:2}:k==='sales'?
      {style:'currency',currency,currencyDisplay:'code',maximumFractionDigits:6}:{}
    return n==null?x('未测'):e(n.toLocaleString(locale(),options))
  }
  const formatPeriod=p=>e(p.start)+' – '+e(p.end)
  const metrics=p=>`<div class="v8SourceMetrics rvSearchMetrics">${Object.entries(fields).map(([key,title])=>
    `<span>${x(title)}<b>${fmt(key,p[key])}</b></span>`).join('')}</div>`
  const periods=previous?`<div class="shopWindows"><strong>${x('连续等长区间')}</strong>
    <small>${x('上期')} · ${formatPeriod(previous)}</small>${metrics(previous)}
    <small>${x('本期')} · ${formatPeriod(recent)}</small>${metrics(recent)}</div>`:
    `<small class="rvWarning">${missingDates.length?e(t('缺少 {0} 的每日汇总，请核对原报表。',missingDates.join(', '))):x('补齐连续 28 天可查看两段趋势。')}</small>`
  const advice=!funnel?'同一笔销售可能出现在多个渠道。请核对退款和归因，勿跨渠道相加。':
    !observed.sessions?'没有会话，无法计算结账完成率。':
    observed.completed<10?'完成结账的会话少，先核实追踪和移动端结账路径。':'按渠道和设备拆分核对，会话数不代表订单数。'
  return `<div class="v8SourceResult" data-shop-result>
    <strong>${x('数据范围')} · ${formatPeriod(observed)}</strong>
    ${channel?`<small>${x('渠道')} · ${e(channel)} · Any click</small>`:''}
    ${missingDates.length?`<b class="rvWarning">${x('日期不完整，合计仅含有记录的日期。')}</b>`:''}
    ${metrics(observed)}<p>${x(advice)}</p>${periods}
  </div>`
}
