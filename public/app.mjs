import {connectDialog} from './desk/connect-dialog.mjs'
import {capability} from './capabilities.mjs'
import {atmosphere} from './fringe.mjs'
import {makeTable} from './table.mjs'
import {art,face,feature,spellButton,parcel} from './grimoire.mjs'
import {mountTheater} from './theater.mjs'
import {mountWorld} from './world.mjs'
import {getRelic} from './relics.mjs'
import {icon as ic} from './icons.mjs'
import * as definitions from './routes.mjs'
import {localizeCatalog,localizeRoutes} from './i18n-catalog.mjs'
import {t as tr,locale,setLocale,languageMenu} from './i18n.mjs'
const {popular}=definitions
let groups,routes,kinds,stages,extensions
import {reportHTML} from './markdown.mjs'
import {routeIntent} from './intent.mjs'
import {mountWorkflow} from './workflow-ui.mjs'
import {samples} from './lab.mjs'

const $=id=>document.getElementById(id), app=$('app'),panel=$('drawer'),confirm=$('confirm')
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let session=document.querySelector('meta[name=guild]').content
const nav=[['camp','营地','camp'],['workflow','搜索流程','compass'],['table','AI 牌桌','bolt'],['skills','技能图鉴','book'],['jobs','任务日志','log'],['library','资料库','chest']]
function readPref(k, fallback){
 try { return JSON.parse(localStorage.getItem(k))??fallback } catch { return fallback }
}
const bool=(k,d=false)=>readPref(k,d)===true
let motion=bool('motion',!matchMedia('(prefers-reduced-motion:reduce)').matches),sound=bool('sound'),audio
const defaultPrefs=()=>({brand:tr('我的项目'),market:tr('未指定')})
const favorites=readPref('guildFav',[])
let fav=new Set(Array.isArray(favorites)?favorites:[]),prefs=readPref('guildPrefs',null) || defaultPrefs()
let data,cat,jobs,lib,view='camp',selected='all',q='',world,jFilter='all',jobQuery='',source='articles',sourceQ='',current=null,timer,revision=0,polling=false,loading=false
const key=s=>cat.find(x=>x.id===s), group=s=>key(s)?.group||'seo'
const jobKind=j=>j.kind==='auto'?(j.origin==='agent'||j.fields?.origin==='agent'?tr("智能体连招"):tr("AI 连招")):kinds[j.kind]||''
const time=t=>new Date(t).toLocaleString(locale(),{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
const button=(a,label,v='',cls='',extra='')=>`<button type="button" class="${cls}" data-do="${a}" data-value="${E(v)}" ${extra}>${label}</button>`
const iconBtn=(a,i,label,v='',cls='')=>button(a,ic(i),v,'square '+cls,`title="${label}" aria-label="${label}"`)
const cap=(i,title,more='')=>`<div class="sectionhead"><h2>${ic(i,21)}${title}</h2>${more}</div>`
const search=(id,placeholder,value='')=>`<label class="search">${ic('search',17)}<input type="search" id="${id}" aria-label="${placeholder}" placeholder="${placeholder}" value="${E(value)}"></label>`
const blank=(head,info='',act='')=>`<div class="empty">${ic('chest',36)}<h3>${head}</h3><p>${info}</p>${act}</div>`
const actionLink=(act,title,val='')=>button(act,title+' '+ic('arrow',14),val,'link')
const mark=g=>ic({seo:'search',blog:'quill',ads:'bolt'}[g])
const count=g=>cat.filter(s=>s.group===g).length
const activeJobs=()=>jobs.filter(j=>!j.archived)
const score=()=>jobs.filter(j=>j.status==='done'&&!j.sample&&j.kind!=='brief').length
const rest=()=>activeJobs().filter(j=>j.status==='review').length
function feedback(s){(panel.open?panel:document.body).append($('toast'));$('toast').textContent=s;$('toast').classList.add('on');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('on'),3500)}
function chime(won=false,magic=''){
 if(!sound)return
 try{
  audio??=new AudioContext()
  if(audio.state==='suspended')audio.resume()
  const theme={seo:[523,784,1047,1318,1568],blog:[659,784,880,1175,1318],ads:[392,392,523,784]}[magic]
  ;(theme|| (won?[523,659,784,1047]:[490,735])).forEach((n,i)=>{
    const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+i*(theme?.097:.075)
    o.type=magic==='ads'?'sawtooth':theme?'triangle':'square';o.frequency.value=n
    if(theme)o.frequency.exponentialRampToValueAtTime(n*(magic==='ads'?1.015:1.065),t+.1)
    v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(theme&&magic!=='ads'?.044:.022,t+.01);v.gain.exponentialRampToValueAtTime(.0001,t+(theme?.28:.125));o.connect(v).connect(audio.destination);o.start(t);o.stop(t+.31)
  })
 }catch{}
}
async function api(path,input,retried=false,signal){
 const res=await fetch('/api/'+path,{signal,method:input?'POST':'GET',headers:{'X-Guild':session,...(input?{'Content-Type':'application/json'}:{})},body:input?JSON.stringify(input):undefined})
 const r=await res.json()
 // A local app restart rotates the session key. Retry only if the server
 // explicitly rejected the key before running the operation. Keep the nonce.
 if(res.status===403&&!retried&&r.error==="会话已更新，请重新加载工作台。"){
  const home=await fetch('/',{cache:'no-store',redirect:'error'})
  const token=(await home.text()).match(/name="guild" content="([a-f0-9]{48})"/)?.[1]
  if(home.ok&&token){session=token;return api(path,input,true,signal)}
 }
 if(!res.ok)throw Object.assign(Error(r.error?tr(r.error):tr("请求失败")),{code:r.code,status:r.status})
 return r
}
function reviewConnections(){
 const service=name=>(input,signal)=>api(name,input,false,signal)
 const handlers=()=>({inspect:data.inspectionReady?service('inspect'):null,sync:data.searchReady?service('sync'):null})
 return {...handlers(),readSource:service('sources/read'),
  configureSource(source){return connectDialog(source,service('sources/setup'),enabled=>{
    Object.assign(this,this.onConnection(enabled))
  })},google:data.googleConnect?service('google'):null,onConnection(enabled){
  data.inspectionReady=data.searchReady=enabled
  return handlers()
 }}
}
function safe(p){Promise.resolve(p).catch(e=>feedback(e.message||tr("请重试")))}
function toolbar(){
 document.body.classList.toggle('still',!motion)
 const links=nav.map(([id,label,icon])=>`<a href="#${id}" ${view===id?'aria-current="page"':''}>${ic(icon,18)}${tr(label)}${id==='jobs'&&rest()?'<b>'+rest()+'</b>':''}</a>`)
 $('nav').innerHTML=view==='workflow'?links[1]+links[3]+'<details class="v8Menu"><summary>'+tr('更多工具')+'</summary><div>'+[0,2,4,5].map(i=>links[i]).join('')+'</div></details>':links.join('')
 $('options').innerHTML=`<span class="connection"><i></i> ${tr("本机运行")}</span>`+iconBtn('motion',motion?'pause':'play',motion?tr("暂停场景动效"):tr("开启场景动效"))+iconBtn('sound',sound?'sound':'mute',sound?tr("关闭音效"):tr("开启音效"))+iconBtn('settings','gear',tr("工作台设置"))
}
function navigate(to){
 if(location.hash==='#'+to)render()
 else location.hash=to
}
const fringe=atmosphere(motion)
const game=makeTable({api,ask,hasModel:()=>data.caps.codex,skill:key,lookup:seedOf,lib:()=>lib,prefs:()=>prefs,jobs:()=>jobs,motion:()=>motion,notify:feedback,navigate,refresh:refreshJobs,chime,gsc:gscSeed,
 packs:()=>{q='';navigate('skills/plugins')},pick:supplies,inspect:inspectCard,routes:routeChooser,review:showJob,more:deckChooser})
let panelActor
function render(languageChange=false){
 game.unmount(languageChange===true)
 world?.destroy();world=null
 const [path,filter]=location.hash.slice(1).split('/')
 view=nav.some(n=>n[0]===path)?path:'workflow'
 document.body.dataset.view=view
 fringe.setMotion(motion&&view!=='workflow')
 toolbar()
 if(view==='workflow')world=mountWorkflow(app,{...reviewConnections(),audit:(input,signal)=>api('audit',input,false,signal),choose:game.choose,notify:feedback,dismiss:()=>$('toast').classList.remove('on'),hasModel:data.caps.codex,motion})
 if(view==='table')game.mount(filter)
 if(view==='camp')camp()
 if(view==='skills'){if(!languageChange)selected=[...Object.keys(groups),'fav','plugins','specialist',...Object.keys(packDetails)].includes(filter)?filter:'all';skills()}
 if(view==='jobs')journal()
 if(view==='library'){if(!languageChange&&['articles','queries','targets','extras'].includes(filter))source=filter;libraryPage()}
}
function camp(){
 const done=score(),xp=done%5, picks=[...new Set([...fav,...popular])].filter(key).slice(0,6)
 app.innerHTML=`<section class="hero pixel">
 <canvas id="world" aria-label="${tr("月下营地，选择搜索法师、文章学者或广告信使")}"></canvas>
 <div class="hero-copy"><div class="eyebrow"><i></i> ${E(prefs.brand)} </div>
 <h1>${tr("增长工作台")}</h1>
 <div class="xp" title="${tr("每确认一项真实分析成果增加 20 XP")}"><span>LV. ${String(Math.floor(done/5)+1).padStart(2,'0')}</span><span class="blocks">${Array.from({length:10},(_,i)=>'<i class="'+(i<xp*2?'full':'')+'"></i>').join('')}</span><small>${xp*20} / 100 XP</small></div>
 <a class="gold startFlow" href="#workflow">${ic('compass',17)}${tr("开始 SEO / GEO")}</a>
 </div></section>
 <section class="guild">
 ${cap('gem',tr("选择职业"),actionLink('all',tr("全部")+" "+cat.length+" "+tr("项技能")))}
 <div class="roles">${Object.entries(groups).map(([g,o])=>`<button class="role ${g}" data-do="group" data-value="${g}"><span class="relic" id="relic-${g}"></span><span class="rolecopy"><span class="mini" data-count="${count(g)} ${tr("项技能")}">${o.type} <em>·</em> ${count(g)} ${tr("项技能")}</span><strong>${o.name}</strong><small>${o.desc}</small></span>${ic('arrow',18)}</button>`).join('')}</div></section>
 <div class="columns"><section>${cap('star',fav.size?tr("收藏与常用"):tr("常用技能"),actionLink('favlist',tr("我的收藏")))}<div class="shortcuts">${picks.map(id=>{let s=key(id);return button('skill',`<span class="badgeIcon">${mark(s.group)}</span><span>${s.title}</span>${ic('arrow',14)}`,id,'shortcut '+s.group)}).join('')}</div></section>
 <section>${cap('compass',tr("任务路线"),button('routes',tr("全部路线")+" "+ic('arrow',14),'','link'))}<div class="routeList">${Object.entries(routes).slice(0,3).map(([id,r])=>routeLine(id,r)).join('')}</div></section></div>
 <section>${cap('log',tr("最近任务"),actionLink('jobs',tr("任务日志")))}<div id="recent">${recent()}</div></section>`
 world=mountWorld($('world'),{onSelect:g=>{chime();q='';navigate('skills/'+g)}})
 world.setMotion(motion);world.setActive('')
 for(const g of Object.keys(groups)){
   const el=$('relic-'+g);el.append(getRelic(g));el.parentNode.onmouseenter=()=>world?.setActive(g);el.parentNode.onmouseleave=()=>world?.setActive('')
 }
}
function recent(){return activeJobs().length?activeJobs().slice(0,4).map(jobLine).join(''):`<div class="quiet">${ic('chest')} ${tr("还没有存档。打开一项技能，保存草稿或运行检查后会出现在这里。")}${button('new',tr('新建任务'),'','link')}</div>`}
const routeLine=(id,r)=>button('route',`${ic(r.icon,19)}<b>${r.name}</b><small>${r.steps.length} ${tr("步")}</small>${ic('arrow',14)}`,id,'routeLine '+r.g)
const packDetails={
 marketing:['seo-mk-architecture','策略与站点结构'],
 firecrawl:['seo-fc-audit','抓取快照与搜索结果'],
 semrush:['seo-sr-keywords','关键词与竞争报表'],
 site:['seo-site-review',tr("目标页与意图核对")]
}
const pluginView=k=>k==='plugins'||Object.hasOwn(packDetails,k)
function packShelf(){
 if(!pluginView(selected))return ''
 const packs=Object.entries(packDetails).map(([k,[id,note]])=>{
  const s=key(id),cards=cat.filter(x=>x.provider===k)
  if(!s)return ''
  return `<button type="button" data-do="filter" data-value="${selected===k?'plugins':k}" class="packSeal source-${k}" aria-pressed="${selected===k}">
   <span class="packEmblem">${art(id,'seo')}</span><span><b>${E(s.providerName)}</b><small>${tr(note)}</small></span>
   <strong>${cards.length}</strong></button>`
 }).join('')
 return `<div class="packShelf" aria-label="${tr("按插件筛选")}">${packs}</div>`
}
function sourceLabel(s){
 if(!s.provider)return '<small>'+(s.sourceType==='builtin'?tr("内置方法"):tr("本机手册"))+'</small>'
 const status=!s.available?tr("缺少本机文件"):s.sourceType==='report'?tr("导入报表分析"):s.sourceType==='builtin'?tr("内置方法"):tr("本机手册")
 return `<div class="originLine source-${s.provider}"><b>${E(s.providerName)}${s.version?' '+E(s.version):''}</b><span>${status}</span></div>`
}
function skills(){
 const plugin=pluginView(selected)
 const sub=plugin?cat.filter(s=>s.provider).length+" "+tr("张扩展牌 · 4 套来源"):['specialist','method','file','external'].map(mode=>{
   const n=cat.filter(s=>capability(s,data.caps).mode===mode).length
   return n+' '+tr({specialist:'本机专项检查',method:'方法指南',file:'导入报表或快照',external:'需外部工具'}[mode])
 }).join(' · ')
 app.innerHTML=`<div class="pagehead">${feature(plugin?'seo-mk-links':'tome',plugin?'seo':'blog',plugin?tr("SEO 扩展牌"):tr("技能图鉴"),sub,plugin?tr("点牌包筛选来源，或直接告诉 AI 你要解决的问题。"):tr("点开一张牌查看技能，或让 AI 自动组牌。"))}<div class="row">${search('skillQ',tr("搜技能、插件或任务"),q)}${button('new',ic('bolt',15)+tr("AI 出牌"),'','gold compact')}</div></div><div id="groupBar" class="filters"></div>${packShelf()}<div id="skillList" class="skillGrid"></div>`
 $('skillQ').oninput=e=>{q=e.target.value;skillList()};skillList()
}
function filteredSkills(filter,text){
 const tokens=text.toLowerCase().trim().split(/\s+/)
 const matches=s=>filter==='all'||filter==='specialist'&&capability(s).mode==='specialist'||filter===s.group||filter==='fav'&&fav.has(s.id)||filter==='plugins'&&s.provider||filter===s.provider
 const list=cat.filter(s=>matches(s)&&tokens.every(t=>[s.title,s.description,s.id,s.input,s.output,s.guide,s.providerName,s.method,s.stamp,groups[s.group].label,s.id==='ads-meta'?"facebook instagram 脸书 FB":''].join(' ').toLowerCase().includes(t)))
 if(filter!=='plugins')return list
 // Deal a card from each pack in turn. Keep the catalogue number stable.
 const sets=Object.keys(packDetails).map(k=>list.filter(s=>s.provider===k))
 return Array.from({length:Math.max(...sets.map(a=>a.length))},(_,i)=>sets.map(a=>a[i]).filter(Boolean)).flat()
}
function star(s){return iconBtn('fav','star',fav.has(s.id)?tr("取消收藏"):tr("收藏技能"),s.id,'star '+(fav.has(s.id)?'lit':''))}
function skillList(){
 const filters=[['all',tr("全部")+" "+cat.length],['specialist',tr('本机专项检查')+' '+cat.filter(s=>capability(s).mode==='specialist').length],...Object.entries(groups).map(([g,o])=>[g,o.label+' '+count(g)]),['plugins',tr("扩展牌")+" "+cat.filter(s=>s.provider).length],['fav',tr("收藏")+" "+fav.size]]
 $('groupBar').innerHTML=filters.map(([g,n])=>button('filter',g==='plugins'?ic('gem',15)+n:n,g,'pill '+(selected===g||g==='plugins'&&pluginView(selected)?'chosen':'')+(g==='plugins'?' packFilter':''))).join('')+button('extras',tr("上游参考项目")+" ↗",'','link')
 const list=filteredSkills(selected,q)
 $('skillList').innerHTML=list.map(s=>spellButton(s,cat.indexOf(s)+1,{extra:star(s),foot:tr(capability(s,data.caps).label)+ic('arrow',12)})).join('')||blank(tr("没有匹配的技能"),selected==='fav'?tr("点击任意技能右上角的星星即可收藏。"):tr("可以试试其他查询词。"),button('all',tr("清空筛选"),'','minor'))
}
function jobLine(j){
 return button('job',`<span class="badgeIcon">${mark(group(j.skillId))}</span><span class="jobtxt"><b>${E(j.title)}</b><small>${E(key(j.skillId)?.title)} · ${jobKind(j)}${j.fields?.sample||j.sample?" · "+tr("模拟"):''}${j.route&&routes[j.route]?' · '+routes[j.route].name:''}</small></span><time>${time(j.updated)}</time><span class="status ${j.status}">${j.archived?tr("已归档"):stageLabel(j)}</span>${ic('arrow',14)}`,j.id,'jobline '+group(j.skillId))
}
function journal(){
 app.innerHTML=`<div class="pagehead">${feature('chest','ads',tr("任务日志"),'LV. '+String(Math.floor(score()/5)+1).padStart(2,'0')+' · '+score()*20+' XP',tr("已复核")+" "+score()+" "+tr("项分析，另有")+" "+rest()+" "+tr("项待复核。"))}<div class="row">${search('jobQ',tr("查找任务"),jobQuery)}${button('new',ic('plus',15)+tr("新建任务"),'','gold compact')}</div></div><div class="filters" id="jobFilters"></div><div id="jobList" class="parcelGrid"></div>`
 $('jobQ').oninput=e=>{jobQuery=e.target.value;journalList()};journalList()
}
function journalList(){
 const matches=(j,k)=>k==='archived'?j.archived:!j.archived&&(k==='all'||j.status===k||k==='failed'&&j.status==='cancelled')
 $('jobFilters').innerHTML=[['all',tr("全部")],['running',tr("进行中")],['draft',tr("草稿")],['review',tr("待复核")],['waiting',tr("待继续")],['done',tr("已确认")],['failed',tr("中断")],['archived',tr("归档")]].map(([k,v])=>button('jfilter',v+' '+jobs.filter(j=>matches(j,k)).length,k,'pill '+(jFilter===k?'chosen':''))).join('')
 $('jobList').innerHTML=jobs.filter(j=>matches(j,jFilter)&&(j.title+' '+j.skillId+' '+key(j.skillId)?.title).toLowerCase().includes(jobQuery.trim().toLowerCase())).map(j=>parcel({group:group(j.skillId),title:j.title,id:j.id,action:'job',artId:j.status==='running'?'hourglass':j.status==='done'?'trophy':j.status==='draft'?'scroll':j.skillId,heading:jobKind(j)+(j.sample?" · "+tr("模拟"):''),subtitle:(j.kind==='auto'&&j.phase==='planning'?tr("正在选牌"):key(j.skillId)?.title)+(j.route&&routes[j.route]?' · '+routes[j.route].name:''),tail:'<small>'+time(j.updated)+'</small>',status:j.status,foot:'<span class="status '+j.status+'">'+(j.archived?tr("已归档"):stageLabel(j))+'</span>'+(j.status==='running'?tr("查看进度"):tr("打开存档"))})).join('')||emptyBook('chest','ads',tr("这里还没有任务"),tr("让 AI 完成一局，或从图鉴保存一张任务草稿。"),button('new',ic('bolt',15)+tr("去 AI 牌桌"),'','gold compact'))
}
const srcNames={articles:'文章快照',queries:'搜索查询',targets:'搜索词与目标页',extras:'上游参考项目'}
function sourceRows(k){
 if(k==='extras')return extensions
 return lib[k]||[]
}
function libraryPage(){
 app.innerHTML=`<div class="pagehead">${feature(source==='articles'?'tome':'map',source==='articles'?'blog':'seo',tr("资料库"),tr("素材卡 · 本机快照"),tr("选取一张资料卡，交给 AI 使用。"))}${button('refresh',tr("重新读取"),'','minor')}</div><div id="sources" class="filters">${Object.keys(srcNames).map(k=>button('source',tr(srcNames[k])+' '+sourceRows(k).length,k,'pill '+(k===source?'chosen':''))).join('')}</div>
 ${lib.issues.map(s=>'<p class="warn">'+E(s)+'</p>').join('')}
 ${source==="queries"?searchTrend():""}<div class="sourceHead"><p>${source==='articles'?E(lib.edition==='未标版本'?tr(lib.edition):lib.edition)+" · "+tr("本地文章快照，不代表当前收录或流量。"):source==='queries'?E(lib.period==='未注明日期范围'?tr(lib.period):lib.period)+" · "+tr("导出可见行，未覆盖的查询不计为零。"):source==='targets'?tr("按买家意图和建议承接页整理，搜索证据以各行日期为准。"):tr("以下是上游作者的独立项目，提供原仓库和相近技能入口。星火工坊不安装或运行这些外部项目。")}</p>${source==='queries'&&lib.queries.length?button('gsc',tr("分析全部查询"),'','minor'):''}${search('srcQ',tr("筛选资料"),sourceQ)}</div><div id="sourceList" class="parcelGrid"></div>`
 $('srcQ').oninput=e=>{sourceQ=e.target.value;sourceList()};sourceList()
}
const rowName=(r,k)=>k==='extras'?r[1]:k==='targets'?r.topic+' · '+r.keyword:k==='articles'?r.title:r.query
const rowInfo=(r,k)=>k==='extras'?r[0]+' · '+r[2]:k==='targets'?r.intent+' · '+(r.url||tr("承接页待定")):k==='articles'?r.key+' · '+r.tags:tr("点击")+" "+(r.clicks??tr("未知"))+"　"+tr("展示")+" "+(r.impressions??tr("未知"))+"　"+tr("平均排名")+" "+(r.position??tr("未知"))
function findRows(k,term){
 const t=term.toLowerCase().trim()
 return sourceRows(k).map((r,i)=>({r,i})).filter(({r})=>!t||JSON.stringify(r).toLowerCase().includes(t))
}
let displayLimit=40
function sourceList(){
 const list=findRows(source,sourceQ)
 const type={articles:'blog',targets:'seo',queries:'seo',extras:'ads'}[source]
 $('sourceList').innerHTML=list.slice(0,displayLimit).map(({r,i})=>{
  const artId=source==='articles'?['tome','blog-write','scroll','blog-analyze','blog-image','blog-brand'][i%6]:source==='targets'?'map':source==='queries'?'seo-google':r[3]||'orb'
  return parcel({id:i,group:type,artId,title:rowName(r,source),subtitle:rowInfo(r,source),heading:tr(srcNames[source]),action:'material',foot:source==='extras'?tr("查看原项目"):tr("查看与使用"),tail:'<small>#'+String(i+1).padStart(3,'0')+'</small>'})
 }).join('')+(list.length>displayLimit?button('more',tr("继续加载 · 还有")+" "+(list.length-displayLimit)+" "+tr("条"),'','minor more'):'')||emptyBook('map',type,sourceQ?tr("没有匹配的资料"):tr("还没有导入资料"),sourceQ?tr("请尝试其他关键词。"):tr("将文件放入 data/library 后点「重新读取」，也可以去搜索流程直接粘贴材料。"))
}
function show(title,content,kind='',detail=''){
 panelActor?.destroy();panelActor=null
 document.body.append($('toast'))
 revision++
 panel.className=kind
 panel.innerHTML=`<div class="drawerhead"><div><h2 id="panelTitle">${E(title)}</h2>${detail}</div>${iconBtn('close','close',tr("关闭"))}</div><div class="drawerbody">${content}</div>`
 if(!panel.open)panel.showModal()
 panel.scrollTop=0;document.body.classList.add('modalOpen')
}
function hide(){panelActor?.destroy();panelActor=null;document.body.append($('toast'));panel.close();current=null;revision++;document.body.classList.remove('modalOpen')}
function ask(title,copy,label,fn){
 confirm.innerHTML=`<h2 id="confirmTitle">${E(title)}</h2><p>${E(copy)}</p><div class="row end"><button id="back" class="minor">${tr("返回")}</button><button id="go" class="gold compact">${label}</button></div>`
 $('back').onclick=()=>confirm.close();$('go').onclick=()=>{confirm.close();safe(fn())};confirm.showModal()
}
function chooser(seed={},filter='all'){
 current={type:'choose',seed,filter}
 show(tr("交给其他技能"),`<p class="sub">${tr("选择一项技能，也可以输入你想做的事。")}</p>${search('chooseQ',tr("例如 旧文改写、Meta、结构化数据"))}<div class="filters" id="chooseBar"></div><div id="chooseList" class="pickGrid"></div>`)
 $('chooseQ').oninput=chooseList;chooseList();$('chooseQ').focus()
}
function chooseList(){
 const g=current.filter,t=$('chooseQ').value,adding=current.type==='addition'
 $('chooseBar').innerHTML=[['all',tr("全部")],['seo','SEO'],['blog',tr("文章")],['ads',tr("广告")],['plugins',tr("扩展牌")]].map(([v,l])=>button('cf',l,v,'pill '+(g===v?'chosen':''))).join('')
 let list=filteredSkills(g,t).filter(s=>!adding||!current.blocked.includes(s.id))
 if(!t)list.sort((a,b)=>(popular.indexOf(a.id)+1||105)-(popular.indexOf(b.id)+1||105))
 const recommended=!adding&&t.trim().length>2?routeIntent(t).map(key).filter(s=>s&&(g==='all'||s.group===g)):[]
 const suggest=recommended.map(s=>spellButton(s,0,{doName:'suggest',number:false,foot:tr("推荐 · 选择")})).join('')
 list=list.filter(s=>!recommended.includes(s))
 $('chooseList').innerHTML=suggest+list.map(s=>spellButton(s,0,{doName:adding?'suit':'choose',number:false,foot:adding?tr("加入牌组"):tr("选择这张牌")})).join('')||blank(tr("没有匹配的技能"),tr("试试“搜索”“文章”或“广告”。"))
}
function steps(r,stage){return `<div class="steps">${r.steps.map((id,i)=>`<span class="${i===stage?'here':i<stage?'past':''}">${i+1}　${key(id).title}</span>`).join('')}</div>`}
function route(id){
 const r=routes[id];current={type:'route'}
 show(r.name,`<p>${r.goal}</p><ol class="stages">${r.steps.map(s=>'<li class="'+group(s)+'"><strong>'+key(s).title+'</strong><p>'+key(s).output+'</p></li>').join('')}</ol><p class="sub">${tr("逐步执行。复核本步结果后，可把结果和原始材料一起带入下一步。")}</p>${button('begin',ic('play',16)+tr("开始第一步"),id,'gold')}`)
}
function gscSeed(){
 const quote=v=>v==null?'':'"'+String(v).replaceAll('"','""')+'"'
 return {title:tr("搜索查询机会分析"),goal:tr("找出有展示却少点击的查询，区分排名、搜索意图和摘要问题。"),context:tr("本地 GSC 导出")+" · "+lib.period,material:['Top queries,Clicks,Impressions,CTR,Position',...lib.queries.map(r=>[r.query,r.clicks,r.impressions,r.ctr==null?'':(r.ctr*100).toFixed(3)+'%',r.position].map(quote).join(','))].join('\n')}
}
async function seedOf(k,i){
 const r=lib[k][i]
 if(k==='articles')return api('article?id='+encodeURIComponent(r.key))
 if(k==='targets')return {title:r.topic,context:tr("搜索词与目标页")+" · "+r.range,keyword:r.keyword,url:r.url||'',goal:r.action,material:[r.intent,r.related,r.evidence,r.metric].join('\n')}
 return {title:r.query,keyword:r.query,context:tr("GSC 导出")+" · "+lib.period,material:'Top queries,Clicks,Impressions,Position\n"'+r.query.replaceAll('"','""')+'",'+[r.clicks,r.impressions,r.position].map(n=>n??'').join(',')}
}
async function material(i){
 if(source==='extras'){
  const r=extensions[i]
  current={type:'extra'}
  return show(r[1],`<div class="inspect"><div class="modelFace">${face({id:r[3]||'orb',group:'ads',title:r[1]},{tag:tr("参考项目")})}</div><div class="reading"><h3>${E(r[2])}</h3><p class="sub">${tr("这是独立开源项目，尚未安装。")}${r[3]?tr("可以打开工作台内的相近技能。"):''}</p><a class="minor" target="_blank" rel="noreferrer" href="https://github.com/AgriciDaniel/${r[0]}">${tr("查看仓库")} ↗</a>${r[3]?button('skill',tr("相近技能"),r[3],'gold compact'):''}</div></div>`)
 }
 const seed=await seedOf(source,i);current={type:'material',seed}
 show(seed.title,`<div class="itemHeader">${art(source==='articles'?'tome':'map',source==='articles'?'blog':'seo')}<div><p class="sub">${E(seed.context)}</p>${seed.url?`<p class="long">${E(seed.url)}</p>`:''}</div>${button('takeSource',ic('bolt',15)+tr("带到 AI 牌桌"),'','gold compact')}</div><div class="row">${(source==='articles'?['blog-analyze','blog-rewrite','seo-page','ads-create']:['seo-google','seo-content-brief','blog-outline']).map(id=>button('use',key(id).title,id,'minor')).join('')}${button('chooseMore',tr("更多技能"),'','link')}</div><pre class="material">${E(seed.material)}</pre>`)
}
const input=(label,id,val='',placeholder='',extra='')=>`<label class="field">${label}<input id="${id}" value="${E(val)}" placeholder="${E(placeholder)}" ${extra}></label>`
const mathInputs=[['spend',"支出"],['impressions',"展示"],['clicks',"点击"],['conversions',"转化"],['conversion-value',"转化价值"],['gross-margin',"毛利率（可选，0 到 1）"],['new-customers',"新客数（可选）"],['ltv',"客户终身价值（可选）"],['business-revenue',"营业额（可选）"]]
function form(id,seed={},draft=null){
 const s=key(id),g=s.group,m=id==='ads-math',r=routes[seed.route],stage=seed.stage||0
 current={type:'form',s,seed:{...seed},draft,dirty:false,autoTitle:seed.title}
 const p={brand:prefs.brand,market:prefs.market,...seed}
 const math=m?`<fieldset><legend>${tr("单位经济测算")}</legend><p class="sub">${tr("使用同一个时间范围和币种。缺值请勿填 0。")}</p><div class="fields">${input(tr("币种"),'currency',p.math?.currency||'USD','USD','maxlength="3"')}${mathInputs.map(([k,l])=>input(tr(l),'n-'+k,p.math?.[k]||'','','inputmode="decimal"')).join('')}</div></fieldset>`:''
 const report=s.provider==='semrush',snapshot=s.provider==='firecrawl',external=report||snapshot
 const sourceActions=external?[]:[['articles',tr("选文章")],['targets',tr("选主题")],...(g==='seo'?[['gsc',tr("GSC 查询")]]:[])]
 const local=external?button('run',report?tr("报表快检"):tr("快照快检"),'quick','minor'):m?button('run',data.caps.ads?tr("本机测算"):tr("未配置测算工具"),'math','minor',data.caps.ads?'':'disabled'):button('run',g==='ads'?tr("报表快检"):tr("本地快检"),'quick','minor')+(g!=='ads'&&data.caps[g]?button('run',g==='seo'?tr("HTML 专项检查"):tr("文章专项检查"),'engine','minor'):'')
 show(s.title,`<div class="intro ${g}"><span id="portrait">${art(id,g)}</span><div>${sourceLabel(s)}<p>${s.description}</p><small>${tr("交付")}　${s.output}</small></div>${star(s)}</div>
 <div class="v8Method"><b>${tr(capability(s,data.caps).label)}</b> ${capability(s,data.caps).mode==='method'?tr('通用快检只检查输入材料。完整任务需按指南操作或使用获授权的 AI。'):''} ${capability(s,data.caps).model?' · Codex CLI':''}</div>
 ${r?steps(r,stage):''}
 <details class="guide"><summary>${tr("技能说明与依赖")}</summary><p>${s.guide}</p><p>${tr("所需材料")}　${s.input}</p>${s.needs?`<p>${s.needs}</p>`:''}${s.repo?'<a href="'+E(s.repo)+"\" target=\"_blank\" rel=\"noreferrer\">"+tr("项目来源")+" ↗</a>":''}</details>
 <div id="formcontent">
 ${input(tr("任务名称"),'title',p.title||s.title,tr("便于之后找到这项任务"),'maxlength="180"')}
 <label class="field">${tr("目标与要求")}<textarea id="goal" rows="2" maxlength="4000" placeholder="${E(s.input)}">${E(p.goal)}</textarea></label>
 ${math}
 <div class="fields">${input(tr("主题或主查询"),'keyword',p.keyword,tr("可选"))}${input(tr("目标页"),'url',p.url,'https://…','type="url"')}</div>
 <div class="row sourceButtons">${sourceActions.map(([k,t])=>button('load',t,k,'chip')).join('')}${external||!lib.pageHost?'':button('load',tr("读取公开页面"),'page','chip')}<label class="chip upload">${tr("导入文件")}<input type="file" id="upload" accept=".txt,.md,.csv,.tsv,.html,.htm,.json,.xml"></label>${external?button('sample',report?tr("示例报表"):tr("示例快照"),'plugin','chip'):button('sample',tr("载入示例"),m?'money':g,'chip')+ (g==='seo'?button('sample',tr("示例 GSC"),'gsc','chip'):'')}</div>
 <div id="picker" hidden></div>
 <label class="field">${tr("输入材料")} <small id="srcLabel">${E(p.context||'')}</small><textarea id="material" rows="6" placeholder="${E(report?tr("粘贴 Semrush 导出的 CSV 或 TSV。"):snapshot?tr("粘贴 Firecrawl JSON 快照或网页正文。"):g==='ads'?tr("粘贴广告 CSV、产品事实、受众或素材要求。"):g==='blog'?tr("粘贴文章、事实依据或写作要点。"):tr("粘贴 HTML、搜索查询 CSV 或待分析内容。"))}">${E(p.material)}</textarea></label>
 <div class="row spread"><small id="charCount"></small>${external?'':button('extract',tr("提取正文"),'','link')}</div>
 <details class="guide"><summary>${tr("项目")}　${E(p.brand)} · ${E(p.market)}</summary><div class="fields">${input(tr("品牌"),'brand',p.brand)}${input(tr("目标市场和语言"),'market',p.market)}</div></details>
 </div>
 <div class="localActions"><strong>${tr("只在本机运行")}</strong><p class="sub">${report?tr("离线核对导出表中的字段、行数和有效数字。不会访问 Semrush 账户。"):snapshot?tr("导入 Firecrawl JSON 快照，离线核对标题、状态码和正文覆盖。不会重新抓取。"):m?data.caps.ads?tr("按上方数字调用本机广告计算引擎。"):tr("未找到 claude-ads-core。可先生成任务单，配置工具后再测算。"):g==='ads'?tr("报表快检面向 CSV 和 TSV。创意、诊断与策略可交给 Codex。"):g==='blog'?tr("快检统计正文结构和事实线索。")+(data.caps.blog?tr("专项检查运行本机文章分析脚本。"):''):tr("快检分析 HTML、正文或搜索报表。")+(data.caps.seo?tr("专项检查运行本机页面脚本。"):'')}</p><div class="row">${local}${button('run',tr("生成任务单"),'brief','minor')}</div></div>
 ${!s.available?"<p class=\"warn\">"+tr("当前方法不可用，只能生成任务单或使用本地工具。")+"</p>":''}
 <div class="formbar"><p class="sub">${tr("Codex 将读取本次输入和技能说明，返回分析或文字草稿，不会发布、投放或调用外部账户。")}</p><div class="row spread">${button('run',tr("保存草稿"),'draft','minor')}${button('run',ic('play',15)+tr("交给 Codex"),'codex','gold compact',(!s.available||!data.caps.codex)?'disabled':'')}</div></div>`,'editor',`<small class="code">${s.id} ${s.internal?" · "+tr("随 blog-write 调用"):''}</small>`)
 $('formcontent').insertAdjacentHTML('beforebegin',button('tableForm',ic('bolt',15)+tr("将本页材料送上牌桌"),'','tableForm'))
 $('formcontent').oninput=e=>{current.dirty=true;if(e.target.id==='material')chars()}
 $('upload').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>3000000)return feedback(tr("文件超过 3 MB，请分段导入。"));const before=revision;try{const material=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());if(before===revision)loadFields({material,context:tr("文件")+" · "+f.name,title:f.name})}catch{feedback(tr("请另存为 UTF-8 编码的文本文件。"))}}
 chars()
}
function chars(){$('charCount').textContent=$('material').value.length.toLocaleString(locale())+" "+tr("字符 · 请勿录入密钥或客户隐私")}
function fields(){
 const f=Object.fromEntries(['title','goal','brand','market','url','keyword','material'].map(k=>[k,$(k).value.trim()]))
 Object.assign(f,{context:$('srcLabel').textContent,route:current.seed.route||'',stage:current.seed.stage||0,parent:current.seed.parent||'',sample:!!current.seed.sample})
 if($('currency'))f.math=Object.fromEntries([['currency',$('currency').value.toUpperCase()],...mathInputs.map(([k])=>[k,$('n-'+k).value.trim()])])
 return f
}
function loadFields(seed,force=false){
 const apply=()=>{
  if(current.seed.sample&&!seed.sample){$('url').value='';$('keyword').value=''}
  for(const k of ['url','keyword','material','goal','title'])if(seed[k]!=null){
   if(k==='title'&&$('title').value!==current.s.title&&$('title').value&&$('title').value!==current.autoTitle)continue
   if(k==='title')current.autoTitle=seed.title
   if(k==='goal'&&$('goal').value)continue
   $(k).value=seed[k]
  }
  if(!seed.math&&$('currency')&&!force){for(const [k] of mathInputs)$('n-'+k).value=''}
  if(seed.math&&$('currency')){for(const [k] of mathInputs)$('n-'+k).value=seed.math[k]??'';$('currency').value=seed.math.currency||'USD'}
  current.dirty=true;current.seed.sample=!!seed.sample;$('srcLabel').textContent=seed.context||'';$('picker').hidden=true;chars()
 }
 if(!force&&($('material').value.trim()||seed.math&&$('n-spend').value))ask(tr("替换现有材料？"),tr("原任务存档不变。当前表单里的材料将被替换。"),tr("载入"),apply)
 else apply()
}
// Fictional examples used by the local check buttons. No external APIs.
const semrushSamples={
 keyword_research:'Keyword,Intent,Volume,KD %,CPC (USD),Database,Date\nreading nook,Informational,350,27,0.25,us,2026-01-01\nbook club ideas,Informational,120,,,us,2026-01-01',
 domain_overview:'Domain,Organic Keywords,Organic Traffic,Paid Traffic,Database,Date\nbookshop.example,63,103,12,us,2026-01-01',
 organic_research:'Keyword,Position,URL,Volume,Traffic,Database,Date\nreading nook,13,https://bookshop.example/nook,350,9,us,2026-01-01',
 backlinks_research:'Source URL,Target URL,Anchor,Authority Score,Status\nhttps://library.example/guide,https://bookshop.example/,Book store,42,Active',
 competitors_research:'Domain,Common Keywords,Competition Level,Organic Keywords,Organic Traffic\nlibrary.example,21,0.47,87,130',
 site_audit:'Issue,Severity,Affected Pages,URL\nMissing title,Error,1,https://bookshop.example/faq',
 position_tracking:'Keyword,Previous Position,Position,URL,Device,Database,Date\nreading nook,13,8,https://bookshop.example/nook,Mobile,us,2026-01-01',
 traffic_overview:'Domain,Visits,Unique Visitors,Bounce Rate,Channel,Month\nbookshop.example,210,140,43%,Organic,2026-01'
}
function pluginSample(s){
 if(s.provider==='semrush')return semrushSamples[s.method]
 return JSON.stringify({success:true,data:[{markdown:'# 读书会\n周六下午两点在花园集合。',metadata:{title:'周六读书会',sourceURL:'https://bookshop.example/club',statusCode:200}},{markdown:'会员指南',metadata:{title:'',sourceURL:'https://bookshop.example/guide',statusCode:200}},{metadata:{sourceURL:'https://bookshop.example/events',statusCode:404}}]},null,2)
}

function sample(k){
 if(k==='plugin')return loadFields({material:pluginSample(current.s),context:tr("模拟数据")+" · "+current.s.providerName+" · "+tr("虚构书店"),sample:true})
 if(k==='money')loadFields({math:{spend:'50',impressions:'2000',clicks:'30',conversions:'2','conversion-value':'160','gross-margin':'0.6'},material:tr("模拟测算，未连接广告账户。"),sample:true,context:tr("模拟数据")})
 else loadFields({material:samples[k],context:tr("模拟数据 · 仅作演示"),url:k==='seo'?'https://example.com/reading-lamps':'',sample:true})
}
async function load(k,element){
 if(k==='gsc'){if(!lib.queries.length)throw Error(tr("暂无 GSC 快照"));return loadFields(gscSeed())}
 if(k==='page'){
  const rev=revision,url=$('url').value
  if(!url)throw Error(tr("请先输入允许读取的公开网址。"))
  element.disabled=true;element.textContent=tr("读取中…")
  try{const r=await api('page',{url});if(rev===revision)loadFields(r)}finally{element.disabled=false;element.textContent=tr("读取公开页面")}
  return
 }
 const el=$('picker');el.hidden=false
 el.innerHTML=`<div class="row spread">${search('pickQ',tr("搜索本机")+' '+tr(srcNames[k]))}${iconBtn('cancelPick','close',tr("关闭资料选择"))}</div><div id="picks"></div>`
 const go=()=>{$('picks').innerHTML=findRows(k,$('pickQ').value).slice(0,50).map(({r,i})=>button('pick',E(rowName(r,k)),k+'/'+i,'pick')).join('')||"<small>"+tr("没有找到资料")+"</small>"}
 $('pickQ').oninput=go;go();$('pickQ').focus()
}
function extract(){
 const v=$('material').value
 if(!/<(?:p|h1|html|article|main|div|body)[\s>]/i.test(v))return feedback(tr("尚未载入网页 HTML。"))
 const clean=v.replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
 const body=clean.match(/<main\b[^>]*>([\s\S]+?)<\/main>/i)?.[1]||clean.match(/<article\b[^>]*>([\s\S]+?)<\/article>/i)?.[1]||clean
 const text=body.replace(/<h([1-6])\b[^>]*>/gi,(_,n)=>'\n'+'#'.repeat(+n)+' ').replace(/<\/(?:p|h[1-6]|li|div|tr|section)>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').replace(/ *\n[ \n]*/g,'\n\n').trim()
 loadFields({material:text,context:$('srcLabel').textContent+" · "+tr("提取正文，已丢弃标签与链接属性"),sample:current.seed.sample})
}
async function submit(kind){
 if(loading)return
 const p=fields(),skill=current.s,draft=current.draft,rev=revision
 if(kind==='engine'&&skill.group==='seo'&&!p.url)throw Error(tr("HTML 专项检查需要目标网址，用于核对相对链接和规范页。没有网址时可使用本地快检。"))
 if(kind==='codex'&&p.material.length>85000)throw Error(tr("超过 85,000 字符，请提取正文或选取重点材料。"))
 if(kind==='codex'&&!p.goal&&!p.keyword&&!p.material&&!p.math?.spend)throw Error(tr("请添加目标、主题或材料。"))

 const go=async()=>{
  if(loading||rev!==revision)return
  loading=true
  const buttons=Array.from(panel.querySelectorAll('[data-do=run]:not(:disabled)'))
  for(const b of buttons)b.disabled=true
  try{
   const job=await api('jobs',{nonce:crypto.randomUUID(),kind,skillId:skill.id,fields:p,confirm:kind==='codex',draftId:draft?.id,updated:draft?.updated})
   if(rev===revision){
    current.dirty=false
    if(kind==='draft'){hide();feedback(tr("草稿已保存在任务日志中"));jFilter='draft';jobQuery='';if(view!=='jobs')navigate('jobs')}
    else showJob(job)
   }
   await refreshJobs()
  }finally{loading=false;if(rev===revision)for(const b of buttons)b.disabled=false}
 }
 if(kind==='codex')ask(tr("交给 Codex 执行「{0}」？",skill.title),tr("使用本机登录的 Codex 处理表单、选中的材料和技能说明，会消耗账户用量。仅返回文字，不会读取其他业务文件或操作外部账户。")+(p.context?" "+tr("本次来源为")+" "+p.context:''),tr("开始分析"),go)
 else await go()
}
function viewResult(j){
 if(!j.result?.markdown)return ''
 const r=j.result
 const formatted=reportHTML(r.markdown)
 return `${r.metrics?.length?`<div class="metrics">${r.metrics.map(m=>`<div><small>${E(m.label)}</small><strong>${E(m.value)}</strong></div>`).join('')}</div>`:''}
 <div class="row actions">${button('copy',tr("复制结果"),'','minor')}${button('save',tr("导出 Markdown"),'','minor')}${button('chain',tr("交给其他技能"),'','minor')}</div>
 <article class="markdown">${formatted}</article>`
}
function stageLabel(j){return (j.status==='waiting'?(j.limitReached||j.result?.limitReached?tr("已达本局上限"):tr("待补材料")):stages[j.status])}
function showJob(j){
 if(j.status==='draft'&&!j.archived)return form(j.skillId,j.fields,j)
 current={type:'job',job:j}
 const p=j.fields,s=key(j.skillId),r=j.kind==='auto'?null:routes[p.route],progress=j.kind==='codex'||(j.kind==='engine'&&['blog-analyze','seo-page'].includes(j.skillId))||(j.kind==='quick'&&['seo-page','blog-analyze','ads-meta'].includes(j.skillId)),next=progress&&r?.steps[p.stage+1],run=j.status==='running'
 const meta=`<small>${s.title} · ${jobKind(j)} · ${time(j.updated)}</small>`
 const controls=j.archived?button('change',tr("恢复存档"),'restore','minor'):run?button('change',tr("停止任务"),'cancel','minor'):
 (j.status==='review'?button('change',ic('check',16)+tr("复核完成"),'review','gold compact'):'')+(j.status==='done'?button('change',tr("重新复核"),'reopen','minor'):'')+button('again',tr("载入原材料"),'','minor')+button('change',tr("归档"),'archive','link')
 show(j.title,`${j.kind==='auto'?strip(j.result?.plan||[]):run?'<canvas id="miniTheater"></canvas>':'<div class="loot '+s.group+'">'+art(j.status==='done'?'trophy':s.id,s.group)+'<div><strong>'+E(s.title)+'</strong><small>'+E(jobKind(j))+' · '+time(j.updated)+'</small></div></div>'}<div class="row"><span class="status ${j.status}">${stageLabel(j)}</span>${p.sample?"<span class=\"warn\">"+tr("模拟数据")+"</span>":''}<small>${E(p.brand)} · ${E(p.market)}</small></div>
 ${r?steps(r,p.stage):''}
 ${j.kind==='auto'?button('watch',ic('play',15)+(run?tr("观看施法"):tr("返回本局牌桌")),'','minor'):''}
 ${run&&j.kind!=='auto'?`<div class="working"><div id="traveler"></div><h3>${j.kind==='codex'?tr("Codex 正在分析材料"):tr("正在运行本地工具")}</h3><p>${tr("可以关闭面板，稍后从任务日志查看。")}</p><span class="loadingbar"></span></div>`:''}
 ${j.error?`<div class="alert">${E(tr(j.error))}</div>`:''}
 ${j.status==='done'?`<div class="success">${ic('trophy')} ${tr("已确认")}${j.fields?.sample||j.sample||j.kind==='brief'?'':' · +20 XP'}　${tr("未向外部平台发布")}</div>`:''}
 ${viewResult(j)}
 <details class="guide"><summary>${tr("原始输入与来源")}</summary><p>${E(p.context||tr("手动输入"))}　${E(p.keyword)}　${E(p.url)}</p><pre>${E(p.goal)}\n${E(p.material)}${p.math?E(JSON.stringify(p.math,null,2)):''}</pre></details>
 <div class="formbar">${!progress&&r&&!run?"<p class=\"sub\">"+tr("本次只生成了辅助材料。请载入原材料，执行当前技能后再继续路线。")+"</p>":''}${next&&j.status==='done'&&!j.archived?button('next',ic('play',15)+tr("下一步")+" · "+key(next).title,next,'gold compact'):''}${!next&&r&&progress&&j.status==='done'?"<p>"+tr("已走完本条路线。可导出或交给其他技能。")+"</p>":''}
 <div class="row">${controls}</div></div>`,'result',meta)
 if(run&&$('miniTheater'))panelActor=mountTheater($('miniTheater'),{group:s.group,state:'casting',skillId:s.id,motion})
}
function nextSeed(j,chain){
 const r=routes[j.fields.route],n=j.fields.stage+1
 return {...j.fields,title:chain?'':j.title,route:chain?'':j.fields.route,stage:chain?0:n,parent:j.id,context:tr("承接任务「{0}」",j.title.slice(0,120))+' · '+jobKind(j),goal:chain?'':r.goal+" "+tr("本步只交付")+" "+key(r.steps[n]).output,material:j.fields.material+"\n\n"+tr("## 上一步结果")+" · "+key(j.skillId).title+'\n'+j.result.markdown}
}
async function change(action){
 const j=current.job
 const changed=await api('change',{id:j.id,action})
 if(current?.job?.id===j.id){
  if(['archive','restore'].includes(action)){hide();feedback(action==='archive'?tr("已归档，可从归档列表恢复"):tr("已恢复"))}
  else{showJob(changed);if(action==='review')chime(true)}
 }
 await refreshJobs()
}
async function refreshJobs(){
 const prev=jobs;jobs=await api('jobs');await game.sync(jobs)
 const finished=prev.filter(j=>j.status==='running'&&jobs.find(t=>t.id===j.id&&t.status!=='running'))
 if(current?.type==='job'&&current.job.status==='running'){
  const id=current.job.id,rev=revision,j=jobs.find(v=>v.id===id)
  if(j&&j.status!=='running'){const d=await api('job?id='+id);if(rev===revision)showJob(d)}
 }
 for(const j of finished)if(jobs.find(t=>t.id===j.id)?.status==='review'){feedback(j.title+" · "+tr("结果待复核"));chime(true)}
 toolbar()
 if(view==='camp'&&$('recent')){if(prev.filter(j=>j.status==='done').length!==jobs.filter(j=>j.status==='done').length)camp();else $('recent').innerHTML=recent()}
 if(view==='jobs'){
  if(!document.activeElement?.matches('#jobQ')&&prev.map(j=>j.id+j.updated).join()!==jobs.map(j=>j.id+j.updated).join())journal()
  else if(document.activeElement?.matches('#jobQ'))journalList()
 }
}
function settings(){
 current={type:'settings'}
 show(tr("工作台设置"),`<div class="itemHeader">${art('orb','blog')}<div><strong>${tr("营地偏好")}</strong><p class="sub">${tr("项目默认值只影响之后新建的任务。")}</p></div></div><div class="languageRow"><strong>${tr("界面语言")}</strong>${languageMenu("settingsLanguage")}</div>${input(tr("品牌"),'prefBrand',prefs.brand,'','maxlength="120"')}${input(tr("市场与语言"),'prefMarket',prefs.market,'','maxlength="120"')}${button('savePrefs',tr("保存设置"),'','gold compact')}<hr><h3>${tr("本机工具")}</h3>${[['seo',tr("Claude SEO 页面脚本")],['blog',tr("Claude Blog 文章分析")],['ads',tr("Claude Ads 计算引擎")],['codex',tr("Codex 命令行")]].map(([k,n])=>'<div class="toolrow">'+n+'<small>'+(data.caps[k]?tr("已找到文件"):tr("未找到"))+'</small></div>').join('')}<p class="sub">${tr("工具文件存在不等于外部服务已授权。工作台不保存平台密钥。")}</p>${button('help',tr("查看运行说明与来源"),'','link')}`)
}
function help(){
 current={type:'help'}
 if(locale()!=='zh-CN'){
   const sections=[['搜索流程','在搜索流程中粘贴材料或运行示例。在关闭或刷新之前导出输入和报告。'],['AI 牌桌','先检查材料。确认后，选牌和每一步分析都会消耗 Codex 用量。试玩完全离线。'],['技能图鉴','本地快检按材料类型运行。专项工具需单独安装。读取公开网址默认关闭。'],['任务日志','草稿和任务保存在本机。原始输入和既有结果保留原语言。']]
   return show(tr('运行说明与来源'),'<article class="markdown">'+sections.map(([title,note])=>'<h3>'+tr(title)+'</h3><p>'+tr(note)+'</p>').join('')+'</article>')
 }
 show('运行说明与来源',`<article class="markdown"><h3>搜索流程</h3><p>选择查询筛选、单页 SEO、GEO 核对或完整流程，粘贴材料或载入示例，本机生成逐步报告。导出后再关闭页面。带到牌桌只会填好草稿。</p><h3>AI 牌桌</h3><p>写一句目标，按「AI 出牌」或 ⌘ Enter，确认后即可连续执行。自由出牌时，Codex 从 ${cat.filter(s=>s.available).length} 张可用牌里选择初始牌组。每完成一步，它都可根据成果调整下一张、收牌或提示补充材料。最多出 4 张牌。也可以按回车打开确认，Shift + 回车换行。预设牌组最多 6 张，免去选牌调用。选牌和每次施法都使用一次模型用量。确认材料栏显示的是你打算交给模型的内容。试玩只在本机使用示例。没有发出任务时，巡牌精灵只展示技能，不会调用模型。</p><h3>我也可以帮你出牌</h3><p>可直接在 Codex 聊天里说「用星火工坊分析 GSC 并给出三条建议」。本机智能体可用工作台的 guild.mjs 发起任务、跟进或停止。空闲的牌桌会自动切换到新任务。你正在编辑时，任务仍在后台运行，结果保存在任务日志。</p><h3>单独使用技能</h3><p>在营地点选角色、常用技能或任务路线。可以从本机文章、GSC 导出和目标页表选材料，也可以载入自己的 UTF-8 文本或广告 CSV。可选读取公开页面只支持显式配置的 HTTPS 主机，默认关闭。</p><h3>四种工作方式</h3><ul><li>本地快检直接计算和检查输入，按资料类型运行，不执行所选技能的全部流程。</li><li>专项检查调用已安装的页面检查、文章检查或广告测算脚本。</li><li>交给 Codex 会将表单和技能说明交给当前账号处理。仅生成文字分析和草稿，没有站外操作、实时账户读取、付费接口、媒体生成或发布能力。</li><li>生成任务单可以把要求和材料带到具备其他权限的工作环境。</li></ul><h3>进度与存档</h3><p>每个经你复核的非模拟分析结果记 20 XP，满 100 XP 升一级。重开复核会减去相应经验，模拟与任务单不增加经验。经验和等级只记录工作量。</p><p>数据保存在本机 data/guild.sqlite。归档保留原始内容，外部页面和导入文件不会执行。存档不等于线上保存或发布。不要输入客户隐私或凭据。</p><h3>技能来源</h3><p>共 ${cat.length} 项说明，内置方法开箱可用，可选手册需自行配置，其中 ${cat.filter(s=>s.provider).length} 张扩展牌分别来自 Marketing Skills、Firecrawl、Semrush 报表和 站点审稿。基础牌参考项目作者 <a href="https://github.com/AgriciDaniel" target="_blank" rel="noreferrer">AgriciDaniel</a>。<br>${['seo','blog','ads'].map(g=>'<a target="_blank" rel="noreferrer" href="'+key(g).repo+'">claude-'+g+' · '+cat.filter(s=>s.group===g&&!s.provider).length+'</a>').join('　')}</p><p>场景、角色与道具为本工作台原创绘制。其他独立项目在资料库列出。</p></article>`)
}
function tryClose(){
 if(current?.type==='form'&&current.dirty)ask(tr("关闭未保存的表单？"),tr("关闭后本轮还没有保存的修改会丢失，已保存的任务保持原样。"),tr("放弃修改"),hide)
 else hide()
}
async function handle(a,v,b){
 if(!data)return
 if(a.startsWith('game-'))return game.act(a.slice(5),v)
 switch(a){
 case 'motion':motion=!motion;world?.setMotion(motion);fringe.setMotion(motion&&view!=='workflow');game.setMotion(motion);panelActor?.update({motion});localStorage.setItem('motion',motion);toolbar();return
 case 'sound':sound=!sound;localStorage.setItem('sound',sound);toolbar();chime();return
 case 'help':return help()
 case 'settings':return settings()
 case 'savePrefs':prefs={brand:$('prefBrand').value.trim()||tr("未指定"),market:$('prefMarket').value.trim()||tr("未指定")};localStorage.setItem('guildPrefs',JSON.stringify(prefs));hide();render();return feedback(tr("已保存默认设置"))
 case 'group':chime();q='';navigate('skills/'+v);return
 case 'favlist':q='';navigate('skills/fav');return
 case 'all':q='';navigate('skills');return
 case 'filter':q='';navigate('skills/'+v);return
 case 'skill':chime();return inspectCard(v,{})
 case 'fav':
  if(fav.has(v))fav.delete(v);else fav.add(v)
  localStorage.setItem('guildFav',JSON.stringify([...fav]))
  if(panel.open)b.outerHTML=star(key(v));if(view==='skills'){if(selected==='fav'&&!fav.has(v))skillList();else if(!panel.open)b.outerHTML=star(key(v));const el=document.querySelector('[data-do=filter][data-value=fav]');if(el)el.textContent=tr("收藏")+" "+fav.size}else if(view==='camp')camp();return
 case 'jobs':jFilter='all';jobQuery='';navigate('jobs');return
 case 'new':return game.choose()
 case 'put':{
  const seed=current.seed;hide();return game.choose({...seed,goal:seed.goal||undefined},[v])
 }
 case 'takeSource':{const seed=current.seed;hide();return game.choose(seed)}
 case 'watch':{const j=current.job;hide();return game.open(j)}
 case 'tableForm':{const id=current.s.id,f=fields();hide();return game.choose({...f,goal:f.goal||undefined},[id])}
 case 'inspectLocal':return form(v,current.seed)
 case 'suit':hide();return game.suit(v)
 case 'srcTab':return sourcePick(v)
 case 'picked':{const [k,i]=v.split('/'),c=current,field=k==='gsc'?gscSeed():await seedOf(k,+i)
  if(c===current){hide();c.done(field)}return}
 case 'pasteUse':{
   const m=$('pasted').value.trim()
   if(!m)throw Error(tr("没有可用材料。"))
   const c=current,field={...c.entry,material:m,context:c.entry.material===m?c.entry.context||tr("手动输入"):tr("手动整理的材料")}
   hide();c.done(field);return}
 case 'deckRoute':hide();return game.useRoute(v)
 case 'manualRoute':return route(v)


 case 'cf':current.filter=v;return chooseList()
 case 'suggest':{
  const t=$('chooseQ').value.trim()
  const url=t.match(/https?:\/\/[^\s，。？；]+/)?.[0]
  return form(v,{...current.seed,goal:t,...(url?{url}:{})})
 }
 case 'choose':return form(v,current.seed)
 case 'routes':return routeChooser()
 case 'route':chime();return game.useRoute(v)
 case 'begin':return form(routes[v].steps[0],{route:v,stage:0,goal:routes[v].goal+" "+tr("本步只交付")+" "+key(routes[v].steps[0]).output})
 case 'close':return tryClose()
 case 'jfilter':jFilter=v;return journalList()
 case 'job':{const j=await api('job?id='+encodeURIComponent(v));return j.kind==='auto'?game.open(j):showJob(j)}
 case 'more':displayLimit+=60;return sourceList()
 case 'refresh':await bootstrap();return feedback(tr("已重新读取本机快照"))
 case 'source':sourceQ='';displayLimit=40;navigate('library/'+v);return
 case 'extras':sourceQ='';navigate('library/extras');return
 case 'material':return material(+v)
 case 'use':return form(v,current.seed)
 case 'chooseMore':return chooser(current.seed)
 case 'gsc':return form('seo-google',gscSeed())
 case 'load':return load(v,b)
 case 'sample':return sample(v)
 case 'cancelPick':$('picker').hidden=true;return
 case 'pick':{const [k,i]=v.split('/'),r=revision;const s=await seedOf(k,+i);if(r===revision)loadFields(s);return}
 case 'extract':return extract()
 case 'run':return submit(v)
 case 'change':return change(v)
 case 'again':{const j=current.job;if(j.kind==='auto'){hide();return game.choose(j.fields,j.fields.deck,j.fields.route)}return form(j.skillId,j.fields)}
 case 'chain':return chooser(nextSeed(current.job,true))
 case 'next':return form(v,nextSeed(current.job,false))
 case 'save':{
   const j=current.job,file=new Blob(['# '+j.title+'\n\n'+key(j.skillId).title+' · '+jobKind(j)+' · '+(j.fields?.sample||j.sample?tr("模拟数据")+" · ":'')+new Date(j.created).toLocaleString(locale())+'\n\n'+j.fields.context+'\n\n'+j.result.markdown],{type:'text/markdown;charset=utf-8'})
   const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download=j.title.replace(/[^\p{L}\p{N}.-]+/gu,'-').slice(0,76)+'.md';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);return
 }
 case 'copy':await navigator.clipboard.writeText((current.job.fields.sample?tr("【模拟数据，非实际业务结果】")+"\n\n":'')+current.job.result.markdown);return feedback(tr("已复制结果"))
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled)safe(handle(b.dataset.do,b.dataset.value,b))})
panel.addEventListener('cancel',e=>{e.preventDefault();tryClose()})
panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)tryClose()}})
window.addEventListener('beforeunload',e=>{if(current?.dirty){e.preventDefault();e.returnValue=''}})
document.addEventListener('click',event=>{
 const menu=document.querySelector('.v8Menu[open]')
 if(menu&&!menu.contains(event.target))menu.open=false
})
document.addEventListener('keydown',event=>{
 const menu=document.querySelector('.v8Menu[open]')
 if(menu&&event.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}
})
window.addEventListener('hashchange',event=>{
 if(!data)return
 if(world?.canDiscard?.()===false){history.replaceState(null,'',event.oldURL);return}
 render()
 scrollTo(0,0)
})
let cueSerial='',cueBusy=false
function applyLanguage(){
 const map=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,tr(v)]))
 document.documentElement.lang=locale()
 $('language').innerHTML=languageMenu('uiLanguage')
 $('footerHelp').textContent=tr('运行说明与来源')+' ↗'
 $('nav').setAttribute('aria-label',tr('工作台'))
 if(!data){app.querySelector('.loading').textContent=tr('正在读取本机技能和资料…');return}
 if(!readPref('guildPrefs',null))prefs=defaultPrefs()
 groups=Object.fromEntries(Object.entries(definitions.groups).map(([k,g])=>[k,map(g)]))
 kinds=map(definitions.kinds)
 stages=map(definitions.stages)
 cat=localizeCatalog(data.catalog,locale())
 routes=localizeRoutes(definitions.routes,locale())
 extensions=definitions.extensions.map(([slug,title,desc,card])=>locale()==='zh-CN'?[slug,title,desc,card]:[slug,slug,card?key(card)?.title:tr('安全审查'),card])
}
document.addEventListener('change',event=>{
 if(!event.target.matches('[data-language]'))return
 if(world?.canDiscard?.()===false){event.target.value=locale();return}
 const editing=current?.type==='settings'
 const before=editing && [$('prefBrand').value,$('prefMarket').value]
 const previous=prefs
 if(!setLocale(event.target.value))return
 clearTimeout(timer)
 $('toast').classList.remove('on')
 $('toast').textContent=''
 applyLanguage()
 if(data)render(true)
 if(editing){
   settings()
   if(previous.brand!==before[0])$('prefBrand').value=before[0]
   if(previous.market!==before[1])$('prefMarket').value=before[1]
 }
 $(editing?'settingsLanguage':'uiLanguage').focus({preventScroll:true})
})
applyLanguage()
async function bootstrap(){
 data=await api('boot');lib=data.library;jobs=data.jobs;applyLanguage();cueSerial=data.cue?.serial||'';render()
}
bootstrap().catch(e=>{app.innerHTML=blank(tr("工作台暂未就绪"),E(e.message)+" "+tr("请使用本机启动文件。"))})
setInterval(async()=>{
 if(!data||polling||!jobs.some(j=>j.status==='running')&&current?.job?.status!=='running'&&!game.playing())return
 polling=true
 try{await refreshJobs()}catch(e){feedback(e.message)}finally{polling=false}
},850)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&data)safe(refreshJobs())})
// Agent starts are delivered as one-time cues. Never replace the user's current
// work, open editors, running tasks or unsent text. The job itself runs on the server.
async function receiveCue(){
 if(!data||cueBusy||document.hidden)return
 cueBusy=true
 try{
  const cue=await api('cue')
  if(!cue.serial||cue.serial===cueSerial)return
  if(cue.action==='watch')await refreshJobs()
  const busy=current||panel.open||confirm.open||document.activeElement?.matches('input,textarea,[contenteditable=true]')||!['table','camp'].includes(view)
  const item=cue.action==='watch'&&!busy?await api('job?id='+encodeURIComponent(cue.id)):null
  cueSerial=cue.serial
  if(busy||panel.open||!['table','camp'].includes(view)||!game.acceptCue(cue)){
   if(cue.action==='watch')feedback(tr("本机智能体已发起新任务，可在任务日志查看。"))
   return
  }
  if(item?.kind==='auto'&&item.fields.origin==='agent')game.open(item)
 }catch(e){/* Keep the last known display during a temporary disconnect. */}
 finally{cueBusy=false}
}
setInterval(receiveCue,1700)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)receiveCue()})
function searchTrend(){
 const daily=lib.daily
 if(!daily?.length)return ''
 const total=k=>daily.every(r=>Number.isFinite(r[k]))?daily.reduce((a,r)=>a+r[k],0):null
 const clicks=total('clicks'),imp=total('impressions'),ctr=imp>0&&clicks!==null?(clicks*100/imp).toFixed(2)+'%':tr("未知")
 const max=Math.max(1,...daily.map(r=>r.impressions??0)),best=Math.max(1,...daily.map(r=>r.clicks??0))
 const label=r=>E(r.date)+"　"+tr("展示")+" "+(r.impressions??tr("未知"))+"　"+tr("点击")+" "+(r.clicks??tr("未知"))
 return `<section class="trend"><div><h3>${tr("近")} ${daily.length} ${tr("个完整数据日")}</h3><small>${E(daily[0].date)} ${tr("至")} ${E(daily.at(-1).date)} · ${E(daily.at(-1).tz)}</small>
 <div class="trendNums"><span>${tr("点击")} <b>${clicks??tr("未知")}</b></span><span>${tr("展示")} <b>${imp?.toLocaleString('en-US')??tr("未知")}</b></span><span>${tr("点击率")} <b>${ctr}</b></span></div></div>
 <div class="hist"><div>${daily.map((r,i)=>`<button type="button" aria-label="${label(r)}" data-trend="${i}"><svg viewBox="0 0 14 65" aria-hidden="true" preserveAspectRatio="none">${r.impressions===null?'':'<rect fill="#34497a" width="12" x="1" height="'+Math.round(r.impressions/max*57)+'" y="'+(64-Math.round(r.impressions/max*57))+'"/>'}${r.clicks===null?'':'<rect fill="#ffcd75" width="7" height="4" x="3.5" y="'+(60-Math.round(r.clicks/best*57))+'"/>'}</svg></button>`).join('')}</div><small id="dayread">${label(daily.at(-1))}</small></div>
 <small class="legend">${tr("蓝柱表示每日展示，金点表示每日点击，两者分别缩放。上图取全站日汇总，下方卡牌取查询导出的可见行，二者的日期范围与统计口径不同。")}</small></section>`
}
function readTrend(e){
 const i=e.target.closest('[data-trend]')?.dataset.trend
 if(i==null||!$('dayread'))return
 const r=lib.daily[i];$('dayread').textContent=r.date+"　"+tr("展示")+" "+(r.impressions??tr("未知"))+"　"+tr("点击")+" "+(r.clicks??tr("未知"))
}
app.addEventListener('pointerover',readTrend)
app.addEventListener('focusin',readTrend)

function emptyBook(id,g,title,text,button=''){
 return `<div class="treasury ${g}">${art(id,g)}<h3>${E(title)}</h3><p>${E(text)}</p>${button}</div>`
}
function inspectCard(id,seed,selected){
 const s=key(id),free=selected===undefined
 current={type:'inspect',seed,s}
 show(s.title,`<div class="inspect ${s.group}"><div class="modelFace">${face(s,{action:escCode(s.id)})}</div>
 <div class="reading">${sourceLabel(s)}<h3>${E(s.description)}</h3><p>${E(s.guide)}</p><p>${tr("需要")}　${E(s.input)}</p><p>${tr("交付")}　${E(s.output)}</p>
 ${s.needs?'<small>'+E(s.needs)+'</small>':''}<div class="row">${button(free?'put':'suit',free?ic('bolt',15)+tr("带到 AI 牌桌"):selected?tr("移出牌组"):ic('plus',15)+tr("指定这张牌"),id,'gold compact')}${button('inspectLocal',tr("单独使用"),id,'minor')}${star(s)}</div></div></div>`,'inspectDialog')
}
function escCode(id){return '<span class="monotag">'+E(id)+'</span>'}
function strip(plan){
 return '<div class="spellStrip">'+plan.map(c=>{const s=key(c.skillId);return '<span class="'+s.group+'">'+art(s.id,s.group)+'<small>'+E(s.title)+'</small></span>'}).join('')+'</div>'
}
function deckChooser(blocked){
 current={type:'addition',blocked,filter:'all'}
 show(tr("追加技能牌"),search('chooseQ',tr("搜索技能名称、平台或任务"))+'<div class="filters" id="chooseBar"></div><div id="chooseList" class="pickGrid"></div>')
 $('chooseQ').oninput=chooseList;chooseList();$('chooseQ').focus()
}
function routeChooser(){
 current={type:'routeChooser'}
 show(tr("预设牌组"),"<p class=\"sub\">"+tr("选一个目标，AI 会按卡牌顺序自动完成整组任务。")+"</p><div class=\"presetGrid\">"+Object.entries(routes).map(([id,r])=>`<article class="routePack ${r.g}"><button class="packBtn" data-do="deckRoute" data-value="${id}">
 <span class="packArt">${r.steps.slice(0,3).map(k=>art(k,key(k).group)).join('')}</span><b>${r.name}</b><small>${r.steps.length} ${tr("张牌")} · ${r.goal}</small><span class="packPlay">${tr("带到牌桌")} ${ic('arrow',13)}</span></button>
 ${button('manualRoute',tr("查看步骤与手动模式"),id,'link')}</article>`).join('')+'</div>','routeDialog')
}
function supplies(entry,done){
 current={type:'supply',entry,done}
 show(tr("添加材料"),`<div class="filters" id="supplyTabs"></div><div id="supplyBody"></div>`,'supplyDialog')
 sourcePick(entry.material?'import':'articles')
}
function sourcePick(mode){
 const c=current
 const body=$('supplyBody')
 if(!body||c.type!=='supply')return
 $('supplyTabs').innerHTML=[['articles',tr("文章快照")],['targets',tr("搜索主题")],['queries',tr("GSC 查询")],['import',tr("粘贴或导入")]].map(([k,n])=>button('srcTab',n,k,'pill '+(k===mode?'chosen':''))).join('')
 if(mode==='import'){
  body.innerHTML=`<div class="reading">
   <label class="field">${tr("输入材料")}　${E(c.entry.context||'')}<textarea id="pasted" rows="9" placeholder="${tr("粘贴文章、广告 CSV、页面 HTML 或商品事实。请勿输入密钥或个人信息。")}">${E(c.entry.material||'')}</textarea></label>
   <small id="pasteHint">${tr("仅本机暂存。确认出牌后才会提交给 Codex。")}</small>
   <div class="row spread"><label class="chip upload">${ic('folder',14)}${tr("导入 UTF-8 文件")}<input type="file" id="supFile" accept=".txt,.md,.html,.htm,.json,.csv,.tsv,.xml"></label>
   ${button('pasteUse',tr("放上牌桌"),'','gold compact')}</div></div>`
  const textarea=$('pasted')
  const hint=()=>{$('pasteHint').textContent=textarea.value.length.toLocaleString(locale())+" "+tr("/ 85,000 字符 · 确认出牌后才会提交给 Codex。")}
  hint();textarea.oninput=hint
  $('supFile').onchange=async e=>{
   const f=e.target.files[0]
   if(!f)return
   if(f.size>3000000)return feedback(tr("文件超过 3 MB，请先节选。"))
   try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
    if(c===current&&textarea===$('pasted')){
      c.entry={context:tr("文件")+" · "+f.name,material:text}
      textarea.value=text;hint()
    }
   }catch{feedback(tr("无法读取文本，请改用 UTF-8 编码。"))}
  }
 }else{
  body.innerHTML='<div class="row spread">'+search('supplySearch',tr("搜索")+' '+tr(srcNames[mode]))+(mode==='queries'&&lib.queries.length?button('picked',tr("使用全部")+" "+lib.queries.length+" "+tr("行"),'gsc/0','minor'):'')+'</div><div id="supplyCards" class="parcelGrid"></div>'
  const renderSupply=()=>{
   const list=findRows(mode,$('supplySearch').value)
   $('supplyCards').innerHTML=list.slice(0,36).map(({r,i})=>parcel({group:mode==='articles'?'blog':'seo',artId:mode==='articles'?['tome','blog-write','blog-outline','blog-geo'][i%4]:mode==='queries'?'seo-google':'map',id:mode+'/'+i,title:rowName(r,mode),subtitle:rowInfo(r,mode),heading:tr(srcNames[mode]),action:'picked',foot:tr("放上牌桌")})).join('')||blank(tr("没有匹配的材料"),tr("请改用其他关键词。"))
  }
  $('supplySearch').oninput=renderSupply;renderSupply()
 }
}
