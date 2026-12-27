// Recompute both sides from raw inputs. A report supplied by a third party is
// never trusted as evidence. Each section has its own comparability rules.
import {runWorkflow, sampleInput} from './workflow.mjs'
import {compareJourneys} from './journey.mjs'
import {compareOutcomes} from './outcomes.mjs'

export function queryPeriod(scope){
  const tokens=scope?.split('|').map(s=>s.trim())
  if(tokens?.length!==4||tokens.some(s=>!s))return null
  const dates=tokens[0].match(/^(\d{4}-\d\d-\d\d)\.\.(\d{4}-\d\d-\d\d)$/)?.slice(1)
  if(!dates||!dates.every(s=>Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s))return null
  const [start,end]=dates.map(s=>Date.parse(s))
  return start<=end?{start,end,filters:JSON.stringify(tokens.slice(1))}:null
}

const metric=(key,before,after)=>({key,before,after})
const skip=reason=>({state:'skipped',reason})
const compared=(rows,context={})=>({state:'compared',context,rows})

// The local review shelf may keep these counts, but no page copy or tags.
export function pageCounts(page){
  if(!page)return null
  const {format,hasHead,gate,missingAlt}=page
  return {format,hasHead,gate,h1:page.h1.length,missingAlt,invalidJsonLd:page.jsonLd.invalid}
}

export function comparePageCounts(a,b){
  if(!a||!b)return skip('missing')
  if(a.format!==b.format||a.hasHead!==b.hasHead)return skip('format')
  const keys=a.format==='HTML'?['h1','missingAlt','invalidJsonLd']:['h1']
  const rows=keys.map(key=>metric(key,a[key],b[key]))
  return compared(rows,{beforeGate:a.gate,afterGate:b.gate})
}

function pages(a,b){
  const section=comparePageCounts(pageCounts(a),pageCounts(b))
  if(section.state==='compared'&&a.hasHead){
    section.rows.unshift(metric('title',a.title,b.title),metric('description',a.description,b.description),
      metric('canonical',a.canonical,b.canonical),metric('robots',a.robots.join(', ')||null,b.robots.join(', ')||null))
  }
  return section
}

export function compareQueryMetrics(a,b){
  if(a?.pageMatch===false||b?.pageMatch===false)return skip('target')
  if(!a?.focus||!b?.focus)return skip('missing')
  if(a.focus.query!==b.focus.query)return skip('keyword')
  const query=a.focus.query
  // searchEvidence classifies duplicates before excluding unusable rows.
  if([a,b].some(q=>q.band==='duplicate'))return skip('duplicate')
  const earlier=queryPeriod(a.scope),later=queryPeriod(b.scope)
  if(!earlier||!later)return skip('scope')
  if(earlier.filters!==later.filters)return skip('filters')
  if(earlier.end>=later.start||earlier.end-earlier.start!==later.end-later.start)return skip('dates')
  const rows=['impressions','clicks','ctr'].map(k=>metric(k,a.focus[k],b.focus[k]))
  if([a,b].every(q=>Number.isFinite(q.focus.position)))rows.push(metric('position',a.focus.position,b.focus.position))
  return compared(rows,{query,beforeScope:a.scope,afterScope:b.scope})
}

function citations(a,b){
  const first=a.facts.citations,second=b.facts.citations
  if(a.focus.question!==b.focus.question)return skip('question')
  if(!first?.valid||!second?.valid)return skip('missing')
  if(first.incomplete||second.incomplete)return skip('incomplete')
  if(first.brand!==second.brand)return skip('brand')
  if(first.groups.length!==1||second.groups.length!==1)return skip('multiple')
  const [x,y]=[first.groups[0],second.groups[0]]
  if(['engine','region','mode'].some(k=>x[k]!==y[k]||x[k]==='未指定'))return skip('cohort')
  if(x.date>=y.date)return skip('chronology')
  const rows=[metric('cited',x.cited,y.cited)]
  if(first.brand)rows.push(metric('mentioned',x.mentioned,y.mentioned))
  rows.push(metric('incorrect',x.incorrect,y.incorrect),metric('unverified',x.unverified,y.unverified))
  return compared(rows,{question:a.focus.question,engine:x.engine,region:x.region,mode:x.mode,
    beforeDate:x.date,afterDate:y.date,beforeN:x.valid,afterN:y.valid})
}

export function compareInputs(workflow,before,after){
  const [a,b]=[before,after].map(input=>runWorkflow(workflow,input))
  const common={schemaVersion:1,kind:'comparison',workflow,usesModel:false,sample:a.sample||b.sample}
  const stop=reason=>({...common,status:'waiting',reason,sections:{}})
  if(a.status==='waiting'||b.status==='waiting')return stop('incomplete')
  if(a.sample!==b.sample)return stop('sample')
  if(a.focus.url!==b.focus.url)return stop('url')
  const sections={}
  if(a.facts.page||b.facts.page)sections.page=pages(a.facts.page,b.facts.page)
  if(a.facts.queries||b.facts.queries)sections.queries=compareQueryMetrics(a.facts.queries,b.facts.queries)
  if(a.facts.citations||b.facts.citations)sections.citations=citations(a,b)
  if(a.facts.outcomes||b.facts.outcomes)sections.outcomes=compareOutcomes(a.facts.outcomes,b.facts.outcomes,b.focus.url)
  if(a.facts.journey||b.facts.journey)sections.journey=compareJourneys(a.facts.journey,b.facts.journey,b.focus.url)
  const available=Object.values(sections).some(s=>s.state==='compared')
  return {...common,status:available?'review':'waiting',url:b.focus.url,sections}
}

// One hypothetical page edit with two independent, invented measurement windows.
export function samplePair(id,fixture=sampleInput(id)){
  const before=structuredClone(fixture),after=structuredClone(fixture)
  before.sample=after.sample=true
  if(after.page){
    const proposed=runWorkflow('seo',{url:after.url,page:after.page}).facts.page.changes.find(r=>r.field==='description')
    if(proposed)after.page=after.page.replace('</head>',()=>'<meta name="description" content="'+proposed.after.replaceAll('&','&amp;').replaceAll('"','&quot;')+'">\n</head>')
  }
  if(after.gsc){
    const suffix=' | demo | mobile | page'
    before.scope='2026-01-01..2026-01-28'+suffix
    after.scope='2026-01-29..2026-02-25'+suffix
    const word=runWorkflow('queries',{gsc:before.gsc}).facts.queries.focus.query
    before.keyword=after.keyword=word
    after.gsc=after.gsc.replace(',0,240,6.2',',3,250,6.0')
  }
  for(const row of after.observations||[])row.date='2026-02-26'
  return {before,after}
}
