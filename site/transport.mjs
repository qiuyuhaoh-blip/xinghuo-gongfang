import {get} from 'node:https'
import {createGunzip,createBrotliDecompress,createInflate} from 'node:zlib'
import {pipeline} from 'node:stream/promises'
import {AuditError} from './url.mjs'
import {agent} from './robots.mjs'

// Keep the original hostname for the Host header, SNI and certificate checks.
// Do not hand the connection back to the default resolver or shared socket pool.
export function connectionOptions({address,signal,robots}){
  const {family,address:ip}=address
  return {
    agent:false,signal,family,autoSelectFamily:false,rejectUnauthorized:true,
    lookup(_host,options,done){
      if(options.all)done(null,[{address:ip,family}])
      else done(null,ip,family)
    },
    headers:{
      'User-Agent':agent+'/1.0',
      Accept:robots?'text/plain':'text/html,application/xhtml+xml',
      'Accept-Encoding':'identity',
      Connection:'close'
    }
  }
}

const decoders=new Map([['gzip',createGunzip],['br',createBrotliDecompress],['deflate',createInflate]])
export async function readBody(response,{maxBytes,signal}){
  if(Number(response.headers['content-length'])>maxBytes)throw new AuditError('too_large')
  const encoding=(response.headers['content-encoding']||'identity').trim().toLowerCase()
  const decoder=decoders.get(encoding)
  if(encoding!=='identity'&&!decoder)throw new AuditError('network')
  // Some hosts compress even after an identity request. Bound the wire bytes
  // and the decoded document independently. Never return a truncated page.
  async function* guard(source){
    let received=0
    for await(const data of source){
      received+=data.length
      if(received>maxBytes)throw new AuditError('too_large')
      yield data
    }
  }
  const chunks=[]
  await pipeline(response,...(decoder?[guard,decoder()]:[]),async source=>{
    for await(const data of guard(source))chunks.push(data)
  },{signal})
  return Buffer.concat(chunks)
}

export function checkType(headers,robots){
  const type=(headers['content-type']||'').split(';',1)[0].trim().toLowerCase()
  const ok=robots?type==='text/plain'||!type:type==='text/html'||type==='application/xhtml+xml'
  if(/^challenge$/i.test(headers['cf-mitigated'])||/^(challenge|captcha)$/i.test(headers['x-amzn-waf-action']))
    throw Object.assign(new AuditError(robots?'robots':'not_html'),{stop:true})
  if(!ok||/\battachment\b/i.test(headers['content-disposition']||''))throw new AuditError(robots?'robots':'not_html')
}

export async function requestPage(url,options){
  const response=await new Promise((resolve,reject)=>{
    get(url,connectionOptions(options),resolve).on('error',reject)
  })
  try{
    const {statusCode:status,headers}=response
    if(status!==200)return {status,headers:{location:headers.location}}
    checkType(headers,options.robots)
    const body=await readBody(response,options)
    return {status,body,headers:{
      'content-type':headers['content-type'],
      'x-robots-tag':response.headersDistinct['x-robots-tag']
    }}
  }finally{response.destroy()}
}
