import {mountFamiliar} from './familiar.mjs'
import {namedMaterial} from './material-match.mjs'
import {mountTheater} from './theater.mjs'
import {esc as E,face,art} from './grimoire.mjs'
import {icon as ic} from './icons.mjs'
import {reportHTML} from './markdown.mjs'
import {routes} from './routes.mjs'
import {localizeRoutes} from './i18n-catalog.mjs'
import {locale,t} from './i18n.mjs'
import {routeIntent} from './intent.mjs'
import {samples,analyze} from './lab.mjs'

const $=id=>document.getElementById(id)
const decks=[
 ['seo-page','blog-outline','ads-create','blog-write','seo-mk-ai'],
 ['seo-google','seo-cluster','blog-rewrite','ads-landing','ads-meta'],
 ['seo-sr-keywords','seo-fc-audit','seo-mk-architecture','seo-site-review','seo-mk-links'],
 ['blog-analyze','ads-budget','seo-schema','ads-test','blog-factcheck']
]
const purposes={
 research:'从所附 Semrush 关键词报表中找出值得覆盖的词，按买家需求安排内容，映射到站点页面。不得编造网址或缺失的指标。',
 snapshots:'审查这些 Firecrawl 页面快照，标注实际可见问题，再核对页面标记并给出适合 AI 引用的内容修改建议。',
 story:'根据买家的搜索意图完成一篇英文博客 草稿，检查事实、内链和搜索标题。',store:'检查页面源码、索引障碍、结构化标记和 AI 搜索引用条件，按影响排出修改顺序。',social:'把已有文章改编成三条英文 Facebook 广告，核实每项承诺并检查落地页。',campaign:'分析这份广告报表，核对归因、找出花费高但出单少的原因并设计下一轮测试。',update:'帮我更新这篇旧文章，保留原有搜索意图，交付改稿与发布前检查。'
}
const presetGoals={
 blog:['想三个英文博客 选题','围绕阅读灯，为美国买家想三个有明确使用场景的英文博客 选题，并列出内容大纲。'],
 gsc:['分析 GSC 点击机会','从 GSC 中找出展示多、点击少的查询，给出五个优先修改建议并说明证据。'],
 social:['拟三条广告文案','为阅读灯系列写三条 Facebook 英文广告文案，分别突出不同的使用场景，逐条核对卖点。']
}
const handState=status=>t(({running:'施法中',done:'已完成',waiting:'待出牌',cancelled:'已停止',failed:'未完成'})[status]||'')
const localizedRoutes=()=>localizeRoutes(routes,locale())
const cmd=(name,inner,v='',cls='')=>`<button type="button" data-do="game-${name}" data-value="${E(v)}" class="${cls}">${inner}</button>`
const unlock=()=>!(document.body.classList.contains('still')||matchMedia('(prefers-reduced-motion: reduce)').matches)
const runtime=t=>{const sec=Math.max(0,Math.floor((Date.now()-Date.parse(t))/1000));return [Math.floor(sec/60),sec%60].map(n=>String(n).padStart(2,'0')).join(':')}
export function makeTable(ctx){
 let spirit,autoDemo=false,userRead=false,stage,job,deck=[],seed={},goal='',route='',pack=0,visible=false,pending=false,flash='',demo=null,stopwatch,signature='',lastState='',lastSync=0,stepOpen=-1,token=0
 let hint=null,attachmentId=0,loadPromise=null,pickName='',pickedBy='', mutedSource=false,userGoal=false
 // Only untouched, automatically generated goals can be re-rendered in a new
 // language. Never run a typed goal or attachment through the dictionary.
 let goalTemplate=null, mountedLanguage=locale(),presetKey=''
 const setGoal=(value,template=null)=>{goalTemplate=template;presetKey='';goal=template?template():value}
 // Only an explicit preset uses the canonical shortcut. The first edit restores
 // ordinary matching on the text as entered, in any interface language.
 const suggestions=()=>routeIntent(presetGoals[presetKey]?.[1]||goal)
 const host=()=>$('board')
 const active=()=>job?.status==='running'
 const s=id=>ctx.skill(id)
 const ids=()=>deck.length?deck:[...new Set([...suggestions(),...decks[pack]])].filter(s).slice(0,5)
 const navigate=(link)=>ctx.navigate(link)
 function reset(){
  deck=[];seed={};setGoal('');route='';pack=0;job=null;demo=null;hint=null;mutedSource=false;stepOpen=-1;userGoal=false;userRead=false;attachmentId++;loadPromise=null;pickName='';pickedBy='';signature='';lastState=''
 }
 function choose(input={},cards=[],name=''){
  if(pending)return
  reset();deck=[...cards];route=name;seed={...input}
  if(input.goal!=null)setGoal(input.goal)
  else if(name)setGoal('',()=>t(purposes[name]))
  else if(cards.length)setGoal('',()=>t('请完成「{0}」，交付{1}。',s(cards[0]).title,s(cards[0]).output))
  userGoal=!!input.goal
  navigate('table')
 }
 function open(j){
  if(j?.kind!=='auto')return ctx.review(j)
  if(job?.id!==j.id){reset();seed=j.fields;setGoal(seed.goal);deck=seed.deck||[];route=seed.route}
  job=j;navigate('table/'+j.id)
 }
 function resume(id){
  const n=++token
  ctx.api('job?id='+encodeURIComponent(id)).then(j=>{if(n!==token||!visible)return
    if(j?.kind!=='auto')throw Error(t('这是单项任务，请从任务日志打开。'))
    job=j;seed=j.fields;setGoal(seed.goal);deck=seed.deck||[];route=seed.route;draw(true)
  }).catch(e=>{if(n===token){reset();draw(true);ctx.notify(e.message)}})
 }
 function mount(id){
  if(mountedLanguage!==locale()&&goalTemplate)goal=goalTemplate()
  mountedLanguage=locale()
  visible=true;signature='';lastState=''
  $('app').innerHTML=`<section class="gameBoard" id="board">
    <div class="battleStage"><canvas id="theater" width="480" height="104" aria-label="${E(t('林间施法场，法师、学者与信使轮流施法'))}"></canvas>
     <div class="stageTag"><h1>${ic('gem',19)}${E(t('AI 牌桌'))}</h1></div><div class="stageAction" id="stageAction"></div>
    </div><div class="felt"><div class="tableRim"></div><div class="runes"></div>
     <div class="narration" id="narration" role="status" aria-live="polite"></div>
     <div id="handZone" class="handZone"></div>
     <div id="commands" class="commands"></div>
    </div></section><section id="aftermath"></section>`
  stage=mountTheater($('theater'),{motion:ctx.motion(),group:'seo',state:'idle'})
  spirit=mountFamiliar($('handZone'),{motion:ctx.motion(),visit:id=>{
    const card=s(id)
    if(card&&!job&&document.activeElement!==$('wish'))stage?.update({skillId:id,group:card.group,state:'idle'})
  }})
  const running=ctx.jobs().find(j=>j.kind==='auto'&&j.status==='running')
  if(!id&&!job&&!goal&&!deck.length&&!seed.material&&running&&!pending)id=running.id
  if(id&&job?.id!==id){
   $('narration').textContent=t('正在读取任务进度…');resume(id)
  }else draw(true)
  if(autoDemo){autoDemo=false;if(!job&&!id)startDemo()}
  stopwatch=setInterval(()=>{if($('elapsed')&&job)$('elapsed').textContent=runtime(job.created)},1000)
  $('handZone').addEventListener('pointerover',onHover)
  $('handZone').addEventListener('focusin',onHover)
  $('handZone').addEventListener('pointerleave',()=>{if(!job)stage?.update({group:s(ids()[0])?.group||'seo',state:'idle',skillId:ids()[0]})})
 }
 function onHover(e){
  const tile=e.target.closest('[data-spell]')
  if(tile&&!job)stage?.update({group:s(tile.dataset.spell)?.group||'seo',state:'idle',skillId:tile.dataset.spell})
 }
 function unmount(preserveDemo=false){
  visible=false;token++;spirit?.destroy();spirit=null;stage?.destroy();stage=null
  clearInterval(stopwatch)
  if(demo&&!preserveDemo){clearTimeout(demo.timer);demo=null;job=null}
 }
 function status(){
  const r=job?.result||{},plan=r.plan||[],state=job?.status==='waiting'?'waiting':r.phase||(active()?'planning':job?'failed':'idle')
  const ix=r.step??-1,card=s(plan[ix]?.skillId||deck[0]||ids()[0])
  return {r,plan,state,ix,card,g:card?.group||'seo',isDemo:!!demo}
 }
 function draw(force=false){
  if(!visible||!host())return
  const {r,plan,state,ix,g,isDemo}=status()
  const key=[job?.id,state,ix,job?.updated,job?.status,deck.join(),pack].join('|')
  if(!force&&signature===key)return
  const newCast=lastState!==state+ix
  if(lastState&&newCast&&job)ctx.chime(state==='complete',state==='casting'?g:'')
  signature=key;lastState=state+ix
  host().dataset.phase=state
  stage.update({group:g,state:state==='waiting'?'idle':state,skillId:status().card?.id,castKey:(job?.id||'')+':'+ix,motion:ctx.motion()})
  $('stageAction').innerHTML=!job?cmd('demo',ic('play',14)+t('试玩连招'),'','glass'):(isDemo?'<span class="testFlag">'+t('本地试玩')+'</span>':active()?'<span class="timeFlag">'+ic('flame',14)+'<span id="elapsed">'+runtime(job.created)+'</span></span>':cmd('new',ic('plus',14)+t('再来一局'),'','glass'))
  narrate()
  renderHand(newCast)
  if(!job)composer()
  else results()
  if($('aftermath'))$('aftermath').innerHTML=!job?presets():outcome()
 }
 function narrate(){
  const {r,plan,state,ix,g,card,isDemo}=status()
  let title=route?localizedRoutes()[route]?.name:t(deck.length?'指定牌组':'AI 自主出牌')
  let sub=deck.length?t('AI 将按顺序施展 {0} 张牌',deck.length):t(matchMedia('(max-width:610px)').matches?'我会根据结果选下一张牌':'给我一个目标，我会根据每步结果选下一张牌')
  if(state==='planning'){title=t('AI 正在选牌');sub=t('正在理解目标，组合合适的技能')}
  if(state==='casting'){
   title=(ix+1)+' / '+plan.length+'　'+card.title
   sub=t(({seo:'搜索法师正在挥动魔杖',blog:'文章学者正在翻开魔法书',ads:'广告信使正在吹响号角'})[g])+(isDemo?' · '+t('示例材料'):'')
  }
  if(state==='complete'){title=t(isDemo?'试玩完成':'出牌完成');sub=isDemo?t('已在本机快检三份模拟材料'):t('已生成 {0} 份结果，等你复核',plan.length)}
  if(state==='waiting'){title=t(r.limitReached?'本局已出四张牌':'等待补充材料');sub=t(r.limitReached?'已保存当前进度':'补齐材料后可以继续')}
  if(state==='failed'){title=t('任务中断');sub=t('下方可查看原因和已完成步骤')}
  if(state==='cancelled'){title=t('已停止施法');sub=t('已完成的步骤可以继续查看')}
  const gauge=job&&plan.length?'<span class="gauge" aria-hidden="true">'+plan.map((step,j)=>'<i class="'+(j===ix&&active()?'shine pulse':step.status==='done'?'lit':'')+'"></i>').join('')+'</span>':''
  $('narration').innerHTML=`<div class="narrate ${g}"><b>${ic(active()?'bolt':state==='complete'?'trophy':'compass',16)}${E(title)}</b>${gauge}<span>${E(sub)}</span></div>${job?'':'<span class="packNav">'+cmd('packs',ic('gem',15)+t('扩展牌'),'','tablelink')+cmd('routes',ic('book',15)+t('预设牌组'),'','tablelink')+'</span>'}`
 }
 function renderHand(newCast=false){
  const {state,ix,plan}=status(),backs=state==='planning'
  const cards=job?plan.map(c=>c.skillId):ids()
  const list=backs?['seo','blog','ads','seo']:cards
  const fixed=!!(job||deck.length)
  const hand=$('handZone')
  const old=hand.querySelector('.inPlay')
  hand.innerHTML=`<div class="hand ${fixed?'assigned':'free'} ${backs?'shuffling':''} size-${list.length} ${!old||!job||backs?'fresh':''}">${list.map((id,i)=>{
   const card=s(id)||s('seo'),status=plan[i]?.status||'',playing=i===ix&&state==='casting',faceCard=backs?{id:'back',group:card.group,title:t('选牌中')}:card
   let action=state==='waiting'&&i===ix&&job.result.needsInput?t('待补材料'):backs?'✦':status?(status==='done'?ic('check',13):'')+handState(status):deck.length?t('第 {0} 步',i+1):''
   return `<button class="held card-${i} ${playing?'inPlay':''} ${card.group}" type="button" data-do="game-inspect" data-spell="${card.id}" data-value="${i}" aria-label="${E(faceCard.title)} ${handState(status)||''}" ${backs?'disabled':''}><span class="dealIn">${face(faceCard,{back:backs,position:backs?'?':String(i+1).padStart(2,'0'),action,state:status,mini:true})}</span></button>`
  }).join('')}</div>`
  if(!fixed)hand.insertAdjacentHTML('beforeend',cmd('shuffle',ic('arrow',19)+'<span>'+t('换牌')+'</span>','-1','changeHand leftDeck')+cmd('shuffle',ic('arrow',19)+'<span>'+t('换牌')+'</span>','1','changeHand rightDeck'))
  if(!list.length)hand.innerHTML='<div class="lostSpell">'+art('orb','blog')+'</div>'
  spirit?.update({state,ix,kind:!fixed&&!goal.trim()?'free':'assigned'})
  const live=hand.querySelector('.inPlay')
  if(live&&newCast&&unlock()){
   const from=live.getBoundingClientRect(),to=$('theater').getBoundingClientRect()
   const dx=to.left+to.width*.615-(from.left+from.width*.5),dy=to.top+to.height*.44-(from.top+from.height*.5)
   const el=live.querySelector('.spellface').cloneNode(true)
   const fly=document.createElement('div');fly.className='castFlight';fly.append(el)
   Object.assign(fly.style,{position:'fixed',left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'})
   document.body.append(fly)
   const anim=fly.animate([{transform:'scale(1)',opacity:.93},{transform:'translateY(-22px) scale(1.08)',opacity:1,offset:.18},{transform:'translate('+dx+'px,'+dy+'px) scale(.34) rotate(9deg)',opacity:1,offset:.85},{transform:'translate('+dx+'px,'+dy+'px) scale(.1)',opacity:0}],{duration:890,easing:'cubic-bezier(.21,.67,.26,1)'})
   anim.onfinish=anim.oncancel=()=>fly.remove()
  }
 }
 function presets(){
  return `<div class="exampleRack"><span>${t('试试这些指令')}</span>${Object.entries(presetGoals).map(([id,[label]])=>cmd('preset',t(label),id,'seedPill')).join('')}</div>`
 }
 function composer(){
  $('commands').innerHTML=`<div class="inkWell">
   <div class="castingLine"><span class="orbToken" aria-hidden="true">${art('orb','blog')}</span><textarea aria-label="${E(t('给 AI 的目标'))}" spellcheck="false" id="wish" rows="1" maxlength="4000" placeholder="${E(t(matchMedia('(max-width:610px)').matches?'输入目标，回车出牌':'输入目标，按回车让 AI 自己出牌'))}"></textarea>
   ${cmd('cast',ic('bolt',19)+'<span>'+t('AI 出牌')+'</span>','','gold castButton')}</div>
   <div class="wellFoot"><div class="sourceTray">${cmd('supplies',ic('plus',14)+t('添加材料'),'','inkBtn')}<span id="supplies"></span>
   ${deck.length?(deck.length<6?cmd('add',ic('plus',13)+t('追加技能'),'','inkBtn'):'')+cmd('free',ic('close',13)+t('改为 AI 选牌'),'','inkBtn'):''}</div>
   <small>${ctx.hasModel()?t('回车后确认 · 最多 {0} 次调用 · 仅生成草稿',deck.length||5):t('未检测到 Codex CLI · 可试玩或使用搜索流程')}</small></div>
   </div>`
  const wish=$('wish')
  wish.value=goal
  wish.addEventListener('input',()=>{
   setGoal(wish.value);userGoal=true;const hand=ids().join()
   if(!deck.length&&hand!==flash){flash=hand;renderHand();stage.update({group:s(ids()[0]).group,state:'idle',skillId:ids()[0]})}
   sourceHint();sizeWish()
  })
  wish.addEventListener('keydown',e=>{
    if(!e.isComposing&&e.key==='Enter'&&!e.shiftKey&&!e.altKey&&e.keyCode!==229){e.preventDefault();$('commands').querySelector('[data-do=game-cast]').click()}
  })
  wish.addEventListener('paste',e=>{
    const v=e.clipboardData?.getData('text/plain')||''
    if(v.length>4000){e.preventDefault();if(seed.material||hint){ctx.notify(t('已有材料。请点「添加材料」更换，原内容已保留。'));return}attach({material:v,context:'粘贴文本'});ctx.notify(t('已把长文本转为材料，请再写一句目标。'))}
  })
  flash=ids().join();sourceHint();sizeWish()
 }
 function sizeWish(){const wish=$('wish');if(!wish)return;wish.style.height='auto';wish.style.height=Math.min(wish.scrollHeight,132)+'px'}
 function showSource(){
  if(!$('supplies'))return
  const f=hint||seed
  const provider=s((deck[0]||suggestions()[0]))?.provider
  const name=pickedBy.startsWith('gsc:')?t('GSC · {0} 行',ctx.lib().queries.length):pickName
  const msg=hint?t('已选 {0}',name):f.context==='粘贴文本'?t('粘贴文本'):f.context||t('已选材料')
  $('supplies').innerHTML=loadPromise&&!hint?'<small>'+t('匹配本机材料中…')+'</small>':f.material?cmd('inspectSource',ic('folder',15)+'<em title="'+E(msg)+'">'+E(msg)+'</em>','','sourceGem')+cmd('unsupply',ic('close',12)+t('移除'),'','inkBtn'):'<small>'+t(provider==='semrush'?'可附 Semrush 导出表':provider==='firecrawl'?'可附 Firecrawl 快照':'可直接写文章标题或 GSC')+'</small>'
 }
 function sourceHint(){
  if(!$('supplies'))return
  const match=!seed.material&&!mutedSource&&namedMaterial(presetKey==='gsc'?presetGoals.gsc[1]:goal,ctx.lib())
  const id=match?match.kind+':'+match.index:''
  if(id&&id===pickedBy&&(loadPromise||hint)){showSource();return}
  const tid=++attachmentId
  pickedBy=id;hint=null;loadPromise=null;pickName=''
  if(match){
   pickName=match.name
   if(match.kind==='gsc')hint=ctx.gsc()
   else {
    const request=ctx.lookup(match.kind,match.index).then(f=>{
     if(attachmentId!==tid)return
     hint=f
    }).catch(e=>{if(attachmentId===tid){ctx.notify(t('未能加载该材料。{0}',e.message));pickedBy=''}}).finally(()=>{
     if(attachmentId===tid){loadPromise=null;showSource()}
    })
    loadPromise=request
   }
  }
  showSource()
 }
 function attach(fields){
  if(job||pending)return
  attachmentId++;loadPromise=null;hint=null;pickedBy=''
  const {goal:sourceGoal,...other}=fields
  seed={...other}
  if(!goal.trim()&&sourceGoal){setGoal(sourceGoal);userGoal=true}
  mutedSource=false;draw(true)
 }
 function decisionLog(r){
  const decisions=r.decisions||[]
  if(!decisions.length)return ''
  const labels={continue:'接牌',switch:'调整牌组',finish:'收牌',limit:'本局上限',need_input:'需要材料'}
  const last=decisions.at(-1),attn=r.needsInput||r.limitReached
  const tag=t(labels[last.action]||'本局动态')
  const scene=demo?t('试玩'):'AI'
  const reason=d=>demo||d.action==='limit'?t(d.reason):d.reason
  return `<details class="questNote ${attn?'attn':''}"><summary><b>${scene} · ${tag}</b>${E(reason(last))}</summary>
  <ol>${decisions.map(d=>'<li><b>'+E(s(r.plan[d.after]?.skillId)?.title||t('本步'))+(d.nextSkillId?' → '+E(s(d.nextSkillId)?.title||''):'')+'</b>　'+E(reason(d))+'</li>').join('')}</ol></details>`
 }
 function taskError(){
  if(locale()==='zh-CN')return job.error
  const title=status().card?.title
  if(title){
   for(const template of ['「{0}」未返回有效内容。','「{0}」结果超过 120,000 字符，请缩小任务范围后重试。']){
    if(job.error.startsWith('「')&&job.error.endsWith(template.slice(4)))return t(template,title)
   }
  }
  return t(job.error)
 }
 function results(){
  const {state,isDemo,r}=status()
  const done=r.plan?.some(c=>c.status==='done')
  const acts=active()?cmd('stop',ic('pause',15)+t('停止施法'),'','minor stopButton'):
   (isDemo?cmd('new',t('返回牌桌'),'','gold compact'):
   (job.status==='waiting'?cmd('supplyMore',t(r.limitReached?'带回成果继续':'补充材料'),'','gold compact'):'')+
   (job.status==='failed'||job.status==='cancelled'?cmd('retry',t('载入原任务'),'','minor'):'')+
   (job.status==='done'?'<span class="reviewedSeal">'+ic('check',16)+t('已复核')+'</span>':'')+
   (done||job.error?cmd('review',ic('book',15)+t(job.status==='review'?'查看与复核':'查看存档'),'','gold compact'):''))
  $('commands').innerHTML=`<div class="questStatus"><div><small>${job.fields.origin==='agent'?'<span class="ledgerID">'+t('本机智能体发起')+' · </span> ':''}${t(isDemo?'本机试玩 · 不计经验，不调用模型':r.mode==='fallback'?'本地选牌 · Codex 执行':r.mode==='deck'?'预设牌组 · Codex 执行':'AI 自动选牌 · Codex')}</small><b>${E(isDemo?t('检查示例店铺的页面、文章和广告'):job.fields.goal)}</b></div><div class="row">${acts}${isDemo||active()?'':cmd('new',ic('plus',13)+t('新任务'),'','minor')}</div></div>
   ${decisionLog(r)}
   ${r.notice||r.handoffNotice?'<p class="taskCaution">'+E([r.notice,r.handoffNotice].filter(Boolean).map(msg=>t(msg)).join(' '))+'</p>':''}${job.error?'<p class="taskCaution">'+E(taskError())+'</p>':''}
   ${r.check?'<details class="checkScroll"><summary>'+ic('chart',14)+E(t(r.check.title))+'　'+E(r.check.metrics.slice(0,3).map(m=>t(m.label)+' '+m.value).join(' · '))+'</summary><div class="markdown">'+reportHTML(r.check.markdown)+'</div></details>':''}
   ${active()?'<div class="spellTrail"><i></i></div>':''}`
 }
 // The three built-in fixtures can be described in the selected language.
 // Real jobs always retain their unmodified report, including the copy action.
 function displayMarkdown(item){
  if(!demo||!item?.metrics||locale()==='zh-CN')return item?.markdown||''
  const group=s(item.skillId).group
  const metrics=item.metrics.map(m=>t(m.label)+' '+m.value).join(' · ')
  const notes={
   seo:['检查第二张图片的替代文字。第一张已有描述，第二张只有文件路径。','查看原图后再决定如何描述。纯装饰图片可以使用空的 alt 属性。','核对实际响应、移动端渲染和链接，再单独确认收录。'],
   blog:['第一段询问所有型号是否都不占空间。先核对每款阅读灯的底座尺寸。','把保证改成可核实的建议。先量可用空间，再对照底座尺寸和安装条件。','文章片段不含完整页头，标题与摘要需要在网站模板中复查。'],
   ads:['书架系列花费 45 USD，记录的购买为 0。核对归因窗口和事件延迟。','243 次链接点击对应 182 次落地页浏览，差额 61。检查手机加载、跳转与同意设置。','事件数不同不能证明流失人数。另行核对订单与利润，未调整预算或投放状态。']
  }
  return ['# '+s(item.skillId).title,metrics,'## '+t('优先核实'),...notes[group].map(note=>'- '+t(note)),
   '> '+t('仅在本机检查模拟材料，未访问网站或调用模型。')].join('\n\n')
 }
 function outcome(){
  const plan=job?.result?.plan||[]
  const done=plan.map((c,i)=>({...c,i})).filter(c=>c.status==='done')
  if(!done.length)return ''
  if(!done.some(c=>c.i===stepOpen))stepOpen=done.at(-1).i
  const current=done.find(c=>c.i===stepOpen)
  return `<div class="outBook"><div class="row spread"><h2>${ic('trophy')}${t(demo?'试玩结果':'本局成果')}</h2><div class="row">${cmd('copy',t('复制本步'),'','minor')}${!demo?cmd('review',t('完整存档 ↗'),'','link'):''}</div></div>
    <div class="stepTabs">${done.map(c=>cmd('read',E(s(c.skillId).title),c.i,'pill '+(c.i===stepOpen?'chosen':''))).join('')}</div>
    <div class="markdown">${reportHTML(displayMarkdown(current))}</div></div>`
 }

 function readStep(i){
  userRead=true;stepOpen=i;$('aftermath').innerHTML=outcome()
  $('aftermath').scrollIntoView({behavior:unlock()?'smooth':'instant',block:'start'})
 }
 async function cast(approved=false){
  if(pending||job)return
  if(!ctx.hasModel())throw Error(t('需要本机 Codex CLI 才能出牌。可先用「搜索流程」离线分析。'))
  if(!goal.trim()){$('wish')?.focus();throw Error(t('写一句目标，或者选择下方的一条示例指令。'))}
  if(loadPromise){
   // Enter while an article is loading still counts as one submission.
   const revision=attachmentId,submitted=goal,board=host()
   await loadPromise
   if(revision!==attachmentId||goal!==submitted||!visible||host()!==board||pending||job)return
   if(!hint){ctx.notify(t('没有读取到指定材料，已保留目标。'));return}
  }
  const f=hint||seed
  if(f.material?.length>85000)throw Error(t('材料超过 85,000 字符，请点材料名称，精简内容后再出牌。'))
  if(!approved){
   const snapshot=JSON.stringify([goal,deck,f,ctx.prefs()])
   return ctx.ask(t('交给 Codex 分析？'),t('会将目标、技能说明和选中的材料发送给当前 Codex 账号，最多调用 {0} 次。材料共 {1} 字符，请确认没有隐私或密钥。',deck.length||5,f.material?.length||0),t('确认出牌'),()=>{
     if(snapshot!==JSON.stringify([goal,deck,hint||seed,ctx.prefs()])||!visible)throw Error(t('材料已变化，请重新核对。'))
     return cast(true)
   })
  }
  const fields={...ctx.prefs(),...f,origin:'table',goal:goal.trim(),route,deck:[...deck],title:(route?localizedRoutes()[route].name+' · ':'')+goal.trim().replace(/\s+/g,' ').slice(0,80)}
  pending=true
  const standalone=host()
  standalone.inert=true
  try{
   const j=await ctx.api('jobs',{kind:'auto',skillId:deck[0]||'seo',fields,confirm:true,nonce:crypto.randomUUID()})
   job=j;lastSync++;seed=fields;stepOpen=-1
   if(visible){
    history.replaceState(null,'','#table/'+j.id)
    draw(true);window.scrollTo({top:0,behavior:unlock()?'smooth':'instant'})
   }
   await ctx.refresh()
  }finally{pending=false;standalone.inert=false}
 }
 async function sync(jobs){
  if(!visible||!job||demo)return
  const update=jobs.find(j=>j.id===job.id)
  if(!update||update.updated===job.updated&&update.status===job.status&&update.phase===job.result?.phase&&update.step===job.result?.step)return
  const stamp=++lastSync,id=job.id
  const next=await ctx.api('job?id='+id)
  if(stamp!==lastSync||job?.id!==id||!visible)return
  if(!userRead||next.result?.phase==='complete')stepOpen=-1
  job=next;draw()
 }
 function startDemo(){
  if(job||pending)return
  const plan=['seo-page','blog-analyze','ads-meta'].map(skillId=>({skillId,status:'waiting'}))
  demo={timer:null}
  job={id:'local',result:{plan,step:-1,phase:'planning',decisions:[]},status:'running',created:new Date().toISOString(),fields:{goal:t('示例试玩')}}
  stepOpen=-1;draw(true)
  const turn=()=>{
   const {ix}=status()
   if(ix>=0){
    const item=plan[ix],g=s(item.skillId).group
    const r=analyze(g,samples[g],{skillId:item.skillId})
    item.markdown=r.markdown;item.metrics=r.metrics;item.status='done'
    const why=['示例页缺少图片描述。转到文章卡，检查文稿中的事实依据。','文章中有待核实的表达。接着看广告样表的转化。','三份本地示例已检查。点卡牌可查看各自的报告。'][ix]
    job.result.decisions.push({after:ix,action:ix===plan.length-1?'finish':'continue',nextSkillId:plan[ix+1]?.skillId||'',reason:why})
   }
   stepOpen=-1
   if(ix===plan.length-1){
    job.result.phase='complete';job.status='review';draw();return
   }
   job.result.step=ix+1;job.result.phase='casting';plan[ix+1].status='running'
   draw()
   demo.timer=setTimeout(turn,3150)
  }
  demo.timer=setTimeout(turn,1500)
 }
 function endDemo(){
  clearTimeout(demo.timer);demo=null;job=null;stepOpen=-1;signature='';draw(true)
 }
 async function act(name,v){
  if(pending)return
  switch(name){
   case 'cast':return cast()
   case 'supplies':case 'inspectSource':return ctx.pick(hint||seed,attach)
   case 'unsupply':seed={};hint=null;mutedSource=true;sourceHint();return
   case 'preset':
    if(!Object.hasOwn(presetGoals,v))return
    setGoal(t(presetGoals[v][1]));presetKey=v;userGoal=true;mutedSource=false;deck=[];route=''
    draw(true);$('wish').focus();return
   case 'free':deck=[];route='';if(!userGoal)setGoal(seed.goal||'');draw(true);return
   case 'packs':return ctx.packs()
   case 'routes':return ctx.routes()
   case 'add':return ctx.more(deck)
   case 'shuffle':pack=(pack+Number(v)+decks.length)%decks.length;ctx.chime();renderHand();return
   case 'new':if(demo)return endDemo();return choose()
   case 'demo':return startDemo()
   case 'stop':
    if(demo)return endDemo()
    if(active()){
     const id=job.id
     const j=await ctx.api('change',{id,action:'cancel'})
     lastSync++
     if(job?.id===id){job=j;draw()}
     await ctx.refresh()
    }
    return
   case 'review':return ctx.review(job)
   case 'supplyMore':{
    const old=job,continued=old.result.plan.filter(t=>t.status==='done').map(item=>t('{0}（上次结果，仅供核对）',s(item.skillId).title)+'\n'+item.markdown).join('\n')
    const input={...old.fields,material:[old.fields.material,continued].filter(Boolean).join('\n\n'),parent:old.id,context:t('承接上次任务，补充材料后再提交')}
    delete input.origin
    if(old.result.limitReached){choose(input);return}
    ctx.pick(input,f=>{
     // Text edits already contain the previous evidence. A file or a second
     // library selection supplies new evidence and must not erase the first.
     const extra=f.parent===old.id?f:{...f,material:[input.material,f.material].filter(Boolean).join('\n\n## '+t('新增材料')+'\n'),context:t('上局材料与成果 · {0}',f.context||t('新增材料')).slice(0,700)}
     choose({...old.fields,...extra,parent:old.id,goal:old.fields.goal,origin:'table',sample:!!old.fields.sample})
    })
    return
   }
   case 'retry':return choose(job.fields,job.fields.deck||[],job.fields.route||'')
   case 'read':return readStep(+v)
   case 'copy':await navigator.clipboard.writeText((demo||job.fields?.sample?t('【模拟材料】')+'\n':'')+displayMarkdown(job.result.plan[stepOpen]));ctx.notify(t('已复制本步结果'));return
   case 'inspect':{
    if(job){
      const c=job.result.plan[Number(v)]
      if(c?.status==='done')readStep(Number(v))
      else if(c)ctx.notify(s(c.skillId).title+' · '+handState(c.status))
      return
    }
    const skill=ids()[+v]
    ctx.inspect(skill,{...seed,goal},deck.includes(skill));return
   }
  }
 }
 function suit(card){
  if(job||pending)return
  if(deck.includes(card))deck=deck.filter(c=>c!==card)
  else if(deck.length>=6)throw Error(t('最多放六张技能牌。'))
  else deck.push(card)
  route=''
  if(!userGoal){
   if(deck.length)setGoal('',()=>{
    const titles=deck.map(k=>s(k).title)
    const names=locale().startsWith('zh')?titles.map(title=>'「'+title+'」').join('、'):titles.join(' → ')
    return t('请依次完成{0}，给出可直接使用的成果。',names)
   })
   else setGoal(seed.goal||'')
  }
  draw(true)
 }
 function useRoute(id){
  if(!job&&visible){
   deck=[...routes[id].steps];route=id;if(!userGoal)setGoal('',()=>t(purposes[id]));draw(true)
  }else choose({},routes[id].steps,id)
 }
 function acceptCue(cue){
  if(pending||active()||(!job&&(goal.trim()||deck.length||seed.material)))return false
  if(cue.action==='demo'){
   if(demo)endDemo()
   if(visible&&!job){startDemo();return true}
   autoDemo=true;choose();return true
  }
  return true
 }
 return {mount,unmount,act,open,choose,sync,attach,suit,useRoute,acceptCue,
    hasJob:()=>!!job&&!demo,playing:()=>visible&&active()&&!demo,
    setMotion(motion){spirit?.motion(motion);stage?.update({motion});if(!motion)document.querySelectorAll('.castFlight').forEach(e=>e.remove())}}
}
