// A plan is a ranked view of existing reports. No fetches, edits or persistence.
import {candidates,duplicateTitle,holdEdits} from './rules.mjs'

const chinese=(key,...values)=>key.replace(/\{(\d+)\}/g,(_,index)=>values[index])
const priority=rank=>rank<10?'P0':rank<20?'P1':rank<70?'P2':'P3'

function gate(report){
  if(report.headerNoindex||report.facts.page?.headerNoindex)return 'header'
  return report.facts.page?.gate||report.facts.indexGate
}

// An indexing block on a URL takes precedence even if a second report for
// that URL contains an otherwise usable snippet. The block stays page-local.
function blockedPages(reports){
  const blocked=new Set()
  for(const report of reports)if(gate(report)&&report.focus.url)blocked.add(report.focus.url)
  return blocked
}

function titleGroups(reports,blocked){
  const titles=new Map()
  for(const {facts,focus,status} of reports){
    const title=facts.page?.title?.trim()
    if(!title||!focus.url||status!=='review'||blocked.has(focus.url))continue
    const key=new URL(focus.url).origin+' '+title.normalize('NFKC').replace(/\s+/gu,' ').toLowerCase()
    if(!titles.has(key))titles.set(key,{title,urls:new Set()})
    titles.get(key).urls.add(focus.url)
  }
  return [...titles.values()].filter(group=>group.urls.size>1)
}

// Return one representative example per kind of work. Other URLs are a
// review list, never a pooled traffic denominator or a bulk replacement list.
export function buildPlan(reports,t=chinese){
  const rows=Array.isArray(reports)?reports:[reports]
  if(!rows.length)return []
  if(rows.some(row=>row.sample!==rows[0].sample))throw Error(t('示例和个人数据不能混合对比。'))
  const blocked=blockedPages(rows)
  const locked=new Set([...blocked,...rows.filter(holdEdits).map(row=>row.focus.url)])
  const tasks=rows.flatMap(row=>candidates(row,t,gate(row),blocked.has(row.focus.url),locked.has(row.focus.url)))
  for(const group of titleGroups(rows,locked))tasks.push(duplicateTitle(group,t))
  tasks.sort((a,b)=>a.rank-b.rank||b.weight-a.weight)
  const plan=new Map()
  for(const task of tasks){
    if(!plan.has(task.id)){
      if(plan.size===3)continue
      const {rank,weight,...item}=task
      plan.set(task.id,{...item,priority:priority(rank),sample:!!rows[0].sample,urls:[]})
    }
    const item=plan.get(task.id)
    for(const url of task.urls||[task.url]){
      if(url&&!item.urls.includes(url))item.urls.push(url)
    }
    if(item.urls.length>1||task.draft!==item.draft)item.draft=null
  }
  return [...plan.values()]
}
