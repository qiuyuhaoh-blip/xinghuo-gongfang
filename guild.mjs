#!/usr/bin/env node
// Only explicit connectors use the network. Review calculations are offline.
import {sampleCommand} from './connectors/sample-command.mjs'
import {inspectCommand} from './connectors/inspect-command.mjs'
import {reviewCommand,syncCommand} from './connectors/commands.mjs'
import {readTracking,demoTracking} from './public/review/tracking.mjs'
import {inflateRawSync} from 'node:zlib'
import {shopSummary} from './public/review/shop-analytics.mjs'
import {inspectSearchZip} from './public/desk/zip-intake.mjs'
import {archiveLimit,openGSCArchive} from './public/review/gsc-import.mjs'
import {runReview,reviewText} from './public/review/index.mjs'
import {auditCommand,importCommand,auditText} from './commands.mjs'
import {workflows, runWorkflow, handoff} from './public/workflow.mjs'
import {compareInputs,samplePair} from './public/comparison.mjs'
import {runBatch,batchText,batchByteLimit,BatchError} from './public/batch.mjs'
import {comparisonText} from './public/comparison-view.mjs'
import {parseWorkflowInput,uniqueKeys} from './public/workflow-input.mjs'
import {languages,locale,setLocale,t} from './public/i18n.mjs'
import {localizedSample,localReport,workflowError,workflowDirectory} from './public/workflow-report.mjs'
import {request} from 'node:http'
import {randomUUID} from 'node:crypto'
import {parseArgs,stripVTControlCharacters} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {existsSync,realpathSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const usage=`星火工坊 · 离线搜索流程（不需要启动服务，不使用模型）
  node connectors/data.mjs <ga4|shopify|bing|gsc> --sample
  node connectors/geo-collect.mjs --list
  node guild.mjs shop --stdin --json < daily.csv
  node guild.mjs gsc --stdin --json --intake < report.zip
  node guild.mjs gsc --stdin --json [--recent | --changed-at YYYY-MM-DD] [--url URL] < report.zip
  node guild.mjs track --stdin|--sample --json
  node guild.mjs review --sample|--stdin|--dir FOLDER [--lang en] [--json]
  node guild.mjs sample-geo --local --confirm --stdin --json [--lang en]
  node guild.mjs inspect --url URL --status indexed|excluded --stdin [--lang en] [--json]
  node guild.mjs inspect --url URL --fetch [--lang en] [--json]
  node guild.mjs sync --url URL --changed-at YYYY-MM-DD --fetch [--days 28] [--market USA] [--device MOBILE] [--json]
  node guild.mjs import queries --stdin --json < queries.csv
  node guild.mjs import search --url URL --scope SCOPE --page-filtered --stdin --json < queries.csv
  node guild.mjs audit --url URL --fetch [--limit 1..6] [--lang en] [--json]   (联网读取公开网页)
  node guild.mjs flows [--json] [--lang en]
  node guild.mjs flow search|seo|geo|queries --sample
  node guild.mjs flow search --sample --lang en
  node guild.mjs compare search --sample
  node guild.mjs compare 工作流ID --stdin --json < pair.json
  pair.json 格式为 {"before":{...},"after":{...}}，各为一份输入。
  node guild.mjs batch --sample --lang en
  node guild.mjs batch --stdin --json < batch.json
  batch.json 为 1–25 个 {id,workflow,input} 的数组，最多 16 MB。id 请用唯一代号，示例和实际任务分开运行。
  flow、compare 和 batch 可用 --lang zh-CN|zh-TW|en|ja|ko|es|fr|de|pt-BR
  node guild.mjs flow 工作流ID --template
  node guild.mjs flow 工作流ID --stdin --json < input.json
  node guild.mjs flow seo --raw --url 'https://example.org/' < page.html
  node guild.mjs flow geo --raw --url 'https://example.org/' --question '原问题' < page.md
  node guild.mjs flow queries --raw < queries.csv
  --raw 可加 --keyword、--brand、--scope 等本流程允许的文本字段。退出码 3 表示需补料。

本机牌桌（需运行 node server.mjs）
  node guild.mjs status
  node guild.mjs list [关键词]
  node guild.mjs list articles [--query 关键词] [--limit 25]
  node guild.mjs demo
  node guild.mjs play --flow search --stdin --confirm --json < input.json
  node guild.mjs play --goal '目标' [--deck 技能ID,技能ID] [--nonce 幂等标识]
                     [--stdin | --article 文章KEY | --use-gsc] [--sample] --confirm
                     [--brand 品牌] [--market 市场及语言]
  node guild.mjs get 任务ID
  node guild.mjs watch 任务ID [--timeout 秒数]
  node guild.mjs stop 任务ID

所有命令支持 --json。demo 仅触发虚构示范。play 会把目标和指定材料交给本机登录的 Codex，消耗账号用量。
仅 play 的 --sample 会把示例材料交给模型。watch 退出不会停止任务。`
const isId=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
const flags={
 audit:['url','fetch','limit','lang'],
 'sample-geo':['local','confirm','stdin','lang'],
 inspect:['url','fetch','status','stdin','lang'],
 shop:['stdin'],
 gsc:['stdin','intake','recent','changed-at','url','lang'],
 track:['sample','stdin'],
 review:['sample','stdin','dir','lang'],sync:['url','changed-at','fetch','days','market','device','lang'],
 import:['stdin','lang','url','scope','start','end','market','channel','device','target','landing-type','page-filtered'],
 flows:['lang'],batch:['sample','stdin','lang'],compare:['sample','stdin','lang'],flow:['lang','template','sample','stdin','raw','url','question','keyword','brand','scope'],
 status:[],list:['query','limit'],demo:[],
 play:['flow','goal','deck','stdin','article','use-gsc','nonce','confirm','sample','brand','market'],
 watch:['timeout'],get:[],stop:[],help:[]
}
const booleans=new Set(['intake','recent','local','fetch','page-filtered','json','template','raw','stdin','use-gsc','confirm','sample','help'])
const options=Object.fromEntries([...new Set([...Object.values(flags).flat(),'json','help'])].map(k=>[k,{type:booleans.has(k)?'boolean':'string'}]))
class ClientError extends Error {}
class UnconfirmedPlay extends ClientError {}
function ensure(condition,message){if(!condition)throw new ClientError(message)}
function number(v,min,max){
 ensure(/^\d+$/.test(v)&&Number(v)>=min&&Number(v)<=max,'请输入 '+min+' 到 '+max+' 的整数。')
 return Number(v)
}
function parse(argv){
 let args
 try{args=parseArgs({args:argv,options,allowPositionals:true,strict:true,tokens:true})}
 catch{throw new ClientError('无法识别参数，请运行 node guild.mjs help。')}
 const {values:v,positionals:[cmd,...rest],tokens}=args
 if(v.help||!argv.length)return {cmd:'help',v,rest:[]}
 ensure(Object.hasOwn(flags,cmd),'命令不存在，请运行 node guild.mjs help。')
 const names=tokens.filter(t=>t.kind==='option').map(t=>t.name)
 ensure(names.length===new Set(names).size,'同一选项请只提供一次。')
 ensure(names.every(k=>k==='json'||flags[cmd].includes(k)),'当前命令不支持这些参数。')
 if(['get','watch','stop'].includes(cmd)){
  ensure(rest.length===1&&isId(rest[0]),'请使用 play 或 status 返回的任务 ID。')
  if(cmd==='watch')v.timeout=number(v.timeout??'1800',1,86400)
 }else if(cmd==='shop'){
  ensure(!rest.length&&v.json&&v.stdin,'shop 需 --stdin --json。')
 }else if(cmd==='gsc'){
  ensure(!v.intake||!v.recent&&v['changed-at']===undefined,'--intake 只生成流程输入，不进行分期。')
  ensure(!rest.length&&v.json&&v.stdin&&!(v.recent&&v['changed-at']!==undefined)&&
    (v.lang===undefined||Object.hasOwn(languages,v.lang)),'gsc 需 --stdin --json。分隔日与 --recent 只能选择一个。')
 }else if(cmd==='track'){
  ensure(!rest.length&&v.json&&!!v.sample!==!!v.stdin,'track 需 --sample 或 --stdin，并搭配 --json。')
 }else if(cmd==='sample-geo'){
  ensure(!rest.length&&v.local&&v.confirm&&v.stdin&&v.json&&(v.lang===undefined||Object.hasOwn(languages,v.lang)),
   'sample-geo 需 --local --confirm --stdin --json。')
 }else if(cmd==='inspect'){
  ensure(!rest.length&&v.url&&(v.lang===undefined||Object.hasOwn(languages,v.lang))&&
    (v.fetch&&!v.stdin&&v.status===undefined||!v.fetch&&v.stdin&&['indexed','excluded'].includes(v.status)),
    'inspect 需 --url，搭配 --fetch 或 --stdin --status indexed|excluded。')
 }else if(cmd==='sync'||cmd==='review'){
  ensure(!rest.length&&(v.lang===undefined||Object.hasOwn(languages,v.lang)),'请核对流程参数。')
  if(cmd==='review')ensure([v.sample,v.stdin,v.dir].filter(Boolean).length===1&&v.dir!=='','请选择 --sample、--stdin 或 --dir。')
  else{
   ensure(v.url&&v['changed-at']&&v.fetch,'sync 需 --url、--changed-at 和 --fetch。')
   v.days=number(v.days??'28',1,90)
  }
 }else if(cmd==='audit'||cmd==='import'){
  ensure(v.lang===undefined||Object.hasOwn(languages,v.lang),'请用 --lang 选择支持的语言。')
  if(cmd==='audit'){
   ensure(!rest.length&&v.url&&v.fetch,'audit 请用 --url 和 --fetch 明确允许联网读取公开网页。')
   v.limit=number(v.limit??'4',1,6)
  }else ensure(rest.length===1&&Object.hasOwn(workflows,rest[0])&&v.stdin,'import 请指定流程并使用 --stdin 读取表格。')
 }else if(cmd==='flows'){
  ensure(!rest.length,'出现多余参数，请用引号包住目标。')
  ensure(v.lang===undefined||Object.hasOwn(languages,v.lang),'请用 --lang 选择支持的语言。')
 }else if(cmd==='batch'){
  ensure(!rest.length&&!!v.sample!==!!v.stdin,'batch 请选 --sample 演示或 --stdin 读取任务数组。')
  ensure(v.lang===undefined||Object.hasOwn(languages,v.lang),'请用 --lang 选择支持的语言。')
 }else if(cmd==='flow'||cmd==='compare'){
  const id=rest[0]
  ensure(v.lang===undefined||Object.hasOwn(languages,v.lang),'请用 --lang 选择支持的语言。')
  ensure(rest.length===1&&Object.hasOwn(workflows,id),'请运行 flows 查看可用流程。')
  if(cmd==='compare'){
   ensure(!!v.sample!==!!v.stdin,'请选 --sample 演示或 --stdin 读取对比输入。')
   return {cmd,v,rest}
  }
  ensure([v.sample,v.template,v.stdin,v.raw].filter(Boolean).length===1,'请选 --sample 演示、--template 取模板、--stdin 读 JSON 或 --raw 读原文。')
  for(const k of names.filter(k=>k!=='lang'&&!booleans.has(k)))ensure(v.raw&&Object.hasOwn(workflows[id].inputs,k),'仅 --raw 可添加本流程允许的文本字段。')
 }else if(cmd==='list'){
  ensure(rest.length<=1&&(!rest.length||rest[0]==='articles'||v.query===undefined),'只需指定一个关键词。')
  v.limit=number(v.limit??(rest[0]==='articles'?'25':'500'),1,1000)
 }else ensure(!rest.length,'出现多余参数，请用引号包住目标。')
 if(cmd==='play'){
  ensure(v.confirm===true,'play 会消耗 Codex 用量。仅在获得授权后加 --confirm。免费示范请用 demo。')
  if(v.flow!==undefined){
   ensure(Object.hasOwn(workflows,v.flow)&&v.stdin&&!names.some(k=>['sample','deck','goal','brand','market','article','use-gsc'].includes(k)),
     'play --flow 仅接受流程 ID、--stdin、--confirm 以及可选的 --nonce 和 --json。')
  }
  v.goal=v.goal?.trim()
  if(!v.flow)ensure(v.goal&&v.goal.length<=4000,'请用 --goal 提供 1 到 4,000 字符的任务目标。')
  ensure([v.stdin,v['use-gsc'],v.article!==undefined].filter(Boolean).length<=1,'--stdin、--article 和 --use-gsc 每次只能选择一种。')
  for(const k of ['brand','market'])if(v[k]!==undefined)ensure(v[k].trim()&&v[k].length<=120,'品牌和市场信息需为 1 至 120 个字符。')
  if(v.article!==undefined)ensure(v.article.trim()&&v.article.length<=500,'请使用 list articles 列出的文章 KEY。')
  if(v.nonce!==undefined)ensure(/^[\w-]{12,80}$/.test(v.nonce),'--nonce 需为 12 至 80 个字母、数字、下划线或短横线。')
  v.deck=v.deck===undefined?[]:v.deck.trim().split(/[\s,，]+/)
  ensure(v.deck.length<=6&&new Set(v.deck).size===v.deck.length&&v.deck.every(id=>/^(seo|blog|ads)(-[a-z]+)*$/.test(id)),'--deck 需为 1 至 6 张不同技能的 ID，以逗号分隔。')
 }
 return {cmd,v,rest}
}

function clean(value,session='',material=''){
 if(typeof value!=='string')return ''
 let s=value
 if(material)s=s.replaceAll(material,'[已隐藏原材料]')
 if(session)s=s.replaceAll(session,'[已隐藏会话]')
 return stripVTControlCharacters(s).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g,'')
  .replace(/\b(?:sk-[\w-]{12,}|gh[pousr]_[\w-]{15,}|github_pat_[\w-]{12,}|[a-f0-9]{48})\b/gi,'[已隐藏密钥]')
  .replace(/((?:authorization|x-guild|api[_-]?key|access[_-]?token|password|secret)["']?\s*[:=]\s*["']?(?:bearer\s+)?|bearer\s+)[^\s"'&,}]+/gi,'$1[已隐藏密钥]')
}
function local(port){
 ensure(Number.isInteger(port)&&port>0&&port<65536,'本机端口无效。')
 const origin='http://127.0.0.1:'+port
 let session=''
 // node:http uses a literal IPv4 address and never follows redirects. Avoid
 // global fetch / proxy settings and never accept a host or URL from argv.
 async function get(path,data){
  const body=data===undefined?null:JSON.stringify(data)
  const headers=session?{'x-guild':session}:{}
  if(body)Object.assign(headers,{origin,'content-type':'application/json','content-length':Buffer.byteLength(body)})
  let response
  try{
   response=await new Promise((resolve,reject)=>{
    const req=request({hostname:'127.0.0.1',port,agent:false,path,headers,method:body?'POST':'GET',signal:AbortSignal.timeout(10000)},res=>{
     const parts=[];let size=0
     res.on('error',reject)
     res.on('data',chunk=>{
      size+=chunk.length
      if(size>24*1024*1024){reject(new ClientError('本机响应过大，请在工作台查看。'));res.destroy()}
      else parts.push(chunk)
     })
     res.on('end',()=>resolve({code:res.statusCode,raw:Buffer.concat(parts).toString('utf8'),type:res.headers['content-type']||''}))
    })
    req.on('error',reject);req.end(body)
   })
  }catch(e){
   if(body&&path==='/api/jobs')throw new UnconfirmedPlay('未收到本机提交确认。请先查看 status。')
   if(e instanceof ClientError)throw e
   throw new ClientError(body?'未收到本机确认。请先查看 status。':'连接本机牌桌失败，请先启动星火工坊。')
  }
  const {code,raw,type}=response
  ensure(code<300||code>=400,'本机服务尝试重定向，已拒绝。')
  ensure(code!==403,'会话失效，请重新执行命令。')
  if(code===400){
   if(path.startsWith('/api/job?'))throw new ClientError('未找到对应任务，请核对任务 ID。')
   if(path==='/api/change')throw new ClientError('任务已停止、状态已变化或 ID 无效，请用 get 查看。')
   if(path==='/api/jobs'){
    let msg
    try{msg=JSON.parse(raw).error}catch{}
    if(typeof msg==='string'&&msg.startsWith('已有三个运行中的任务'))throw new ClientError('正在运行的任务已达上限，请稍后再试。')
   }
  }
  ensure(code===200,'本机请求未完成（HTTP '+code+'）。请核对任务 ID、技能、材料和并发状态。')
  if(path==='/'){ensure(type.startsWith('text/html'),'工作台页面不匹配。');return raw}
  ensure(type.startsWith('application/json'),'服务未返回预期的 JSON。')
  try{return JSON.parse(raw)}catch{throw new ClientError('无法解析本机响应。')}
 }
 return {
  async connect(){
   const health=await get('/health')
   ensure(health?.name==='xinghuo-gongfang'&&health.version===4,'请检查端口及星火工坊服务版本。')
   const html=await get('/')
   const key=html.match(/<meta\s+name="guild"\s+content="([a-f0-9]{48})"/i)?.[1]
   ensure(key&&html.includes('星火工坊'),'无法识别工作台或会话。')
   session=key
  },
  api:(path,data)=>get('/api/'+path,data),
  clean:(value,material)=>clean(value,session,material)
 }
}

async function readMaterial(stream,limit=340000){
 ensure(!stream.isTTY,'--stdin 需要 UTF-8 管道输入或文件重定向。')
 const chunks=[];let bytes=0
 for await(const data of stream){
  const chunk=Buffer.isBuffer(data)?data:Buffer.from(data)
  bytes+=chunk.length
  ensure(bytes<=limit,limit===340000?'材料过长，请先精简到 85,000 字符。':'材料最大为 '+limit/1000000+' MB。')
  chunks.push(chunk)
 }
 try{return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)).trim()}
 catch{throw new ClientError('请使用有效的 UTF-8 文本。')}
}
function gsc(lib){
 const rows=lib?.queries
 ensure(Array.isArray(rows)&&rows.length,'没有可用的本机 GSC 查询。')
 const quote=x=>x==null?'':'"'+String(x).replaceAll('"','""')+'"'
 return {context:'本机 GSC 可见查询 · '+lib.period,material:['Top queries,Clicks,Impressions,CTR,Position',
 ...rows.map(r=>[r.query,r.clicks,r.impressions,r.ctr==null?'':(100*r.ctr).toFixed(3)+'%',r.position].map(quote).join(','))].join('\n')}
}

function inventory(boot,client,cmd,rest,v){
 const {catalog,caps,library,jobs}=boot
 ensure(Array.isArray(catalog)&&Array.isArray(jobs)&&library&&caps,'本机资料索引不可用。')
 if(cmd==='status'){
  const count=status=>jobs.filter(j=>!j.archived&&j.status===status).length
  return {service:'xinghuo-gongfang',version:4,
   tools:Object.fromEntries(['codex','seo','blog','ads'].map(k=>[k,caps[k]===true])),
   skills:{total:catalog.length,available:catalog.filter(s=>s.available).length,extensions:catalog.filter(s=>s.provider).length,reportCards:catalog.filter(s=>s.sourceType==='report').length},
   library:Object.fromEntries(['articles','queries','targets','daily'].map(k=>[k,library[k]?.length??null])),
   jobs:{total:jobs.length,archived:jobs.filter(j=>j.archived).length,...Object.fromEntries(['running','waiting','review','done','failed','cancelled','draft'].map(s=>[s,count(s)]))},
   active:jobs.filter(j=>!j.archived&&['running','waiting'].includes(j.status)).map(j=>({id:j.id,status:j.status,step:j.step,phase:j.phase,skillId:j.skillId}))}
 }
 const articles=rest[0]==='articles',q=(v.query??(articles?'':rest[0])??'').trim().toLowerCase()
 const all=articles?library.articles.map(a=>({key:a.key,title:a.title})):catalog.map(s=>({id:s.id,title:s.title,group:s.group,available:s.available===true,mode:s.sourceType,inputs:s.input,output:s.output,guide:s.guide,...(s.provider?{provider:s.providerName,method:s.method,requirement:s.needs}:{})}))
 const hits=all.filter(item=>Object.values(item).join(' ').toLowerCase().includes(q))
 return {type:articles?'articles':'skills',total:hits.length,items:hits.slice(0,v.limit).map(item=>Object.fromEntries(Object.entries(item).map(([k,x])=>[k,typeof x==='string'?client.clean(x):x])))}
}

async function submit(client,v,stdin){
 const boot=await client.api('boot')
 ensure(boot.caps?.codex===true,'未找到本机 Codex，未提交任务。')
 ensure(v.deck.every(id=>boot.catalog.some(s=>s.id===id&&s.available)),'指定的技能不可用，请先用 list 核对。')
 let attachment={}
 if(v.handoff)attachment=v.handoff
 else if(v.stdin)attachment={material:await readMaterial(stdin),context:'本机智能体 · 标准输入'}
 if(v['use-gsc'])attachment=gsc(boot.library)
 if(v.article!==undefined){
  ensure(boot.library.articles.some(a=>a.key===v.article),'本机资料库找不到这篇文章。')
  const art=await client.api('article?id='+encodeURIComponent(v.article))
  attachment={material:art.material,context:art.context,url:art.url}
 }
 if(v.stdin||v['use-gsc']||v.article!==undefined){
  ensure(attachment.material?.trim()&&!attachment.material.includes('\0'),'材料为空或含有二进制数据。')
  ensure(attachment.material.length<=85000,'材料超过 85,000 字符，请先精简。')
 }
 const fields={...attachment,origin:'agent',goal:v.goal,title:v.goal.replace(/\s+/g,' ').slice(0,80),deck:v.deck,sample:!!v.sample,
   brand:v.brand||'未指定',market:v.market||'未指定'}
 const nonce=v.nonce||randomUUID()
 let job
 try{
  job=await client.api('jobs',{kind:'auto',confirm:true,nonce,skillId:v.deck[0]||'seo',fields})
 }catch(e){
  if(e instanceof UnconfirmedPlay){
   if(v.nonce)e.message+=' 重试相同任务时请沿用原 --nonce。'
   else{
    e.nonce=nonce
    e.message+=' 用相同输入重试时，请带上 --nonce '+nonce+' 以免重复提交。'
   }
  }
  throw e
 }
 ensure(job.kind==='auto'&&job.fields?.goal===v.goal&&JSON.stringify(job.fields.deck)===JSON.stringify(v.deck)&&
   (job.fields.material||'')===(fields.material||'').trim()&&(job.fields.url||'')===(fields.url||'')&&(job.fields.keyword||'')===(fields.keyword||'')&&job.fields.sample===fields.sample&&job.fields.brand===fields.brand.trim()&&job.fields.market===fields.market.trim(),
   '请求标识已用于不同输入或服务返回不一致。请先核对任务，勿重复提交。')
 return job
}

function summary(job,client,includeReport){
 ensure(isId(job?.id)&&job.status,'未取得任务状态。')
 const r=job.result||{},safe=s=>client.clean(s,job.fields?.material)
 const result={
  limitReached:r.limitReached===true,phase:r.phase??null,mode:r.mode??null,step:r.step??null,needsInput:r.needsInput===true||(job.status==='waiting'&&r.limitReached!==true),
  plan:(r.plan||[]).map(({skillId,status})=>({skillId,status})),
  decisions:(r.decisions||[]).map(({after,action,nextSkillId,reason})=>({after,action,nextSkillId,reason:safe(reason)}))
 }
 if(r.notice)result.notice=safe(r.notice)
 if(includeReport&&r.markdown){
  const report=job.kind==='brief'?r.markdown.split('\n## 本次输入材料')[0]:r.markdown
  result.markdown=safe(report)
 }
 return {id:job.id,status:job.status,kind:job.kind,skillId:job.skillId,sample:!!job.fields?.sample,
  origin:job.fields?.origin==='agent'?'agent':'table',archived:!!job.archived,result,...(job.error?{error:safe(job.error)}:{})}
}

function jobLine(j){
 const r=j.result
 const step=Number.isInteger(r.step)&&r.step>=0?'第 '+(r.step+1)+' 张 / '+r.plan.length+' · '+j.skillId:''
 return [j.id,j.status,r.phase,step,r.limitReached?'已达本局出牌上限':r.needsInput?'等待补充材料':'',j.sample?'示例材料':''].filter(Boolean).join('  ')
}
function format(result){
 if(result.help)return result.help
 if(result.kind==='inspection')return stripVTControlCharacters([result.url,result.headline,...result.details,result.next].join('\n'))
 if(result.kind==='review')return stripVTControlCharacters(reviewText(result))
 if(result.kind==='audit')return stripVTControlCharacters(auditText(result))
 if(result.patch)return JSON.stringify(result.patch,null,2)
 if(result.workflows)return Object.entries(result.workflows).map(([id,d])=>id+' · '+d.name+'　'+t('必填')+' '+d.required.join(', ')+'\n  '+d.steps.map(s=>s.title).join(' → ')).join('\n')
 if(result.template)return JSON.stringify(result.template,null,2)
 if(result.kind==='batch')return stripVTControlCharacters(batchText(result))
 if(result.kind==='comparison')return stripVTControlCharacters(comparisonText(result))
 if(result.workflow)return stripVTControlCharacters(result.markdown)
 if(result.demo)return '已发出牌桌示范指令，序号 '+result.serial+'。仅使用虚构数据，不调用模型。'
 if(result.skills)return ['星火工坊 v7 · 本机技能 '+result.skills.available+' / '+result.skills.total,
   '本机工具文件  '+Object.entries(result.tools).map(([k,x])=>k+' '+(x?'已找到':'缺失')).join(' · '),
   '资料  '+Object.entries(result.library).map(([k,x])=>k+' '+(x??'未知')).join(' · '),
   '任务  '+Object.entries(result.jobs).map(([k,x])=>k+' '+x).join(' · '),
   ...result.active.map(j=>j.id+'  '+j.status+'  '+(j.phase||'')+'  '+j.skillId)].join('\n')
 if(result.items)return ['匹配 '+result.total+' 项，显示 '+result.items.length+' 项。',...result.items.map(s=>
  [s.id||s.key,s.title,s.provider,s.mode==='report'?'需导出报表':s.mode==='builtin'?'内置方法':'本机手册',s.available===false?'未安装':'',s.output].filter(Boolean).join('  '))].join('\n')
 if(result.id){
  const r=result.result
  return [jobLine(result),r.plan.map(x=>x.skillId+' ('+x.status+')').join(' → '),
   ...r.decisions.map(d=>[d.action,d.nextSkillId,d.reason].filter(Boolean).join(' · ')),
   r.notice,result.error,result.timedOut?'等待已超时，后台任务未被停止。':'',
   result.status==='running'?'可继续运行 node guild.mjs watch '+result.id:'',
   r.markdown].filter(Boolean).join('\n')
 }
 return result.error
}

// Never hold a global locale across an await. Separate callers can share the module.
function inLanguage(lang,fn){
 const previous=locale()
 setLocale(lang??'zh-CN')
 try{return fn()}finally{setLocale(previous)}
}
async function compare(id,v,stdin){
 const source=v.stdin?await readMaterial(stdin,16000000):null
 return inLanguage(v.lang,()=>{
  try{
   let pair
   if(v.sample)pair=samplePair(id,localizedSample(id))
   else{
    try{pair=JSON.parse(source)}catch{throw new ClientError('请提供 before 和 after 两份输入 JSON。')}
    ensure(pair&&typeof pair==='object'&&Object.keys(pair).length===2&&Object.hasOwn(pair,'before')&&Object.hasOwn(pair,'after'),'请提供 before 和 after 两份输入 JSON。')
    uniqueKeys(source)
    for(const side of ['before','after'])parseWorkflowInput(id,JSON.stringify(pair[side]))
   }
   return compareInputs(id,pair.before,pair.after)
  }catch(error){throw new ClientError(clean(workflowError(error.message)))}
 })
}
async function execute(parsed,{port,stdin,progress}){
 const {cmd,v,rest}=parsed
 if(cmd==='help')return {help:usage}
 if(cmd==='shop'){
  try{return {kind:'shop',...shopSummary(await readMaterial(stdin,1000000))}}
  catch{throw new ClientError('请核对结账漏斗或渠道销售日表。')}
 }
 if(cmd==='gsc'){
  try{
   const parts=[]
   let size=0
   for await(const part of stdin){
    const chunk=Buffer.from(part)
    size+=chunk.length
    ensure(size<=archiveLimit,'ZIP')
    parts.push(chunk)
   }
   const options={inflateRaw:(packed,n)=>inflateRawSync(packed,{maxOutputLength:Math.max(1,n)})}
   if(v.intake){
    const zip=await inspectSearchZip(Buffer.concat(parts),options)
    if(v.url!==undefined)ensure(v.url===zip.summary.url,'URL')
    const {summary,queryCount,usableQueries,omitted,warnings}=zip
    const proposal=zip.canImport?zip.propose():null
    return {kind:'gsc-intake',summary,queryCount,usableQueries,omitted,warnings,proposal,
      status:proposal?'ready':'waiting'}
   }
   const {summary,compare}=await openGSCArchive(Buffer.concat(parts),options)
   const result={kind:'gsc',summary}
   if(v.url!==undefined)ensure(new URL(v.url).href===summary.url&&v.url.trim()===v.url,'URL')
   if(v.recent||v['changed-at']!==undefined){
    result.input=compare({url:v.url,recent:v.recent,changedAt:v['changed-at']})
    result.cutoffSource=result.input.cutoffSource
    result.report=inLanguage(v.lang,()=>runReview(result.input))
   }
   return result
  }catch(error){
   if(error.code==='missing_dates'&&error.missingDates?.length)throw new ClientError(inLanguage(v.lang,()=>t('缺少 {0} 的每日汇总，请核对原报表。',error.missingDates.join(', '))))
   throw new ClientError(inLanguage(v.lang,()=>t('导出文件不完整，或不适用于本次对比。请核对网址和日期。')))}
 }
 if(cmd==='track'){
  const source=v.sample?demoTracking():await readMaterial(stdin,2**21)
  try{return {kind:'track',timeline:readTracking(source)}}
  catch{throw new ClientError('请核对跟踪文件、完整周、来源凭据编号及会话口径。')}
 }
 if(cmd==='review'){
  const text=v.stdin?await readMaterial(stdin,8000000):null
  return inLanguage(v.lang,()=>reviewCommand(v,text))
 }
 if(cmd==='sample-geo')return sampleCommand(await readMaterial(stdin,64000),fn=>inLanguage(v.lang,fn))
 if(cmd==='inspect')return inspectCommand(v,v.stdin?await readMaterial(stdin,4000000):null,fn=>inLanguage(v.lang,fn))
 if(cmd==='sync')return syncCommand(v,fn=>inLanguage(v.lang,fn))
 if(cmd==='audit')return auditCommand(v,fn=>inLanguage(v.lang,fn))
 if(cmd==='import'){
  const text=await readMaterial(stdin,4000000)
  return inLanguage(v.lang,()=>importCommand(rest[0],v,text))
 }
 if(cmd==='flows')return inLanguage(v.lang,workflowDirectory)
 if(cmd==='batch'){
  const source=v.stdin?await readMaterial(stdin,batchByteLimit):null
  try{return inLanguage(v.lang,()=>runBatch(source))}
  catch(error){throw new ClientError(error instanceof BatchError?error.message:'无法生成本批任务清单。')}
 }
 if(cmd==='compare')return compare(rest[0],v,stdin)
 if(cmd==='flow'||(cmd==='play'&&v.flow)){
  const id=v.flow||rest[0]
  if(v.template)return {template:inLanguage(v.lang,()=>localizedSample(id))}
  let input,originalJSON
  if(v.sample)input=inLanguage(v.lang,()=>localizedSample(id))
  else {
   const source=await readMaterial(stdin,8000000)
   if(v.raw){
    input=Object.fromEntries(Object.entries(v).filter(([k])=>k!=='lang'&&!booleans.has(k)))
    input[id==='queries'?'gsc':'page']=source
   }else {
    originalJSON=source
    try{input=JSON.parse(source)}catch{throw new ClientError('请输入单个 JSON 对象。HTML、Markdown 或查询表请改用 --raw。')}
   }
  }
  try{
   if(v.stdin)uniqueKeys(originalJSON)
   const result=runWorkflow(id,input)
   if(cmd==='flow'||result.status==='waiting')return inLanguage(v.lang,()=>localReport(result,input))
   const {deck,goal,sample,...attachment}=handoff(result)
   Object.assign(v,{deck,goal,sample,handoff:attachment})
  }catch(error){throw new ClientError(clean(inLanguage(v.lang,()=>workflowError(error.message))))}
 }
 const client=local(port)
 await client.connect()
 if(cmd==='status'||cmd==='list')return inventory(await client.api('boot'),client,cmd,rest,v)
 if(cmd==='demo'){
  const r=await client.api('demo',{})
  ensure(r?.ok===true&&(isId(r.serial)||Number.isSafeInteger(r.serial)),'未收到示范指令回执。')
  return {demo:true,serial:r.serial,usesModel:false}
 }
 if(cmd==='play')return summary(await submit(client,v,stdin),client,false)
 const id=rest[0]
 if(cmd==='stop'){
  const job=await client.api('change',{id,action:'cancel'})
  ensure(job?.id===id&&job.status==='cancelled','未收到对应任务的停止回执。')
  return summary(job,client,false)
 }
 const deadline=Date.now()+v.timeout*1000
 let last=''
 for(;;){
  const job=await client.api('job?id='+encodeURIComponent(id))
  ensure(job?.id===id,'本机返回的任务 ID 不匹配。')
  if(cmd==='get'||job.status!=='running')return summary(job,client,true)
  const line=jobLine(summary(job,client,false))
  if(!v.json&&line!==last){progress(client.clean(line));last=line}
  const left=deadline-Date.now()
  if(left<=0)return {...summary(job,client,false),timedOut:true}
  await delay(Math.min(left,1600))
 }
}

// Only the loopback port is configurable. The host is fixed.
export async function runCLI(argv,{port=Number(process.env.GUILD_PORT||4330),stdin=process.stdin,stdout=console.log,stderr=console.error}={}){
 const json=argv.includes('--json')
 let data,code=0,lang
 try{
  const parsed=parse(argv)
  lang=parsed.v.lang
  data=await execute(parsed,{port,stdin,progress:stderr})
  if(data.timedOut)code=4
  else if(data.status==='failed'||(data.status==='cancelled'&&parsed.cmd!=='stop'))code=1
  else if(data.status==='waiting'||data.result?.needsInput)code=3
 }catch(e){
  code=1
  data={error:e instanceof ClientError?e.message:'无法处理本次请求，请核对本机牌桌与数据格式。'}
  if(e instanceof UnconfirmedPlay&&e.nonce)data.nonce=e.nonce
 }
 if(json)stdout(JSON.stringify({ok:code===0,...data}))
 else (code&&!data.id&&!data.workflow&&data.kind!=='batch'?stderr:stdout)(inLanguage(lang,()=>format(data)))
 return code
}
if(process.argv[1]&&existsSync(process.argv[1])&&pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url)
 process.exitCode=await runCLI(process.argv.slice(2))
