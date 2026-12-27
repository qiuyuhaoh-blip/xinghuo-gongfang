// These checks route existing evidence. Rank orders the next manual action,
// not a probability, performance score or promise of incremental revenue.
import {unassigned} from '../evidence-scope.mjs'
import {bands,scopeWarning} from '../opportunities.mjs'
import {businessLabels} from '../business.mjs'
import {journeyActions,journeyLabels,journeyNotes} from '../journey.mjs'
import {followUps,labels} from '../i18n-outcomes.mjs'
import {instructions} from '../diagnostics.mjs'

const brief='预计 5–10 分钟'
const review='预计 10–20 分钟'
const trial='预计 20–40 分钟'
const readOnly='只核查，保留原始记录。'
const revert='先保存原值。若链接失效、信息不符或购买受阻，恢复原版。'
const compareSearch='第 14 天看方向，第 28 天按同长度窗口复查精确词页的展示、点击与站内行为。'
const compareAnswers='用同一问题、引擎、模式和地区重新采样，单独记录引用、错误事实和转介。'
const comparePage='重查页面源码与实际显示，确认问题已消失。'
const compareSales='按相同渠道、设备和等长时段，复查每项占落地会话的比例。'
const mapPage='记录查询、期间、市场和设备，再用精确页过滤验证归属。'
const dims={width:'宽度',length:'长度',height:'高度',depth:'深度',diameter:'直径',thickness:'厚度'}
const join=(...parts)=>parts.filter(Boolean).join(' · ')
const clip=(raw,max=96)=>raw?.length>max?raw.slice(0,max-1)+'…':raw
const size=value=>value.value+' '+value.unit

// Only reviewed dictionary keys go through t(). Data is returned as plain
// text. A caller must escape these fields for its HTML or Markdown context.
function task(t,id,rank,title,evidence,action,metric,opts={}){
  const {weight=0,draft=null,effort=review,rollback=readOnly}=opts
  return {id,rank,weight,title:t(title),evidence,action:t(action,...(opts.args||[])),metric:t(metric),
    rollback:t(rollback),effort:t(effort),draft}
}

function technicalGate(reason,page,t){
  const metric='对照响应头、规范网址和搜索后台所选版本。'
  if(reason==='canonical'){
    return task(t,'canonical',1,'核对搜索结果应指向哪一页',
      join(t('规范网址'),clip(page?.canonical)||t('待复核')),
      '先核对规范页与目标网址是否应当合并，暂缓文案改动。',metric)
  }
  return task(t,'noindex',0,'确认页面是否应该被收录',
    (reason==='header'?'X-Robots-Tag':'robots')+' · noindex / none',
    '发现 noindex 或 none。先核实是否有意排除收录，并检查线上响应头，暂缓文案改动。',metric)
}

function productCheck(p,t){
  const conflict=p.findings.find(f=>f.code.endsWith('_conflict'))
  const flag=conflict||p.findings[0]
  const gaps=p.missing.length?join(t('待补尺寸'),p.missing.map(key=>t(dims[key])).join(' / ')):''
  if(!flag){
    const choice=p.targetMismatch?'问题与指定款式不符，请确认款式后重新检查。':'请指定唯一款式后再核对。'
    return task(t,'verify_product',17,p.target?'待补尺寸':'核对款式',
      p.target?join(p.target,gaps,clip(p.source)):t(choice),
      p.target?'按款式测量，记录数值、单位和来源，再用原问题复查。':choice,compareAnswers)
  }
  const status={
    option_conflict:'不在已核完整选项中',option_unverified:'选项尚无依据',
    measurement_conflict:'尺寸与记录不符',measurement_unverified:'尺寸尚无依据'
  }
  const option=flag.option&&p.target===flag.item&&p.optionsComplete&&p.options?.length
  const evidence=join(t('回答 {0}',flag.row),flag.item,flag.option||t(dims[flag.dimension])+' '+size(flag.observed),
    t(status[flag.code]),option&&join(t('已核完整选项'),clip(p.options.join(' / '))),
    flag.expected&&join(t('实测记录'),size(flag.expected)),
    flag.supportedBy?.length&&join(t('另有依据的款式'),clip(flag.supportedBy.join(' / '))),
    clip(flag.source),gaps)
  return task(t,'verify_product',conflict?10:16,'商品事实核对',evidence,
    '对照 {0} 复核第 {1} 条回答对 {2} 的说法。确认前暂停使用这条说法。',compareAnswers,
    {weight:p.reviewRows.length,args:[clip(flag.source),flag.row,flag.item]})
}

const journeyChecks={
  product_discovery:['核对商品入口',['viewedProductSessions','addToCartSessions']],
  add_to_cart:['检查加购按钮',['viewedProductSessions','addToCartSessions']],
  checkout:['检查结账入口',['addToCartSessions','checkoutSessions']],
  completion:['核实购买记录',['checkoutSessions','completedSessions']],
  verify_events:['核实购物事件',['viewedProductSessions','addToCartSessions','checkoutSessions','completedSessions']],
  measure:['补齐购买路径数据',[]],no_sessions:['核实落地会话',[]],
  monitor:['跟踪表现',['completedSessions']]
}
function journeyCheck(j,t){
  const key=j.diagnosis
  const [title,stages]=journeyChecks[key]
  const count=k=>t(journeyLabels[k])+' '+(j.counts[k]==null?t('未测'):j.counts[k]+' / '+j.sessions)
  const sparse=j.lowSample&&t(journeyNotes.sparse)
  const metrics=key==='measure'?j.missing.slice(0,2):[...stages]
  // A zero union does not turn a missing component into a measurement.
  if(key==='product_discovery'&&j.counts.viewedProductSessions==null)metrics[0]='anyCommerceSessions'
  const evidence=join(j.kind==='group'&&t(journeyLabels.groupScope),
    !stages.length&&t(journeyLabels.sessions)+' '+j.sessions,...metrics.map(count),sparse)
  const rank=key==='verify_events'?18:key==='monitor'?88:key==='measure'||key==='no_sessions'?71:20
  const test=rank===20
  return {...task(t,key,rank,title,evidence,journeyActions[j.action],compareSales,
    {weight:j.sessions,effort:test?trial:review,rollback:test?revert:readOnly}),url:j.target}
}

function queryCheck(q,t,url){
  const r=q.focus,b=q.business
  if(url&&q.pageMatch!==true)return task(t,'check_export',21,'核对查询表范围',t(q.pageMatch===false?scopeWarning:'缺少可核实的精确页筛选条件。'),
    unassigned,'日期范围、国家、设备和网页筛选条件')
  if(q.band==='duplicate'||b?.reason==='duplicate'||b?.reason==='not_found'){
    const issue=b?.reason==='not_found'?businessLabels.not_found:bands.duplicate[1]
    return task(t,'check_export',21,'核对查询表范围',t(issue),mapPage,'日期范围、国家、设备和网页筛选条件')
  }
  if(b?.blocked)return task(t,'hold_query',21,'已暂停的查询',t(businessLabels[b.reason]||businessLabels.hold),
    instructions.hold_query,mapPage,{effort:brief})
  if(!r)return task(t,'check_export',21,'核对查询表范围',t('没有可排序的目标行，先核对导出范围。'),
    '请核对查询的导出范围、缺行和日期后再筛选。',mapPage)
  const evidence=join(clip(r.query),t('{0} 点击 / {1} 展示',r.clicks,r.impressions),
    r.position!=null&&t('平均位置')+' '+r.position,
    b?.focus?.recentImpressions!=null&&t(businessLabels.recent)+' '+b.focus.recentImpressions)
  if(q.pageMatch!==true)return task(t,'map_page',35,'核对查询对应的页面',evidence,
    '用候选查询反查实际落地页，取得该页源码后运行 seo。',mapPage,{weight:r.impressions})
  const [title,action]=bands[q.band]
  const rank=b?.priority==='prioritize'?25:['snippet','content'].includes(q.band)?36:73
  return task(t,'query_'+q.band,rank,title,evidence,action,compareSearch,
    {weight:r.impressions,rollback:q.band==='content'?revert:readOnly})
}

function citationCheck(report,t,incorrect=[]){
  const {citations:c,answer}=report.facts
  const question=!report.facts.queries?.business?.blocked&&clip(report.focus.question)
  if(incorrect.length){
    return task(t,'verify_claim',11,'有误的回答',join(t('回答序号')+' '+incorrect.slice(0,4).join(', '),question),
      '有回答被标为有误。先找出原话和来源，逐项对照页面事实，保留更正依据。',compareAnswers)
  }
  if(c.incomplete)return task(t,'check_sources',31,'检查来源记录缺口',
    join(t('未计入分母')+' '+c.incomplete,question),'逐条回看实际回答与来源面板，检查引用是否支持该说法。',compareAnswers)
  if(!answer?.source)return task(t,'verify_answer',33,'答案依据',join(t('未核实'),question),
    '固定原问题，找一段可追溯的原文，标出适用条件。',compareAnswers)
  if(!c.valid)return task(t,'sample_answers',62,'记录 AI 回答',join(t('引用目标页')+' '+t('未测'),question),
    '尚未测量实际引用。用原问题在新会话采样，记录时间、模式、地区、回答原文及来源链接。',compareAnswers)
  const gap=c.groups.every(g=>g.cited===0)
  const group=c.groups.find(g=>g.unverified)||c.groups[0]
  const evidence=join(group.engine,group.date,t('引用目标页')+' '+group.cited+' / '+group.valid,
    group.unverified&&t('待核的回答')+' '+group.unverified)
  if(gap&&!group.unverified)return task(t,'citation_gap',39,'核查引用缺口',evidence,
    '对照实际引用的页面和自己的原文，为同题补一段有事实依据、可独立理解的答案，再按原条件复查。',compareAnswers,{rollback:revert})
  return task(t,'verify_sources',group.unverified?46:85,'引用核对',evidence,
    '逐条回看实际回答与来源面板，检查引用是否支持该说法。',compareAnswers)
}

function shoppingTest(p,t){
  const links=p.shoppingLinks
  if(!links)return []
  const evidence=join(clip(p.h1[0]||p.title),t('正文路径匹配 · 商品 {0} · 集合 {1}',links.products,links.collections))
  // Trigger a test only when conventional store routes are observable.
  // Twelve is a review heuristic, never a sales or ranking threshold.
  if(links.type==='collection'&&links.products>=12&&links.beforeProducts)return [
    task(t,'measure_choice',42,'核对已有选购入口',join(evidence,t('商品前的分类链接')+' '+links.beforeProducts),
      '先检查已有入口是否可见，再按设备比较入口点击、商品浏览和加购占比。',compareSales)]
  if(links.type==='collection'&&links.products>=12)return [
    task(t,'collection_choice',42,'测试集合页选购入口',evidence,
      '在列表前测试一个按用途选购的入口。保持商品和价格不变，分设备比较商品浏览和加购占比。',compareSales,
      {weight:links.products,effort:trial,rollback:revert})]
  if(links.type==='guide'&&links.collections&&!links.products)return [
    task(t,'guide_entry',30,'检查文章的商品入口',evidence,journeyActions.test_product_links,compareSales,
      {effort:trial,rollback:revert})]
  return []
}

function pageChecks(p,t){
  const result=[]
  for(const field of ['title','description']){
    if(!p.hasHead||p[field])continue
    const title=field==='title'
    const proposed=p.changes.find(x=>x.field===field)?.after
    result.push(task(t,field,title?29:49,title?'补齐页面标题':'补齐搜索摘要',
      join(t(title?'页面标题':'摘要描述')+' '+t('片段未见'),p.h1.length===1&&clip(p.h1[0])),
      title?'用主标题说明这页提供什么，核对预览中是否只有一个页面标题。':'从首段挑一句能帮助买家决定的事实，对照原文后再放入摘要。',
      compareSearch,{draft:proposed||null,rollback:revert}))
  }
  if(p.jsonLd.invalid)result.push(task(t,'json_ld',37,'无效 JSON-LD',t('解析失败 {0} 段',p.jsonLd.invalid),
    '有 {0} 段 JSON-LD 无法解析，请核对引号、逗号和嵌入模板。',comparePage,{args:[p.jsonLd.invalid],rollback:revert}))
  if(p.h1.length!==1)result.push(task(t,'heading',50,'核对页面主标题','H1 × '+p.h1.length,
    p.h1.length?'核对 {0} 个 H1 的职责，将章节标题下移到合适层级。':'本片段未见 H1。核对发布模板是否已有文章或商品标题。',
    comparePage,{args:[p.h1.length],rollback:revert}))
  if(p.missingAlt)result.push(task(t,'alt',60,'缺少 alt 的图片','alt × '+p.missingAlt,
    '有 {0} 张图片缺少 alt，优先描述买家能看到的区别。装饰图可设为空值。',comparePage,{args:[p.missingAlt],weight:p.missingAlt,rollback:revert}))
  if(p.blankAlt)result.push(task(t,'review_alt',61,'核对装饰图片','alt="" × '+p.blankAlt,
    '复核 {0} 张空 alt 图片是否纯属装饰，勿用猜测的材质填充。',comparePage,{args:[p.blankAlt],weight:p.blankAlt}))
  return result
}

export function holdEdits({facts}){
  const {queries:q,citations:c,productFacts:product}=facts
  return product?.needsReview||c?.reviewRows.incorrect.length||q&&(!q.focus||q.pageMatch!==true||q.band==='duplicate')
}

export function candidates(report,t,gate,blocked,locked){
  const {facts,focus,status}=report
  const {page:p,queries:q,citations:c,journey:j,outcomes:o,productFacts:product}=facts
  const list=[]
  if(gate)list.push(technicalGate(gate,p,t))
  if(product?.needsReview)list.push(productCheck(product,t))
  const incorrect=c?.reviewRows.incorrect.filter(row=>!product?.reviewRows.includes(row))
  if(incorrect?.length)list.push(citationCheck(report,t,incorrect))
  if(!blocked&&status==='review'){
    const purchase=facts.answer?.purchase
    if(!locked&&purchase?.unresolved.includes('availability')){
      const o=purchase.offer
      list.push(task(t,'verify_stock',18,'款式与实时库存',
        o?join('JSON-LD',clip(o.name),clip(o.color),clip(o.size),clip(o.stock)):t('请指定唯一款式后再核对。'),
        '核对所选款式、购买按钮和当前库存。信息不一致时暂停推荐。',comparePage))
    }
    if(j)list.push(journeyCheck(j,t))
    else if(o)list.push(task(t,'goal_path',o.sessions&&o.convertingSessions===0?27:78,'站内转化',
      join(o.goal,o.sessions?t(labels.convertingSessions)+' '+o.convertingSessions+' / '+o.sessions:t(labels.sessions)+' 0'),
      !o.sessions?journeyActions.collect_sessions:!o.convertingSessions?followUps.inspect_path:followUps.repeat_window,compareSales))
    if(q)list.push(queryCheck(q,t,focus.url))
    if(p){
      if(!q)list.push(task(t,'measure_search',80,'添加 GSC 查询表',join(t('展示')+' '+t('未测'),clip(p.title||p.h1[0])),
        '按页面过滤搜索数据，导出查询、点击、展示和平均位置。',mapPage))
      if(!locked&&!j&&!q&&!o)list.push(...shoppingTest(p,t))
      if(!locked)list.push(...pageChecks(p,t))
    }
    if(c&&!locked){
      const item=citationCheck(report,t)
      // A question proposed by the tool is a prompt for future research,
      // not buyer evidence. Rank observed issues ahead of that suggestion.
      if(report.source?.proposedQuestion&&!c.valid)item.rank=75
      list.push(item)
    }
  }
  return list.map(item=>({...item,url:item.url||focus.url||null}))
}

export function duplicateTitle(group,t){
  const urls=[...group.urls]
  return {...task(t,'duplicate_title',32,'区分重复的页面标题',
    join(t('页面标题'),clip(group.title),t('涉及 {0} 页',urls.length)),
    '先查这些网址是否同一内容。若用途不同，分别在标题中点明商品或用途。',compareSearch,
    {weight:urls.length,rollback:revert}),url:urls[0],urls}
}
