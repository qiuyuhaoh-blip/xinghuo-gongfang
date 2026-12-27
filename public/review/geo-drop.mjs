// Local preview only. The host owns the live draft and applies a two-field
// patch after confirmation. A failed or stale read never edits that draft.
import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'
import {normalizeCitationURL,localCitationMode,unresolvedSource,pendingDestination} from '../citation-evidence.mjs'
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
const engines=['Google AI Overviews','ChatGPT','Perplexity','Gemini','Copilot']

export function geoDrop(){
  return `<div class="geoDrop" data-geo-drop>
    <button type="button" class="minor" data-geo-action="pick">${x('导入回答 JSON')}</button>
    <input type="file" hidden accept=".json,application/json" data-geo-file>
    <small>${x('先填原问题。支持工坊、OpenAI Responses、Gemini 和 Perplexity Sonar 的 JSON，仅在本机预览。')}</small>
    <label class="wfField">${x('采样日期（原始响应缺少日期时填写）')}
      <input type="date" autocomplete="off" data-geo-date></label>
    <details data-geo-paste>
      <summary>${x('粘贴回答或 JSON')}</summary>
      <label class="wfField">${x('引擎')}<select data-geo-engine>
        <option value="json">JSON</option>
        ${engines.map(s=>`<option>${s}</option>`).join('')}
      </select></label>
      <label class="wfField">${x('回答原文')} / JSON<textarea data-geo-text rows="4" maxlength="${geoResponseLimit}" autocomplete="off" spellcheck="false"></textarea></label>
      <div data-geo-manual hidden>
        <label class="wfField">${x('地区')}<input data-geo-region maxlength="80" autocomplete="off"></label>
        <label class="wfField">${x('模式')}<input data-geo-mode maxlength="80" autocomplete="off"></label>
        <label class="wfField">${x('来源面板')}<select data-geo-panel>
          <option value="unknown">${x('尚未核对来源')}</option><option value="none">${x('已查，无来源')}</option>
          <option value="list">${x('已查，有来源')}</option></select></label>
        <label class="wfField" data-geo-links hidden>${x('来源网址，每行一个')}
          <textarea data-geo-urls rows="3" autocomplete="off" spellcheck="false" maxlength="200000"></textarea></label>
      </div>
      <button type="button" class="minor" data-geo-action="paste">${x('导入预览')}</button>
    </details>
    <div data-geo-status role="status" tabindex="-1"></div>
    <div data-geo-preview></div>
  </div>`
}

// Normalize tracking links and their order for deduplication only. Keep old
// rows unchanged. An independently numbered run can repeat an earlier answer.
export function previewGeoImport(input,rawText,{date}={}){
  check(!input.sample,demo)
  const present=input.observations||[]
  const fixed=trim(input.question)
  check(Array.isArray(present)&&(!present.length||fixed),mismatch)
  let patch
  try{patch=importGeoResponse(rawText,{question:fixed,date})}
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
    const cohort=[row.engine,row.region,row.mode,row.date].map(v=>trim(v).normalize('NFC').replace(/\s+/gu,' ').toLowerCase())
    const fingerprint=JSON.stringify([cohort,answer,links])
    const id=trim(row.id)
    const identifier=id&&JSON.stringify([cohort[0],id])
    const prior=identifier&&ids.get(identifier)
    const match=contents.get(fingerprint)
    const duplicate=prior||(!id||!match?.id||localCitationMode.test(cohort[2])?match:null)
    if(incoming&&duplicate){
      check(fingerprint===duplicate.fingerprint&&(row.correct==null||duplicate.correct===row.correct),conflict)
      // A copy without an ID can stand in for one numbered capture. In the
      // pending file keep that ID, so the confirmed draft has the same count.
      // Never silently relabel an older saved row to settle an ambiguous match.
      if(id&&!duplicate.id){
        if(duplicate.index==null){
          check(!duplicate.matchedId||duplicate.matchedId===id,conflict)
          duplicate.matchedId=id
        }else{
          added[duplicate.index]={...added[duplicate.index],id}
          duplicate.id=id
        }
        ids.set(identifier,duplicate)
      }
      duplicates++
      return
    }
    const fact={id,fingerprint,correct:row.correct,index:incoming?added.length:null}
    if(identifier)ids.set(identifier,fact)
    contents.set(fingerprint,fact)
    if(incoming)added.push(row)
  }
  present.forEach(row=>inspect(row,false))
  patch.observations.forEach(row=>inspect(row,true))
  check(present.length+added.length<=100,overflow)
  return {patch:{question,observations:[...present,...added]},added,duplicates}
}
function record(row,index,target){
  const details=[row.engine,row.date,row.region,row.mode].map(value=>e(value||t('未指定')))
  const label=row.citations?.some(unresolvedSource)?pendingDestination:row.citations==null?'尚未核对来源':row.citations.length?'已查，有来源':'已查，无来源'
  const accuracy=row.correct==null?'未核实':row.correct?'正确':'有误'
  function link(url){
    let match=''
    if(unresolvedSource(url))match='尚未核对来源'
    else if(target)try{
      const page=normalizeCitationURL(target)
      match=url===page?'引用目标页':new URL(url).origin===new URL(page).origin?'引用本站':'其他网站'
    }catch{/* Invalid targets are checked by the workflow. */}
    return `<li>${match?`<b>${x(match)}</b> `:''}${e(url)}</li>`
  }
  return `<li><strong>${x('回答 {0}',index+1)}</strong> · ${details.join(' · ')}
    <p>${e(row.answer).replace(/\n/g,'<br>')}</p>
    <small>${x(label)} · ${x('事实核对')} · ${x(accuracy)}</small>
    ${row.citations?.length?'<ul>'+row.citations.map(link).join('')+'</ul>':''}
  </li>`
}
export function mountGeoDrop(host,{getInput,apply,notify=()=>{}}){
  const el=host.querySelector('[data-geo-drop]')
  if(!el)return {destroy(){}}
  const file=el.querySelector('[data-geo-file]'),status=el.querySelector('[data-geo-status]')
  const box=el.querySelector('[data-geo-preview]')
  const control=key=>el.querySelector('[data-geo-'+key+']')
  const value=key=>control(key)?.value?.trim()||''
  function pasted(){
    const engine=value('engine'),answer=value('text')
    if(engine==='json')return answer
    const question=trim(getInput().question),date=value('date'),region=value('region'),mode=value('mode')
    check(question&&date&&region&&mode&&answer)
    check(engines.includes(engine))
    const row={engine,date,region,mode,answer,correct:null}
    const panel=value('panel')
    check(['unknown','none','list'].includes(panel))
    if(panel==='none')row.citations=[]
    if(panel==='list'){
      row.citations=value('urls').split(/\r?\n/).map(trim).filter(Boolean)
      check(row.citations.length>0)
    }
    return JSON.stringify({question,observations:[row]})
  }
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
      const source=files?.[0]
      if(files)check(files.length===1&&source.size>0&&source.size<=geoResponseLimit&&/\.json$/iu.test(source.name),format)
      const original=snapshot(getInput())
      el.setAttribute('aria-busy','true')
      const text=source?new TextDecoder('utf-8',{fatal:true}).decode(await source.arrayBuffer()):pasted()
      if(!current(id))return
      check(original===snapshot(getInput()),stale)
      const {patch,added,duplicates}=previewGeoImport(getInput(),text,{date:value('date')})
      status.textContent=t('待添加 {0} 条，已跳过 {1} 条重复回答。',added.length,duplicates)
      if(added.length){
        pending={patch,original}
        box.innerHTML=`<strong>${x('固定问题')} · ${e(patch.question)}</strong>
          <ol class="geoDropPreview">${added.map((row,i)=>record(row,i,getInput().url)).join('')}</ol>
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
    if(action==='paste')return read()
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
  function edited(event){
    if(event.target===file)return
    clear()
    control('manual').hidden=value('engine')==='json'
    control('links').hidden=value('panel')!=='list'
    if(event.target===control('engine')){
      control('panel').value='unknown'
      control('links').hidden=true
      control('urls').value=''
    }
    if(event.target===control('panel')&&value('panel')!=='list')control('urls').value=''
  }
  function drop(event){
    event.preventDefault()
    return read(Array.from(event.dataTransfer?.files||[]))
  }
  const listeners=[[el,'click',click],[file,'change',change],[el,'input',edited],[el,'dragover',over],[el,'drop',drop]]
  for(const [node,name,fn] of listeners)node.addEventListener(name,fn)
  return {destroy(){
    clear()
    for(const [node,name,fn] of listeners)node.removeEventListener(name,fn)
  }}
}
