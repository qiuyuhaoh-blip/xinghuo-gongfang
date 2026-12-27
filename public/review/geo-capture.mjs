// The observation file is a local working copy containing source text.
// Keep it separate from the aggregate report and from sales/search data.
import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'
import {target,validateInput,invalid,requireValid} from './input.mjs'
import {reviewGeo} from './geo.mjs'
import {unresolvedSource,pendingDestination} from '../citation-evidence.mjs'
import {describeIssue} from './issues.mjs'

const consent='我已移除私人信息，确认下载含问题、回答原文和来源网址的文件。'
const missing='先填目标网址、分隔日期和固定问题。'
const conditions='请填写采样日期、引擎、地区、模式和回答原文。'
const panelError='请核对来源状态。有来源时每行填一个完整网址。'
const duplicate='同一天、同一条件下已记录这条回答。'
const cutoff='分隔日不参与对比，请记录其他日期的真实回答。'
const check=(ok,message)=>{if(!ok)throw Error(message)}
const trim=s=>typeof s==='string'?s.trim():''

// Project the input onto the minimum set of fields needed to resume a GEO
// review. No marketing reports, drafts or connection settings travel with it.
function topic(input,lockedURL){
  const geo=input.geo||[]
  const question=trim(input.question)||trim(geo[0]?.question)
  check(question&&trim(input.url)&&input.changedAt,missing)
  const url=target(input.url)
  if(lockedURL)check(url===target(lockedURL),'目标网址不同。')
  const data={url,changedAt:input.changedAt,question,geo}
  if(trim(input.brand))data.brand=trim(input.brand)
  if(input.sample===true)data.sample=true
  return validateInput(data)
}

function sources({panel,citations}){
  requireValid(citations==null||typeof citations==='string')
  const text=trim(citations)
  if(panel==='unknown'||panel==='none'){
    check(!text,panelError)
    return panel==='none'?[]:null
  }
  check(panel==='urls'&&text,panelError)
  const urls=text.split(/\r\n?|\n/).map(trim).filter(Boolean)
  check(urls.length<=100&&urls.every(url=>/^https?:\/\/[^/]/iu.test(url)&&!/[|\s\\]/u.test(url)),panelError)
  return urls
}

function trials(groups){
  let count=0
  for(const group of groups)for(const round of group.rounds)count+=round.valid+round.missing
  return count
}

export function captureObservation(input,draft,lockedURL){
  const data=topic(input,lockedURL)
  const row={question:data.question}
  for(const key of ['engine','region','mode','date','answer']){
    row[key]=trim(draft[key])
    check(row[key],conditions)
  }
  check(row.date!==data.changedAt,cutoff)
  check(['','true','false'].includes(draft.correct),conditions)
  row.correct=draft.correct===''?null:draft.correct==='true'
  row.citations=sources(draft)
  const geo=[...data.geo,row]
  validateInput({...data,geo})
  // The review engine owns normalization, duplicate detection and limits.
  const [scope]=reviewGeo([row],data).groups
  check(scope?.engine&&scope.region&&scope.mode,conditions)
  const after=reviewGeo(geo,data)
  if(data.geo.length)check(trials(after.groups)>trials(reviewGeo(data.geo,data).groups),duplicate)
  return geo
}

export function withoutObservation(rows,index){
  requireValid(Array.isArray(rows)&&Number.isInteger(index)&&index>=0&&index<rows.length)
  return rows.filter((_,i)=>i!==index)
}

export function observationFile(input,confirmed,lockedURL){
  check(confirmed===true,consent)
  const data=topic(input,lockedURL)
  requireValid(data.geo.length)
  reviewGeo(data.geo,data)
  const text=JSON.stringify(data)
  requireValid(new TextEncoder().encode(text).length<=8_000_000)
  return text
}

const x=(s,...args)=>e(t(s,...args))
const panelLabels={unknown:'尚未核对来源',none:'已查，无来源',urls:'已查，有来源'}
const factLabels={'':'未核实',true:'正确',false:'有误'}
const field=(key,label,max,type='text',hint='')=>`<label class="wfField">`+x(label)+
  `<input type="${type}" data-capture-field="${key}" autocomplete="off" maxlength="${max}" placeholder="${e(hint)}"></label>`
const select=(key,label,options)=>`<label class="wfField">${x(label)}<select data-capture-field="${key}">
  ${Object.entries(options).map(([v,s])=>`<option value="${v}">${x(s)}</option>`).join('')}</select></label>`

function card(){
  return `<details class="capCard">
    <summary data-capture="open">03　GEO · ${x('记录 AI 回答')} <span data-capture-count></span></summary>
    <div class="capBody">
      <small>${x('在上方填写问题。每次只添加一条真实回答，关闭页面前请下载留存。')}</small>
      <div class="capFields">
        ${field('date','采样日期',10,'date')}${field('engine','引擎',100)}
        ${field('region','地区',80,'text','GB')}${field('mode','模式',80,'text','Search')}
      </div>
      <label class="wfField">${x('回答原文')}
        <textarea data-capture-field="answer" autocomplete="off" spellcheck="false" rows="4" maxlength="16000"></textarea>
      </label>
      <div class="capFields capChecks">
        ${select('panel','来源面板',panelLabels)}${select('correct','事实核对',factLabels)}
      </div>
      <label class="wfField" data-capture-urls hidden>${x('来源网址，每行一个')}
        <textarea data-capture-field="citations" autocomplete="off" spellcheck="false" rows="3"></textarea>
      </label>
      <div class="row">
        <button type="button" data-capture="add" class="gold compact">${x('添加回答')}</button>
        <small data-capture-status role="status"></small>
      </div>
      <p role="alert" tabindex="-1" data-capture-error></p>
      <div data-capture-list></div>
      <div class="capExport" data-capture-export hidden>
        <label><input type="checkbox" autocomplete="off" data-capture-field="confirm"> ${x(consent)}</label>
        <button type="button" class="minor" data-capture="download" disabled>${x('下载同题观察文件')}</button>
      </div>
    </div>
  </details>`
}

function record(row,index){
  const raw=trim(row.citations)
  const urls=Array.isArray(row.citations)?row.citations:
    /^(?:none|\[\s*\])$/iu.test(raw)?[]:raw?raw.split('|'):null
  const panel=urls==null?'unknown':urls.length?'urls':'none'
  const unresolved=urls?.some(value=>{
    try{return unresolvedSource(value)}catch{return false}
  })
  const accuracy=String(row.correct??'').trim().toLowerCase()
  const facts=['true','false'].includes(accuracy)?accuracy:''
  const meta=[index+1,row.date,row.engine,row.region,row.mode].map(e).join(' · ')
  return `<div class="capRecord"><details>
    <summary>${meta}<small>${x(unresolved?pendingDestination:panelLabels[panel])} · ${x(factLabels[facts])}</small></summary>
    <strong>${e(row.question)}</strong><p>${e(row.answer)}</p>
    ${urls?.length?`<ul>${urls.map(url=>`<li>${e(url)}</li>`).join('')}</ul>`:''}
  </details>
  <button type="button" data-capture-remove="${index}" aria-label="${x('移除第 {0} 条回答',index+1)}" class="link">${x('移除')}</button></div>`
}

function localDay(){
  const now=new Date()
  return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
}

export function mountCapture(element,{getInput,update,download,notify=()=>{}}){
  element.innerHTML=card()
  const find=key=>element.querySelector(`[data-capture-${key}]`)
  const control=key=>element.querySelector(`[data-capture-field="${key}"]`)
  const downloadButton=element.querySelector('[data-capture="download"]')
  let shown=getInput().geo||[]
  let lockedURL=shown.length?getInput().url:null
  function syncConsent(){
    downloadButton.disabled=!shown.length||!control('confirm').checked
  }
  function resetConsent(){
    control('confirm').checked=false
    syncConsent()
  }
  function renderRecords(){
    find('count').textContent=String(shown.length)
    find('list').innerHTML=shown.map(record).join('')
    find('export').hidden=!shown.length
    resetConsent()
  }
  function checkDraft(){
    if(control('answer').value.trim()||control('citations').value.trim()){
      element.querySelector('details').open=true
      throw Error('还有回答未添加。请先添加回答或清空草稿。')
    }
  }
  function checkTopic(){
    checkDraft()
    const input=getInput()
    if(!input.geo?.length)return
    const data=topic(input,lockedURL)
    reviewGeo(data.geo,data)
  }
  function commit(rows,message){
    const nextURL=rows.length?getInput().url:null
    update(rows)
    lockedURL=nextURL
    shown=rows
    renderRecords()
    find('status').textContent=t(message)
    notify(t(message))
  }
  function panelChanged(){
    const hidden=control('panel').value!=='urls'
    find('urls').hidden=hidden
    if(hidden)control('citations').value=''
  }
  function handleClick(event){
    const button=event.target.closest('button')
    if(!button||!element.contains(button))return
    find('error').textContent=''
    find('status').textContent=''
    try{
      const input=getInput()
      if(button.dataset.capture==='add'){
        const draft={}
        for(const key of ['engine','region','mode','date','answer','panel','citations','correct'])draft[key]=control(key).value
        commit(captureObservation(input,draft,lockedURL),'已添加回答。')
        control('answer').value=''
        control('panel').value='unknown'
        control('correct').value=''
        panelChanged()
        control('answer').focus()
      }else if(button.dataset.captureRemove!=null){
        const index=Number(button.dataset.captureRemove)
        requireValid(input.geo?.[index]===shown[index])
        commit(withoutObservation(input.geo,index),'已移除回答。')
        const next=element.querySelector(`[data-capture-remove="${Math.min(index,shown.length-1)}"]`)
        const focus=next||control('answer')
        focus.focus()
      }else if(button.dataset.capture==='download'){
        checkDraft()
        const text=observationFile(input,control('confirm').checked,lockedURL)
        resetConsent()
        download('geo.observations.json',text,'application/json')
      }
    }catch(error){
      const box=find('error')
      box.textContent=error instanceof TypeError?t(invalid):describeIssue(error,t)
      box.focus()
    }
  }
  const last=shown.at(-1)
  control('date').value=localDay()
  if(last)for(const key of ['engine','region','mode'])control(key).value=last[key]||''
  renderRecords()
  element.addEventListener('click',handleClick)
  control('panel').addEventListener('change',panelChanged)
  control('confirm').addEventListener('change',syncConsent)
  return {check:checkTopic,destroy(){
    element.removeEventListener('click',handleClick)
    control('panel')?.removeEventListener('change',panelChanged)
    control('confirm')?.removeEventListener('change',syncConsent)
    element.replaceChildren()
  }}
}
