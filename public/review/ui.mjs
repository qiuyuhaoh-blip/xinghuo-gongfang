import {describeIssue} from './issues.mjs'
import {t} from '../i18n.mjs'
import {demoReview,runReview,reviewText} from './index.mjs'
import {invalid,requireValid,decodeInput,decodeTable,mergeSources,validateInput} from './input.mjs'
import {reviewForm,reviewFrame,reviewResult,template} from './view.mjs'
import {fromExport} from './gsc-export.mjs'
import {syncMessage} from './messages.mjs'

// Keep deferred imports separate until the operator accepts the comparison.
// Navigation and language changes may remount this view. Neither saves data.
let previous=null
let active=false,personal={},preview=null,example=false,report=false,form={}
export const reviewVisible=()=>active
export function openReview(seed={}){
  active=true
  if(!Object.keys(personal).length){
    for(const key of ['url','question','brand'])if(seed[key])personal[key]=seed[key]
  }
}
async function readFiles(files,original){
  requireValid(files.length>0&&files.length<=3&&files.reduce((n,f)=>n+f.size,0)<=8000000)
  const texts=await Promise.all(files.map(async file=>new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())))
  if(files.length===1&&(/\.json$/i.test(files[0].name)||texts[0].trimStart().startsWith('{')))return decodeInput(texts[0])
  if(!original.url||!original.changedAt)throw Error('先填网址和日期，再选择表格。')
  if(texts.length===3&&texts.some(text=>/^(?:Filter,|筛选条件,|过滤(?:条件|器),)/.test(text.trimStart()))){
    return mergeSources(original,[fromExport(texts,original)])
  }
  return mergeSources(original,texts.map(decodeTable))
}

export function mountReview(host,ctx,{close,download}){
  let pending=null,current=null
  const find=id=>host.querySelector('#rv-'+id)
  const save=(name,data)=>download(name+'.json',JSON.stringify(data,null,2),'application/json')
  const fail=text=>{
    const alert=find('error')
    if(alert){alert.textContent=text;alert.focus()}
  }
  function draw(focus=false){
    const data=example||preview||personal
    current=example||preview||report?runReview(data):null
    host.innerHTML=reviewFrame(current?reviewResult(current,!!preview,!!previous&&!preview&&!example):reviewForm(personal,ctx,form),example)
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
        find('error').textContent=''
      }
    }
    find('files')?.addEventListener('change',event=>{
      const files=[...event.target.files]
      event.target.value=''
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
      const detail=windows.map(w=>w.start+' – '+w.end+' · '+w.coveredDays+'/28 '+t('天')).join(' / ')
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
    if(key==='abort'){stop();draw();find('note').textContent=t('已取消。');return}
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
    if(key==='run'){runReview(personal);report=true}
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
    if(key==='reset'){personal={};form={};previous=null}
    if(key.startsWith('remove-'))delete personal[key.slice(7)]
    draw(true)
  }
  draw()
  return {destroy:stop}
}
