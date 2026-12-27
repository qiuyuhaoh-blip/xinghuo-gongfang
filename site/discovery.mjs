import {checkURL} from './url.mjs'

// Extract only literal anchors. Markdown in the page, scripts, forms and
// resources are not crawl instructions. Stop at malformed or oversized tags.
function* tags(source){
  let pos=0
  const sections=new Set()
  const body=['main','article'],chrome=['header','nav','aside','footer']
  while((pos=source.indexOf('<',pos))!==-1){
    if(source.startsWith('<!--',pos)){
      const end=source.indexOf('-->',pos+4)
      if(end<0)break
      pos=end+3
      continue
    }
    const tag=/^<(\/?)([a-z][\w:-]*)(?=[ \n\r\t/>])/i.exec(source.slice(pos,pos+100))
    if(!tag){pos++;continue}
    const name=tag[2].toLowerCase()
    const closing=tag[1]==='/'
    const start=pos+tag[0].length
    let quote=''
    for(pos=start;pos<source.length&&pos-start<=16_384;pos++){
      const c=source[pos]
      if(quote){if(quote===c)quote=''}
      else if(c==='"'||c==="'")quote=c
      else if(c==='>')break
    }
    if(source[pos]!=='>')break
    const text=source.slice(start,pos++)
    if(body.includes(name)||chrome.includes(name)){
      if(closing)sections.delete(name)
      else sections.add(name)
    }
    if(closing)continue
    if(['script','style','template','textarea','title','svg','noscript','iframe'].includes(name)){
      const close=new RegExp('</'+name+'\\s*>','ig')
      close.lastIndex=pos
      if(!close.test(source))break
      pos=close.lastIndex
    }
    if(!['a','base','meta'].includes(name))continue
    const attrs=Object.create(null)
    for(const part of text.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)){
      attrs[part[1].toLowerCase()]??=part[2]??part[3]??part[4]??''
    }
    const priority=chrome.some(k=>sections.has(k))?2:body.some(k=>sections.has(k))?0:1
    yield {name,attrs,priority}
  }
}

function category(path){
  if(/\/(?:products?|item|p|shop|store)\//i.test(path))return 0
  if(/\/(?:collections?|categories|category|catalog)(?:\/|$)/i.test(path))return 1
  if(/\/blogs(?:\/[^/]+)?\/?$/i.test(path))return 4
  if(/\/(?:blogs?|guides?|journal|articles?|learn|docs|resources)(?:\/|$)/i.test(path))return 2
  return 3
}

export function discover(page,entry,policy){
  let base=entry
  const links=[[],[],[]]
  for(const {name,attrs,priority} of tags(page)){
    if(name==='meta'&&/^robots$/i.test(attrs.name)&&/\b(?:nofollow|none)\b/i.test(attrs.content))return []
    if(name==='base'&&attrs.href&&base===entry){
      try{base=checkURL(attrs.href,{base:entry,origin:entry.origin})}catch{return []}
    }
    if(name==='a'&&attrs.href&&!Object.hasOwn(attrs,'download')&&!/\b(?:nofollow|ugc|sponsored)\b/i.test(attrs.rel)&&links[priority].length<1200)
      links[priority].push(attrs.href)
  }
  // Prefer a mix of page types over multiple links from the same menu.
  const seen=new Set([entry.href]),groups=[[],[],[],[],[]]
  for(const link of links.flat()){
    let url
    try{url=checkURL(link,{base,origin:entry.origin})}catch{continue}
    if(seen.has(url.href)||!policy.allows(url.pathname))continue
    const group=groups[category(url.pathname)]
    if(group.length>=25)continue
    seen.add(url.href)
    group.push(url)
  }
  // Keep blog indexes as a fallback when there are no linked article pages.
  const indexes=groups.pop()
  groups[2].push(...indexes.slice(0,25-groups[2].length))
  const result=[]
  for(let i=0;i<seen.size;i++)for(const group of groups)if(group[i])result.push(group[i])
  return result
}
