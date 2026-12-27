import {t,locale} from './i18n.mjs'
import {unassigned,coverageNotes} from './evidence-scope.mjs'
import {smallSampleNote,distinctLabel,repeatedAnswerNote} from './citation-evidence.mjs'

import {journeyLabels,journeyReasons,journeyNotes} from './journey.mjs'
import {followUps,labels as outcomeLabels,reasons as outcomeReasons} from './i18n-outcomes.mjs'

const reasons={
  ...journeyReasons,...outcomeReasons,unassigned,target:'数据范围中的页面筛选与目标网址不同。',
  missing:'未提供有效数据。', incomplete:'材料不足或采样不完整。',
  sample:'示例和个人数据不能混合对比。',url:'目标网址不同。',
  format:'请使用相同格式和范围的页面源码。',keyword:'目标查询不同，请在两次输入中指定同一个查询词。',
  duplicate:'查询有重复行，请先核对筛选条件。',scope:'请按示例填写两段日期、市场、设备和页面筛选条件。',
  filters:'市场、设备或页面筛选条件不一致。',dates:'日期需先后有序、互不重叠且天数相等。',
  question:'两次提问不同。',brand:'品牌词不同。',multiple:'请每次只保留一组同条件、同日期的回答。',
  cohort:'引擎、地区或模式不同或未填写。',chronology:'本次采样日期必须晚于上次。'
}
const labels={
  ...journeyLabels,...outcomeLabels,bodyText:'正文段落',h1Text:'H1 文本',altText:'图片替代文本',
  sectionTitles:'H2–H6 标题',destinations:'链接目标',prices:'JSON-LD · 价格',availability:'JSON-LD · 库存',
  page:'页面诊断',queries:'查询筛选',citations:'引用核对',title:'页面标题',description:'摘要描述',
  canonical:'规范网址',robots:'robots',h1:'H1',missingAlt:'缺少 alt 的图片',invalidJsonLd:'无效 JSON-LD',
  clicks:'点击',impressions:'展示',position:'平均排名',ctr:'点击率',cited:'引用目标页',mentioned:'品牌提及',
  incorrect:'事实有误',unverified:'事实未核'
}
export const scopeExample='2026-01-01..2026-01-28 | US | mobile | /guide'
export const limits='以下变化仅描述两次观测，不能证明改动带来排名、流量或引用增长。'

function contextLines(info){
  if(info.kind)return [t(info.kind==='group'?journeyLabels.groupScope:journeyLabels.pageScope),info.beforeScope+' → '+info.afterScope,...(info.lowSample?[t(journeyNotes.sparse)]:[])]
  if(info.goal)return [info.goal,info.beforeScope+' → '+info.afterScope]
  if(info.query){
    const scopes=[info.beforeScope,info.afterScope]
    const notes=info.coverage?info.coverage.flatMap((entry,i)=>coverageNotes(entry,t).map(note=>scopes[i]+' · '+note)):coverageNotes(info,t)
    return [info.query,scopes.join(' → '),...notes]
  }
  if(info.question){
    const notes=[info.question,[info.engine,info.region,info.mode].join(' · '),info.beforeDate+' → '+info.afterDate]
    const ratio=r=>r.cited+' / '+r.valid
    if(info.beforeDistinct&&info.afterDistinct)notes.push(t(distinctLabel)+' '+ratio(info.beforeDistinct)+' → '+ratio(info.afterDistinct))
    if(info.smallSample)notes.push(t(smallSampleNote))
    if(info.repeatedAnswers)notes.push(t(repeatedAnswerNote))
    return notes
  }
  const notes=[]
  if(info.beforeGate||info.afterGate)notes.push((info.beforeGate||'—')+' → '+(info.afterGate||'—'))
  if(info.countsOnly)notes.push(t('旧基线只有计数，无法判断文字是否变化。保存新基线即可在下次复查文字。'))
  if(info.headNotRecorded)notes.push(t('旧基线未记录页头字段。请保存新基线，供下次复查。'))
  return notes
}

function value(key,v,n){
  if(v==null)return '—'
  if(n)return v+' / '+n
  if(key==='ctr'||key==='rate'||key.endsWith('Rate'))return new Intl.NumberFormat(locale(),{style:'percent',maximumFractionDigits:2}).format(v)
  return String(v)
}

// Only summarize comparable landing sessions. Preserve both denominators.
export function outcomeSummary(report){
  const section=report.sections.outcomes
  if(!section?.followUp)return null
  const rows=Object.fromEntries(section.rows.map(r=>[r.key,r]))
  const side=k=>rows.convertingSessions[k]+' / '+rows.sessions[k]+' ('+value('rate',rows.rate[k])+')'
  return {goal:section.context.goal,counts:side('before')+' → '+side('after'),
    instruction:t(followUps[section.followUp.action])}
}

// Keep the machine contract language-independent. Both renderers take plain text.
export function sectionsForDisplay(report){
  const groups=report.reason?[['',{reason:report.reason}]]:Object.entries(report.sections)
  return groups.map(([key,{context,reason,rows}])=>({
    name:key?t(labels[key]):t('不参与对比'),
    notes:reason?[t(reasons[reason]),...(reason==='scope'?[scopeExample]:[])]:contextLines(context),
    rows:rows?.map(({key,before,after,preview,changed,change})=>{
      const name=t(labels[key])
      if(change){
        const state={recorded:'检测到标签',absent:'未见标签',unrecorded:'未记录'}
        const outcome={added:'已新增',removed:'已移除',changed:'已变化',unchanged:'未变化'}
        const result=change==='unknown'||(!changed&&after==='absent')?state[after]:outcome[change]
        return {name,a:t(state[before]),b:t(result),changed}
      }
      if(preview){
        const source=text=>text===null?'—':text===''?t('空'):text
        return {name:name+' · '+t('首处差异 · 第 {0} 项',preview.item),a:source(preview.before),b:source(preview.after),changed:true}
      }
      if(before===''||after==='')return {name,a:before===''?t('空'):value(key,before),b:after===''?t('空'):value(key,after),changed:before!==after}
      if(changed===false&&Number.isInteger(before))return {name,a:t('{0} 项',before),b:t('未变化'),changed}
      if(typeof changed==='boolean')return {name,a:t('已记录基线'),b:t(changed?'已变化':'未变化'),changed}
      const a=value(key,before,context.beforeN),b=value(key,after,context.afterN)
      return {name,a,b,changed:before!==after||context.beforeN!==context.afterN}
    })||[]
  }))
}

export function comparisonText(report){
  const lines=[t('复查对比')+' · '+report.workflow+(report.sample?' · '+t('模拟数据'):''),report.url||'']
  const summary=outcomeSummary(report)
  if(summary)lines.push('',summary.goal+' · '+summary.counts,t('下一步')+' · '+summary.instruction)
  for(const section of sectionsForDisplay(report)){
    lines.push('',section.name,...section.notes)
    for(const row of section.rows)lines.push(row.name+'  '+row.a+' → '+row.b)
  }
  return [...lines,'',t(limits)].join('\n')
}
