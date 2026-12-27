import {describeIssue} from './issues.mjs'
import {t} from '../i18n.mjs'
import {demoReview,runReview,reviewText} from './index.mjs'
import {invalid,mergeSources,validateInput} from './input.mjs'
import {cutoffHint,evidence,reviewForm,reviewFrame,reviewResult,template} from './view.mjs'
import {readFiles} from './files.mjs'
import {calendarHTML,mountPlans} from './follow-panel.mjs'
import {mountInspection} from './inspect-panel.mjs'
import {mountSearchImport} from './gsc-panel.mjs'
import {mountGoogle} from './google-panel.mjs'
import {mountTracking} from './tracking-panel.mjs'
import {mountCapture} from './geo-capture.mjs'
import {syncMessage} from './messages.mjs'

// Keep deferred imports separate until the operator accepts the comparison.
// Navigation and language changes may remount this view. Neither saves data.
let previous=null,incoming=null
let active=false,personal={},preview=null,example=false,report=false,form={}
export const reviewVisible=()=>active
export function openReview(seed={}){
  active=true
  const fresh=Object.fromEntries(['url','question','brand'].filter(k=>seed[k]).map(k=>[k,seed[k]]))
  if(!Object.keys(personal).length)personal=fresh
  incoming=Object.keys(fresh).some(k=>fresh[k]!==personal[k])?fresh:null
}
export function mountReview(host,ctx,{close,download}){
  let pending=null,current=null,capture,inspection,tracking,zip,google
  const storage={archive:null}
  const find=id=>host.querySelector('#rv-'+id)
  const save=(name,data)=>download(name+'.json',JSON.stringify(data,null,2),'application/json')
  const fail=text=>{
    const alert=find('error')
    if(alert){alert.textContent=text;alert.focus()}
  }
  function clearTools(){
    inspection?.destroy()
    capture?.destroy()
    tracking?.destroy()
    zip?.destroy()
    google?.destroy()
    zip=google=tracking=inspection=capture=null
  }
  const canDiscard=()=>tracking?.canDiscard?.()!==false
  function load(entry){
    if(!canDiscard())return
    const hasDraft=Object.values(personal).some(value=>Array.isArray(value)?value.length:!!value)
    if(hasDraft&&!window.confirm(t('将替换当前编辑区的材料。继续吗？')))return
    storage.archive=null
    personal=entry
    report=false
    previous=null
    form={}
    draw(true)
  }
  function mountTools(){
    if(find('plans'))mountPlans(find('plans'),{report:current,load,notify:ctx.notify})
    if(current)return
    tracking=mountTracking(find('tracking'),{download})
    zip=mountSearchImport(find('gsc'),{getInput:()=>personal,storage,download,
      select:url=>{
        find('url').value=url
        find('url').dispatchEvent(new Event('input',{bubbles:true}))
      },
      preview:changed=>{
        const proposed={...personal,...changed}
        runReview(proposed)
        if(!canDiscard())return
        preview=proposed
        draw(true)
      }})
    if(ctx.google)google=mountGoogle(find('google'),{request:ctx.google,ready:!!ctx.sync,
      open:ctx.googleOpen,change:enabled=>{
        stop()
        Object.assign(ctx,ctx.onConnection(enabled))
        ctx.googleOpen=true
        draw()
      }})
    const lock=()=>{find('url').readOnly=!!personal.geo?.length}
    lock()
    inspection=mountInspection(find('inspect'),{url:()=>personal.url,sync:ctx.inspect,notify:ctx.notify})
    capture=mountCapture(find('capture'),{getInput:()=>personal,download,notify:ctx.notify,
      update:rows=>{
        personal.geo=rows
        lock()
        find('sources').innerHTML=evidence(personal)
      }})
  }
  function draw(focus=false){
    clearTools()
    const data=example||preview||personal
    current=example||preview||report?runReview(data):null
    host.innerHTML=reviewFrame(current?reviewResult(current,!!preview,!!previous&&!preview&&!example):reviewForm(personal,ctx,form),example)
    if(incoming&&!preview&&!example){
      const box=document.createElement('div')
      box.className='rvTargetNotice'
      box.setAttribute('role','status')
      const message=document.createElement('strong')
      message.textContent=t('保留了上次的复盘。本次搜索目标不同。')+' '+(incoming.url||incoming.question||'')
      box.append(message)
      for(const [action,label] of [['switch','用新目标重新开始'],['keep','继续上次复盘']]){
        const button=document.createElement('button')
        button.type='button'
        button.className='minor'
        button.dataset.rv=action
        button.textContent=t(label)
        box.append(button)
      }
      find('content').prepend(box)
    }
    mountTools()
    const root=host.firstElementChild
    root.onclick=event=>{
      const key=event.target.closest('[data-rv]')?.dataset.rv
      if(!key)return
      try{handle(key)}catch(error){fail(describeIssue(error,t))}
    }
    root.oninput=event=>{
      const key=event.target.dataset.rvField
      if(key){
        const target=['market','device'].includes(key)?form:personal
        target[key]=event.target.value
        if(key==='url')inspection?.reset()
        if(key==='changedAt'){
          delete personal.cutoffSource
          zip?.dateChanged()
          find('cutoff-mode').textContent=cutoffHint(personal)
          find('calendar').innerHTML=calendarHTML(personal.changedAt)
        }
        find('error').textContent=''
      }
    }
    find('files')?.addEventListener('change',event=>{
      const files=[...event.target.files]
      event.target.value=''
      if(files.some(f=>/\.zip$/i.test(f.name)||f.type==='application/zip'))return zip.read(files)
      if(files.length)stage(files)
    })
    if(focus)(find('result')||find('url'))?.focus({preventScroll:true})
    if(focus)host.parentElement.querySelector('.wfMasthead')?.scrollIntoView({block:'start'})
  }
  function stop(){
    pending?.abort()
    pending=null
  }
  async function sync(signal){
    const {url,changedAt}=validateInput({url:personal.url,changedAt:personal.changedAt})
    const query={url,changedAt,days:28,device:form.device||'all'}
    if(form.market?.trim())query.market=form.market.trim()
    const {rows,windows}=await ctx.sync(query,signal)
    if(rows.length!==2||windows.some(w=>w.state!=='observed')){
      const detail=windows.map(w=>w.start+' – '+w.end+' · '+w.coveredDays+'/28 '+t('天')+(w.missingDates?.length?' · '+w.missingDates.join(', '):w.reason==='no_rows'?' · '+t('未返回数据，不能视为零'):'')).join(' / ')
      throw Object.assign(Error(),{detail:t('数据不完整，原有搜索数据已保留。')+' '+detail})
    }
    return mergeSources(personal,[{kind:'search',rows}])
  }
  async function stage(files){
    if(pending)return
    const task=pending=new AbortController()
    find('error').textContent=''
    find('content').inert=true
    find('busy').hidden=false
    find('busy').querySelector('button').focus()
    try{
      const proposed=await (files?readFiles(files,personal):sync(task.signal))
      if(task!==pending)return
      runReview(proposed)
      if(!canDiscard())return
      preview=proposed
      draw(true)
    }catch(error){
      if(task!==pending)return
      fail(error.detail||(!files&&error.code?syncMessage(error.code):
        t('导入失败，原有数据已保留。')+' '+describeIssue(error instanceof TypeError?Error(invalid):error,t)))
    }finally{
      if(task===pending){
        pending=null
        find('content').inert=false
        find('busy').hidden=true
      }
    }
  }
  function handle(key){
    if((['back','demo','run','reset'].includes(key)||key.startsWith('remove-'))&&!canDiscard())return
    if(key==='abort'){
      stop()
      find('content').inert=false
      find('busy').hidden=true
      const connection=host.querySelector('[data-rv="sync"]')?.closest('details')
      if(connection){connection.open=false;connection.querySelector('summary').focus()}
      find('note').textContent=t('已取消。')
      return
    }
    if(key==='keep'){incoming=null;host.querySelector('.rvTargetNotice')?.remove();return}
    if(key==='switch'&&incoming&&!pending){
      if(!canDiscard()||!window.confirm(t('将替换当前编辑区的材料。继续吗？')))return
      storage.archive=null
      personal=incoming
      form={}
      previous=incoming=preview=null
      report=example=false
      return draw(true)
    }
    if(key==='back'){
      stop();active=example=false;preview=null;close()
      host.parentElement.querySelector('[data-flow=growth]')?.focus()
      return
    }
    if(pending)return
    if(key.startsWith('template-')){
      const type=key.slice(9)
      return download(type+'.csv',template(type),'text/csv')
    }
    if(key==='choose')return find('files').click()
    if(key==='sync')return void stage()
    if(key==='text')return download('review.txt',reviewText(current),'text/plain')
    if(key==='json')return save('review.result',current)
    if(key==='example-file')return save('review.example',example)
    if(key==='queue')return save('geo.tasks',current.sections.geo.nextSample)
    if(key==='run'){
      if(!personal.url||!personal.changedAt)return fail(t('请先填写网址和分隔日期。'))
      capture?.check()
      runReview(personal)
      report=true
    }
    if(key==='demo')example=demoReview()
    if(key==='personal')example=false
    if(key==='apply'){
      if(current.sample){example=preview;report=false}
      else{previous=personal;personal=preview;report=true}
      preview=null
    }
    if(key==='cancel')preview=null
    if(key==='undo'&&previous){personal=previous;previous=null;report=false}
    if(key==='edit'){report=example=false;previous=null}
    if(key==='reset'){incoming=null;storage.archive=null;personal={};form={};previous=null}
    if(key.startsWith('remove-'))delete personal[key.slice(7)]
    draw(true)
    if(key==='reset')ctx.notify(t('当前材料已清空，复查清单未变。'))
  }
  draw()
  return {canDiscard,destroy(){stop();clearTools()}}
}
