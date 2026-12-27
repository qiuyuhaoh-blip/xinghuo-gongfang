// Compile public UI files once per server process. Never add dynamic HTML,
// session keys or boot data to the immutable asset map.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {dictionary} from './public/translations.mjs'

export function buildUI(directory,manifest){
  const read=name=>{
    if(!manifest.has(name))throw Error('Unknown UI asset')
    return readFileSync(join(directory,name))
  }
  const styles=[]
  const index=read('index.html').toString().replace(/<link rel="stylesheet" href="\/([\w./-]+\.css)">/g,(_,name)=>{
    styles.push(read(name))
    return styles.length===1?'<link rel="stylesheet" href="/workbench.css">':''
  })
  // The CLI and the single-file edition import the same source dictionaries.
  // Ship the resolved table as one local resource for synchronous switching.
  const translations='export const dictionary=Object.assign(Object.create(null),JSON.parse('+
    JSON.stringify(JSON.stringify(dictionary))+'))\n'
  const cache=new Map()
  function get(name){
    if(cache.has(name))return cache.get(name)
    if(name==='index.html'||(!manifest.has(name)&&name!=='workbench.css'))return null
    const body=name==='workbench.css'?Buffer.from(styles.join('\n')):
      name==='translations.mjs'?Buffer.from(translations):read(name)
    const type=name.endsWith('.css')?'text/css':name.endsWith('.svg')?'image/svg+xml':'text/javascript'
    const item={body,type,staticAsset:true}
    cache.set(name,item)
    return item
  }
  return {index,get}
}

export function writeRepresentation(req,res,send,item){
  const compress=item.body.length>1024&&String(req.headers['accept-encoding']||'').split(',').some(x=>x.trim()==='gzip')
  res.setHeader('Vary','Accept-Encoding')
  let body=item.body
  if(compress){
    res.setHeader('Content-Encoding','gzip')
    body=item.compressed||gzipSync(body,{level:item.staticAsset?6:3})
    if(item.staticAsset)item.compressed=body
  }
  return send(200,body,item.type+'; charset=utf-8')
}
