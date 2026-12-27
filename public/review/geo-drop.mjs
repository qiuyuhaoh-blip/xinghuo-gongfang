// Local preview only. The host owns the live draft and applies a two-field
// patch after confirmation. A failed or stale read never edits that draft.
import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'
import {normalizeCitationURL} from '../citation-evidence.mjs'
import {geoResponseLimit,importGeoResponse} from './geo-provider.mjs'

const invalid='请检查回答的日期、采样条件、原文与来源。'
const mismatch='回答与固定问题不一致，请拆分不同题目。'
const conflict='同一组回答的记录编号或事实标注有冲突，请核对原始记录。'
const stale='材料已更改，请重新选择回答文件。'
const overflow='合并后超过 100 条回答，请按问题和日期分批。'
const format='请先核对原问题，再选一份不超过 2 MB 的回答 JSON。'
const demo='请先回到个人材料，再导入真实回答。'
const errors=new Set([invalid,mismatch,conflict,stale,overflow,format,demo])
const check=(ok,message=invalid)=>{if(!ok)throw Error(message)}
const trim=value=>value==null?'':value.trim()
const x=(key,...values)=>e(t(key,...values))
const snapshot=input=>JSON.stringify([input.url,input.question,input.observations,input.sample])

export function geoDrop(){
  return `<div class="geoDrop" data-geo-drop>
    <button type="button" class="minor" data-geo-action="pick">${x('导入回答 JSON')}</button>
    <input type="file" hidden accept=".json,application/json" data-geo-file>
    <small>${x('支持 OpenAI Responses 原始响应和工坊回答文件。先填原问题，仅在本机预览。')}</small>
    <div data-geo-status role="status" tabindex="-1"></div>
    <div data-geo-preview></div>
  </div>`
}

// Normalize tracking links and their order for deduplication only. Keep old
// rows unchanged. An independently numbered run can repeat an earlier answer.
export function previewGeoImport(input,rawText){
  check(!input.sample,demo)
  const present=input.observations||[]
  const fixed=trim(input.question)
  check(Array.isArray(present)&&(!present.length||fixed),mismatch)
  let patch
  try{patch=importGeoResponse(rawText,{question:fixed})}
  catch{
    // A normalized export declares the original question. A provider result
    // normally does not. Never derive it from the answer body.
    let file
    try{file=JSON.parse(rawText)}catch{throw Error(format)}
    if(fixed&&typeof file?.question==='string'&&fixed!==file.question.trim())throw Error(mismatch)
    throw Error(fixed?invalid:format)
  }
  const {question}=patch
  const ids=new Map(),contents=new Map(),added=[]
  let duplicates=0
  const inspect=(row,incoming)=>{
    check(row.question==null||trim(row.question)===question,mismatch)
    const answer=trim(row.answer).normalize('NFC').replace(/\s+/gu,' ')
    const links=row.citations==null?null:[...new Set(row.citations.map(u=>normalizeCitationURL(trim(u))))].sort()
    const cohort=[row.engine,row.region,row.mode,row.date].map(trim)
    const fingerprint=JSON.stringify([cohort,answer,links])
    const id=trim(row.id)
    const identifier=id&&JSON.stringify([cohort[0],id])
    const prior=identifier&&ids.get(identifier)
    const match=contents.get(fingerprint)
    const duplicate=prior||(!id||!match?.id?match:null)
    if(incoming&&duplicate){
      check(fingerprint===duplicate.fingerprint&&(row.correct==null||duplicate.correct===row.correct),conflict)
      duplicates++
      return
    }
    const fact={id,fingerprint,correct:row.correct}
    if(identifier)ids.set(identifier,fact)
    contents.set(fingerprint,fact)
    if(incoming)added.push(row)
  }
  present.forEach(row=>inspect(row,false))
  patch.observations.forEach(row=>inspect(row,true))
  check(present.length+added.length<=100,overflow)
  return {patch:{question,observations:[...present,...added]},added,duplicates}
}
function record(row,index){
  const details=[row.engine,row.date,row.region,row.mode].map(value=>e(value||t('未指定')))
  const label=row.citations==null?'尚未核对来源':row.citations.length?'已查，有来源':'已查，无来源'
  const accuracy=row.correct==null?'未核实':row.correct?'正确':'有误'
  return `<li><strong>${x('回答 {0}',index+1)}</strong> · ${details.join(' · ')}
    <p>${e(row.answer).replace(/\n/g,'<br>')}</p>
    <small>${x(label)} · ${x('事实核对')} · ${x(accuracy)}</small>
    ${row.citations?.length?'<ul>'+row.citations.map(link=>'<li>'+e(link)+'</li>').join('')+'</ul>':''}
  </li>`
}
export function mountGeoDrop(host,{getInput,apply,notify=()=>{}}){
  const el=host.querySelector('[data-geo-drop]')
  if(!el)return {destroy(){}}
  const file=el.querySelector('[data-geo-file]'),status=el.querySelector('[data-geo-status]')
  const box=el.querySelector('[data-geo-preview]')
  let generation=0,pending=null
  const current=id=>generation===id&&el.isConnected&&host.contains(el)
  function clear(){
    generation++
    pending=null
    box.replaceChildren()
    status.textContent=''
    el.removeAttribute('aria-busy')
  }
  function reject(error){
    clear()
    status.textContent=t(errors.has(error?.message)?error.message:format)
    status.focus()
  }
  async function read(files){
    clear()
    const id=generation
    try{
      const source=files[0]
      check(files.length===1&&source.size>0&&source.size<=geoResponseLimit&&/\.json$/iu.test(source.name),format)
      const original=snapshot(getInput())
      el.setAttribute('aria-busy','true')
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await source.arrayBuffer())
      if(!current(id))return
      check(original===snapshot(getInput()),stale)
      const {patch,added,duplicates}=previewGeoImport(getInput(),text)
      status.textContent=t('待添加 {0} 条，已跳过 {1} 条重复回答。',added.length,duplicates)
      if(added.length){
        pending={patch,original}
        box.innerHTML=`<strong>${x('固定问题')} · ${e(patch.question)}</strong>
          <ol class="geoDropPreview">${added.map(record).join('')}</ol>
          <div class="row"><button type="button" class="minor" data-geo-action="apply">${x('确认导入')}</button>
          <button type="button" class="link" data-geo-action="cancel">${x('取消导入')}</button></div>`
      }
      status.focus()
    }catch(error){if(current(id))reject(error)}
    finally{if(current(id))el.removeAttribute('aria-busy')}
  }
  function click(event){
    const action=event.target.closest('[data-geo-action]')?.dataset.geoAction
    if(action==='pick')file.click()
    if(action==='cancel')clear()
    if(action==='apply'&&pending&&current(generation)){
      try{
        check(pending.original===snapshot(getInput()),stale)
        const {patch}=pending
        if(apply(patch)===false)return
        clear()
        notify(t('已载入输入，核对后再运行检查。'))
      }catch(error){if(el.isConnected)reject(error)}
    }
  }
  function change(){
    const files=Array.from(file.files||[])
    file.value=''
    if(files.length)return read(files)
  }
  function over(event){event.preventDefault()}
  function drop(event){
    event.preventDefault()
    return read(Array.from(event.dataTransfer?.files||[]))
  }
  const listeners=[[el,'click',click],[file,'change',change],[el,'dragover',over],[el,'drop',drop]]
  for(const [node,name,fn] of listeners)node.addEventListener(name,fn)
  return {destroy(){
    clear()
    for(const [node,name,fn] of listeners)node.removeEventListener(name,fn)
  }}
}
