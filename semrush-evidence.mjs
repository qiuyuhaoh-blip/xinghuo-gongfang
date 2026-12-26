// Optional, local-only checks on a user-selected report. No cells or imported
// column names are copied into the Markdown, even when they look like code.
import {csvRows} from './sources.mjs'

const title='Semrush 报表快检'
const norm=s=>s.normalize('NFKC').toLowerCase().trim().replace(/[\s_()./-]+/gu,'')
const fields=[
 ['domain','域名','text','Domain|Root Domain|Competitor|Competitor Domain|Website|域名|竞争域名|竞品域名'],
 ['keyword','关键词','text','Keyword|Keywords|Search Term|关键词|关键字'],
 ['url','网址','text','URL|Page URL|Landing Page|Landing Page URL|Position URL|网页地址|网址|页面 URL|目标页'],
 ['volume','搜索量','count','Volume|Search Volume|Monthly Volume|搜索量|月搜索量'],
 ['kd','关键词难度','score','KD|KD %|Keyword Difficulty|Keyword Difficulty %|关键词难度|关键词难度 %'],
 ['intent','搜索意图','text','Intent|Intents|Keyword Intent|Search Intent|意图|搜索意图'],
 ['cpc','CPC','number','CPC|CPC (USD)|每次点击费用'],
 ['organic','自然关键词数','count','Organic Keywords|Organic Search Keywords|自然关键词|自然关键词数|自然搜索关键词'],
 ['organicTraffic','自然流量估算','number','Organic Traffic|Organic Search Traffic|自然流量|自然搜索流量'],
 ['paidTraffic','付费流量估算','number','Paid Traffic|Paid Search Traffic|Adwords Traffic|付费流量|付费搜索流量'],
 ['traffic','流量估算','number','Traffic|Estimated Traffic|流量|预估流量|估算流量'],
 ['rank','当前排名','position','Position|Current Position|Current Rank|排名|当前排名|当前位置'],
 ['old','上期排名','position','Previous Position|Prev. Position|Previous Rank|Previous Pos.|上次排名|上期排名|之前排名|先前位置'],
 ['visibility','可见度','rate','Visibility|Visibility %|可见度|可见度 %'],
 ['from','来源网址','text','Source URL|Source Page URL|Referring URL|Referring Page|来源网址|来源 URL'],
 ['root','来源域','text','Source Domain|Referring Domain|Ref. Domain|来源域|来源域名|引荐域名'],
 ['target','目标网址','text','Target URL|Target Page URL|Destination URL|目标 URL|目标网址'],
 ['authority','权威分数','score','Authority Score|Page AS|Domain AS|Page Authority Score|权威分数|权威评分'],
 ['links','外链数','count','Backlinks|Backlinks Number|外链数|反向链接数'],
 ['anchor','锚文本','text','Anchor|Anchor Text|锚文本'],
 ['status','状态','text','Status|Link Status|Backlink Status|链接状态|状态'],
 ['common','共同关键词数','count','Common Keywords|Common Keywords Count|Shared Keywords|共同关键词|共有关键词|共同关键词数|共有关键词数'],
 ['competition','竞争程度','rate','Competition Level|Competition Level %|Competitor Relevance|竞争程度|竞争水平'],
 ['issue','问题','text','Issue|Issue Name|Issue Title|Error Name|问题|问题名称|审计问题'],
 ['severity','严重程度','text','Severity|Issue Type|Issue Severity|Type|严重程度|问题类型'],
 ['affected','受影响页面数','count','Affected Pages|Affected URLs|Pages Affected|Number of Pages|受影响页面|受影响页面数|受影响网址数'],
 ['visits','访问次数估算','count','Visits|Total Visits|访问量|访问次数'],
 ['unique','独立访客估算','count','Unique Visitors|Unique Visits|独立访客|独立访客数'],
 ['bounce','跳出率','rate','Bounce Rate|Bounce Rate %|跳出率'],
 ['pages','每次访问页数','number','Pages / Visit|Pages per Visit|每次访问页数'],
 ['channel','渠道','text','Channel|Traffic Channel|渠道|访问渠道'],
 ['market','市场库','text','Database|Country Database|数据库|国家库'],
 ['country','国家或地区','text','Country|Country/Region|国家|国家/地区'],
 ['device','设备','text','Device|Device Type|设备|设备类型'],
 ['date','日期','text','Date|日期|统计日期'],
 ['month','月份','text','Month|月份']
]
const byName=new Map()
for(const [id,label,kind,names] of fields){
 for(const name of names.split('|'))byName.set(norm(name),{id,label,kind})
}
// Each inner list is an OR, groups are AND. A report is scoped by the
// selected card, not by trusting words in a file name or a title line.
const reports=new Map([
 ['seo-sr-domain',['域名概览',['domain'],['organic','organicTraffic','paidTraffic']]],
 ['seo-sr-keywords',['关键词潜力',['keyword'],['kd','volume']]],
 ['seo-sr-organic',['自然排名',['keyword'],['rank'],['url','volume','traffic','kd']]],
 ['seo-sr-backlinks',['外链来源',['from','root'],['target','links']]],
 ['seo-sr-competitors',['竞品对比',['domain'],['common','competition']]],
 ['seo-sr-audit',['站点审计',['issue'],['severity','affected','url']]],
 ['seo-sr-position',['排名追踪',['keyword'],['rank'],['old','visibility','device']]],
 ['seo-sr-traffic',['访问渠道',['domain','channel','date','month'],['visits','unique']]]
])
const other=new Set('Clicks|Total Clicks|Impressions|Top Queries|Top Pages|Search Query|Campaign|Campaign Name|Ad Set|Ad Group|Spend|Amount Spent|Cost|Conversions|Purchases|点击|点击次数|展示|展示次数|广告系列|广告活动|花费|转化次数|购买次数'.split('|').map(norm))

// Reuse the workbench CSV reader for quoting, quoted newlines and escaped
// quotes. NUL is unavailable in input so it can protect literal commas in TSV.
function read(source,sep){
 // Reject, for example, Ke"yw"ord or "1"2 rather than silently joining them.
 const cell=new RegExp('(?: *"(?:[^"]|"")*" *|[^"\\n'+sep+']*)(?:'+sep+'|\\n|$)','y')
 while(cell.lastIndex<source.length)if(!cell.test(source))throw Error('CSV 格式错误')
 const rows=csvRows(sep===','?source:source.replaceAll(',','\0').replaceAll(sep,','))
 return rows.map(row=>row.map(cell=>(sep===','?cell:cell.replaceAll(',',sep).replaceAll('\0',',')).trim()))
}
function invalid(why){
 return {title,warning:true,metrics:[],markdown:'# '+title+'\n\n'+why+'。未统计，请检查原导出文件。'}
}
const empty=/^(?:|--?|–|—|n\/?a|#n\/a|null|none|未知|无数据|不可用|未跟踪|未排名)$/i
function numeric(raw,kind,sep){
 let s=raw.normalize('NFKC')
 if(kind==='score'||kind==='rate')s=s.replace(/\s*%$/,'')
 if(sep===';'&&/^\d+,\d{1,2}$/.test(s))s=s.replace(',','.')
 if(sep!==';'&&/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s))s=s.replaceAll(',','')
 if(!/^(?:\d+|\d*\.\d+)$/.test(s))return null
 const n=Number(s)
 if(!Number.isFinite(n)||n>Number.MAX_SAFE_INTEGER)return null
 if((kind==='position'||kind==='count')&&!Number.isSafeInteger(n))return null
 if(kind==='position'&&n===0)return null
 if((kind==='score'||kind==='rate')&&n>100)return null
 return n
}
function summarize(name,header,cols,rows,primary){
 const stats=cols.map(f=>({...f,blank:0,bad:0,valid:0,low:Infinity,high:-Infinity}))
 let data=0,skipped=0
 for(const row of rows){
  if(row.length!==header.length)return invalid('明细列数与表头不同')
  if(row.every((v,i)=>v===header[i])||/^(?:grand total|total|summary|合计|总计|汇总)$/i.test(row[0])){skipped++;continue}
  data++
  for(const f of stats){
   const v=row[f.i]
   if(empty.test(v)){f.blank++;continue}
   if(f.kind==='text'){f.valid++;continue}
   const n=numeric(v,f.kind,f.sep)
   if(n==null){f.bad++;continue}
   f.low=Math.min(f.low,n);f.high=Math.max(f.high,n);f.valid++
  }
 }
 if(!data)return invalid('只有表头或汇总，缺少明细')
 const bad=stats.reduce((s,f)=>s+f.bad,0),missing=stats.reduce((s,f)=>s+f.blank,0)
 const metrics=[['明细行',data],['识别列',stats.length+'/'+header.length],['缺失单元格',missing],['异常数值',bad]].map(([label,v])=>({label,value:String(v)}))
 const notes=['# '+title,'',name+' · '+metrics.map(m=>m.label+' '+m.value).join(' · '),'',
  '| 识别字段 | 已填或有效 | 缺失 | 异常 | 有效范围 |','| --- | --- | --- | --- | --- |']
 for(const f of stats){
  const range=!f.valid?'未知':f.kind==='text'||f.kind==='rate'?'—':f.low===f.high?String(f.low):f.low+' 至 '+f.high
  notes.push('| '+[f.label,f.valid,f.blank,f.bad,range].join(' | ')+' |')
 }
 notes.push('','只核对所附导出的可见行。未验证报表来源、账号或实时数据。搜索量和流量均按工具估算解读，不能当作站内实测、订单或收入。')
 if(skipped)notes.push('已跳过 '+skipped+' 行明确标记的合计或重复表头。')
 if(header.length>stats.length)notes.push('有 '+(header.length-stats.length)+' 列未识别，未参与核对。')
 if(bad||missing)notes.push('缺失及异常值保留为未知，不补零。范围只取格式有效的数值，排名要求正整数。')
 if(stats.some(f=>f.kind==='rate'))notes.push('比率列仅检查是否可读，不混算小数与百分数。')
 notes.push('不跨地区、设备、月份或币种推算合计和趋势。文本列只统计填写情况，请回原表核实。')
 const numbers=stats.filter(f=>f.kind!=='text')
 const warn=!stats.some(f=>primary.includes(f.id)&&f.valid)||(numbers.length>0&&numbers.every(f=>!f.valid))
 return {title,metrics,markdown:notes.join('\n'),...(warn?{warning:true}:{})}
}

export function semrushEvidence(text,skillId){
 const spec=reports.get(skillId)
 if(!spec||typeof text!=='string'||text.length>2_000_000||text.includes('\0'))return null
 const [name,...needs]=spec
 const source=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 const lines=source.split('\n',9)
 let start=0
 for(const line of lines){
  if(!/[,;\t]/.test(line)){start+=line.length+1;continue}
  if(line.length>8000)return null
  for(const sep of [',','\t',';']){
   if(!line.includes(sep))continue
   let header
   try{header=read(line,sep)[0]}catch{continue}
   if(!header||header.length>300)continue
   const labels=header.map(norm)
   if(labels.some(v=>other.has(v)))return null
   const cols=labels.flatMap((key,i)=>byName.has(key)?[{...byName.get(key),i,sep}]:[])
   const ids=new Set(cols.map(c=>c.id))
   if(!needs.every(opts=>opts.some(id=>ids.has(id))))continue
   if(ids.size!==cols.length||new Set(labels).size!==labels.length)return invalid('存在重复列或同义列')
   let rows
   try{rows=read(source.slice(start),sep)}catch{return invalid('引号格式错误')}
   if(rows.length>25001)return invalid('明细超过 25,000 行，请拆分导出')
   return summarize(name,header,cols,rows.slice(1),needs[0])
  }
  // Never hunt inside unknown data rows for text resembling a new header.
  return null
 }
 return null
}
