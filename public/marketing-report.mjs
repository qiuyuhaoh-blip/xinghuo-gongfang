import {diagnosticLines} from './diagnostics.mjs'
import {bands,rule} from './opportunities.mjs'
import {labels} from './i18n-outcomes.mjs'

const zh=(key,...args)=>key.replace(/\{(\d+)\}/g,(_,n)=>args[n])

// Only static labels reach the translator. Never export the answer text or
// the query strings of third-party sources into the Markdown handoff.
export function marketingLines({facts,next},md,t=zh){
  const {queries:q,citations:c,outcomes:o}=facts
  const lines=diagnosticLines(facts,md,t)
  if(q?.band){
    const [title,instruction]=bands[q.band]
    lines.push('## '+t('查询机会')+' · '+t(title),
      t(rule,q.limits.minImpressions,q.limits.maxCtr))
    if(['review','map_page'].includes(next.action)&&next.instruction!==t(instruction))lines.push(t(instruction))
  }
  if(o){
    const rate=o.rate===null?t('未测'):(100*o.rate).toFixed(2)+'%'
    lines.push('## '+t(labels.outcomes)+' · '+md(o.goal),md(o.scope),
      [t(labels.sessions)+' '+o.sessions,t(labels.convertingSessions)+' '+o.convertingSessions,
        t(labels.rate)+' '+rate].join(' · '),
      t('转化按页面会话统计，不能归因于某个查询、AI 引用或本次改动。'))
  }
  if(c&&(c.valid||c.incomplete)){
    lines.push('## '+t('引用明细'))
    if(c.valid)lines.push(t('按回答计数，同一回答可引用多类来源。'))
    const entries=[]
    for(const group of c.groups){
      const keys=['引用目标页','同站其他页','站外来源','确认无引用']
      const values=[group.cited,group.sameSite,group.external,group.none]
      const context=[group.engine,group.date,group.region,group.mode].map(v=>v==='未指定'?t('未指定'):md(v))
      entries.push('- '+context.join(' · ')+' — '+keys.map((k,i)=>t(k)+' '+values[i]+'/'+group.valid).join(' · '))
      if(group.topDomains.length)entries.push('- '+t('来源域名')+' · '+group.topDomains.map(x=>md(x.domain)+' × '+x.count).join(' / '))
    }
    const issues={incorrect:'有误的回答',unknown:'未计入分母',unverified:'待核的回答',mentionedOnly:'仅提及未引目标页'}
    for(const [key,label] of Object.entries(issues)){
      const rows=c.reviewRows[key]
      if(rows.length)entries.push('- '+t(label)+' · '+t('回答序号')+' '+rows.join(', '))
    }
    lines.push(entries.join('\n'))
  }
  return lines
}
