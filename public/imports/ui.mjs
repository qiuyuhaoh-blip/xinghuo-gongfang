// A local, two-step importer. Templates contain headers only. No selected
// filename or raw row is inserted into the DOM or persisted to storage.
import {t} from '../i18n.mjs'
import {esc} from '../grimoire.mjs'
import {journeyLabels} from '../journey.mjs'
import {byteLimit,detectTable,importTable,templates} from './index.mjs'
import {check,messages} from './table.mjs'

const names={gsc:'查询筛选',journey:'落地后的购买路径',productFacts:'商品事实核对'}
const labels={
  start:'开始日期',end:'结束日期',market:'市场或地区',device:'设备范围',channel:'流量渠道',target:'款式名称'
}
const x=(key,...args)=>esc(t(key,...args))
function button(action,key,style='minor'){
  return `<button type="button" class="${style}" data-import-action="${action}">${x(key)}</button>`
}
function field(key){
  const date=key==='start'||key==='end'
  const hint=key==='target'?t('可留空，按问题匹配'):''
  return `<label class="wfField">${x(labels[key])}
    <input type="${date?'date':'text'}" data-import-field="${key}" maxlength="120" autocomplete="off" placeholder="${esc(hint)}"></label>`
}
function fields(meta,workflow){
  const {kind,columns,hasPage,blank}=meta
  const page=workflow!=='queries'
  const describe=`<p class="sub">${x(names[kind])} · ${x('{0} 行',meta.rows)}</p>`
  if(kind==='productFacts')return describe+(meta.rows>1?field('target'):'')
  const axis=kind==='journey'?'channel':'market'
  const missing=['start','end',axis,'device'].filter(key=>!columns.includes(key)||blank.includes(key))
  const scope=(page||hasPage||missing.length!==4)&&missing.length?
    `<div class="wfPair">${missing.map(field).join('')}</div>`:''
  const filter=kind==='gsc'&&page&&!hasPage?
    `<label class="wfCheck"><input type="checkbox" data-import-field="pageFiltered">${x('导出时已按当前目标网址精确过滤')}</label>`:''
  return describe+scope+filter
}

function describe(result){
  const {summary:s,matched,rows,kind}=result
  const lines=[t('匹配 {0} 行，共 {1} 行',matched,rows)]
  if(s.scope)lines.push(s.scope)
  if(s.normalized)lines.push(t('已整理表中 {0} 行查询的换行或零宽空格。',s.normalized))
  if(s.collisions)lines.push(t('整理后有 {0} 行与其他查询重名。已保留原行，未合并排名。',s.collisions))
  if(kind==='gsc')lines.push(t('点击')+' '+s.clicks+' · '+t('展示')+' '+s.impressions)
  else if(kind==='productFacts'){
    if(s.target)lines.push(t('核对款式')+' · '+s.target)
    lines.push(t('已核全选项 {0} 款，实测尺寸 {1} 项',s.complete,s.measurements))
  }else{
    lines.push(t(journeyLabels.sessions)+' '+s.sessions)
    for(const [key,value] of Object.entries(s.counts)){
      lines.push(t(journeyLabels[key])+' '+(value??t('未测')))
    }
  }
  return lines.join('\n')
}

function downloadTemplate(kind){
  if(!Object.hasOwn(templates,kind))return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob(['\uFEFF',templates[kind]],{type:'text/csv;charset=utf-8'}))
  link.download=kind+'-template.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}

export function mountImports(container,{workflow='search',getInput,onApply,hasDraft}){
  const available=Object.keys(templates).filter(k=>workflow==='queries'?k==='gsc':
    workflow==='geo'?k==='productFacts':true)
  container.innerHTML=`<details class="wfMore wfImport">
    <summary>${x('导入报表')} <small>CSV / TSV</small></summary>
    <p class="sub">${x('仅在本机预览。请使用汇总表，移除客户信息。')}</p>
    <div class="row">
      <button type="button" class="minor" data-import-action="choose">${x('导入文件')}</button>
      <input type="file" data-import-file accept=".csv,.tsv" hidden>
      ${button('reset','取消导入','link')}
    </div>
    <div class="row"><small>${x('下载空模板')}</small>${available.map(k=>button('template-'+k,names[k],'link')).join('')}</div>
    <div data-import-fields></div>
    <p class="sub long" data-import-error role="alert"></p>
    <div data-import-summary role="status" class="long"></div>
    <div class="row">${button('preview','预览报表')}${button('apply','确认导入','gold compact')}</div>
  </details>`
  const panel=container.firstElementChild
  const find=attr=>panel.querySelector('[data-import-'+attr+']')
  const action=key=>find('action="'+key+'"')
  const file=find('file'),options=find('fields'),note=find('error'),summary=find('summary')
  const preview=action('preview'),apply=action('apply'),reset=action('reset')
  let text='',result=null,version=0,fingerprint
  const active=()=>panel.isConnected&&container.firstElementChild===panel
  function invalidate(){
    result=null
    apply.hidden=true
    summary.textContent=''
    note.textContent=''
  }
  function clear(){
    version++
    invalidate()
    text=''
    options.textContent=''
    file.value=''
    preview.hidden=reset.hidden=true
  }
  clear()
  function error(err){
    invalidate()
    note.textContent=t(err.message)
  }
  function params(){
    const data={workflow,url:getInput().url}
    for(const input of options.querySelectorAll('[data-import-field]')){
      data[input.dataset.importField]=input.type==='checkbox'?input.checked:input.value.trim()
    }
    return data
  }
  function inspect(){
    invalidate()
    const current=getInput()
    const args=params()
    const output=importTable(text,args)
    check(Boolean(output.patch.sample)===Boolean(current.sample),'sample')
    fingerprint=JSON.stringify([args,current])
    result=output
    const lines=describe(result).split('\n')
    for(const line of lines){
      const p=document.createElement('p')
      p.className='sub'
      p.textContent=line
      summary.append(p)
    }
    apply.hidden=false
  }
  file.onchange=async()=>{
    const selected=file.files?.[0]
    if(!selected)return
    clear()
    reset.hidden=false
    const token=version
    try{
      check(/\.(csv|tsv)$/i.test(selected.name)&&selected.size>0&&selected.size<=byteLimit,'size')
      let bytes
      try{bytes=await selected.arrayBuffer()}catch{throw Error(messages.size)}
      if(token!==version||!active())return
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw Error(messages.size)}
      const meta=detectTable(text)
      check(available.includes(meta.kind),'workflow')
      check(meta.sample===Boolean(getInput().sample),'sample')
      options.innerHTML=fields(meta,workflow)
      preview.hidden=false
      if(!options.querySelector('input'))inspect()
    }catch(err){if(token===version&&active())error(err)}
  }
  options.oninput=invalidate
  panel.onclick=event=>{
    const key=event.target.closest('[data-import-action]')?.dataset.importAction
    if(!key||!active())return
    try{
      if(key==='choose')file.click()
      if(key==='reset')clear()
      if(key.startsWith('template-'))downloadTemplate(key.slice(9))
      if(key==='preview')inspect()
      if(key==='apply'&&result){
        const current=getInput()
        if(fingerprint!==JSON.stringify([params(),current])){
          invalidate()
          note.textContent=t('材料已变更，请重新预览。')
          return
        }
        const keys=Object.keys(result.patch).filter(k=>k!=='sample')
        if(keys.some(k=>current[k]||hasDraft?.(k))&&!window.confirm(t('导入会替换对应栏位，继续吗？')))return
        if(onApply(result.patch,result)!==false&&active()){
          clear()
          note.textContent=t('已载入输入，核对后再运行检查。')
        }
      }
    }catch(err){if(active())error(err)}
  }
  // The parent may explicitly discard pending reads when dismantling a view.
  return ()=>{clear();panel.onclick=options.oninput=file.onchange=null}
}
