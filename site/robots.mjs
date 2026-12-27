import {AuditError} from './url.mjs'

export const agent='XinghuoAudit'

// Normalize non-ASCII octets and escaped unreserved characters on both sides.
// Reserved escaped bytes stay escaped, so %2F does not become a path separator.
const normalize=value=>value.replace(/[^\x21-\x7e]/gu,c=>encodeURIComponent(c))
  .replace(/%([a-f\d]{2})/ig,(escaped,hex)=>{
    const ch=String.fromCharCode(parseInt(hex,16))
    return /[a-z\d_.~-]/i.test(ch)?ch:escaped.toUpperCase()
  })

// Match * and terminal $ without turning fetched text into a regular expression.
function ruleFor(raw,allow){
  const exact=raw.endsWith('$')
  const pattern=normalize(exact?raw.slice(0,-1):raw)
  const parts=pattern.split('*')
  const first=parts.shift()
  const last=exact&&parts.length?parts.pop():null
  function matches(path){
    if(!path.startsWith(first))return false
    if(exact&&last===null)return path===first
    let pos=first.length
    for(const part of parts){
      const at=path.indexOf(part,pos)
      if(at<0)return false
      pos=at+part.length
    }
    return last===null||pos+last.length<=path.length&&path.endsWith(last)
  }
  return {allow,matches,length:pattern.replaceAll('*','').length}
}

export function parseRobots(body){
  if(body.includes('\0')||/^\s*</u.test(body))throw new AuditError('robots')
  const groups=[]
  let group=null
  for(const raw of body.split(/[\r\n]+/)){
    const line=raw.split('#',1)[0]
    const i=line.indexOf(':')
    if(i<0)continue
    const key=line.slice(0,i).trim().toLowerCase()
    const value=line.slice(i+1).trim()
    if(key==='user-agent'){
      if(!group||group.started){
        group={agents:new Set(),rules:[],started:false,delay:0}
        groups.push(group)
      }
      group.agents.add(value.toLowerCase())
    }else if(group&&['allow','disallow','crawl-delay'].includes(key)){
      group.started=true
      if(key==='crawl-delay'){
        if(/^\d+(?:\.\d+)?$/.test(value))group.delay=Math.max(group.delay,Math.ceil(Number(value)*1000))
      }else if(value.startsWith('/')||value.startsWith('*')){
        group.rules.push(ruleFor(value,key==='allow'))
      }
    }
  }
  const specific=groups.filter(g=>g.agents.has(agent.toLowerCase()))
  const matching=specific.length?specific:groups.filter(g=>g.agents.has('*'))
  const rules=matching.flatMap(g=>g.rules).sort((a,b)=>b.length-a.length||Number(b.allow)-Number(a.allow))
  return {
    delay:matching.reduce((max,g)=>Math.max(max,g.delay),0),
    allows(path){
      const canonical=normalize(path)
      return rules.find(r=>r.matches(canonical))?.allow??true
    }
  }
}
