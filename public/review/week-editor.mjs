// Work on a private copy. Only a validated, explicitly accepted week is merged.
// No browser storage or network. The pasted answer never enters tracking JSON.
import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'
import {normalizeCitationURL,unresolvedSource,pendingDestination} from '../citation-evidence.mjs'
import {clean,day,requireValid as check,target} from './input.mjs'
import {readTracking} from './tracking.mjs'

const x=(key,...args)=>e(t(key,...args))
const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
const shift=(d,n)=>iso(day(d)+n)
const measures={sessions:'会话',converted:'完成结账会话',orders:'归因订单',net:'净销售额'}
const settings={engine:'引擎',mode:'模式',region:'地区',channel:'渠道',trafficScope:'会话范围',
  scope:'订单归因规则',timezone:'报表时区',currency:'币种'}
const modes={missing:'未取得回答',unknown:'已取得回答，来源不完整',none:'已核实没有引用',answer:'粘贴含链接的回答',list:'粘贴来源列表，每行一个网址'}
function today(zone){
  const clock=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
  const p=Object.fromEntries(clock.formatToParts(new Date()).map(part=>[part.type,part.value]))
  return [p.year,p.month,p.day].join('-')
}
const cutoff=raw=>raw.sample?raw.asOf:today(raw.timezone.trim())
function checked(raw){
  readTracking(JSON.stringify(raw))
  return raw
}
function blank(start){
  return {start,end:shift(start,6),observedAt:null,answers:[],sessions:null,converted:null,orders:null,net:null}
}

// The data format intentionally permits only completed weeks. Future weeks
// are a schedule, never placeholder measurements or fabricated answers.
export function createWeekPlan(fields,questions){
  const config=Object.fromEntries(Object.keys(settings).map(k=>[k,fields[k].trim()]))
  config.currency=config.currency.toUpperCase()
  const panel=questions.map(({question,url},i)=>({id:'q'+(i+1),question:question.trim(),url:target(url)}))
  return checked({...config,site:new URL(panel[0].url).origin+'/',sample:false,asOf:today(config.timezone),
    questions:panel,rounds:[blank(fields.start)]})
}

function schedule(raw){
  const first=raw.rounds[0].start
  const count=Math.floor((day(cutoff(raw))-day(first))/7)
  const starts=new Set(raw.rounds.map(r=>r.start))
  return {first,count,starts}
}
function allowedWeek({first,count,starts},start){
  const index=(day(start)-day(first))/7
  return Number.isInteger(index)&&index>=0&&index<count&&(starts.size<156||starts.has(start))
}
export function resumeWeek(raw){
  const {first,count,starts}=schedule(raw)
  // Prefer the next missing week on the original cadence. Never create rows
  // for a gap, and keep partial observations in their original slots.
  if(starts.size<156){
    for(let i=0;i<Math.min(count,157);i++){
      const start=shift(first,i*7)
      const row=raw.rounds[i]
      if(row?.start!==start||(!row.observedAt&&Object.keys(measures).every(key=>row[key]===null)))return start
    }
  }
  return raw.rounds.at(-1).start
}
export function weekChoices(raw,selected=resumeWeek(raw)){
  const plan=schedule(raw),{first,count,starts}=plan
  check(allowedWeek(plan,selected))
  // Keep the list bounded for imported plans spanning centuries. A week
  // number can jump to every aligned closed week, even outside this page.
  if(starts.size<156){
    const index=(day(selected)-day(first))/7
    const offset=Math.max(0,Math.min(index-78,count-156))
    for(let i=offset;i<Math.min(count,offset+156);i++)starts.add(shift(first,7*i))
    starts.add(shift(first,7*(count-1)))
  }
  return [...starts].sort().reverse()
}

function source(value){
  const url=new URL(normalizeCitationURL(clean(value,2000)))
  if(unresolvedSource(url))throw Error(pendingDestination)
  target(url.origin+url.pathname)
  for(const key of url.searchParams.keys())check(/^(?:variant|size|color|colour|sku|lang|page)$/i.test(key))
  return url.href
}
// A URL in the visible label of a Markdown link is never evidence of
// the destination. Remove the label only, keeping balanced path parentheses.
const markdownLabel=/\[([^\[\]\n]*)\]\s*\(/gu
function answerLinks(text){
  text=text.replace(markdownLabel,'[](')
  const matches=text.matchAll(/https?:\/\/[^\s<>"\x60\[\]，。；！？、「」【】（）«»“”]+/giu)
  return Array.from(matches,match=>{
    let value=match[0].replace(/[.,;:!?'"’”]+$/u,'')
    const before=text.slice(Math.max(0,match.index-8),match.index)
    const wrap=before.match(/(\*{1,3}|_{1,3}|~~)\(?$/u)?.[1]
    if(wrap&&value.endsWith(wrap))value=value.slice(0,-wrap.length)
    // Only strip emphasis paired with an opener, or past a Markdown
    // destination's closing parenthesis. Bare URLs may end in a literal *.
    if(before.endsWith('](')){
      let depth=1
      for(let i=0;i<value.length;i++){
        if(value[i]==='(')depth++
        if(value[i]===')'&&--depth===0){
          check(!/https?:\/\//iu.test(value.slice(i)))
          value=value.slice(0,i)
          break
        }
      }
    }else{
      const extra=value.split(')').length-value.split('(').length
      if(extra>0)value=value.replace(/\)+$/,ending=>ending.slice(extra))
    }
    return value
  })
}
export function weekSources(mode,text){
  check(typeof text==='string'&&text.length<=100000&&['answer','list'].includes(mode))
  const parts=mode==='list'?text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean):
    answerLinks(text)
  check(parts.length>0&&parts.length<=100)
  return [...new Set(parts.map(value=>{
    check((value.match(/https?:\/\//giu)||[]).length===1)
    return source(value)
  }))]
}

export function weekAnswer(id,{mode,proof,text,verified=[]}){
  check(Object.hasOwn(modes,mode))
  if(mode==='missing')return null
  check(typeof proof==='string'&&/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(proof))
  if(mode==='unknown'||mode==='none')return {id,proof,sources:mode==='none'?[]:null}
  const sources=weekSources(mode,text)
  check(verified.length===sources.length&&sources.every((url,i)=>verified[i]===url))
  return {id,proof,sources}
}

// Preserve previous rows including original URLs, IDs and unknown values.
export function mergeWeek(raw,{start,observedAt,answers,...values}){
  check(allowedWeek(schedule(raw),start))
  const row={...blank(start),observedAt:observedAt||null,answers}
  for(const k of Object.keys(measures)){
    const v=values[k]
    if(v===null||v==='')continue
    check((typeof v==='string'||typeof v==='number')&&
      (k==='net'?/^-?\d+(?:\.\d{1,4})?$/:/^\d+$/).test(String(v))&&Number.isFinite(Number(v)))
    row[k]=Number(v)
  }
  const rounds=[...raw.rounds.filter(r=>r.start!==start),row].sort((a,b)=>day(a.start)-day(b.start))
  return checked({...raw,asOf:cutoff(raw),rounds})
}

const button=(name,key,cls='minor')=>`<button class="${cls}" data-week="${name}" type="button">${x(key)}</button>`
const field=(name,key,value='',attrs='')=>`<label class="wfField">${x(key)}
  <input data-week-field="${name}" value="${e(value)}" autocomplete="off" spellcheck="false" ${attrs}></label>`
function newQuestion(){
  return `<div class="wkQuestion">${field('question','固定买家问题','','maxlength="450"')}
    ${field('url','目标网址','','type="url" maxlength="2000" placeholder="https://…"')}
    ${button('remove','移除此题','link')}</div>`
}
function newPlan(){
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
  return `<strong>${x('新建 12 周计划')}</strong>
    <small>${x('从已结束的一周开始。所有问题须指向同一站点，网址不含参数。')}</small>
    <div class="wkGrid">${field('start','开始日期',shift(today(zone),-7),'type="date"')}
      ${Object.entries(settings).map(([k,key])=>field(k,key,k==='timezone'?zone:'',
        k==='currency'?'maxlength="3" placeholder="USD"':'maxlength="180"')).join('')}</div>
    <div data-week-questions>${newQuestion()}</div>
    <div class="row">${button('add','再加一题')}${button('create','创建空白计划','gold compact')}${button('close','关闭','link')}</div>`
}
function questionHTML(q,answer,index){
  const mode=!answer?'missing':answer.sources===null?'unknown':answer.sources.length?'list':'none'
  return `<fieldset class="wkCard" data-week-card="${index}">
    <legend>${index+1} · ${e(q.question)}</legend><small>${e(q.url)}</small>
    <label class="wfField">${x('回答与来源')}
      <select data-week-status>${Object.entries(modes).map(([k,key])=>
        `<option value="${k}" ${mode===k?'selected':''}>${x(key)}</option>`).join('')}</select></label>
    <div data-week-proof ${answer?'':'hidden'}>${field('proof','唯一证据代号',answer?.proof,
      'maxlength="96" placeholder="w01-q01"')}</div>
    <div data-week-links ${mode==='list'?'':'hidden'}>
      <label class="wfField">${x('回答或网址')}<textarea data-week-input rows="3" autocomplete="off" spellcheck="false" maxlength="100000">${e(answer?.sources?.join('\n'))}</textarea></label>
      ${button('extract','提取并核对来源')}
      <div data-week-checks></div>
    </div>
    <small data-week-note role="status">${answer?.sources?.length?x('已核对的来源沿用原记录。'):''}</small>
    <small data-week-issue role="alert"></small>
  </fieldset>`
}
function editHTML(raw,start){
  const row=raw.rounds.find(r=>r.start===start)||blank(start)
  const week=s=>1+(day(s)-day(raw.rounds[0].start))/7
  const {count}=schedule(raw)
  const options=weekChoices(raw,start).map(s=>`<option value="${s}" ${s===start?'selected':''}>${week(s)} · ${s} – ${shift(s,6)}${raw.rounds.some(r=>r.start===s)?' ✓':''}</option>`)
  return `<strong>${e(raw.engine)} · ${e(raw.mode)} · ${e(raw.region)}</strong>
    <small>${x('仅列已结束的周。✓ 表示已有记录。')} ${e(raw.timezone)}</small>
    <div class="wkGrid"><label class="wfField">${x('跟踪周')}<select data-week-period>${options.join('')}</select></label>
      ${field('date','采样日期',row.observedAt,`type="date" min="${start}" max="${shift(start,7)}"`)}</div>
    ${count>156&&raw.rounds.length<156?`<div class="row">
      <label class="wfField">${x('跳到周次（1–{0}）',count)}
        <input type="number" required data-week-jump min="1" max="${count}" step="1" value="${week(start)}">
      </label>${button('jump','跳转')}</div>`:''}
    ${raw.rounds.length>=156?`<small>${x('已记录 156 周。如需继续，请另存并新建计划。')}</small>`:''}
    <small>${x('有回答时填写实际采样日，限当周或结束次日。每条证据使用不同的英文或数字代号。')}</small>
    ${raw.questions.map((q,i)=>questionHTML(q,row.answers.find(a=>a.id===q.id),i)).join('')}
    <strong>${e(raw.channel)} · ${e(raw.currency)}</strong><small>${e(raw.trafficScope)} · ${e(raw.scope)}</small>
    <small>${x('缺失留空。完成结账会话不得多于会话。')}</small>
    <div class="wkGrid">${Object.entries(measures).map(([k,key])=>field(k,key,row[k],k==='net'?'inputmode="decimal"':'inputmode="numeric"')).join('')}</div>
    <div class="row">${button('apply','确认本周记录','gold compact')}${button('close','关闭','link')}</div>`
}

function planHTML(raw){
  const first=raw.rounds[0].start
  return `${raw.sample?`<strong data-phase="due">${x('模拟数据 · 仅作演示')}</strong>`:''}
    <div class="wkSchedule"><b>${x('计划复查日')}</b>
      ${[4,8,12].map(n=>`<span>${x('第 {0} 周',n)} <time>${e(shift(first,7*n))}</time></span>`).join('')}</div>`
}

const at=(node,key)=>node.querySelector('[data-week-'+key+']')
const value=(node,key)=>at(node,'field="'+key+'"').value.trim()
const action=(node,k)=>node.querySelector('[data-week="'+k+'"]')
function reviewLinks(card,q){
  const list=at(card,'checks')
  list.replaceChildren()
  at(card,'note').textContent=''
  try{
    const mode=at(card,'status').value,text=at(card,'input').value
    const urls=weekSources(mode,text)
    if(mode==='answer'&&Array.from(text.matchAll(markdownLabel)).some(m=>/https?:\/\//iu.test(m[1])))
      at(card,'note').textContent=t('链接文字也包含网址。只提取了链接的实际去向，请核对原文。')
    const page=target(q.url),site=new URL(page).origin
    list.innerHTML=`<small>${x('请与完整来源逐条核对。多余或缺失的链接请修改后重新提取。')}</small>`+
      urls.map(url=>{
        const match=url===page?'引用目标页':new URL(url).origin===site?'引用本站':'其他网站'
        return `<label class="wkCheck"><input type="checkbox" data-week-verified value="${e(url)}"><span><b>${x(match)}</b> ${e(url)}</span></label>`
      }).join('')
    at(card,'issue').textContent=''
  }catch(error){at(card,'issue').textContent=t(error.message===pendingDestination?pendingDestination:'未能提取。请核对完整的 http(s) 网址并移除私密参数。')}
}

function readCards(host,raw,start){
  const previous=raw.rounds.find(r=>r.start===start)?.answers||[]
  const used=new Set(raw.rounds.filter(r=>r.start!==start).flatMap(r=>r.answers.map(a=>a.proof)))
  const answers=[]
  for(const card of host.querySelectorAll('[data-week-card]')){
    const id=raw.questions[card.dataset.weekCard].id
    let record=previous.find(a=>a.id===id)
    try{
      if(card.dataset.edited){
        record=weekAnswer(id,{mode:at(card,'status').value,proof:value(card,'proof'),
          text:at(card,'input').value,verified:[...card.querySelectorAll('[data-week-verified]:checked')].map(box=>box.value)})
      }
      if(record){
        check(!used.has(record.proof))
        used.add(record.proof)
        answers.push(record)
      }
    }catch{
      at(card,'issue').textContent=t('请检查证据代号，并逐条勾选已核对的来源。')
      at(card,'status').focus()
      throw Error()
    }
  }
  return answers
}

export function mountWeekEditor(host,{download,onChange}){
  let raw=null,pending=false,unsaved=false,start='',screen=''
  const controller=new AbortController()
  const listen=(node,type,fn)=>node.addEventListener(type,fn,{signal:controller.signal})
  const discard=()=>window.confirm(t('尚未另存，放弃这些更改吗？'))
  const canDiscard=()=>!(pending||unsaved)||discard()
  listen(window,'beforeunload',event=>{
    if(pending||unsaved){event.preventDefault();event.returnValue=true}
  })
  host.classList.add('weekEditor')
  host.innerHTML=`<div data-week-plan hidden></div>
    <div class="row">${button('new','新建 12 周计划')}${button('edit','续填每周记录','gold compact')}</div>
    <div data-week-body hidden></div>
    <div role="alert" tabindex="-1" data-week-error></div>
    <div data-week-message role="status"></div>
    <div class="wkSave" data-week-download hidden>
      <label class="wkCheck"><input type="checkbox" data-week-consent autocomplete="off">
      <span>${x('我同意在本机另存含私人网址、证据代号和经营数据的文件。')}</span></label>
      ${button('save','另存续填 JSON')}
    </div>`
  const body=at(host,'body'),error=at(host,'error'),message=at(host,'message'),consent=at(host,'consent')
  function protect(){
    consent.checked=false
    action(host,'save').disabled=true
  }
  function display(next='',selected=''){
    pending=false
    screen=next
    start=selected
    protect()
    at(host,'plan').hidden=!raw||next==='new'
    at(host,'plan').innerHTML=raw&&next!=='new'?planHTML(raw):''
    action(host,'edit').hidden=!raw||!!next
    action(host,'new').hidden=!!next
    body.hidden=!next
    body.innerHTML=next==='new'?newPlan():next==='edit'?editHTML(raw,start):''
    error.textContent=''
    at(host,'download').hidden=!raw||!!next
    message.textContent=unsaved?t('更改仅在本页，离开前请另存续填文件。'):''
    if(next)body.querySelector('input,select')?.focus({preventScroll:true})
  }
  function accept(next,edit=false){
    onChange(JSON.stringify(next))
    raw=next
    unsaved=true
    display(edit?'edit':'',edit?raw.rounds[0].start:'')
    if(!edit)consent.focus()
  }
  function apply(){
    const answers=readCards(body,raw,start)
    const values=Object.fromEntries(Object.keys(measures).map(k=>[k,value(body,k)]))
    const next=mergeWeek(raw,{start,observedAt:value(body,'date'),answers,...values})
    const prior=raw.rounds.find(r=>r.start===start)
    if(prior&&(prior.observedAt||prior.answers.length||Object.keys(measures).some(k=>prior[k]!==null))&&
       !window.confirm(t('更新已有周记录吗？原文件不会被修改。')))return
    accept(next)
  }
  listen(body,'input',event=>{
    const node=event.target
    if(node.hasAttribute('data-week-period')||node.hasAttribute('data-week-jump'))return
    pending=true
    error.textContent=''
    const card=node.closest('[data-week-card]')
    if(!card)return
    card.dataset.edited='true'
    at(card,'issue').textContent=at(card,'note').textContent=''
    if(node===at(card,'input')||node===at(card,'status'))at(card,'checks').replaceChildren()
    if(node===at(card,'status')){
      at(card,'proof').hidden=node.value==='missing'
      at(card,'links').hidden=!['list','answer'].includes(node.value)
    }
  })
  listen(body,'change',event=>{
    if(event.target!==at(body,'period'))return
    if(pending&&!discard()){event.target.value=start;return}
    display('edit',event.target.value)
  })
  listen(consent,'change',()=>{action(host,'save').disabled=!consent.checked})
  listen(host,'click',event=>{
    const btn=event.target.closest('[data-week]')
    if(!btn)return
    const key=btn.dataset.week
    error.textContent=''
    try{
      if(key==='new')display('new')
      if(key==='edit')display('edit',resumeWeek(raw))
      if(key==='jump'){
        const input=at(body,'jump'),n=input.valueAsNumber
        if(!input.reportValidity()||!Number.isSafeInteger(n))return
        const next=shift(raw.rounds[0].start,(n-1)*7)
        check(allowedWeek(schedule(raw),next))
        if(next!==start&&(!pending||discard()))display('edit',next)
      }
      if(key==='close'&&(!pending||discard()))display()
      if(key==='add'||key==='remove'){
        const list=at(body,'questions')
        if(key==='add'&&list.children.length<50){
          list.insertAdjacentHTML('beforeend',newQuestion())
          list.lastElementChild.querySelector('input').focus()
        }
        if(key==='remove'&&list.children.length>1)btn.closest('.wkQuestion').remove()
        action(body,'add').disabled=list.children.length>=50
      }
      if(key==='create'){
        const config=Object.fromEntries([...Object.keys(settings),'start'].map(k=>[k,value(body,k)]))
        const panel=[...at(body,'questions').children].map(q=>({question:value(q,'question'),url:value(q,'url')}))
        const plan=createWeekPlan(config,panel)
        if(!unsaved||discard())accept(plan,true)
      }
      if(key==='extract'){
        const card=btn.closest('[data-week-card]')
        pending=true
        card.dataset.edited='true'
        reviewLinks(card,raw.questions[card.dataset.weekCard])
      }
      if(key==='apply')apply()
      if(key==='save'&&raw&&!screen&&consent.checked){
        protect()
        const text=JSON.stringify(raw)
        readTracking(text)
        download('tracking-private-'+raw.asOf+'.json',text,'application/json')
        unsaved=false
        message.textContent=t('请检查本机下载。下次导入续填文件。')
      }
    }catch{
      error.textContent=t(key==='create'?'请填全设置，核对已结束的首周、时区、币种和同站网址。':
        '未应用。请核对日期、来源、证据代号和经营数字。')
      if(!body.querySelector('[data-week-issue]:not(:empty)'))error.focus()
    }
  })
  function load(text){
    raw=text?JSON.parse(text):null
    unsaved=false
    display()
  }
  load()
  return {load,canDiscard,destroy(){controller.abort();raw=null;host.replaceChildren()}}
}
