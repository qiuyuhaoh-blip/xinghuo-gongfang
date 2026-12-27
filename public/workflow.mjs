// A deterministic, offline protocol shared by the browser and command-line agents.
import {searchEvidence,queryFields,bands,scopeWarning,thresholds} from './opportunities.mjs'
import {pastedQueries} from './imports/index.mjs'
import {purchaseEvidence,purchaseLines} from './purchase-evidence.mjs'
import {copySignatures} from './page-evidence.mjs'
import {unassigned} from './evidence-scope.mjs'
import {citationEvidence} from './citation-evidence.mjs'
import {outcomeLimits,evaluateOutcomes} from './outcomes.mjs'
import {labels as outcomeLabels} from './i18n-outcomes.mjs'
import {panels,prepareDiagnostics,checkProducts,instructions} from './diagnostics.mjs'
import {shoppingLinks} from './plan/paths.mjs'
import {actionLines} from './plan/markdown.mjs'
import {buildPlan} from './plan/index.mjs'
import {marketingLines} from './marketing-report.mjs'
import {readPage, inspectPage, isSearchTable, resolveCanonical} from './lab.mjs'

const stages = {
  queries: ['查询筛选','seo-google','按展示、排名与点击率筛选，指定查询优先。','记录查询、期间、市场和设备，再用精确页过滤验证归属。'],
  page: ['页面诊断','seo-page','读标题、摘要、H1、链接、图片、索引指令和结构化数据。','对照实际渲染、HTTP 响应头和站点选定的规范页。'],
  answer: ['答案依据','seo-geo','固定原问题，找一段可追溯的原文，标出适用条件。','逐句核实是否真的回答问题。原文未支持的结论留空。'],
  citations: ['引用核对','seo-mk-ai','按引擎、地区、模式和日期对比回答里的来源网址。','逐条回看实际回答与来源面板，检查引用是否支持该说法。'],
  review: ['复查计划','seo-drift','先核实证据，每次仅试一处可回退的改动。','保留原值和差异稿。经批准并确认生效后，按相同口径复查。']
}

const outcomeFields=Object.keys(outcomeLimits)
const rules=Object.keys(queryFields)
const inputs = {
  ...queryFields,...outcomeLabels,...panels,
  headerNoindex:'公开响应头中的 X-Robots-Tag noindex 或 none 指令，布尔值',
  url:'目标页完整 HTTP(S) URL，仅用于匹配，不会访问',
  page:'HTML 源码或 Markdown 正文，最多 100 万字符',
  keyword:'目标查询词，缺省时按查询表选候选',
  gsc:'Search Console 查询维度 CSV 或 TSV，含查询、点击、展示',
  scope:'查询范围 YYYY-MM-DD..YYYY-MM-DD | 市场 | 设备 | 精确网址或路径',
  question:'要核对的完整问题，每次固定一题',
  brand:'可选品牌词，仅用于字面提及检查',
  observations:'同题回答数组，每条含 engine、date、answer、citations，可带 region、mode、id、question、correct',
  sample:'布尔值。虚构材料必须标为 true'
}
function define(name, required, optional, ids) {
  if(required.includes('url'))optional.push('headerNoindex')
  const fields=[...required,...optional,'sample']
  return {name,required,optional:[...optional,'sample'],inputs:Object.fromEntries(fields.map(k=>[k,inputs[k]])),
    steps:ids.map(id=>{
      const [title,skillId,action,check]=stages[id]
      return {id,title,skillId,action,check}
    })}
}
export const workflows = {
  search:define('SEO + GEO',['url','page','question'],['keyword','gsc','scope',...rules,...outcomeFields,...Object.keys(panels),'brand','observations'],['queries','page','answer','citations','review']),
  seo:define('单页 SEO',['url','page'],['keyword','gsc','scope',...rules,...outcomeFields,...Object.keys(panels)],['queries','page','review']),
  geo:define('GEO 引用',['url','page','question'],['brand','observations','productFacts'],['answer','citations','review']),
  queries:define('查询筛选',['gsc'],['scope','keyword','business',...rules],['queries','review'])
}

const target='https://bookshop.example/guides/reading-lamp'
const example={
  url:target, question:'夜读时，如何检查书页反光？', brand:'松林书屋', sample:true,
  page:`<!doctype html>
<html lang="zh"><head>
<title>阅读灯使用指南 | 松林书屋</title>
<link rel="canonical" href="https://bookshop.example/guides/reading-lamp">
</head><body><main>
<h1>夜读时如何摆放阅读灯</h1>
<p>将书放在日常阅读的位置，转动灯头，观察书页上是否出现亮斑。若有亮斑，试着把灯移到侧面，再从平时坐的位置复查。</p>
<img src="/lamp.jpg">
<a href="/guides/desk">测量桌面空间</a>
</main></body></html>`,
  gsc:'查询,点击次数,展示次数,平均排名\n夜读阅读灯怎么摆,0,240,6.2\n书页反光,6,150,5.1\n灯座尺寸,,42,',
  scope:'2026-01-01..2026-01-28 | demo | mobile | /guides/reading-lamp',
  observations:[
    {id:'a',engine:'示例引擎',date:'2026-01-29',region:'中文',mode:'搜索',answer:'松林书屋提到，可以从日常坐姿检查书页亮斑。',citations:[target+'#desk'],correct:true},
    {id:'b',engine:'示例引擎',date:'2026-01-29',region:'中文',mode:'搜索',answer:'尝试调整台灯的位置。',citations:['https://other.example/lamp']}
  ]
}
export function sampleInput(id){
  if(!Object.hasOwn(workflows,id))throw Error('请选择已列出的流程。')
  return structuredClone(Object.fromEntries(Object.entries(example).filter(([k])=>Object.hasOwn(workflows[id].inputs,k))))
}

// Product names or customer questions containing the word “模拟” are ordinary data.
// Only an explicit flag or one of the built-in materials marks a sample.
export function isSampleInput(data,embedded=pastedQueries(data.gsc,data.scope,data.url)){
  const clean=value=>value?.trim().replace(/\r\n?/g,'\n')
  return data.sample===true||embedded?.sample===true||!!data.url?.trim()&&address(data.url.trim())===target||
    clean(data.page)===example.page||clean(data.gsc)===example.gsc
}

const flat=s=>s.trim().replace(/\s+/gu,' ')
const cut=(s,n=190)=>s.length>n?s.slice(0,n)+'…':s
const text=(s,key,limit=450)=>{
  if(s==null)return ''
  if(typeof s!=='string'||s.length>limit||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s))
    throw Error(key+' 需为有效的 UTF-8 文本，最多 '+limit+' 字符。')
  return s.trim().replace(/\r\n?/g,'\n')
}
function address(raw) {
  try{
    if(!/^https?:\/\//i.test(raw)||/\s/u.test(raw))throw Error()
    const u=new URL(raw)
    if(u.username||u.password||!['https:','http:'].includes(u.protocol))throw Error()
    u.hash=''
    return u.href
  }catch{throw Error('请检查网址，需为不含账号和密码的完整 HTTP(S) 地址。')}
}
function firstSentence(paragraph){
  // Preserve common abbreviations, times and decimal amounts in the source.
  for(const match of paragraph.slice(0,192).matchAll(/[。！？]|[.!?](?=\s|$)/gu)){
    const text=paragraph.slice(0,match.index+1)
    if(match[0]==='.'&&/(?:^|\s)(?:(?:\p{L}\.)+|Dr\.|Prof\.|Mrs?\.|Ms\.|vs\.|etc\.)$/iu.test(text))continue
    return text
  }
  return paragraph
}

function pageEvidence(page,url,keyword,warnings){
  const {issues,h1,links,missingAlt,blankAlt}=inspectPage(page,warnings,{url,keyword})
  const noindex=page.robots.some(s=>/(^|[\s,;:])(?:noindex|none)\b/i.test(s))
  const canonical=page.canonical[0]
  let mismatch=false
  if(canonical)try{mismatch=resolveCanonical(page,url)!==url}catch{mismatch=true}
  const gate=noindex?'noindex':mismatch||page.canonical.length>1?'canonical':null
  const changes=[]
  if(!gate&&page.hasHead){
    const title=page.titles[0]||''
    if(!title&&page.titles.length<=1&&h1.length===1)changes.push({field:'title',before:title,after:cut(h1[0].text,140),basis:'H1'})
    if(!page.desc[0]&&page.paragraphs[0]&&page.desc.length<=1){
      const excerpt=firstSentence(page.paragraphs[0])
      const units=excerpt.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Script=Latin}\p{Script=Hangul}\p{Script=Cyrillic}]+/gu)
      if(units?.length>=4&&excerpt.length<=190&&!/^(?:立即购买|立即預訂|立即購買|加入购物车|加入購物車|了解更多|查看更多|立即注册|今すぐ購入)[！。!]*$/u.test(excerpt))changes.push({field:'description',before:page.desc[0]||'',after:excerpt,basis:'正文第 1 段首句'})
    }
  }
  const shopping=shoppingLinks(page,url)
  return {...(shopping?{shoppingLinks:shopping}:{}),format:page.format,hasHead:page.hasHead,title:page.titles[0]||null,description:page.desc[0]||null,
    signatures:copySignatures(page),h1:h1.map(h=>h.text),canonical:canonical||null,robots:page.robots,links,missingAlt,...(blankAlt?{blankAlt}:{}),
    jsonLd:{types:[...page.types],parsed:page.parsed,invalid:page.invalid},issues,gate,changes}
}

// Match Latin words on boundaries. Adjacent character pairs work without spaces
// in CJK text. Common question words alone should not outrank subject terms.
const filler=new Set((
  'the and for with from you your this that how what which where when why are does can should would is do of in it to on at an or as be my we '+
  'le la les de des du en et une un dans est que qui comment quel quelle pour sur au '+
  'el los las una del por para con como cómo qué es se en lo da das dos do um uma os as qual '+
  'der die das den dem ein eine von mit für ist sind wie wo was und im zu an '+
  '如何 怎么 什么 哪些 是否 怎样 有什么 可以 需要 です ます する 方法 には 이다 어떤 하는 방법'
).split(' '))
function wordsOf(text){
  const words=new Set()
  const tokens=flat(text).normalize('NFC').toLowerCase().match(/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Hangul}]+|[\p{Script=Latin}\p{M}\d]+|[\p{L}\d]+/gu)||[]
  for(const word of tokens){
    if(/^[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Hangul}]/u.test(word)){
      const chars=Array.from(word)
      for(let i=1;i<chars.length;i++)words.add(chars[i-1]+chars[i])
    }else if(word.length>1)words.add(word)
  }
  return words
}

function answerEvidence(page,question){
  const words=[...wordsOf(question)].filter(word=>!filler.has(word))
  let best=null,score=-1
  for(const [i,raw] of page.paragraphs.entries()){
    const excerpt=cut(raw,350)
    // A short, unpunctuated label with no quantity is a weak source.
    // Keep concise sentences, values and unsegmented scripts eligible.
    if(/^[\p{Script=Latin}\p{M}\s'’-]+$/u.test(raw)&&flat(raw).split(' ').length<=4)continue
    const terms=wordsOf(excerpt)
    const shared=words.filter(term=>terms.has(term))
    if(shared.length>score){
      score=shared.length
      best={paragraph:i+1,excerpt,shared:shared.slice(0,25)}
    }
  }
  const basis=!best?(page.paragraphs.length?'insufficient':'missing'):best.shared.length?'literal':'no_match'
  const purchase=purchaseEvidence(page,question)
  if(purchase?.unresolved.includes('availability')){
    return {question,source:null,basis:'stock_check',verified:false,purchase}
  }
  return {question,source:basis==='literal'?best:null,basis,verified:false,...(purchase?{purchase}:{})}
}

const md=s=>flat(String(s)).replace(/[\\`*_{}\[\]()<>|~!&#]/g,c=>'&#'+c.charCodeAt(0)+';')
function renderReport(result){
  const {sample,workflow,steps,focus,facts,warnings,next}=result
  const {page,answer,citations,queries}=facts
  const lines=['# 星火工坊 · '+workflows[workflow].name+(sample?' · 模拟材料':''),
    (result.source?'已读取公开网页并在本机分析，未发布。':'仅检查所给材料，未联网，未发布。')+(sample?'示例结果仅供演示。':'')]
  if(result.source?.proposedQuestion)lines.push('问题由页面建议，可返回编辑。尚未采样 AI 回答。')
  if(focus.url)lines.push('目标页　'+md(focus.url))
  if(focus.keyword)lines.push('查询　'+md(focus.keyword))
  if(focus.question)lines.push('固定问题　'+md(focus.question))
  if(queries?.scope)lines.push('数据范围　'+md(queries.scope))
  lines.push('## 优先处理',md(next.instruction),...marketingLines(result,md))
  for(const [i,s] of steps.entries()){
    lines.push('## '+(i+1)+' · '+s.title,md(s.finding))
    if(s.id==='queries'&&queries?.top.length){
      lines.push(queries.top.map(r=>'- '+md(cut(r.query,150))+'　'+r.clicks+' 点击 / '+r.impressions+' 展示　CTR '+(100*r.ctr).toFixed(2)+'%　平均位置 '+(r.position??'未知')).join('\n'))
    }
    if(s.id==='page'&&page){
      lines.push(['标题　'+md(cut(page.title||'未提供')),'摘要　'+md(cut(page.description||'未提供')),
        '规范页　'+md(page.canonical||'未提供'),'索引指令　'+md(page.robots.join(' / ')||'片段未见'),
        'H1　'+md(cut(page.h1.join(' / ')||'片段未见')),'JSON-LD　'+md(page.jsonLd.types.join(' / ')||'未识别类型')+'，解析失败 '+page.jsonLd.invalid+' 段'].map(t=>'- '+t).join('\n'))
      if(page.issues.length)lines.push('### 需要核实',page.issues.map(t=>'- '+t).join('\n'))
      for(const c of page.changes)lines.push('### '+c.field+' 差异稿 · 待复核','原值　'+md(c.before||'空')+'\n\n建议　'+md(c.after)+'\n\n依据　'+c.basis)
    }
    if(s.id==='answer')lines.push(...purchaseLines(answer?.purchase,md))
    if(s.id==='answer'&&answer?.source&&!answer.purchase?.unresolved.includes('availability'))lines.push('原文第 '+answer.source.paragraph+' 段　「'+md(answer.source.excerpt)+'」')
    if(s.id==='citations'&&citations?.valid){
      if(citations.brand)lines.push('品牌词　'+md(citations.brand)+'　·　'+(citations.questionType==='branded'?'带品牌问题':'无品牌问题'))
      for(const g of citations.groups){
        lines.push('- '+md([g.engine,g.date,g.region,g.mode].join(' · '))+'　引用目标页 '+g.cited+'/'+g.valid+'，品牌提及 '+(g.mentioned==null?'未测':g.mentioned+'/'+g.valid)+'，标注正确 '+g.correct+'，有误 '+g.incorrect+'，待核 '+g.unverified)
      }
    }
    lines.push('复核　'+s.check)
  }
  if(warnings.length)lines.push('## 范围与限制',warnings.map(w=>'- '+w).join('\n'))
  return [...lines,...actionLines(result.actions,md)].join('\n\n')
}

export function handoff(result) {
  if(result.status!=='review')throw Error('材料不全，未提交给模型。')
  if(result.markdown.length>85000)throw Error('报告超过模型上限，请导出并挑选必要的部分。')
  const goal='复核所附'+workflows[result.workflow].name+'报告。'+result.next.instruction+
    (result.next.action==='check_indexing'?' 仅列技术核实步骤，暂不改写。':result.next.action==='review'?' 依据报告列一处可回退的改动和验证方法，材料不足就列出缺口。':'')
  return {material:result.markdown,goal,context:'星火工坊 · 本地报告',sample:result.sample,
    url:result.focus.url||'',keyword:result.focus.keyword||'',deck:[...result.deck]}
}

export function runWorkflow(id,raw={},source){
  if(!Object.hasOwn(workflows,id))throw Error('未知流程，请先查看 flows。')
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('请提供 JSON 对象。')
  const def=workflows[id],warnings=[],facts={}
  if(Object.keys(raw).some(k=>!Object.hasOwn(def.inputs,k)))throw Error('输入包含不属于本流程的字段，请对照 flows 或示例。')
  if(raw.sample!=null&&typeof raw.sample!=='boolean')throw Error('sample 需为布尔值。')
  if(raw.headerNoindex!==undefined&&typeof raw.headerNoindex!=='boolean')throw Error('请检查输入 JSON 的字段、类型或长度。')
  const data={}
  for(const key of Object.keys(def.inputs)){
    if(key==='observations'||key==='sample'||key==='headerNoindex'||Object.hasOwn(panels,key))continue
    data[key]=text(raw[key],key,({url:2000,page:1000000,gsc:1000000,brand:120,...outcomeLimits})[key])
  }
  if(data.url)data.url=address(data.url)
  const missing=def.required.filter(k=>!data[k])
  const embedded=pastedQueries(data.gsc,data.scope,data.url)
  if(embedded){data.scope=embedded.scope;data.queryCoverage=embedded.queryCoverage}
  const sample=isSampleInput(raw,embedded)
  const {url,question,brand}=data
  if(data.page&&/^https?:\/\/\S+$/i.test(data.page))throw Error('page 需要页面源码或正文，网址只填入 url。')
  if(data.page&&isSearchTable(data.page))throw Error('请把查询表放入 gsc，page 需要页面源码或正文。')
  const doc=data.page?readPage(data.page):null
  if(url&&Object.hasOwn(def.inputs,'goal')){
    const outcomes=evaluateOutcomes(raw,url)
    if(outcomes)facts.outcomes=outcomes
  }
  prepareDiagnostics(data,embedded?{...raw,scope:data.scope}:raw,facts)
  if(id==='geo'&&doc&&url)facts.indexGate=raw.headerNoindex?'noindex':pageEvidence(doc,url,'',[]).gate
  const steps=def.steps.map(step=>{
    let state='done',finding=''
    switch(step.id){
      case 'queries':{
        if(!data.gsc){
          thresholds(data)
          state=id==='queries'?'waiting':'unmeasured'
          finding='未提供查询表。保留流量未知，不推定目标页排名。'
          break
        }
        const q=facts.queries=searchEvidence(data,warnings)
        const r=q.focus
        const unverified=id!=='queries'&&q.pageMatch!==true
        if(unverified||q.business?.blocked||q.band==='duplicate'||!r)data.keyword=''
        finding=`共 ${q.rows} 行，${q.zeroClick} 行有展示且零点击。`+(r?
          `优先核对「${cut(r.query,130)}」，${r.clicks} 点击 / ${r.impressions} 展示。`:'没有可排序的目标行，先核对导出范围。')
        if(!r||unverified||q.band==='duplicate')state='review'
        if(!data.keyword&&r&&!unverified&&q.band!=='duplicate')data.keyword=cut(r.query,400)
        warnings.push('仅按查询表可见行筛选。候选词与网址的归属、站内访问和成交需要分别取证。')
        break
      }
      case 'page':{
        if(!doc||!url){state='waiting';finding='请补齐网址和页面内容，才能对照规范页。';break}
        const q=facts.queries
        const unsafe=q&&(!q.focus||q.pageMatch!==true||q.band==='duplicate')
        const p=facts.page=pageEvidence(doc,url,unsafe?'':data.keyword,warnings)
        if(raw.headerNoindex){p.gate='noindex';p.headerNoindex=true;p.changes=[]}
        if(unsafe||['position','sample','monitor','visibility'].includes(q?.band))p.changes=[]
        finding=`${p.format} · ${p.h1.length} 个 H1，${p.missingAlt} 张图缺 alt，${p.links.internal} 条同源或相对链接，${p.issues.length} 项待核。`
        if(p.issues.length||p.gate)state='review'
        warnings.push('源码检查无法确认公开响应、渲染、收录或排名。JSON-LD 能解析也需对照页面事实。')
        break
      }
      case 'answer':{
        if(!doc||!question){state='waiting';finding='请提供固定问题和可核对的页面正文。';break}
        const a=facts.answer=answerEvidence(doc,question)
        state='review'
        finding=a.basis==='literal'?'找到字面相关的段落，请核实论据与适用条件。':a.basis==='missing'?
          '没有找到正文段落，请补充可核实的原文。':'候选段落缺少问题关键词，先人工核实原文能否回答问题。'
        if(a.basis==='stock_check')finding='核对所选款式、购买按钮和当前库存。信息不一致时暂停推荐。'
        if(a.basis==='insufficient')finding=instructions.verify_answer
        if(a.basis==='missing'&&!missing.includes('page'))missing.push('page')
        warnings.push('段落匹配仅供选材。没有真实回答和来源记录时，AI 引用保持未测。')
        break
      }
      case 'citations':{
        if(!url||!question){state='waiting';finding='先固定问题和目标网址。';break}
        const c=facts.citations=citationEvidence(raw.observations??[],question,url,brand,warnings,{text,address})
        state=c.valid?'done':'unmeasured'
        finding=c.valid?`取得 ${c.valid} 条可核对的回答，按 ${c.groups.length} 组分别统计。`:
          '尚未测量实际引用。用原问题在新会话采样，记录时间、模式、地区、回答原文及来源链接。'
        if(c.reviewRows.incorrect.length||c.incomplete&&c.valid)state='review'
        break
      }
      case 'review':
        state=missing.length?'waiting':'review'
        finding=id==='queries'?'对候选词逐一核对落地页，再进入单页 SEO。':
          '若有改动，先保留旧值与生效日期。'+(id!=='geo'?'第 14 天看方向，第 28 天按同长度窗口复查精确词页的展示、点击与站内行为。':'')+
          (id!=='seo'?'用同一问题、引擎、模式和地区重新采样，单独记录引用、错误事实和转介。':'')
        break
    }
    return {...step,state,finding}
  })
  checkProducts(raw,data,facts)
  const gate=facts.page?.gate||facts.indexGate
  const {queries:q,citations:c,answer:a}=facts
  const next=missing.length?{action:'supply',fields:missing,instruction:'请补充 '+missing.map(k=>def.inputs[k]).join('、')+'，保留原有材料后重跑。'}:
    gate?{action:'check_indexing',instruction:gate==='noindex'?'发现 noindex 或 none。先核实是否有意排除收录，并检查线上响应头，暂缓文案改动。':'先核对规范页与目标网址是否应当合并，暂缓文案改动。'}:
    c?.reviewRows.incorrect.length?{action:'verify_claim',instruction:'有回答被标为有误。先找出原话和来源，逐项对照页面事实，保留更正依据。'}:
    facts.productFacts?.needsReview?{action:'verify_product',instruction:instructions.verify_product}:
    q&&id!=='queries'&&q.pageMatch!==true?{action:'check_export',instruction:q.pageMatch===false?scopeWarning:unassigned}:
    q?.band==='duplicate'?{action:'check_export',instruction:bands.duplicate[1]}:
    q?.business?.blocked&&!['not_found','duplicate'].includes(q.business.reason)?{action:'hold_query',instruction:instructions.hold_query}:
    q&&!q.focus?{action:'check_export',instruction:'请核对查询的导出范围、缺行和日期后再筛选。'}:
    id==='queries'?{action:facts.queries.focus?'map_page':'check_export',instruction:facts.queries.focus?'用候选查询反查实际落地页，取得该页源码后运行 seo。':'请核对查询的导出范围、缺行和日期后再筛选。'}:
    c?.excluded.some(r=>r.missing.includes('citations'))?{action:'check_sources',instruction:'先补齐回答的来源记录。没有核实的来源不要填成零引用。'}:
    a?.basis==='no_match'?{action:'verify_answer',instruction:'候选段落缺少问题关键词，先人工核实原文能否回答问题。'}:
    a?.basis==='insufficient'?{action:'verify_answer',instruction:instructions.verify_answer}:
    facts.journey&&!['no_sessions','measure','monitor'].includes(facts.journey.diagnosis)?
      {action:'inspect_journey',instruction:instructions.inspect_journey}:
    facts.citations?.status==='unmeasured'?{action:'sample_answers',instruction:'先核实原文，再用固定问题采样。未取得真实回答时只交付准备度检查。'}:
    c?.valid&&c.groups.every(g=>g.unverified===g.valid)?{action:'verify_sources',instruction:'回看来源页，逐句核实回答与原文，标出错误或缺失的条件。'}:
    c?.valid&&!c.groups.some(g=>g.cited)?{action:'citation_gap',instruction:'对照实际引用的页面和自己的原文，为同题补一段有事实依据、可独立理解的答案，再按原条件复查。'}:
    q?.band&&q.band!=='snippet'?{action:q.band==='position'?'check_export':q.band==='content'?'review':'observe',instruction:bands[q.band][1]}:
    {action:'review',instruction:facts.page?.changes.length?'核对下方差异稿与原文，确认页面意图一致再决定是否采用。':'结合原始材料逐项复核。仅在确有缺口时拟一处改动，保留回退值。'}
  const result={schemaVersion:1,workflow:id,sample,usesModel:false,status:missing.length?'waiting':'review',
    focus:{url:url||null,keyword:data.keyword||null,question:question||null},steps,facts,warnings,next,
    deck:gate?['seo-technical']:id==='queries'?['seo-google','seo-cluster']:id==='geo'?['seo-geo','seo-site-review']:
      id==='seo'?['seo-page','seo-site-review']:['seo-page','seo-geo','seo-site-review']}
  if(source)result.source=source
  result.actions=missing.length?[]:buildPlan(result)
  const first=result.actions[0]
  if(first&&['query_snippet','verify_stock'].includes(first.id)&&
    ['review','sample_answers','observe','verify_answer'].includes(result.next.action)){
    result.next={action:first.id,instruction:first.action}
  }
  result.markdown=renderReport(result)
  return result
}
