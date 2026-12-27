import {queryRows} from './lab.mjs'
import {matchesPage,coverageNotes,unassigned} from './evidence-scope.mjs'
import {screenBusiness} from './business.mjs'

// These are editable triage rules. They do not estimate incremental traffic.
export const queryFields={minImpressions:'最低展示次数',maxCtr:'CTR 上限（%）'}
export const bands={
  snippet:['核查搜索摘要','先核实该词实际对应的页面，再对照搜索结果检查标题和摘要。'],
  content:['补齐内容缺口','检查靠前页面回答了什么，在现有页面补一处有依据的缺口。'],
  position:['先确认排名','缺少平均位置，先补齐排名和网页筛选条件。'],
  visibility:['核对收录和意图','先检查目标页是否可被收录，以及它是否回答了这个问题。'],
  monitor:['跟踪表现','保持页面不变，按相同范围复查点击和站内转化。'],
  sample:['样本偏少','扩大观察窗口，先积累展示再判断。'],
  duplicate:['合并前核对重复行','同一查询存在多行，先拆分设备、地区或日期范围。']
}
const priority=Object.keys(bands)
export const rule='优先查展示不少于 {0}、平均位置不超过 10、CTR 不高于 {1}% 的词。阈值可调，仅供筛选。'
export const scopeWarning='数据范围中的页面筛选与目标网址不同。'
export const ruleError='展示门槛须为正整数，CTR 上限须在 0 到 100 之间。'

export function thresholds(data){
  const impressions=data.minImpressions||'50',ctr=(data.maxCtr||'1').replace(',','.')
  if(!/^\d+$/.test(impressions)||!Number.isSafeInteger(Number(impressions))||Number(impressions)<1||
    !/^\d+(?:\.\d{1,4})?$/.test(ctr)||Number(ctr)>100)throw Error(ruleError)
  return {minImpressions:Number(impressions),maxCtr:Number(ctr)}
}
function classify(r,limits,duplicates){
  if(duplicates>1)return 'duplicate'
  if(r.impressions<limits.minImpressions)return 'sample'
  if(r.position==null)return 'position'
  if(r.position>20)return 'visibility'
  if(r.position>10)return 'content'
  return r.clicks*100<=limits.maxCtr*r.impressions?'snippet':'monitor'
}

export function searchEvidence(data,warnings){
  const {gsc,keyword,scope,url}=data
  const limits=thresholds(data)
  const rows=queryRows(gsc,warnings)
  const occurrences=new Map()
  for(const row of rows)occurrences.set(row.query,(occurrences.get(row.query)||0)+1)
  const usable=rows.filter(r=>r.query&&Number.isSafeInteger(r.clicks)&&Number.isSafeInteger(r.impressions)&&r.clicks>=0&&r.impressions>=0&&r.clicks<=r.impressions)
  const coverage=data.queryCoverage
  const invalid=rows.length-usable.length,skipped=invalid+(coverage?.omitted||0)
  if(invalid)warnings.push(invalid+' 行缺少查询、数字无效或不完整，未参与筛选。')
  const possibleTruncation=coverage?coverage.sourceRows>=1000:rows.length===1000
  warnings.push(...coverageNotes({coverage,possibleTruncation}))
  if(!scope&&!url)warnings.push('未提供查询时段和筛选条件，先确认数据范围。')
  const pageMatch=matchesPage(scope,url)
  if(url&&pageMatch!==true)warnings.push(pageMatch===false?scopeWarning:unassigned)
  const ranked=usable.filter(r=>r.impressions>0).map(r=>({
    ...r,ctr:r.clicks/r.impressions,band:classify(r,limits,occurrences.get(r.query))
  })).sort((a,b)=>priority.indexOf(a.band)-priority.indexOf(b.band)||b.impressions-a.impressions||a.ctr-b.ctr)
  const screened=data.business===undefined?null:screenBusiness(data,ranked,pageMatch)
  const best=screened?screened.best:keyword?ranked.find(r=>r.query===keyword):ranked[0]
  if(keyword&&!best&&(!screened||screened.business.reason==='not_found'))warnings.push('指定查询未见有效展示行，表现未知。')
  if(best?.band==='duplicate')warnings.push('同一查询有多行，当前只列单行。请核实筛选范围，不要直接相加。')
  const queue=screened?.queue??(best?[best,...ranked.filter(r=>r!==best)]:ranked).slice(0,25)
  const metrics=({band,...values})=>values
  return {scope:scope||null,rows:rows.length,possibleTruncation,skipped,...(coverage?{coverage}:{}),zeroClick:ranked.filter(r=>r.clicks===0).length,
    focus:best?metrics(best):null,top:queue.slice(0,5).map(metrics),limits,queue,pageMatch,
    band:best?.band??null,eligible:screened?.eligible??ranked.length,...(screened?{business:screened.business}:{})}
}
