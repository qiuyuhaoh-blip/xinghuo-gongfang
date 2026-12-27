// Own transient requests and local snapshots here. Repainting invalidates
// pending work, so a response can never replace a newer draft or language.
import {t} from '../i18n.mjs'
import {mountImports} from '../imports/ui.mjs'
import {commitEditors} from '../diagnostic-editor.mjs'
import {normalizeTarget,auditReports,auditError,siteSummary} from './audit.mjs'
import {saveItem,readShelf,snapshot,reviewSaved,forgetItem} from './history.mjs'
import {planFor} from './dashboard.mjs'

const read=()=>{try{return readShelf(window.localStorage)}catch{return []}}
export const entriesFor=id=>read().filter(record=>record.workflow===id)
// Remember what a draft referred to before subsequent edits. Reusing
// observations for another question requires an explicit human decision.
const target=value=>{try{return normalizeTarget(value)}catch{return value?.trim()}}
export function rememberTarget(s){
  const input=s.input
  s.binding??={}
  if(input.url&&(input.page||input.gsc||input.productFacts||input.journey||input.sessions||
    input.observations?.length||s.editors))s.binding.url??=target(input.url)
  if(input.question&&input.observations?.length)s.binding.question??=input.question.trim()
}
export function confirmTarget(s){
  const {binding={},input}=s
  const changed=binding.url&&binding.url!==target(input.url)||
    binding.question&&input.observations?.length&&binding.question!==input.question?.trim()
  if(changed&&!window.confirm(t('网址或问题已改变。确认现有材料仍适用？')))return false
  s.binding=null
  rememberTarget(s)
  return true
}
export function showReport(state,result){
  state.binding=null
  rememberTarget(state)
  const saved=!result.sample&&entriesFor(result.workflow).find(item=>item.url===result.focus.url)
  Object.assign(state,{result,display:null,saved,comparison:saved?reviewSaved(saved,result):null})
}
export function createDesk(host,ctx,{paint,state,workflow,download}){
  let abort,unmount,visible=[]
  function shelf(){
    visible=entriesFor(workflow())
    return visible
  }
  const at=query=>host.querySelector(query)
  const notify=key=>ctx.notify(t(key))
  const focus=()=>{
    const title=at('#wfResult')
    if(!title)return
    title.focus({preventScroll:true})
    title.scrollIntoView({block:'start'})
  }
  function clear(){
    abort?.abort()
    unmount?.()
    abort=unmount=null
  }
  function mount(){
    const target=at('#wfImporter'),s=state()
    if(at('#deskPage'))at('#deskPage').onchange=event=>select(s,Number(event.target.value))
    if(!target)return
    rememberTarget(s)
    const getInput=()=>{
      const value={...s.input}
      if(value.url)try{value.url=normalizeTarget(value.url)}catch{}
      return value
    }
    unmount=mountImports(target,{workflow:workflow(),getInput,hasDraft:k=>!!s.editors?.[k],
      onApply(patch){
        if(!confirmTarget(s))return false
        if(!target.isConnected||s!==state())return false
        if(patch.gsc&&(s.input.business||s.editors?.business||s.input.keyword)){
          if(!window.confirm(t('更换查询表将清除旧选词和商业筛选，继续吗？')))return false
          delete s.input.keyword
          delete s.input.business
          if(s.editors)delete s.editors.business
        }
        for(const k of Object.keys(patch))if(s.editors)delete s.editors[k]
        s.input={...getInput(),...patch}
        s.edited=true
        paint()
        notify('已载入输入，核对后再运行检查。')
        return true
      }})
  }
  function select(s,value){
    const site=s.site,index=Math.max(value,0)
    const job=site.jobs[index]
    if(!job)return
    site.index=index
    site.overview=value===-1
    s.input=job.input
    s.proposed=job.proposed
    showReport(s,job.report)
    paint()
    focus()
  }
  async function scan(s){
    if(abort||!ctx.audit||ctx.offline||!at('#deskLimit'))return
    if(!confirmTarget(s))return
    if(s.input.observations?.length&&!s.input.question?.trim()){
      at('#wfError').textContent=t('先固定问题和目标网址。')
      at('#wf-question').focus()
      return
    }
    commitEditors(s)
    if(s.input.page&&!window.confirm(t('用新读取的网页替换当前页面材料？')))return
    let url
    const error=at('#wfError')
    try{url=normalizeTarget(s.input.url)}catch(reason){
      error.textContent=auditError(reason)
      at('#wf-url').focus()
      return
    }
    const limit=Number(at('#deskLimit').value)
    const request=abort=new AbortController()
    const panel=at('.deskStart'),note=at('#deskNetwork'),previous=note.textContent
    const locked=[...at('.wfPaper').querySelectorAll('button:enabled:not([data-flow=cancelAudit]),input:enabled,textarea:enabled,select:enabled')]
    panel.classList.add('waiting')
    error.textContent=''
    note.textContent=t('正在读取公开网页，最多 35 秒。')
    locked.forEach(el=>el.disabled=true)
    at('[data-flow=cancelAudit]').focus()
    let capture
    try{
      capture=await ctx.audit({url,limit},request.signal)
      if(request.signal.aborted||state()!==s||!panel.isConnected)return
      const jobs=auditReports(capture,s.input)
      s.site={capture,jobs}
      s.edited=true
      s.editors=null
      select(s,jobs.length>1?-1:0)
    }catch(reason){
      if(!panel.isConnected)return
      if(capture&&!reason.code)throw reason
      error.textContent=auditError(request.signal.aborted?{code:'aborted'}:reason)
    }finally{
      if(abort===request)abort=null
      panel.classList.remove('waiting')
      locked.forEach(el=>el.disabled=false)
      note.textContent=previous
      if(panel.isConnected)at('[data-flow=audit]').focus({preventScroll:true})
    }
  }
  function manage(action,s){
    const current=s.saved
    try{
      if(action==='saveBase'){
        const record=snapshot(s.result)
        const list=read()
        if((list.length>=8||list.some(row=>row.key===record.key))&&!window.confirm(t('这会替换同页或最早的基线，继续吗？')))return
        saveItem(window.localStorage,record)
        s.saved=record
        paint()
        notify('基线已保存，再次检查同页时自动对比。')
        return
      }
      const item=action==='forgetBase'?current:visible[Number(action.split('-')[1])]
      if(!item)return
      if(!read().some(row=>row.key===item.key&&row.at===item.at)){
        paint()
        notify('材料已变更，请重新预览。')
        return
      }
      if(action.startsWith('loadBase-')){
        if(s.edited&&!window.confirm(t('用基线网址开始新检查？当前草稿会清空。')))return
        Object.assign(s,{input:{url:item.url},binding:null,editors:null,site:null,comparison:null,proposed:false,edited:true})
      }else{
        forgetItem(window.localStorage,item.key)
        s.saved=null
        s.comparison=null
      }
      paint()
      if(action.startsWith('loadBase-'))at('#wf-url')?.focus()
      if(action.startsWith('deleteBase-')&&at('.deskShelf'))at('.deskShelf').open=true
    }catch{notify('无法使用本地存储。请导出输入 JSON。')}
  }
  async function act(action){
    const s=state()
    if(action==='audit')await scan(s)
    else if(action==='cancelAudit')abort?.abort()
    else if(action==='siteExport'&&s.site){
      const {capture,jobs}=s.site
      download('site.result.json',JSON.stringify(siteSummary(capture,jobs),null,2),'application/json')
    }else if(action.startsWith('inspectPage-')&&s.site)select(s,Number(action.slice(12)))
    else if(action==='goCompare')at('#wfComparison')?.scrollIntoView({block:'start'})
    else if(action.startsWith('taskCopy-')){
      const item=planFor(s)[Number(action.slice(9))]
      if(item?.draft){await navigator.clipboard.writeText(item.draft);notify('已复制结果')}
    }else if(/^(saveBase|forgetBase|loadBase-\d+|deleteBase-\d+)$/.test(action))manage(action,s)
    else return false
    return true
  }
  return {act,mount,clear,focus,shelf}
}
