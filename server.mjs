import {workspaceSource} from './connectors/workspace-source.mjs'
import {buildUI,writeRepresentation} from './ui-assets.mjs'
import { createServer } from 'node:http'
import { randomBytes,randomUUID } from 'node:crypto'
import { readFileSync, mkdirSync, existsSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { getCatalog } from './catalog.mjs'
import { library, articleSource, storePage } from './sources.mjs'
import { capabilities, codexText, promptFor, brief, nativeCheck, adMath } from './runner.mjs'
import { engineReport } from './engine-report.mjs'
import { semrushEvidence } from './semrush-evidence.mjs'
import { firecrawlEvidence } from './firecrawl-evidence.mjs'
import { analyze } from './public/lab.mjs'
import { autoPlay, stopPlay, validateDeck } from './autoplay.mjs'

const root=fileURLToPath(new URL('.',import.meta.url))
const now=()=>new Date().toISOString()
const kinds=['draft','quick','engine','math','codex','brief','auto']
import {searchEndpoint,inspectionEndpoint} from './connectors/endpoint.mjs'
import {createGoogleSession} from './connectors/google-session.mjs'
import {inspectPage} from './connectors/inspect.mjs'
import {fetchSearch,searchReady} from './connectors/search-console.mjs'
import {createAuditHandler} from './site/endpoint.mjs'
const assets=new Set(JSON.parse(readFileSync(join(root,'runtime.json'),'utf8')).browser)
const ui=buildUI(join(root,'public'),assets)
const edition=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version
const asText=(v,max=500)=>{
 if(v==null)return ''
 if(typeof v!=='string'||v.length>max||v.includes('\0'))throw Error('输入格式不正确或过长，上限 '+max+' 个字符。')
 return v.trim()
}
export function validate(raw,skills){
 const skill=skills.find(s=>s.id===raw.skillId)
 if(!skill||!kinds.includes(raw.kind))throw Error('请选择有效的技能和执行方式。')
 const f=raw.fields||{},kind=raw.kind
 const p={title:asText(f.title,180)||skill.title,goal:asText(f.goal,4000),brand:asText(f.brand,120)||'未指定',market:asText(f.market,120)||'未指定',url:asText(f.url,1600),keyword:asText(f.keyword,400),material:asText(f.material,3000000),context:asText(f.context,700),route:asText(f.route,50),stage:Number.isInteger(f.stage)?f.stage:0,parent:asText(f.parent,55),sample:f.sample===true}
 if(p.url){let u;try{u=new URL(p.url)}catch{throw Error('网址需包含 https:// 或 http://。')};if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('不支持该网址格式。')}
 if(kind==='auto'||(kind==='draft'&&f.deck!==undefined)) {
   if(kind==='auto'&&f.origin==='agent')p.origin='agent'
   p.deck=validateDeck(f.deck===undefined?[]:f.deck,skills)
   if(kind==='auto'&&!p.goal)throw Error('请先说出本次任务目标。')
 }
 if(kind==='codex'||kind==='auto'){
   if(raw.confirm!==true)throw Error('请先确认将当前输入交给 Codex。')
   if(!p.goal&&!p.material&&!p.keyword&&!(skill.id==='ads-math'&&f.math?.spend))throw Error('请说明本次目标，或载入所需材料。')
   if(p.material.length>85000)throw Error('模型输入上限为 85,000 字符，请先点本地快检，或提取与任务有关的正文后再执行。')
   if(kind==='codex'&&!skill.available)throw Error('本地技能文件缺失，无法交给 Codex。')
 }
 if(['engine','quick'].includes(kind)&&!p.material)throw Error('请先载入或粘贴需要检查的材料。')
 if(kind==='engine'&&skill.group==='seo'&&!p.url)throw Error('HTML 专项检查需要目标网址，用于核对相对链接和规范页。没有网址时可使用本地快检。')
 if(kind==='engine'&&skill.group==='ads')throw Error('广告数据请使用本地快检或广告测算。')
 if(kind==='math'&&skill.id!=='ads-math')throw Error('请在广告测算技能下使用此工具。')
 if(skill.id==='ads-math'&&f.math&&typeof f.math==='object')p.math=Object.fromEntries(['currency','spend','impressions','clicks','conversions','conversion-value','gross-margin','business-revenue','new-customers','ltv'].map(k=>[k,asText(f.math[k],32)]))
 return {kind,skill,p}
}
async function execute({p,kind,skill},all,signal,model){
 if(kind==='brief')return {markdown:brief(skill,p)}
 if(kind==='quick'&&['semrush','firecrawl'].includes(skill.provider)){
  const isReport=skill.provider==='semrush'
  const evidence=(isReport?semrushEvidence:firecrawlEvidence)(p.material,skill.id)
  if(!evidence)throw Error(isReport?'未识别对应的 Semrush 表头，请核对卡牌类型，或载入示例报表。':'未识别 Firecrawl JSON 格式，请核对原始快照，或载入示例。')
  return evidence.markdown.startsWith('# '+evidence.title)?evidence:{...evidence,markdown:'# '+evidence.title+'\n\n'+evidence.markdown}
 }
 if(kind==='quick')return analyze(skill.group,p.material,{...p,skillId:skill.id})
 if(kind==='engine')return engineReport(skill.group,await nativeCheck(skill.group,p,signal))
 if(kind==='math'){
  const m=p.math||{}
  if(!/^[A-Z]{3}$/.test(m.currency||''))throw Error('请填写三位大写货币代码。')
  const values=await adMath(m)
  const names={ctr_pct:'点击率 %',cpc:'单次点击成本',cpm:'千次展示成本',cvr_pct:'转化率 %',cpa:'每次转化成本',roas:'广告支出回报',break_even_roas:'保本 ROAS',ltv_cac_ratio:'LTV / CAC',mer:'营销效率比'}
  if(m['new-customers'])names.cac='新客获取成本'
  const metrics=Object.entries(names).filter(([k])=>k in values).map(([k,label])=>({label,value:String(values[k]??'无法计算')}))
  return {metrics,markdown:['# 广告单位经济测算 · '+m.currency,'','使用本机 claude-ads-core 计算。支出与转化价值必须使用相同币种、日期范围和归因口径。','',...metrics.map(e=>'- '+e.label+'　'+e.value),'','保本 ROAS 以输入的毛利率为基础，未计入的配送、退款和其他成本会影响实际盈亏。平台归因价值不代表利润。','','## 输入',...Object.entries(m).filter(([,v])=>v!=='').map(([k,v])=>'- '+k+'　'+v)].join('\n')}
 }
 if(kind==='codex')return {markdown:await model(promptFor(skill,p,all),signal)}
 throw Error('未知执行方式')
}
export function makeApp({dir=join(root,'data'),model=codexText,audit,sync,inspect,google=createGoogleSession({dir}),sourceReader,sourceEnv,analytics=createGoogleSession({dir,analytics:true}),buildLibrary=()=>library(join(dir,'library'))}={}){
 mkdirSync(dir,{recursive:true,mode:0o700})
 const db=new DatabaseSync(join(dir,'guild.sqlite'))
 db.exec("PRAGMA busy_timeout=2500; CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, nonce TEXT UNIQUE, skillId TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL, created TEXT, updated TEXT, body TEXT NOT NULL, result TEXT, error TEXT, reviewed TEXT, archived INTEGER DEFAULT 0);")
 db.exec('CREATE TABLE IF NOT EXISTS receipts(nonce TEXT PRIMARY KEY, id TEXT NOT NULL); INSERT OR IGNORE INTO receipts SELECT nonce, id FROM jobs')
 let closing=false
 const active=new Map(),key=randomBytes(24).toString('hex')
 // Only send a peripheral cue, never a prompt, source material or result.
 let cue={serial:'',action:'',id:''}
 const signalTable=(action,id='')=>{cue={serial:randomUUID(),action,id};return cue}
 const catalog=getCatalog()
 const current=id=>db.prepare('SELECT * FROM jobs WHERE id=?').get(id)
 const summary=()=>db.prepare(`SELECT id,skillId,kind,title,status,created,updated,reviewed,archived,
   json_extract(body,'$.origin') origin,json_extract(body,'$.sample') sample,json_extract(body,'$.route') route,json_extract(body,'$.stage') stage,
   json_extract(result,'$.phase') phase,json_extract(result,'$.step') step,json_extract(result,'$.mode') mode,json_extract(result,'$.limitReached') limitReached
   FROM jobs ORDER BY updated DESC,rowid DESC`).all()
 const details=id=>{
  const r=current(id);if(!r)throw Error('找不到该任务。')
  const {body,result,nonce,...row}=r
  const fields=JSON.parse(body)
  return {...row,sample:fields.sample,fields,result:result?JSON.parse(result):null}
 }
 function move(id,status,error='',result=null){
  db.prepare('UPDATE jobs SET status=?,updated=?,error=?,result=? WHERE id=? AND status=?').run(status,now(),error,result?JSON.stringify(result):null,id,'running')
 }
 function interrupt(id,status,message){
   const row=current(id)
   if(row?.status!=='running')return
   const retained=row.kind==='auto'?stopPlay(JSON.parse(row.result),status,message):null
   move(id,status,message,retained)
 }
 function recover(){
   for(const {id} of db.prepare("SELECT id FROM jobs WHERE status='running'").all()){
     interrupt(id,'failed','上次服务退出时任务尚未完成，可载入原材料重新运行。')
   }
 }
 async function dispatch(id,job){
  const ac=new AbortController();active.set(id,ac)
  try{
   const checkpoint=state=>{
     ac.signal.throwIfAborted()
     const skillId=state.plan[state.step]?.skillId||job.skill.id
     const changed=db.prepare("UPDATE jobs SET skillId=?,result=?,updated=? WHERE id=? AND status='running'")
       .run(skillId,JSON.stringify(state),now(),id)
     if(!changed.changes)throw Error('任务已经停止。')
   }
   const result=job.kind==='auto'?await autoPlay(job.p,catalog,ac.signal,model,checkpoint):await execute(job,catalog,ac.signal,model)
   if(!result?.markdown?.trim())throw Error('没有返回可用内容，请检查输入。')
   ac.signal.throwIfAborted()
   move(id,(result.needsInput||result.limitReached)?'waiting':'review','',result)
  }catch(e){
   if(!ac.signal.aborted){
     const message=e?.code?'无法读取或运行本机工具，请检查技能文件和运行环境。':String(e?.message||'执行失败').replaceAll('\0','').slice(0,480)
     interrupt(id,'failed',message)
   }
  }
  finally{active.delete(id);if(closing&&!active.size)db.close()}
 }
 function submit(input){
  const nonce=asText(input.nonce,80)
  if(!/^[A-Za-z0-9_-]{12,80}$/.test(nonce))throw Error('缺少有效的请求标识。')
  const existing=db.prepare('SELECT id FROM receipts WHERE nonce=?').get(nonce)
  if(existing)return details(existing.id)
  const job=validate(input,catalog),{kind,skill,p}=job
  if((kind==='codex'||kind==='auto')&&model===codexText&&!capabilities().codex)throw Error('未找到 Codex CLI。可先用「搜索流程」离线分析，或配置 GUILD_CODEX_BIN 后重启。')
  if(kind!=='draft'&&active.size>=3)throw Error('已有三个运行中的任务，请等待其中一个完成。')
  const stamp=now(),id=input.draftId?asText(input.draftId,60):randomUUID()
  const status=kind==='draft'?'draft':'running'
  if(input.draftId){
   const r=db.prepare("UPDATE jobs SET nonce=?,skillId=?,kind=?,title=?,status=?,updated=?,body=? WHERE id=? AND status='draft' AND updated=? AND archived=0").run(nonce,skill.id,kind,p.title,status,stamp,JSON.stringify(p),id,asText(input.updated,50))
   if(!r.changes)throw Error('该草稿已变化，请重新打开，避免覆盖更新。')
  }else db.prepare('INSERT INTO jobs(id,nonce,skillId,kind,title,status,created,updated,body) VALUES(?,?,?,?,?,?,?,?,?)').run(id,nonce,skill.id,kind,p.title,status,stamp,stamp,JSON.stringify(p))
  db.prepare('INSERT INTO receipts VALUES (?,?)').run(nonce,id)
  if(kind!=='draft')void dispatch(id,job)
  if(kind==='auto'&&p.origin==='agent')signalTable('watch',id)
  return details(id)
 }
 function change(id,action){
  const j=current(id);if(!j)throw Error('任务不存在。')
  if(action==='cancel'&&j.status==='running'){
   interrupt(id,'cancelled','材料保留在本机。');active.get(id)?.abort()
  }else if((action==='review'&&j.status==='review')||(action==='reopen'&&j.status==='done')){
   db.prepare('UPDATE jobs SET status=?,updated=?,reviewed=? WHERE id=?').run(action==='review'?'done':'review',now(),action==='review'?now():null,id)
  }else if(['archive','restore'].includes(action)&&j.status!=='running'){
   db.prepare('UPDATE jobs SET archived=?,updated=? WHERE id=?').run(action==='archive'?1:0,now(),id)
  }else throw Error('任务状态已有变化，请刷新后重试。')
  return details(id)
 }
 const sources=workspaceSource({dir,google,analytics,reader:sourceReader,env:sourceEnv})
 const handleAudit=createAuditHandler(audit)
 const canConnect=!sync&&!inspect&&!searchReady()
 const currentSearch=()=>canConnect?google.environment():process.env
 const useSearch=fn=>(input,options)=>{
  const env=currentSearch()
  const access=canConnect&&google.requestSignal?.()
  const signal=access?AbortSignal.any([options.signal,access]):options.signal
  return fn(input,{...options,env,signal})
 }
 const handleSync=searchEndpoint(sync||useSearch(fetchSearch))
 const handleInspect=inspectionEndpoint(inspect||useSearch(inspectPage))
 let refs
 const server=createServer(async(req,res)=>{
  const send=(code,v,type='application/json; charset=utf-8')=>{
   res.writeHead(code,{'content-type':type});res.end(typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v))
  }
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  const host='127.0.0.1:'+server.address().port
  // Only a bare navigation may use the localhost alias. Never forward
  // session headers, parameters, API requests or a client-controlled Host.
  if(req.method==='GET'&&req.url==='/'&&req.headers.host==='localhost:'+server.address().port&&
     !req.headers.origin&&req.headers['sec-fetch-site']!=='cross-site'){
    res.writeHead(302,{location:'http://'+host+'/'});res.end();return
  }
  if(req.headers.host!==host||req.headers.origin&&req.headers.origin!=='http://'+host||req.headers['sec-fetch-site']==='cross-site'&&req.url!=='/')return send(403,{error:'仅支持本机访问。'})
  try{
   const url=new URL(req.url,'http://'+host),path=url.pathname
   if(req.method==='GET'&&path==='/')return send(200,ui.index.replace('SESSION_KEY',key),'text/html; charset=utf-8')
   if(req.method==='GET'){
    const asset=ui.get(path.slice(1))
    if(asset)return writeRepresentation(req,res,send,asset)
   }
   if(req.method==='GET'&&path==='/health')return send(200,{name:'xinghuo-gongfang',version:4,edition})
   if(req.headers['x-guild']!==key)return send(403,{error:'会话已更新，请重新加载工作台。'})
   if(req.method==='GET'){
    if(path==='/api/boot'){
     refs=buildLibrary()
     const payload={googleConnect:canConnect,searchReady:!!sync||searchReady(currentSearch()),inspectionReady:!!inspect||searchReady(currentSearch()),catalog:catalog.map(({source,...s})=>s),caps:model===codexText?capabilities():{...capabilities(),codex:true},library:refs.index,jobs:summary(),cue}
     return writeRepresentation(req,res,send,{body:Buffer.from(JSON.stringify(payload)),type:'application/json'})
    }
    if(path==='/api/cue')return send(200,cue)
    if(path==='/api/jobs')return send(200,summary())
    if(path==='/api/job')return send(200,details(url.searchParams.get('id')))
    if(path==='/api/article'){refs??=buildLibrary();const a=refs.lookup.get(url.searchParams.get('id'));if(!a)throw Error('本文不在本地快照。');return send(200,articleSource(a))}
   }
   if(req.method==='POST'&&req.headers.origin==='http://'+host&&req.headers['content-type']?.split(';')[0]==='application/json'){
    let size=0;const chunks=[]
    for await(const chunk of req){size+=chunk.length;if(size>(['/api/audit','/api/sync','/api/inspect','/api/google','/api/sources/read','/api/sources/setup'].includes(path)?8192:4100000))return send(413,{error:'材料过大，请分段处理。'});chunks.push(chunk)}
    const input=JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if(path==='/api/sources/setup'||path==='/api/sources/read')return await sources.handle(path,input,res,send)
    if(path==='/api/google'&&canConnect){
     try{return send(200,await google.action(input))}
     catch{return send(400,{code:'invalid_input'})}
    }
    if(path==='/api/inspect')return await handleInspect(input,res,send)
    if(path==='/api/sync')return await handleSync(input,res,send)
    if(path==='/api/audit')return await handleAudit(input,res,send)
    if(path==='/api/demo')return send(200,{ok:true,serial:signalTable('demo').serial})
    if(path==='/api/jobs')return send(200,submit(input))
    if(path==='/api/change')return send(200,change(asText(input.id,60),asText(input.action,32)))
    if(path==='/api/page')return send(200,await storePage(asText(input.url,1600)))
   }
   send(404,{error:'请求地址不存在。'})
  }catch(e){
   const message=e.message==='fetch failed'||e.name==='TimeoutError'?'访问公开页面失败，请检查网络或直接粘贴 HTML。':e.code||e instanceof SyntaxError?'无法处理本次数据，请检查格式或重试。':e.message
   send(400,{error:message})
  }
 })
 server.on('listening',recover)
 server.on('close',()=>{closing=true;sources.close();google.close();recover();for(const c of active.values())c.abort();if(!active.size)db.close()})
 return server
}
if(process.argv[1]&&existsSync(process.argv[1])&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.GUILD_PORT||4330)
 const server=makeApp({dir:process.env.GUILD_DATA||join(root,'data')})
 server.once('error',e=>{console.error(e.code==='EADDRINUSE'?'端口被占用，请检查已有实例。':e.message);process.exitCode=1})
 server.listen(port,'127.0.0.1',()=>console.log('星火工坊已就绪  http://127.0.0.1:'+server.address().port))
}
