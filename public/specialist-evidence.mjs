// Built-in checks use only the supplied material. No fetching, DOM parsing or
// automatic resolution of external structured data references.
import {uniqueKeys} from './json-keys.mjs'

function absolute(value){
  if(typeof value!=='string'||value.length>2048||!/^https?:\/\//i.test(value)||/[\s\\]/u.test(value))return null
  try{
    const u=new URL(value)
    if(u.username||u.password)return null
    u.hash=''
    return u.href
  }catch{return null}
}

export function canonicalEvidence(page,url,resolve){
  const targets=new Set()
  let invalid=0,unverified=0,repeated=0
  const origin=absolute(url)
  for(const href of page.canonical){
    if(!href){invalid++;continue}
    if(!origin&&!absolute(page.base)&&!/^\w[\w+.-]*:/u.test(href)){unverified++;continue}
    try{
      const target=resolve({base:page.base,canonical:[href]},origin||undefined)
      if(targets.has(target))repeated++
      targets.add(target)
    }catch{invalid++}
  }
  const state=targets.size>1?'目标冲突':invalid?'格式待查':unverified?'无法解析相对地址':
    !targets.size?'未见':!origin?'待核对':targets.has(origin)?'指向当前页':'指向其他页'
  const tasks=[]
  if(targets.size>1)tasks.push('发现多个不同规范目标。先核实应保留的页面，再统一模板和站内链接。')
  if(repeated)tasks.push('多条规范链接解析为同一地址。检查是否重复输出。')
  if(invalid)tasks.push('核对空地址、无效协议或异常的 base 地址。')
  if(unverified)tasks.push('补上页面的绝对网址，才能核实相对规范链接。')
  if(!page.canonical.length)tasks.push('检查完整页头，确认是否需要指定规范页。')
  return {metrics:[['目标',state],['不同规范目标',targets.size],['重复规范链接',repeated],['无效规范链接',invalid],['待解析',unverified]],tasks}
}

// A bundle is accepted only for the hreflang card. Material is parsed once per
// supplied page. An unlisted alternate must remain unverified, never missing.
export function languageBundle(source,target,read){
  const invalid='请提供 pages 数组，含 1 至 20 个不重复的绝对网址 url 和对应 HTML 字段 html。目标页必须在列表中。'
  try{
    const data=JSON.parse(source)
    uniqueKeys(source)
    if(!data||Object.keys(data).length!==1||!Array.isArray(data.pages)||!data.pages.length||data.pages.length>20)throw Error()
    const pages=new Map()
    for(const item of data.pages){
      const url=absolute(item?.url)
      if(!url||pages.has(url)||Object.keys(item).length!==2||typeof item.html!=='string'||item.html.includes('\0'))throw Error()
      const page=read(item.html)
      if(page.format!=='HTML')throw Error()
      pages.set(url,page)
    }
    const url=target?absolute(target):pages.keys().next().value
    if(!pages.has(url))throw Error()
    return {pages,url,page:pages.get(url)}
  }catch{throw Error(invalid)}
}

function languageIndex(page){
  const links=new Map(),repeated=new Set(),seen=new Set()
  let invalid=0
  for(const {lang,href} of page.alternates){
    const url=absolute(href)
    let code
    try{code=lang==='x-default'?lang:Intl.getCanonicalLocales(lang)[0]}catch{}
    if(!url||!code){invalid++;continue}
    if(seen.has(code))repeated.add(code)
    seen.add(code)
    if(!links.has(code))links.set(code,new Set())
    links.get(code).add(url)
  }
  return {links,repeated,invalid}
}

export function languageEvidence(page,target,pages=new Map()){
  const url=absolute(target)
  const {links,repeated,invalid}=languageIndex(page)
  const self=[...links].filter(([code,values])=>code!=='x-default'&&values.has(url)&&values.size===1).map(([code])=>code)
  const indexes=new Map()
  const counts={verified:0,missing:0,conflict:0,unknown:0}
  const tasks=[]
  for(const [code,values] of links){
    for(const destination of values){
      if(destination===url)continue
      const other=pages.get(destination)
      if(!url||!other||!self.length){counts.unknown++;continue}
      if(!indexes.has(destination))indexes.set(destination,languageIndex(other).links)
      const back=indexes.get(destination)
      const reciprocal=self.every(lang=>back.get(lang)?.size===1&&back.get(lang).has(url))
      const aligned=back.get(code)?.size===1&&back.get(code).has(destination)
      if(values.size>1||self.some(lang=>back.has(lang)&&(!back.get(lang).has(url)||back.get(lang).size!==1))||
        (back.has(code)&&!aligned)){
        counts.conflict++
        if(tasks.length<8)tasks.push(code+' 语言与目标冲突，核对两页同一语言码是否各自指向同一网址。')
      }else if(!reciprocal){
        if(!other.hasHead){counts.unknown++;continue}
        counts.missing++
        if(tasks.length<8)tasks.push(code+' 目标页未见以源页语言指回当前页的链接，请检查对应版本。')
      }else if(!aligned&&code!=='x-default'){
        counts.unknown++
        if(tasks.length<8)tasks.push(code+' 目标页未见对应语言的自引用，请先核实版本。')
      }else counts.verified++
    }
  }
  if(!page.alternates.length)tasks.push('未见语言链接。仅在存在其他语言或区域版本时配置。')
  if(!self.length&&page.alternates.length)tasks.push('请提供当前页网址及带语言码的自引用，才能核实双向回链。')
  if(counts.unknown)tasks.push('未核实的目标需补齐本页和目标页的完整 HTML。可粘贴含 pages 的 JSON，每页提供 url 和 html。')
  if(repeated.size)tasks.push('同一语言存在多条链接，先排除目标冲突。')
  if(invalid)tasks.push('核对语言代码及绝对网址，检查是否遗漏 https。')
  if(!tasks.length)tasks.push('已按所给源码核对语言链接。上线后请另查跳转和模板实际输出。')
  return {metrics:[['语言链接',page.alternates.length],['同语言多条',repeated.size],['格式待查',invalid],['自引用',url?(self.length?'有':'未见'):'未测'],
    ['回链已核实',counts.verified],['回链缺失',counts.missing],['语言或目标冲突',counts.conflict],['回链未核实',counts.unknown]],tasks}
}

const array=value=>Array.isArray(value)?value:value==null?[]:[value]
const text=value=>typeof value==='string'&&!!value.trim()
const typeOf=(v,label)=>array(v?.['@type']).some(t=>t===label||t==='https://schema.org/'+label||t==='http://schema.org/'+label)
const price=value=>(typeof value==='number'||typeof value==='string'&&/^\d+(?:\.\d+)?$/.test(value))&&Number.isFinite(Number(value))&&Number(value)>=0
const image=v=>text(v)||text(v?.url)||text(v?.contentUrl)
const currency=value=>typeof value==='string'&&/^[A-Z]{3}$/.test(value)
function offerIssues(offer){
  const issues=[]
  if(!offer||typeof offer!=='object'||Array.isArray(offer))return ['offers']
  if(offer['@id']&&Object.keys(offer).length===1)return ['@id 引用未核实']
  const aggregate=typeOf(offer,'AggregateOffer')
  if(!aggregate&&!typeOf(offer,'Offer'))issues.push('@type')
  const spec=offer.priceSpecification
  const amount=aggregate?offer.lowPrice:offer.price??spec?.price
  if(!price(amount))issues.push(aggregate?'lowPrice':'price')
  if(aggregate&&offer.highPrice!==undefined&&(!price(offer.highPrice)||Number(offer.highPrice)<Number(amount)))issues.push('highPrice')
  if(!currency(offer.priceCurrency??spec?.priceCurrency))issues.push('priceCurrency')
  if(!aggregate&&!text(offer.availability))issues.push('availability')
  return issues
}

// Count issues locally and keep only field names. Never copy prices, identifiers
// or full JSON-LD blocks into a task report. This is an editorial checklist.
export function reviewProducts(root,summary){
  const pending=[root]
  while(pending.length){
    const node=pending.pop()
    if(!node||typeof node!=='object')continue
    const children=Array.isArray(node)?node:Object.values(node)
    for(let i=children.length-1;i>=0;i--)if(children[i]&&typeof children[i]==='object')pending.push(children[i])
    const group=typeOf(node,'ProductGroup')
    if(!group&&!typeOf(node,'Product'))continue
    const id=++summary.total
    let flagged=false
    const note=(key,issues)=>{
      if(!issues.length)return
      flagged=true
      if(summary.notes.length<10)summary.notes.push('第 '+id+' 个商品实体'+key+'待核对 '+issues.join('、')+'。')
    }
    const issues=[]
    if(!text(node.name))issues.push('name')
    if(!array(node.image).some(image))issues.push('image')
    const offers=array(node.offers)
    if(group){
      if(!array(node.hasVariant).length)issues.push('hasVariant')
    }else if(!offers.length)issues.push('offers')
    note('，',issues)
    for(const [i,offer] of offers.entries())note('的第 '+(i+1)+' 个报价，',offerIssues(offer))
    if(flagged)summary.flagged++
  }
}
