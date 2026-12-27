// Independent CLI. Never accept credentials, arbitrary API URLs or headers in argv.
import {openSync,fstatSync,readSync,closeSync,constants} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {parseSource,sourceTemplates,queryCSV} from '../public/review/gsc-sources.mjs'
import {fetchSource} from './data-providers.mjs'

const fail=code=>{throw Object.assign(Error(code),{code})}
function readLocal(path){
  let file
  try{
    file=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
    const stat=fstatSync(file)
    if(!stat.isFile()||stat.size<1||stat.size>8_000_000)fail('invalid_input')
    const data=Buffer.alloc(stat.size+1)
    let n=0
    while(n<data.length){
      const bytes=readSync(file,data,n,data.length-n,null)
      if(!bytes)break
      n+=bytes
    }
    if(n!==stat.size)fail('invalid_input')
    return new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,n))
  }catch{fail('invalid_input')}
  finally{if(file!==undefined)closeSync(file)}
}
function options(args){
  if(!Array.isArray(args)||!args.every(a=>typeof a==='string')||
    !Object.hasOwn(sourceTemplates,args[0]))fail('invalid_input')
  const [source,...rest]=args,flags=new Map()
  for(let i=0;i<rest.length;i++){
    const name=rest[i]
    if(flags.has(name))fail('invalid_input')
    if(['--sample','--fetch','--query-csv'].includes(name))flags.set(name,true)
    else if(['--start','--end','--url','--channel','--input'].includes(name)&&rest[i+1]&&!rest[i+1].startsWith('--'))
      flags.set(name,rest[++i])
    else fail('invalid_input')
  }
  if(['--sample','--input','--fetch'].filter(k=>flags.has(k)).length!==1||
    source!=='gsc'&&flags.has('--query-csv')||source!=='ga4'&&flags.has('--channel')||
    !['ga4','gsc'].includes(source)&&flags.has('--url')||
    !flags.has('--fetch')&&['--start','--end','--url','--channel'].some(k=>flags.has(k)))fail('invalid_input')
  return {source,flags}
}
export async function dataCommand(args,deps){
  const {source,flags}=options(args)
  let report
  if(flags.has('--fetch')){
    const input={start:flags.get('--start'),end:flags.get('--end')}
    if(flags.has('--url'))input.url=flags.get('--url')
    if(flags.has('--channel'))input.channel=flags.get('--channel')
    report=await fetchSource(source,input,deps)
  }else if(flags.has('--sample'))report={...parseSource(sourceTemplates[source],source),sample:true}
  else report=parseSource(readLocal(flags.get('--input')),source)
  return flags.has('--query-csv')?queryCSV(report):report
}

const help=`星火工坊 · Local aggregate reports / 本地汇总报表
node connectors/data.mjs <ga4|shopify|bing|gsc> --sample
node connectors/data.mjs <source> --input <CSV-or-JSON>
node connectors/data.mjs <source> --fetch --start YYYY-MM-DD --end YYYY-MM-DD [--url HTTPS]
GA4 and GSC / GA4 与 GSC  --url
GA4 only / 仅 GA4  --channel "Organic Search"
GSC only / 仅 GSC  --query-csv
See docs/数据源.md. Keep reports local. 请将报告保留在本机。`
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2)
  if(!args.length||args.length===1&&args[0]==='--help')console.log(help)
  else try{
    const out=await dataCommand(args)
    console.log(typeof out==='string'?out:JSON.stringify(out,null,2))
  }catch(error){
    const known=['invalid_input','invalid_dates','shopify_dates','not_configured','property_mismatch','network',
      'timeout','rate_limited','unauthorized','forbidden','invalid_response','too_large','aborted']
    console.error(JSON.stringify({status:'failed',reason:known.includes(error?.code)?error.code:'invalid_input'}))
    process.exitCode=1
  }
}
