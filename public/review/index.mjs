import {t} from '../i18n.mjs'
import {outcomeLines} from './outcome-guide.mjs'
import {followUp} from './follow-up.mjs'
import {reviewOrders,orderExample} from './orders.mjs'
import {reviewGeo,geoExample} from './geo.mjs'
import {reviewSearch} from './search.mjs'
import {decodeTable,mergeSources,validateInput} from './input.mjs'

const url='https://desk.example/guides/lighting'
const searchExample=`start,end,url,market,device,clicks,impressions,position
2026-01-04,2026-01-31,${url},USA,all,42,1600,8.2
2026-02-02,2026-03-01,${url},USA,all,64,1900,7.1`

export function demoReview(){
  const sample={url,changedAt:'2026-02-01',question:'How do I position a reading lamp?',brand:'Birch Books',sample:true}
  return mergeSources(sample,[orderExample,geoExample,searchExample].map(decodeTable))
}

export function runReview(payload){
  const input=validateInput(payload)
  const {url,changedAt}=input
  const sections={
    orders:reviewOrders(input.orders||[],input,t),
    search:reviewSearch(input.search||[],input,t),
    geo:reviewGeo(input.geo||[],input,t)
  }
  const studied=Object.values(sections).filter(v=>v.state==='compared').length
  const supplied=Object.keys(sections).filter(key=>input[key]?.length)
  const focus=supplied.find(key=>sections[key].state!=='compared')||supplied[0]||'orders'
  const notes=[]
  if(input.cutoffSource==='historical')notes.push(t('历史分隔日并不代表实际改动。'))
  if(input.search?.length&&input.orders?.length)notes.push(t('搜索点击与订单各自按报表范围计算，不能直接相除。'))
  const follow=followUp({changedAt,sections,cutoffSource:input.cutoffSource,orderRows:input.orders})
  const observed=Object.values(sections).some(v=>v.state!=='waiting')
  return {...(input.cutoffSource?{cutoffSource:input.cutoffSource}:{}),schemaVersion:1,kind:'review',status:observed?'review':'waiting',usesModel:false,
    sample:!!input.sample||url===demoReviewURL,url,changedAt,studied,sections,
    focus,notes,next:follow.decision?.next||sections[focus].next,followUp:follow}
}
const demoReviewURL=url

export function reviewText(result){
  const advice=outcomeLines(result)
  const lines=[t('增长复盘')+(result.sample?' · '+t('模拟数据'):''),result.url,result.changedAt,
    ...new Set([...(advice.length?advice:[result.next]),...result.notes])]
  if(!result.followUp.decision?.repeat)lines.push(
    t('28 天取数参考')+' · '+result.followUp.before.join(' – ')+' → '+result.followUp.after.join(' – '),
    t('建议复查日')+' · '+result.followUp.reviewOn)
  for(const [id,section] of Object.entries(result.sections)){
    lines.push('',t(sectionNames[id])+' · '+section.headline,section.explanation,
      ...section.metrics.map(m=>m.label+'  '+m.before+' → '+m.after+'  ('+m.delta+')'),
      ...section.warnings)
    if(id!==result.focus&&!lines.includes(section.next))lines.push(section.next)
  }
  return lines.join('\n')
}
export const sectionNames={orders:'归因订单',search:'Google Search Console',geo:'GEO 引用'}
