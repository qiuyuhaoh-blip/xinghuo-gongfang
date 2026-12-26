import {validateBusiness,businessErrors,businessLines} from './business.mjs'
import {validateProductFacts,productFactEvidence,productFactLines} from './product-facts.mjs'
import {evaluateJourney,journeyLines} from './journey.mjs'

export const panels={
  business:'商业机会筛选', productFacts:'商品事实核对', journey:'落地后的购买路径'
}
export const rules={
  business:{type:'object',requires:['gsc'],excludeTerms:'string[]',buyTerms:'string[]',
    recentScope:'YYYY-MM-DD..YYYY-MM-DD | market | device | filter',priorScope:'same filters, preceding period',
    recent:[{query:'exact',impressions:'integer',priorImpressions:'integer?'}]},
  productFacts:{type:'object',target:'item name',items:[{name:'string',source:'reference',aliases:'string[]?',
    options:'string[]?',optionsComplete:'boolean?',measurements:[{dimension:'string',value:'number',unit:'string'}]}],
    optionTerms:'string[]?',requested:'string[]?'},
  journey:{type:'object',kind:['page','group'],landingType:['guide','product','other'],
    scope:'YYYY-MM-DD..YYYY-MM-DD | channel | device | path or group prefix/',sessions:'integer',
    optionalSessionCounts:['viewedProductSessions','viewedCollectionSessions','anyCommerceSessions',
      'bounces','addToCartSessions','checkoutSessions','completedSessions']}
}
export const instructions={
  verify_product:'逐条核对款式、可选项和尺寸。缺少依据时暂停承诺，向商品负责人核实。',
  hold_query:'该目标暂不进入改稿队列。查看筛选原因，再选择有效查询。',
  inspect_journey:'按会话覆盖率检查购物路径，先核实事件记录，再测试一个入口。',
  verify_answer:'只有短标签，未找到可作答的段落。请补充对应原文。'
}

// Used by draft import as well as execution. Validate the scope before computing
// any recommendation. Never infer sessions from event counts.
export function validatePanel(key,raw,url=raw.url){
  const value=raw[key]
  if(value===undefined)return
  if(key==='business'){
    if(!raw.gsc?.trim())throw Error(businessErrors.gsc)
    return validateBusiness(value,raw.scope)
  }
  if(key==='productFacts')return validateProductFacts(value)
  if(key==='journey'){
    if(!url)throw Error('请先填写目标网址。')
    return evaluateJourney(value,url)
  }
}

export function prepareDiagnostics(data,raw,facts){
  if(raw.business!==undefined)data.business=validatePanel('business',raw)
  if(raw.journey!==undefined){
    const j=validatePanel('journey',raw,data.url)
    const o=facts.outcomes
    const filters=scope=>scope.split('|').map(x=>x.trim()).slice(0,3).join('|')
    if(o&&j.kind==='page'&&filters(o.scope)===filters(j.scope)&&o.sessions!==j.sessions)
      throw Error('相同范围的会话数不一致，请核对两处输入。')
    facts.journey=j
  }
  if(raw.productFacts!==undefined)validatePanel('productFacts',raw)
}

export function checkProducts(raw,data,facts){
  if(raw.productFacts===undefined)return
  // The citation stage has already checked the records. A product check is
  // independent of both the source panel and operator-supplied correctness.
  const observations=facts.citations?raw.observations??[]:[]
  const result=productFactEvidence(raw.productFacts,{question:data.question||'',observations})
  facts.productFacts=result
  if(result.needsReview&&facts.page)facts.page.changes=[]
}

export function diagnosticLines(facts,md,t){
  const lines=[]
  const add=(key,entry,render)=>{
    if(entry)lines.push('## '+t(panels[key]),render(entry,t).map(line=>'- '+md(line)).join('\n'))
  }
  add('productFacts',facts.productFacts,productFactLines)
  add('business',facts.queries?.business,businessLines)
  add('journey',facts.journey,journeyLines)
  return lines
}
