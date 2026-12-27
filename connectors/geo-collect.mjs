// Explicit, one-question capture. No scheduler, custom endpoint, redirect,
// retry loop or access to the project's data folder.
import {createHash} from 'node:crypto'
import {constants} from 'node:fs'
import {open} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {geoResponseLimit,importGeoResponse} from '../public/review/geo-provider.mjs'
import {uniqueKeys} from '../public/json-keys.mjs'

const endpoint='https://api.openai.com/v1/responses'
const model='gpt-5-mini'
const models=[model,'gpt-5']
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
  'node connectors/geo-collect.mjs --stdin --question "QUESTION" [--date YYYY-MM-DD] < response.json',
  'node connectors/geo-collect.mjs --file response.json --prompt lamp-glare',
  'node connectors/geo-collect.mjs --fetch --prompt ID --confirm-send ID',
  'node connectors/geo-collect.mjs --preview --stdin < generic-question.json',
  'node connectors/geo-collect.mjs --fetch --stdin --confirm-send CONFIRMATION < generic-question.json',
  'Local by default. Confirm the exact generic question before --fetch. One request to OpenAI may incur charges.',
  '默认离线。请先核对通用问题，不得包含品牌或私人信息。确认后 --fetch 向 OpenAI 发送一次请求，可能产生费用。'
]
const invalid='无效参数或报表。请使用 --help 核对。 / Invalid options or response. See --help.'
const failed='未取得完整的网页搜索回答。请检查授权、配额或网络。 / No complete web search response. Check credentials, quota or connection.'
function check(ok){if(!ok)throw Error(invalid)}
function options(args){
  const flags=['list','stdin','fetch','help','json','preview']
  const names=['file','question','region','date','prompt','confirm-send']
  const {values:v,tokens}=parseArgs({args,strict:true,allowPositionals:false,tokens:true,options:{
    ...Object.fromEntries(flags.map(k=>[k,{type:'boolean'}])),
    ...Object.fromEntries(names.map(k=>[k,{type:'string'}]))
  }})
  check(tokens.every(t=>t.kind==='option')&&new Set(tokens.map(t=>t.name)).size===tokens.length)
  const only=(...allowed)=>Object.keys(v).every(key=>key==='json'||allowed.includes(key))
  if(v.help||v.list){check(only(v.help?'help':'list'));return v}
  if(v.prompt!==undefined)check(Object.hasOwn(buyerQuestions,v.prompt))
  if(v.preview){check(only('preview','stdin')&&v.stdin);return v}
  if(v.fetch){
    if(v.stdin)check(only('fetch','stdin','confirm-send')&&/^send-[a-f0-9]{32}$/u.test(v['confirm-send']))
    else check(only('fetch','prompt','confirm-send')&&v.prompt&&v['confirm-send']===v.prompt)
    return v
  }
  check(only('stdin','file','question','region','date','prompt')&&Boolean(v.stdin)!==(v.file!==undefined))
  if(v.date!==undefined)check(/^\d{4}-\d\d-\d\d$/u.test(v.date))
  check(v.question===undefined||v.prompt===undefined)
  return v
}

async function readBytes(stream,limit=geoResponseLimit){
  const parts=[]
  let size=0
  for await(const chunk of stream){
    const part=Buffer.from(chunk)
    size+=part.length
    check(size<=limit)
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
function requestBody(question,selected){
  return {model:selected,input:question,store:false,tools:[{type:'web_search'}],
    tool_choice:'required',max_tool_calls:1,max_output_tokens:2400}
}
function customPreview(raw){
  const obj=JSON.parse(raw)
  uniqueKeys(raw)
  check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>k==='question'||k==='model'))
  const {question,model:selected=model}=obj
  check(typeof question==='string'&&question.length>=5&&question.length<=300&&question===question.trim())
  check(models.includes(selected))
  // A conservative filter catches common identifiers. It cannot recognize
  // arbitrary brand names. The caller must inspect the exact outgoing body.
  const clean=question.normalize('NFKC')
  check(/^[\p{L}\p{M}][\p{L}\p{M} ,、'’¿¡-]+[?]$/u.test(clean))
  check(!/(?:https?|www|品牌|店铺|商店名|网址|域名|密码|口令|住址|邮箱|手机号|收件|姓名|订单号|账号|凭据|密钥|令牌|客户名|个人信息|\b(?:api|token|secret|password|bearer|brand|storefront|credential|email|address|customer|client|account|private|phone|order id)\b)/iu.test(clean))
  check(!/\p{Lu}[\p{Ll}\p{Lu}]/u.test(clean.slice(1)))
  const preview={endpoint,body:requestBody(question,selected)}
  const confirmation='send-'+createHash('sha256').update(JSON.stringify(preview)).digest('hex').slice(0,32)
  return {network:false,preview,confirmation,
    warning:'Review the exact request. Remove names, brands, URLs and private information. Sending may incur charges. 请核对内容，移除姓名、品牌、网址及私人信息。发送可能产生费用。'}
}
async function live(body,{request=fetch,env=process.env}){
  const question=body.input,key=env.OPENAI_API_KEY
  check(typeof key==='string'&&/^[\x21-\x7e]{8,512}$/.test(key))
  const result=await request(endpoint,{
    method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(90000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(body)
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
    if(v.list)return {model,models:[...models],questions:buyerQuestions,network:false}
    if(v.preview||v.fetch&&v.stdin){
      const result=customPreview(await readBytes(dependencies.stdin??process.stdin,4096))
      if(v.preview)return result
      check(v['confirm-send']===result.confirmation)
      active=true
      return await live(result.preview.body,dependencies)
    }
    if(v.fetch){active=true;return await live(requestBody(buyerQuestions[v.prompt],model),dependencies)}
    const raw=v.stdin?await readBytes(dependencies.stdin??process.stdin):await localFile(v.file)
    return importGeoResponse(raw,{question:v.prompt?buyerQuestions[v.prompt]:v.question,region:v.region,date:v.date})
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
