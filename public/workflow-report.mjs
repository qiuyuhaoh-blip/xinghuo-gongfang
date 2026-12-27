import {purchaseLines} from './purchase-evidence.mjs'
import {actionLines} from './plan/markdown.mjs'
import {buildPlan} from './plan/index.mjs'
import {panels,rules} from './diagnostics.mjs'
import {workflows,sampleInput,handoff} from './workflow.mjs'
import {queryFields} from './opportunities.mjs'
import {labels as outcomeLabels} from './i18n-outcomes.mjs'
import {outcomeLimits} from './outcomes.mjs'
import {marketingLines} from './marketing-report.mjs'
import {locale,t} from './i18n.mjs'

// Localize the built-in fixture only. Every edited field is opaque data after that.
export function localizedSample(id){
  const data=sampleInput(id)
  if(locale()==='zh-CN')return data
  const brand=t('松林书屋')
  if(data.page)data.page=`<!doctype html>
<html lang="${locale()}"><head>
<title>${t('阅读灯使用指南')} | ${brand}</title>
<link rel="canonical" href="${data.url}">
</head><body><main>
<h1>${t('夜读时如何摆放阅读灯')}</h1>
<p>${t('将书放在日常阅读的位置，转动灯头，观察书页上是否出现亮斑。若有亮斑，试着把灯移到侧面，再从平时坐的位置复查。')}</p>
<img src="/lamp.jpg">
<a href="/guides/desk">${t('测量桌面空间')}</a>
</main></body></html>`
  if(data.gsc){
    data.gsc=['Top queries,Clicks,Impressions,Position',t('夜读阅读灯怎么摆')+',0,240,6.2',t('书页反光')+',6,150,5.1',t('灯座尺寸')+',,42,'].join('\n')
  }
  if(data.observations){
    data.question=t('夜读时，如何检查书页反光？')
    data.brand=brand
    data.observations.forEach((row,i)=>{
      row.engine=t('示例引擎')
      row.region=t('示例地区')
      row.mode=t('搜索模式')
      row.answer=i?t('尝试调整台灯的位置。'):t('{0}提到，可以从日常坐姿检查书页亮斑。',brand)
    })
  }
  return data
}

const labels={headerNoindex:'X-Robots-Tag · noindex',...panels,...queryFields,...outcomeLabels,keyword:'目标查询词',brand:'品牌词',scope:'数据范围',sample:'模拟数据',observations:'回答记录',url:'目标网址',page:'页面材料',gsc:'GSC 查询表',question:'固定问题'}
// Keep JSON field names stable. Translate descriptions, never user evidence.
export function workflowDirectory(){
  const definitions=structuredClone(workflows)
  if(locale()!=='zh-CN'){
    const hints={url:'HTTP(S)',page:'HTML / Markdown',gsc:'CSV / TSV · query, clicks, impressions, position?',
      scope:'YYYY-MM-DD..YYYY-MM-DD | US | mobile | /guide',
      outcomeScope:'YYYY-MM-DD..YYYY-MM-DD | organic | mobile | /guide',
      observations:'[{engine, date, answer, citations?, region?, mode?, correct?, id?, question?}]'}
    for(const def of Object.values(definitions)){
      def.name=t(def.name)
      for(const k of Object.keys(def.inputs))def.inputs[k]=[t(labels[k]),hints[k]].filter(Boolean).join(' · ')
      for(const step of def.steps)for(const k of ['title','action','check'])step[k]=t(step[k])
    }
  }
  return {schemaVersion:1,usesModel:false,workflows:definitions,
    commands:{
      flow:{entry:'guild.mjs',network:false,required:['flow','<workflow>','--stdin','--json'],input:'workflow input object',output:'status, facts, actions, next',demo:['flow','search','--sample','--json']},
      compare:{entry:'guild.mjs',network:false,required:['compare','<workflow>','--stdin','--json'],input:'{before, after} workflow inputs',output:'sections and comparability',demo:['compare','search','--sample','--json']},
      batch:{entry:'guild.mjs',network:false,required:['batch','--stdin','--json'],input:'[{id, workflow, input}]',output:'items',demo:['batch','--sample','--json']},
      gsc:{entry:'guild.mjs',required:['gsc','--stdin','--json'],modes:['--intake','--recent','--changed-at YYYY-MM-DD'],input:'Search Console Web CSV ZIP',output:'summary or proposal.input',network:false},
      shop:{entry:'guild.mjs',required:['shop','--stdin','--json'],input:'aggregate checkout or any-click sales CSV',output:'daily measures',network:false},
      track:{entry:'guild.mjs',required:['track','--json'],source:['--stdin','--sample'],input:'tracking plan JSON',output:'rounds and review windows',network:false,demo:['track','--sample','--json']},
      data:{entry:'connectors/data.mjs',sources:['gsc','ga4','shopify','bing'],network:false,demo:['ga4','--sample'],
        input:'local aggregate file or sample',output:'scoped report JSON',online:{required:['--fetch','--start','--end'],readOnly:true,requiresAuthorization:true,credentials:'provider environment'}},
      'geo-collect':{entry:'connectors/geo-collect.mjs',network:false,demo:['--list'],
        input:'Responses, Gemini or Sonar JSON, or normalized observations',output:'question and observations',
        preview:['--preview','--stdin'],previewInput:'JSON {question,model?} with a generic question only',
        offlineQuestion:'--question applies only to a saved answer',
        online:{required:['--fetch','--confirm-send'],chooseOne:[{source:'--prompt ID',confirm:'same ID'},{source:'--stdin',confirm:'confirmation from the exact preview'}],requiresConfirmation:true,mayCostMoney:true,privateInputs:false}},
      review:{source:['--stdin','--dir','--sample'],network:false,sections:['orders','search','geo'],followUp:['before','after','reviewOn','tasks']},
      'sample-geo':{required:['--local','--confirm','--stdin','--json'],network:'loopback',usesModel:true,source:'local-corpus'},
      inspect:{required:['--url'],offline:['--stdin','--status indexed|excluded'],online:['--fetch'],readOnly:true},
      sync:{required:['--url','--changed-at','--fetch'],network:'Google Search Console',readOnly:true},
      audit:{required:['--url','--fetch'],network:'https',limit:[1,6],defaultLimit:4,
      check:['partial','errors','coverage','actions','pages[].source.proposedQuestion']},
      import:{required:['workflow','--stdin'],formats:['CSV','TSV'],network:false,output:'patch'}},
    inputRules:{headerNoindex:{type:'boolean'},...rules,defaultType:'string',maxLength:{...outcomeLimits,url:2000,page:1000000,gsc:1000000,brand:120},
      scope:{format:'YYYY-MM-DD..YYYY-MM-DD | market | device | /path or https://example.org/path',
        singlePageRequires:'facts.queries.pageMatch === true',screenOnly:'queries',possibleTruncationRows:1000},
      sample:{type:'boolean',fictional:true},outcomeFields:{allOrNone:Object.keys(outcomeLimits),unit:'sessions'},
      minImpressions:{default:'50',min:1},maxCtr:{default:'1',unit:'percent',min:0,max:100},
      observations:{type:'array',maxItems:100,citations:{omitted:'unknown',emptyArray:'confirmed_none'},correct:{type:['boolean','null']}}},
    exitCodes:{0:'review',1:'invalid',3:'waiting'}}
}

// Known diagnostics contain counts or a single, pre-escaped source heading.
// Do not process raw evidence, a whole report or arbitrary user text as a translation key.
function note(text){
  let match=text.match(/^「(.*)」出现标题跳级，检查前一级是否缺失。$/u)
  if(match)return t('「{0}」出现标题跳级，检查前一级是否缺失。',match[1])
  match=text.match(/^(页面标题|摘要描述|规范网址)有 (\d+) 处，请对照模板保留唯一版本。$/u)
  if(match)return t('{0}有 {1} 处，请对照模板保留唯一版本。',t(match[1]),match[2])
  match=text.match(/^补充(页面标题|摘要描述|规范网址)，确认它反映当前页面的实际内容。$/u)
  if(match)return t('补充{0}，确认它反映当前页面的实际内容。',t(match[1]))
  match=text.match(/(?:^| )(\d+) /)
  if(match)return t(text.replace(match[1],'{0}'),match[1])
  return t(text)
}

export function workflowError(message){
  if(locale()==='zh-CN')return message
  const invalid=message.match(/^(\w+) 需为有效的 UTF-8 文本，最多 (\d+) 字符。$/)
  if(invalid)return t('{0} 需为有效的 UTF-8 文本，最多 {1} 字符。',t(labels[invalid[1]]||invalid[1]),invalid[2])
  if(message.includes('GSC 查询表')||message.includes('点击次数')||message.includes('请补充查询、日期或页面列'))return t('请提供带查询、点击和展示列的 GSC 查询表。')
  if(message.includes('每次最多记录 100 条回答'))return t('每次最多记录 100 条回答。')
  return t(message)
}

function finding(step,report){
  const {queries:q,page:p,citations:c}=report.facts
  if(step.id==='queries'&&q){
    const focus=q.focus
    return t('共 {0} 行，{1} 行有展示且零点击。',q.rows,q.zeroClick)+' '+(focus?
      t('优先核对「{0}」，{1} 点击 / {2} 展示。',cut(focus.query,130),focus.clicks,focus.impressions):t('没有可排序的目标行，先核对导出范围。'))
  }
  if(step.id==='page'&&p)return t('{0} · {1} 个 H1，{2} 张图缺 alt，{3} 条同源或相对链接，{4} 项待核。',p.format,p.h1.length,p.missingAlt,p.links.internal,p.issues.length)
  if(step.id==='citations'&&c?.valid)return t('取得 {0} 条可核对的回答，按 {1} 组分别统计。',c.valid,c.groups.length)
  if(step.id==='review'&&report.workflow!=='queries'){
    return [t('若有改动，先保留旧值与生效日期。'),
      report.workflow!=='geo'&&t('第 14 天看方向，第 28 天按同长度窗口复查精确词页的展示、点击与站内行为。'),
      report.workflow!=='seo'&&t('用同一问题、引擎、模式和地区重新采样，单独记录引用、错误事实和转介。')].filter(Boolean).join(' ')
  }
  return t(step.finding)
}

const cut=(s,n=190)=>s.length>n?s.slice(0,n)+'…':s
const md=s=>String(s).trim().replace(/\s+/gu,' ').replace(/[\\`*_{}\[\]()<>|~!&#]/g,c=>'&#'+c.charCodeAt(0)+';')
const item=(k,v)=>t(k)+'　'+md(v)
const list=items=>items.map(v=>'- '+v).join('\n')
function render(report,input){
  const {workflow,steps,focus,facts,next,sample,warnings}=report
  const {page:p,queries:q,answer:a,citations:c}=facts
  const lines=['# '+t('星火工坊')+' · '+t(workflows[workflow].name)+(sample?' · '+t('模拟数据'):''),
    t(report.source?'已读取公开网页并在本机分析，未发布。':'仅检查所给材料，未联网，未发布。')+(sample?' '+t('示例结果仅供演示。'):'')]
  if(report.source?.proposedQuestion)lines.push(t('问题由页面建议，可返回编辑。尚未采样 AI 回答。'))
  if(focus.url)lines.push(item('目标页',focus.url))
  if(focus.keyword)lines.push(item('查询',focus.keyword))
  if(focus.question)lines.push(item('固定问题',focus.question))
  if(q?.scope)lines.push(item('数据范围',q.scope))
  lines.push('## '+t('优先处理'),md(next.instruction),...marketingLines(report,md,t))
  for(const [i,s] of steps.entries()){
    lines.push('## '+(i+1)+' · '+s.title,md(s.finding))
    if(s.id==='queries'&&q?.top.length){
      lines.push(list(q.top.map(r=>md(cut(r.query,150))+'　'+t('{0} 点击 / {1} 展示',r.clicks,r.impressions)+'　CTR '+(100*r.ctr).toFixed(2)+'%　'+item('平均位置',r.position??t('未知')))))
    }
    if(s.id==='page'&&p){
      lines.push(list([item('标题',cut(p.title||t('未提供'))),item('摘要',cut(p.description||t('未提供'))),
        item('规范页',p.canonical||t('未提供')),item('索引指令',p.robots.join(' / ')||t('片段未见')),
        item('H1',cut(p.h1.join(' / ')||t('片段未见'))),item('JSON-LD',p.jsonLd.types.join(' / ')||t('未识别类型'))+' · '+t('解析失败 {0} 段',p.jsonLd.invalid)]))
      if(p.issues.length)lines.push('### '+t('需要核实'),list(p.issues))
      for(const change of p.changes)lines.push('### '+change.field+' · '+t('差异稿 · 待复核'),item('原值',change.before||t('空')),item('建议',change.after),item('依据',change.basis))
    }
    if(s.id==='answer')lines.push(...purchaseLines(a?.purchase,md,t))
    if(s.id==='answer'&&a?.source&&!a.purchase?.unresolved.includes('availability'))lines.push(t('原文第 {0} 段',a.source.paragraph)+'　“'+md(a.source.excerpt)+'”')
    if(s.id==='citations'&&c?.valid){
      if(c.brand)lines.push(item('品牌词',c.brand)+' · '+t(c.questionType==='branded'?'带品牌问题':'无品牌问题'))
      for(const g of c.groups){
        const row=c.observations.find(row=>['engine','date','region','mode'].every(k=>row[k]===g[k]))
        const source=input?.observations?.[row?.row-1]
        const context=[g.engine,g.date,source?.region?.trim()?g.region:t('未指定'),source?.mode?.trim()?g.mode:t('未指定')]
        lines.push('- '+[md(context.join(' · ')),item('引用目标页',g.cited+'/'+g.valid),
          item('品牌提及',g.mentioned==null?t('未测'):g.mentioned+'/'+g.valid),item('正确',g.correct),item('有误',g.incorrect),item('未核实',g.unverified)].join(' · '))
      }
    }
    lines.push(item('复核',s.check))
  }
  if(warnings.length)lines.push('## '+t('范围与限制'),list(warnings))
  return [...lines,...actionLines(report.actions,md,t)].join('\n\n')
}

export function localReport(raw,input){
  if(locale()==='zh-CN')return raw
  const {next,steps,warnings}=raw
  const facts={...raw.facts}
  const instruction=next.action==='supply'?t('请补充 {0}，保留原有材料后重跑。',next.fields.map(k=>t(labels[k])).join(' / ')):t(next.instruction)
  const page=facts.page
  if(page)facts.page={...page,issues:page.issues.map(note),changes:page.changes.map(c=>({...c,basis:t(c.basis)}))}
  const report={...raw,facts,next:{...next,instruction},warnings:warnings.map(note),
    steps:steps.map(s=>({...s,title:t(s.title),action:t(s.action),check:t(s.check),finding:finding(s,raw)}))}
  report.actions=raw.status==='waiting'?[]:buildPlan(raw,t)
  report.markdown=render(report,input)
  return report
}

export function localHandoff(report){
  const seed=handoff(report)
  if(locale()==='zh-CN')return seed
  const goal=[t('复核所附{0}报告。',t(workflows[report.workflow].name)),report.next.instruction,
    report.next.action==='check_indexing'?t('仅列技术核实步骤，暂不改写。'):report.next.action==='review'?t('依据报告列一处可回退的改动和验证方法，材料不足就列出缺口。'):''].join(' ').trim()
  return {...seed,goal,context:t('星火工坊')+' · '+t('本机报告')}
}
