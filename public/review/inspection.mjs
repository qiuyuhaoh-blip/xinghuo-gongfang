// Keep export membership distinct from a fresh request for Google's index
// snapshot. Neither one is a live page test or a claim about rankings.
import {day,invalid,target} from './input.mjs'
import {parseCSV} from '../lab.mjs'
import {checkQuotes} from '../imports/table.mjs'

const verdicts=['PASS','FAIL','NEUTRAL','PARTIAL','VERDICT_UNSPECIFIED']
const indexing=['INDEXING_ALLOWED','BLOCKED_BY_META_TAG','BLOCKED_BY_HTTP_HEADER','BLOCKED_BY_ROBOTS_TXT']
const fetchStates=['SUCCESSFUL','SOFT_404','BLOCKED_ROBOTS_TXT','NOT_FOUND','ACCESS_DENIED','SERVER_ERROR',
  'REDIRECT_ERROR','ACCESS_FORBIDDEN','BLOCKED_4XX','INTERNAL_CRAWL_ERROR','INVALID_URL']
const check=ok=>{if(!ok)throw Error(invalid)}
const known=(value,codes)=>codes.includes(value)?value:null
const status=value=>known(value,verdicts)||'VERDICT_UNSPECIFIED'

function crawl(value,local){
  if(value==null||local&&['','—','-','N/A','1970-01-01','0001-01-01'].includes(value))return null
  check(typeof value==='string')
  if(!local)check(/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value)&&Number.isFinite(Date.parse(value)))
  day(local?value:value.slice(0,10))
  return value
}

// Whitelist public fields. The canonical itself, localized provider messages,
// referring URLs and sitemap lists must never cross the API boundary.
export function projectInspection(url,record){
  check(record&&Object.getPrototypeOf(record)===Object.prototype)
  let canonical=null
  if(record.googleCanonical){
    check(typeof record.googleCanonical==='string'&&/^https?:\/\/[^/\s]/i.test(record.googleCanonical))
    const address=new URL(record.googleCanonical)
    check(!address.username&&!address.password)
    canonical=address.href===url?'matches':'different'
  }
  return {source:'inspection',url,verdict:status(record.verdict),lastCrawlTime:crawl(record.lastCrawlTime,false),
    canonical,robotsTxtState:known(record.robotsTxtState,['ALLOWED','DISALLOWED']),
    indexingState:known(record.indexingState,indexing),pageFetchState:known(record.pageFetchState,fetchStates)}
}

const headers=new Set(['URL,Last crawled','网址,上次抓取日期','网址,上次抓取时间','网址,上次抓取的时间',
  '网址,上次抓取的日期','网址,上次抓取','URL,上次抓取日期','URL,上次抓取时间','網址,上次檢索日期'])

export function inspectionURL(value){
  const url=target(value)
  check(url.startsWith('https://')&&!/(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(value))
  return url
}

export function fromCoverage(text,options){
  try{
    check(typeof text==='string'&&text.length<=4000000&&options&&
      Object.keys(options).every(k=>k==='url'||k==='status')&&['indexed','excluded'].includes(options.status))
    const url=inspectionURL(options.url)
    const body=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
    checkQuotes(body,',')
    const [fields,...rows]=parseCSV(body,',')
    check(fields?.length===2&&headers.has(fields.join(','))&&rows.length>0)
    let match=false,lastCrawlTime=null
    for(const row of rows){
      const [address,date]=row
      // Other rows may contain queries, redirects or fragments. Never strip
      // those to manufacture a match. Never return or log other addresses.
      check(row.length===2&&address.length<=8192&&/^https?:\/\/[^/\s]/i.test(address)&&
        !/[\s\\\p{Cc}\p{Cf}]/u.test(address))
      const page=new URL(address)
      check(!page.username&&!page.password)
      const parsed=crawl(date,true)
      if(address!==url)continue
      check(!match)
      match=true
      lastCrawlTime=parsed
    }
    return {source:'coverage',url,lastCrawlTime,
      verdict:match?(options.status==='indexed'?'PASS':'NEUTRAL'):'VERDICT_UNSPECIFIED'}
  }catch{
    throw Object.assign(Error(invalid),{code:'invalid_input',retryable:false})
  }
}

export function describeInspection(data,t){
  const local=data?.source==='coverage'
  const online=data?.source==='inspection'
  const result=local||online?status(data.verdict):'VERDICT_UNSPECIFIED'
  const details=[t(local?'状态由导出时所选的名单决定。':'索引快照不能证明实时状态或搜索排名。')]
  let time=null
  try{if(local||online)time=crawl(data.lastCrawlTime,local)}catch{}
  if(time)details.push(t('上次抓取 · {0}',time))
  const review=t('到 Search Console 核对该网址和上次抓取时间。')
  if(local){
    const headline=result==='PASS'?'出现在你标记的已收录名单中':
      result==='NEUTRAL'?'出现在你标记的未收录名单中':'名单中未找到目标网址，状态未知'
    details.push(t('索引快照不能证明实时状态或搜索排名。'))
    return {headline:t(headline),details,next:review}
  }
  const fetch=known(data?.pageFetchState,fetchStates)
  const noindex=['BLOCKED_BY_META_TAG','BLOCKED_BY_HTTP_HEADER'].includes(data?.indexingState)
  const blocked=data?.robotsTxtState==='DISALLOWED'||data?.indexingState==='BLOCKED_BY_ROBOTS_TXT'||fetch==='BLOCKED_ROBOTS_TXT'
  const failed=fetch&&fetch!=='SUCCESSFUL'
  const other=data?.canonical==='different'
  if(blocked)details.push(t('robots.txt 限制了抓取。'))
  if(noindex)details.push(t('检测到 noindex 指令。'))
  if(failed&&!blocked)details.push(t('抓取异常 · {0}',fetch))
  if(other)details.push(t('Google 选择了其他规范网址。'))
  const pass=result==='PASS'&&!blocked&&!noindex&&!failed&&!other
  const headline=pass?'索引快照显示已收录':result==='NEUTRAL'?'索引快照显示已排除':
    result==='FAIL'?'索引检查发现错误':'收录状态待确认'
  const next=blocked?'核对 robots.txt 是否按预期允许 Googlebot 抓取。':
    noindex?'核对页面或 HTTP 响应头中的 noindex 是否符合预期。':
    failed?'先核对页面响应和重定向，再做实时测试。':
    other?'核对 canonical、内链和站点地图是否指向同一页面。':
    pass?'如页面近期改过，请对照改动日期和上次抓取时间。':null
  return {headline:t(headline),details,next:next?t(next):review}
}
