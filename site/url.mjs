// All candidates (including redirects) pass through the same URL policy.
// Transport errors stay machine-readable. Arbitrary URLs, query strings,
// response bodies and DNS details never belong in an error message.
import {BlockList,isIP} from 'node:net'

export class AuditError extends Error {
  constructor(code,status){
    super(code)
    this.name='AuditError'
    this.code=code
    if(Number.isInteger(status)&&status>=100&&status<=599)this.status=status
  }
}

const reserved=new BlockList()
for(const subnet of [
  '0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12',
  '192.0.0.0/24','192.0.2.0/24','192.31.196.0/24','192.52.193.0/24','192.88.99.0/24','192.168.0.0/16',
  '192.175.48.0/24','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3',
  '2001::/23','2001:db8::/32','2002::/16','3ffe::/16','3fff::/20'
]){
  const [ip,n]=subnet.split('/')
  reserved.addSubnet(ip,Number(n),'ipv'+isIP(ip))
}
const globalV6=new BlockList()
globalV6.addSubnet('2000::',3,'ipv6')

export function publicAddress(ip){
  if(typeof ip!=='string'||ip.includes('%'))return false
  const family=isIP(ip)
  return (family===4||family===6&&globalV6.check(ip,'ipv6'))&&!reserved.check(ip,'ipv'+family)
}

export function chooseAddress(answers){
  if(!Array.isArray(answers)||!answers.length||answers.some(value=>
    !publicAddress(value?.address)||value.family!==isIP(value.address)))throw new AuditError('unsafe_url')
  const {address,family}=answers.find(x=>x.family===4)??answers[0]
  return Object.freeze({address,family})
}

const domain=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const local=/(?:^|\.)(?:localhost|local|internal|localdomain|lan|private|arpa|onion|invalid|test|home|corp|intranet)$/
const operation=/(?:^|\/)(?:accounts?|auth|oauth2?|sign[_-]?in|sign[_-]?out|my[_-]?(?:orders?|account)|clear[_-]?cart|change[_-]?password|users?|log[-_]?in|log[-_]?out|register|signup|sign-up|password|reset|activate|confirm|verify|invite|unsubscribe|subscribe|preferences|profile|private|customer[s]?|orders?|checkout[s]?|pay|payments?|wallet|billing|cart|basket|bag|add[-_]to[-_]cart|delete|remove|purchase|buy|buy-now|uploads?|downloads?|track|redirect|out|callbacks?|preview|admin|api|graphql|wp-admin|wp-login|wp-json|cdn|assets|files|static|search|feed|sitemap)(?:[./_-]|$)/i
// Payment links can be disguised as an ordinary product slug. Check whole
// words anywhere in the decoded path, including hyphenated and localized URLs.
const transaction=/(?:^|[./_\s-])(?:payments?|pay(?:[-_\s]?now)?|check[-_\s]?outs?|invoices?|billing|paylinks?)(?:[./_\s-]|$)/i
// This is an HTML sampling tool. Restrict extensions rather than keeping an
// ever-growing list of binary formats. Never follow signed links or actions.
function safePath(raw,robots){
  let path
  try{path=decodeURIComponent(raw).normalize('NFKC')}catch{return false}
  if(/%2f/i.test(raw)||/[\\%?#&;=@:\u0000-\u001f\u007f]/u.test(path)||path.includes('//')||
    /(?:^|\/)\./u.test(path)||/(?:^|\/)[a-z\d_]{40,}(?:\/|$)/i.test(path))return false
  if(robots)return /\/robots\.txt$/i.test(path)&&!operation.test(path)
  if(operation.test(path)||transaction.test(path))return false
  const file=path.split('/').at(-1)
  return !/\.[a-z0-9]{1,10}$/i.test(file)||/\.(?:s?html?|xhtml|php|aspx?)$/i.test(file)
}

export function checkURL(raw,{base,origin,robots=false}={}){
  if(typeof raw!=='string'||raw.length>2000)throw new AuditError('invalid_url')
  const value=raw.trim().split('#',1)[0]
  if(!value||/[\s\\\u0000-\u001f\u007f]/u.test(value)||!base&&!/^https:\/\/[^/]/i.test(value))
    throw new AuditError('invalid_url')
  let url
  try{url=new URL(value,base)}catch{throw new AuditError('invalid_url')}
  if(url.protocol!=='https:'||url.port||origin&&url.origin!==origin||
    url.href.length>2000||url.username||url.password||value.includes('@')||url.href.includes('?')||
    url.hostname.length>253||!domain.test(url.hostname)||local.test(url.hostname)||
    !safePath(url.pathname,robots))throw new AuditError('unsafe_url')
  return url
}
