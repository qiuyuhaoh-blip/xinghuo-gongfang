import {semrushEvidence} from './semrush-evidence.mjs'
import {firecrawlEvidence} from './firecrawl-evidence.mjs'
import {analyze} from './public/lab.mjs'

// Work only on the material attached to this turn. No filesystem or HTTP access.
// A CSV is accepted only when the existing parser recognizes its headers.
export function evidenceFor(p,ids) {
  const raw=p.material||''
  if(!raw.trim())return null
  const report=ids.find(id=>id.startsWith('seo-sr-'))
  const snapshot=ids.find(id=>id.startsWith('seo-fc-'))
  if(report||snapshot){
    const data=(report&&semrushEvidence(raw,report))||(snapshot&&firecrawlEvidence(raw,snapshot))
    if(data)return data
    if(report&&/[,;\t]/.test(raw.split(/\r?\n/,1)[0]))return {title:'表格未通过本机检查',metrics:[],warning:true,markdown:'没有匹配到该类型的 Semrush 导出列。请核对本次报表类型和列名，不能把其他来源的指标当作 Semrush 数据。'}
    if(snapshot&&/^[\[{]/.test(raw.trim()))return {title:'Firecrawl 快照快检',metrics:[],warning:true,markdown:'没有识别到完整的 Firecrawl 数据结构，需检查原始快照和采集范围。'}
  }
  const head=raw.slice(0,8000)
  const table=head.split(/\r?\n/,9).some(line=>/[,;\t]/.test(line)&&/clicks|impressions|amount spent|purchases|cost|spend|conversions|点击|展示|购买|花费|转化|费用/i.test(line))
  const article=/<(?:article|p|h[1-4]|html|title)\b/i.test(head)||/^#{1,4}\s/m.test(head)
  if(table&&!article){
    const order=ids[0]?.startsWith('ads')?['ads','seo']:['seo','ads']
    for(const g of order){
      try{
        const checked=analyze(g,raw,{...p,skillId:ids[0]})
        if(['搜索表现快检','广告表现快检'].includes(checked.title))return checked
      }catch{/* A second, distinct export parser may still recognize this table. */}
    }
    return {title:'表格未通过本机检查',metrics:[],markdown:'未识别完整的搜索或广告报表，或部分列存在问题。先核对表头、数字、币种与归因口径。不能引用本地快检指标。',warning:true}
  }
  if(!article)return null
  const id=ids.find(k=>k.startsWith('blog-')||k.startsWith('seo-'))
  if(!id)return null
  const group=id.startsWith('seo-')?'seo':'blog'
  try{return analyze(group,raw,{...p,skillId:id})}
  catch{return null}
}
