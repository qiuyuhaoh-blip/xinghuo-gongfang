// Only derive aggregates from the supplied export. Never follow source URLs or
// place titles, error messages, snippets, or other untrusted text in the report.
const skills=new Set(['seo-fc-audit','seo-fc-search','seo-fc-scrape','seo-fc-intel','seo-fc-qa'])
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const text=v=>typeof v==='string'?v.trim():''
const title='Firecrawl 快照快检'
const errorReport=()=>({title,metrics:[],warning:true,markdown:'快照报告抓取失败，未取得可核对的页面数据。页面数、标题、状态码和正文覆盖均未知。'})
const failed=v=>v.success===false||v.status==='failed'||!!text(v.error)||object(v.error)
const hasBody=v=>['markdown','html','rawHtml'].some(k=>Object.hasOwn(v,k))
const page=(v,web)=>{
 if(!object(v))return false
 const m=v.metadata
 const link=text(v.url)||text(v.sourceURL)
 return (object(m)&&(hasBody(v)||['sourceURL','url','statusCode'].some(k=>Object.hasOwn(m,k))))||
   (!!link&&(hasBody(v)||failed(v)||Object.hasOwn(v,'statusCode')||(web&&typeof v.title==='string')))
}
function httpCode(v){
 if(typeof v==='number'||typeof v==='string'){
  const s=String(v).trim()
  if(/^[1-5]\d\d$/.test(s))return Number(s)
 }
 return null
}

export function firecrawlEvidence(raw,skillId){
 if(!skills.has(skillId)||typeof raw!=='string'||!raw.trim())return null
 let root
 try{root=JSON.parse(raw.trim())}catch{return null}
 if(!object(root)&&!Array.isArray(root))return null
 const data=root.data??root
 const web=Array.isArray(data.web)
 const rows=Array.isArray(data)?data:web?data.web:Array.isArray(data.documents)?data.documents:[data]
 const search=web||skillId==='seo-fc-search'&&Array.isArray(data)
 const valid=[]
 for(const row of rows){
  const doc=object(row?.data)?row.data:row
  if(page(doc,search))valid.push({doc,outer:row})
 }
 if(!valid.length){
  if(failed(root)&&(Object.hasOwn(root,'error')||Object.hasOwn(root,'data')))return errorReport()
  if(!rows.length&&(root.success===true||root.status==='completed')&&(web||Array.isArray(root.data)||Array.isArray(root.documents)))
   return {title,metrics:[{label:'页面记录',value:'0'}],markdown:'快照中的页面列表为空。无法判断网站是否有页面，标题、状态码和正文覆盖均未知。'}
  return null
 }
 let failures=0,codes=0,abnormal=0,empty=0,usable=0,withBody=0,bodyFields=0
 const counts=new Map()
 for(const {doc,outer} of valid){
  const m=object(doc.metadata)?doc.metadata:{}
  const code=httpCode(m.statusCode)??httpCode(doc.statusCode)??httpCode(outer.statusCode)
  if(code!==null){
   codes++
   if(code<200||code>=300)abnormal++
  }
  if(failed(outer)||failed(doc)||failed(m)||code>=400){failures++;continue}
  const name=text(m.title)||text(doc.title)
  if(name){
   const key=name.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ')
   counts.set(key,(counts.get(key)||0)+1)
   usable++
  }else if(typeof m.title==='string'||typeof doc.title==='string')empty++
  if(['markdown','html','rawHtml'].some(k=>typeof doc[k]==='string')){
   bodyFields++
   if(text(doc.markdown)||text(doc.html)||text(doc.rawHtml))withBody++
  }
 }
 const eligible=valid.length-failures,skipped=rows.length-valid.length
 const repeated=[...counts.values()].filter(n=>n>1)
 const known=(n,base)=>base?String(n):'未提供'
 const metrics=[
  ['页面记录',valid.length],['可用标题',known(usable,usable+empty)],['重复标题涉及页',known(repeated.reduce((a,b)=>a+b,0),usable)],
  ['明确空标题',known(empty,usable+empty)],['未提供标题',known(eligible-usable-empty,eligible)],
  ['重复标题组',known(repeated.length,usable)],['可见状态码',codes],['非 2xx',known(abnormal,codes)],
  ['未提供有效状态码',valid.length-codes],['明确失败',failures],['非空正文载荷',known(withBody,bodyFields)],
  ['空正文载荷',known(bodyFields-withBody,bodyFields)],['未提供正文',known(eligible-bodyFields,eligible)]
 ].map(([label,value])=>({label,value:String(value)}))
 const notes=[
  '仅核对当前快照，按页面记录计数，不代表全站覆盖或实时抓取结果。',
  '失败包括明确报错或 HTTP 4xx、5xx。非 2xx 还包括重定向。未提供状态码的记录不能判定为成功。',
  '标题和正文仅统计未明确失败的 '+eligible+' 条记录。标题按大小写、空白和全半角归一后分组。正文只检查 Markdown 或 HTML 字段是否非空，不判断正文质量。'
 ]
 if(skipped)notes.push('另有 '+skipped+' 条无法识别的记录，未计入页面统计。')
 if(failed(root))notes.push('外层请求标记失败，仅统计仍可识别的明细。')
 if(root.next||root.status==='scraping'||root.status==='processing')notes.push('返回结果尚有下一页或仍在抓取，请补齐后再判断整体情况。')
 return {title,metrics,markdown:[...metrics.map(m=>'- '+m.label+'　'+m.value),'',...notes].join('\n')}
}
