// Explicit, one-question capture. No scheduler, custom endpoint, redirect,
// free-form network prompt, retry loop or access to the project's data folder.
import {constants} from 'node:fs'
import {open} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {geoResponseLimit,importGeoResponse} from '../public/review/geo-provider.mjs'

const endpoint='https://api.openai.com/v1/responses'
const model='gpt-5-mini'
export const buyerQuestions=Object.freeze({
  'lamp-glare':'How should I position a reading lamp to reduce glare on a page?',
  'lamp-glare-zh':'阅读灯怎么摆放才能减少书页反光？',
  'gift-materials':'How can I verify the materials and care requirements of a handmade gift before buying it?',
  'gift-materials-zh':'购买手工礼物前，如何核实材质和日常养护要求？',
  'gift-size':'What measurements should I check when buying a wearable gift online?',
  'gift-size-zh':'网购需要佩戴的礼物时，应该先确认哪些尺寸？',
  'gift-delivery':'What should I check about delivery dates and returns before ordering a personalized gift?',
  'gift-delivery-zh':'订购定制礼物前，如何确认预计送达日期和退换条件？',
  'backpack-fit':'How do I choose the right backpack size for a daily commute?',
  'backpack-fit-zh':'日常通勤用的背包怎么选合适的大小？'
})
const usage=[
  'node connectors/geo-collect.mjs --list',
  'node connectors/geo-collect.mjs --stdin --question "QUESTION" < response.json',
  'node connectors/geo-collect.mjs --file response.json --prompt lamp-glare',
  'node connectors/geo-collect.mjs --fetch --prompt ID --confirm-send ID',
  'Local by default. Only --fetch with a matching confirmation sends one listed question to OpenAI. Charges may apply.',
  '默认只在本机读取。仅在 --fetch 且同一问题编号已确认时向 OpenAI 发送一条内置问题，可能产生费用。'
]
const invalid='无效参数或报表。请使用 --help 核对。 / Invalid options or response. See --help.'
const failed='未取得完整的网页搜索回答。请检查授权、配额或网络。 / No complete web search response. Check credentials, quota or connection.'
function check(ok){if(!ok)throw Error(invalid)}
function options(args){
  const flags=['list','stdin','fetch','help','json']
  const names=['file','question','region','prompt','confirm-send']
  const {values:v,tokens}=parseArgs({args,strict:true,allowPositionals:false,tokens:true,options:{
    ...Object.fromEntries(flags.map(k=>[k,{type:'boolean'}])),
    ...Object.fromEntries(names.map(k=>[k,{type:'string'}]))
  }})
  check(tokens.every(t=>t.kind==='option')&&new Set(tokens.map(t=>t.name)).size===tokens.length)
  const only=(...allowed)=>Object.keys(v).every(key=>key==='json'||allowed.includes(key))
  if(v.help||v.list){check(only(v.help?'help':'list'));return v}
  if(v.prompt!==undefined)check(Object.hasOwn(buyerQuestions,v.prompt))
  if(v.fetch){
    check(only('fetch','prompt','confirm-send')&&v.prompt&&v['confirm-send']===v.prompt)
    return v
  }
  check(only('stdin','file','question','region','prompt')&&Boolean(v.stdin)!==(v.file!==undefined))
  check(v.question===undefined||v.prompt===undefined)
  return v
}

async function readBytes(stream){
  const parts=[]
  let size=0
  for await(const chunk of stream){
    const part=Buffer.from(chunk)
    size+=part.length
    check(size<=geoResponseLimit)
    parts.push(part)
  }
  return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))
}
async function localFile(path){
  const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const stat=await file.stat()
    check(stat.isFile()&&stat.size>0&&stat.size<=geoResponseLimit)
    return await readBytes(file.createReadStream({autoClose:false}))
  }finally{await file.close()}
}
async function live(id,{request=fetch,env=process.env}){
  const question=buyerQuestions[id],key=env.OPENAI_API_KEY
  check(typeof key==='string'&&/^[\x21-\x7e]{8,512}$/.test(key))
  const result=await request(endpoint,{
    method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(90000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({model,input:question,store:false,tools:[{type:'web_search'}],
      tool_choice:'required',max_tool_calls:1,max_output_tokens:2400})
  })
  check(result.status===200&&!result.redirected&&result.body&&
    /^application\/json(?:\s*;|$)/i.test(result.headers.get('content-type')||'')&&
    Number(result.headers.get('content-length')||0)<=geoResponseLimit)
  const raw=await readBytes(result.body)
  check(!raw.includes(key))
  return importGeoResponse(raw,{question,providerOnly:true})
}
export async function collectGeo(args,dependencies={}){
  let active=false
  try{
    const v=options(args)
    if(v.help)return {usage}
    if(v.list)return {model,questions:buyerQuestions,network:false}
    if(v.fetch){active=true;return await live(v.prompt,dependencies)}
    const raw=v.stdin?await readBytes(dependencies.stdin??process.stdin):await localFile(v.file)
    return importGeoResponse(raw,{question:v.prompt?buyerQuestions[v.prompt]:v.question,region:v.region})
  }catch{throw Error(active?failed:invalid)}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const output=await collectGeo(process.argv.slice(2))
    process.stdout.write((output.usage?output.usage.join('\n'):JSON.stringify(output,null,2))+'\n')
  }catch(error){
    process.stderr.write((error.message===failed?failed:invalid)+'\n')
    process.exitCode=1
  }
}
