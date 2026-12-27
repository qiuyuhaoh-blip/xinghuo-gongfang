// CLI-only. A batch is an ordered set of independent, offline reviews.
// Never concatenate raw reports or echo validation exceptions in the queue.
import { Buffer } from 'node:buffer'
import { languages,locale,t } from './i18n.mjs'
import { workflows,runWorkflow } from './workflow.mjs'
import { parseWorkflowInput,uniqueKeys } from './workflow-input.mjs'
import { localizedSample,localReport } from './workflow-report.mjs'
import { coverageNotes } from './evidence-scope.mjs'
import { smallSampleNote, distinctLabel, repeatedAnswerNote } from './citation-evidence.mjs'
import { bands } from './opportunities.mjs'

export const batchByteLimit=16_000_000
export class BatchError extends Error {}

// The CLI has no DOM. Keep batch-specific messages outside the browser bundle.
const messages={
  invalid:[
    '请提供含 1–25 个任务的 JSON 数组，字段不可重复。','請提供含 1–25 個任務的 JSON 陣列，欄位不可重複。',
    'Provide a JSON array of 1–25 tasks without duplicate keys.',
    '重複キーのない 1～25 件のタスクの JSON 配列を指定してください。','키가 중복되지 않는 작업 1~25개의 JSON 배열을 입력하세요.',
    'Usa una matriz JSON con 1–25 tareas y sin claves repetidas.','Fournissez un tableau JSON de 1 à 25 tâches sans clés en double.',
    'Bitte ein JSON-Array mit 1–25 Aufgaben ohne doppelte Schlüssel eingeben.','Use um array JSON com 1 a 25 tarefas sem chaves repetidas.'
  ],
  fields:[
    '每项仅含 id、workflow 和 input。请使用唯一编号和有效流程。','每項僅含 id、workflow 和 input。請使用唯一編號和有效流程。',
    'Use only id, workflow and input. Check the unique ID and workflow.',
    '各項目は id、workflow、input のみです。固有 ID とフローを確認してください。','id, workflow, input만 입력하고 고유 ID와 워크플로를 확인하세요.',
    'Usa solo id, workflow e input. Verifica el ID único y el flujo.','Utilisez uniquement id, workflow et input. Vérifiez l’identifiant unique et le flux.',
    'Nur id, workflow und input verwenden. Eindeutige ID und Ablauf prüfen.','Use apenas id, workflow e input. Confira o ID único e o fluxo.'
  ],
  input:[
    '请按对应流程检查 input 字段、数据和大小（最多 8 MB）。','請依對應流程檢查 input 欄位、資料和大小（最多 8 MB）。',
    'Check the input fields, values and size for this workflow (max 8 MB).',
    'このフローの input の項目、値とサイズを確認してください（最大 8 MB）。','해당 워크플로의 input 필드, 값 및 크기를 확인하세요(최대 8 MB).',
    'Revisa los campos, los valores y el tamaño de input para este flujo (máx. 8 MB).','Vérifiez les champs, les valeurs et la taille de input pour ce flux (8 Mo max.).',
    'Felder, Werte und Größe von input für diesen Ablauf prüfen (max. 8 MB).','Confira os campos, valores e tamanho de input para este fluxo (máx. 8 MB).'
  ],
  mixed:[
    '示例和实际任务请分批运行。','範例和實際任務請分批執行。','Run sample and real tasks in separate batches.',
    'サンプルと実データを分けて実行してください。','예제와 실제 작업을 분리하여 실행하세요.',
    'Ejecuta los ejemplos y las tareas reales por separado.','Séparez les exemples et les tâches réelles.',
    'Beispiele und echte Aufgaben getrennt ausführen.','Execute os exemplos e as tarefas reais em lotes separados.'
  ],
  title:['离线任务清单','離線任務清單','Offline task list','オフライン作業一覧','오프라인 작업 목록','Tareas locales','Tâches hors ligne','Offline-Aufgaben','Tarefas offline'],
  detail:[
    '按原始顺序编号。查看单项依据时，将该任务的 input 传给','依原始順序編號。查看單項依據時，將該任務的 input 傳給',
    'Row numbers follow the original input. For details, pass one task’s input to',
    '行番号は入力順です。詳細を見るには対象タスクの input を次のコマンドに渡します。','행 번호는 입력 순서입니다. 세부 정보를 보려면 작업의 input을 다음 명령에 전달하세요.',
    'Las filas siguen el orden original. Para ver el detalle, pasa el input de una tarea a','Les lignes suivent l’ordre d’origine. Pour les détails, transmettez le champ input de la tâche à',
    'Zeilennummern folgen der Eingabe. Für Details den Wert von input einer Aufgabe übergeben an','A numeração segue a ordem de entrada. Para ver os detalhes, passe o input de uma tarefa para'
  ]
}
const message=key=>messages[key][Object.keys(languages).indexOf(locale())]
function reject(key,position){
  throw new BatchError((position?'#'+position+' · ':'')+message(key))
}

function samples(){
  const search=localizedSample('search'),geo=localizedSample('geo'),seo=localizedSample('seo')
  // Make the fixture an explicit Q&A in every language.
  search.page=search.page.replace('<p>','<p>'+search.question+' ')
  const path=new URL(search.url).pathname
  Object.assign(search,{goal:'sign_up',sessions:'120',convertingSessions:'6',
    outcomeScope:'2026-01-01..2026-01-28 | organic | mobile | '+path})
  // Match each page to its own canonical and source URLs.
  geo.url+='/glare'
  geo.page=geo.page.replaceAll(search.url,geo.url)
  geo.observations[0].citations=[geo.url]
  geo.observations[0].correct=false
  seo.url+='/desk'
  seo.scope=seo.scope.replace(path,new URL(seo.url).pathname)
  seo.page=seo.page.replaceAll(search.url,seo.url).replace('</head>','<meta name="robots" content="noindex"></head>')
  return [
    {id:'lamp',workflow:'search',input:search},
    {id:'glare',workflow:'geo',input:geo},
    {id:'desk',workflow:'seo',input:seo},
    {id:'topics',workflow:'queries',input:localizedSample('queries')}
  ]
}

function readJobs(source){
  if(source===null)return samples()
  if(typeof source!=='string'||Buffer.byteLength(source)>batchByteLimit)reject('invalid')
  let jobs
  try{jobs=JSON.parse(source);uniqueKeys(source)}catch{reject('invalid')}
  if(!Array.isArray(jobs)||!jobs.length||jobs.length>25)reject('invalid')
  return jobs
}

// Group labels can be arbitrary private text. Preserve the exact cohorts by
// pointing to their 1-based input rows instead of copying engine/region values.
function citationSummary(c){
  if(!c)return null
  const key=r=>JSON.stringify([r.engine,r.date,r.region,r.mode])
  const rows=new Map()
  for(const row of c.observations){
    const group=key(row)
    if(!rows.has(group))rows.set(group,[])
    rows.get(group).push(row.row)
  }
  const groups=c.groups.map(g=>({rows:rows.get(key(g)),valid:g.valid,cited:g.cited,mentioned:g.mentioned,
    correct:g.correct,incorrect:g.incorrect,unverified:g.unverified,smallSample:g.smallSample,
    repeatedAnswers:g.repeatedAnswers,distinctAnswers:g.distinctAnswers,interval:g.interval}))
  const {incorrect,unverified,mentionedOnly,unknown}=c.reviewRows
  return {status:c.status,valid:c.valid,incomplete:c.incomplete,groups,reviewRows:{incorrect,unverified,mentionedOnly,unknown}}
}

function taskSummary(id,report){
  const {workflow,status,facts}=report
  // The full single-task report contains a proposed diff. The queue does not.
  const next=report.next.action==='review'&&facts.page?.changes.length?
    {action:'review',instruction:t('结合原始材料逐项复核。仅在确有缺口时拟一处改动，保留回退值。')}:report.next
  const {queries:q,citations:c,outcomes:o}=facts
  const gate=facts.page?.gate||facts.indexGate||null
  const pf=facts.productFacts,j=facts.journey
  const conflict=pf?.findings.some(r=>r.code.endsWith('_conflict'))
  const priority=gate?'P0':c?.reviewRows.incorrect.length||conflict?'P1':
    status==='waiting'||c?.status==='unmeasured'||['verify_stock','verify_product','hold_query','check_export','sample_answers','check_sources','verify_answer','verify_sources','map_page'].includes(next.action)?'P2':'P3'
  const f=q?.focus
  const queries=q?{rows:q.rows,skipped:q.skipped,band:q.band,pageMatch:q.pageMatch,possibleTruncation:q.possibleTruncation,
    ...(q.coverage?{coverage:q.coverage}:{}),
    focus:f?{clicks:f.clicks,impressions:f.impressions,position:f.position,ctr:f.ctr}:null}:null
  const outcomes=o?{sessions:o.sessions,convertingSessions:o.convertingSessions,rate:o.rate}:null
  const diagnostics={}
  if(q?.business)diagnostics.commercial=q.business.priority
  if(pf)diagnostics.productFacts={reviewRows:pf.reviewRows,missing:pf.missing.length,needsReview:pf.needsReview}
  if(j)diagnostics.journey={kind:j.kind,diagnosis:j.diagnosis,sessions:j.sessions,lowSample:j.lowSample}
  return {id,workflow,priority,status,gate,queries,citations:citationSummary(c),outcomes,...diagnostics,next}
}

// A missing required field is a valid waiting task. Malformed input, by
// contrast, invalidates the entire batch before any summaries are emitted.
export function runBatch(source){
  const ids=new Set(),items=[]
  let sample
  for(const [index,job] of readJobs(source).entries()){
    const {id,workflow,input}=job??{}
    if(!job||typeof job!=='object'||Array.isArray(job)||Object.keys(job).length!==3||!Object.hasOwn(job,'input')||
      typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(id)||ids.has(id)||
      typeof workflow!=='string'||!Object.hasOwn(workflows,workflow))reject('fields',index+1)
    ids.add(id)
    let report
    try{
      const checked=parseWorkflowInput(workflow,JSON.stringify(input))
      report=localReport(runWorkflow(workflow,checked.input),checked.input)
      items.push(taskSummary(id,report))
    }catch{reject('input',index+1)}
    if(sample!==undefined&&sample!==report.sample)reject('mixed',index+1)
    sample=report.sample
  }
  const rank={prioritize:0,investigate:1,observe:3,hold:4}
  items.sort((a,b)=>a.priority<b.priority?-1:a.priority>b.priority?1:
    (rank[a.commercial]??2)-(rank[b.commercial]??2))
  const status=items.some(row=>row.status==='waiting')?'waiting':'review'
  return {schemaVersion:1,kind:'batch',usesModel:false,sample,status,count:items.length,items}
}

const reviewLabels={incorrect:'有误的回答',unverified:'待核的回答',mentionedOnly:'仅提及未引目标页',unknown:'未计入分母'}
function metrics(item){
  const {gate,queries:q,citations:c,outcomes:o}=item
  const out=[]
  if(gate)out.push(gate)
  if(item.commercial)out.push(t('商业机会筛选')+' · '+item.commercial)
  if(item.productFacts?.reviewRows.length)out.push(t('商品事实核对')+' #'+item.productFacts.reviewRows.join(', #'))
  if(item.journey)out.push(t('落地后的购买路径')+' · '+item.journey.diagnosis)
  if(q)out.push(...coverageNotes(q,t))
  if(q?.band&&q.pageMatch===true&&item.priority==='P3')out.push(t(bands[q.band][0]))
  if(q?.focus&&(q.pageMatch===true||item.workflow==='queries'))out.push(t('{0} 点击 / {1} 展示',q.focus.clicks,q.focus.impressions))
  if(c){
    const byGroup=c.groups.map(g=>g.cited+'/'+g.valid+' [#'+g.rows.join(', #')+']')
    out.push(t('引用目标页')+' '+(byGroup.join(' · ')||'—'))
    if(c.groups.length)out.push(t(distinctLabel)+' '+c.groups.map(g=>g.distinctAnswers.cited+'/'+g.distinctAnswers.valid).join(' · '))
    if(c.groups.some(g=>g.smallSample))out.push(t(smallSampleNote))
    if(c.groups.some(g=>g.repeatedAnswers))out.push(t(repeatedAnswerNote))
    for(const [key,label] of Object.entries(reviewLabels)){
      const rows=c.reviewRows[key]
      if(rows.length)out.push(t(label)+' #'+rows.join(', #'))
    }
  }
  if(o)out.push(t('会话转化率')+' '+o.convertingSessions+'/'+o.sessions+' '+(o.rate===null?'—':(100*o.rate).toFixed(2)+'%'))
  return out
}

export function batchText(result){
  const lines=[message('title')+' · '+result.count+(result.sample?' · '+t('示例结果仅供演示。'):'')]
  for(const item of result.items){
    lines.push([item.priority,item.id,item.workflow,...metrics(item)].join('  '),'  → '+item.next.instruction)
  }
  if(result.items.some(item=>item.outcomes))lines.push(t('转化按页面会话统计，不能归因于某个查询、AI 引用或本次改动。'))
  if(!result.sample)lines.push(message('detail')+' node guild.mjs flow <workflow> --stdin'+(locale()==='zh-CN'?'':' --lang '+locale()))
  return lines.join('\n')
}
