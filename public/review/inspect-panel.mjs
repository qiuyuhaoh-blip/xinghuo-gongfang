import {esc} from '../grimoire.mjs'
import {t} from '../i18n.mjs'
import {syncMessage} from './messages.mjs'
import {fromCoverage,describeInspection,inspectionURL} from './inspection.mjs'

const label=key=>esc(t(key))

// No persistent store. The parent clears this view on URL edits and destroys
// it on navigation. Also check the current URL after every async operation.
export function mountInspection(element,{url,sync,notify}){
  const action=(name,key,cls='minor')=>
    '<button type="button" class="'+cls+'" data-inspect="'+name+'">'+label(key)+'</button>'
  const find=name=>element.querySelector('[data-inspect="'+name+'"]')
  element.classList.add('rvProvider')
  element.innerHTML=[
    '<summary>'+label('核验收录状态')+'</summary>',
    sync?'<small>'+label('只向 Google 查询目标网址的索引快照。')+'</small><div class="row">'+
      action('sync','查询索引快照')+'</div>':'',
    '<label class="wfField">'+label('导出名单的状态')+'<select data-inspect="status" autocomplete="off">',
    '<option value="">'+label('请选择导出时的状态')+'</option>',
    '<option value="indexed">'+label('已收录')+'</option>',
    '<option value="excluded">'+label('未收录')+'</option></select></label>',
    '<small>'+label('在本机读取 Table.csv，仅核对目标网址，不保存。')+'</small>',
    '<input hidden type="file" accept=".csv,text/csv" data-inspect="file">',
    '<div class="row">'+action('choose','选择网址名单')+action('clear','取消并清除','link')+'</div>',
    '<div data-inspect="result" role="status" aria-live="polite" aria-atomic="true"></div>'
  ].join('')
  const status=find('status'),file=find('file'),choose=find('choose'),remote=find('sync')
  const result=find('result'),clear=find('clear')
  let pending=null,disposed=false
  function display(message){
    result.textContent=message
    clear.hidden=!message
  }
  function controls(){
    status.disabled=!!pending
    choose.disabled=!!pending||!status.value
    if(remote)remote.disabled=!!pending
  }
  function reset(){
    pending?.abort()
    pending=null
    status.value=''
    file.value=''
    display('')
    controls()
  }
  function show(data){
    const description=describeInspection(data,t)
    result.replaceChildren()
    const line=(tag,value)=>{
      const node=element.ownerDocument.createElement(tag)
      node.textContent=value
      result.append(node)
    }
    line('strong',description.headline)
    for(const detail of description.details)line('p',detail)
    line('p',description.next)
    clear.hidden=false
  }
  async function run(selected){
    if(disposed||pending)return
    const current=url()
    let page
    try{page=inspectionURL(current)}catch{
      display(current?syncMessage('invalid_input'):t('请先填写目标网址。'))
      return
    }
    const task=pending=new AbortController()
    controls()
    display(t('正在核验收录状态…'))
    try{
      let data
      if(selected){
        if(!status.value||selected.size>4000000)throw Error()
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer())
        if(task!==pending)return
        data=fromCoverage(text,{url:page,status:status.value})
      }else{
        data=await sync({url:page},task.signal)
        if(data?.url!==page||data?.source!=='inspection')throw Error()
      }
      if(task===pending&&current===url())show(data)
    }catch(error){
      if(task!==pending)return
      display(selected?t('请核对名单状态和网址、上次抓取两列。'):syncMessage(error?.code))
    }finally{
      if(task===pending){
        pending=null
        if(current!==url())reset()
        else controls()
      }
    }
  }
  const listeners=new AbortController()
  const on=(node,event,handler)=>node?.addEventListener(event,handler,{signal:listeners.signal})
  on(status,'change',()=>{display('');controls()})
  on(choose,'click',()=>{
    if(!url()){display(t('请先填写目标网址。'));return}
    if(status.value)file.click()
  })
  on(file,'change',()=>{
    const selected=file.files?.[0]
    file.value=''
    if(selected)run(selected)
  })
  on(remote,'click',()=>run())
  on(clear,'click',()=>{reset();status.focus();notify?.(t('已取消。'))})
  reset()
  return {reset,destroy(){
    disposed=true
    listeners.abort()
    reset()
    element.replaceChildren()
  }}
}
