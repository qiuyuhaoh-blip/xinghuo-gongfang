import {esc as e} from '../grimoire.mjs'
import {t,locale} from '../i18n.mjs'
import {target,day} from './input.mjs'
import {archiveLimit,openGSCArchive,lastCutoff} from './gsc-import.mjs'

const x=(key,...args)=>e(t(key,...args))
const button=(action,label,style='minor')=>`<button type="button" class="${style}" data-gsc="${action}">${x(label)}</button>`
const num=value=>value==null?x('未测'):value.toLocaleString(locale(),{maximumFractionDigits:2})
const metric=(key,value)=>`<span>${x(key)}<b>${value}</b></span>`
const message='请选择一份完整的单页或整站网页搜索 ZIP。请去掉查询词筛选。'
const mismatch='导出文件与目标网址不同，请先核对。'
function sitePanel(summary){
  const items=summary.pages.map((row,i)=>`<li>
    <button type="button" class="link" data-page="${i}">${e(row.url)}</button>
    <small>${num(row.impressions)} ${x('展示')} · ${num(row.clicks)} ${x('点击')} · ${x('平均排名')} ${num(row.position)}</small>
  </li>`).join('')
  return `<small>${x('整站指标取自每日图表。页面明细不能相加。')}</small>
    <details class="wfMore"><summary>${x('最常展示的页面')}</summary>
    <small>${x('显示前 {0} 页，共 {1} 行。已排除带参数或无效的网址。',summary.pages.length,summary.listedPages)}</small>
    <p>${x('选择单页后，在 Search Console 导出该页再比较。')}</p>
    <ol>${items}</ol></details>`
}
function pagePanel(summary){
  if(summary.days<57)return `<small>${x('前后各 28 天至少需要连续 57 天。')}</small>`
  const start=new Date((day(summary.start)+28)*86400000).toISOString().slice(0,10)
  return `<div class="rvWindows"><div>
      <label class="wfField">${x('分隔日期')}<input type="date" id="rv-zip-cutoff" min="${start}" max="${lastCutoff(summary)}"></label>
      <small>${x('可用日期范围为 {0} 至 {1}。',start,lastCutoff(summary))}</small>
      ${button('compare','预览所选日期','gold compact')}</div>
    <div><strong>${x('使用最近 57 天预览')}</strong>
      <small>${x('从 ZIP 读取的历史分隔日为 {0}。',lastCutoff(summary))} ${x('历史分隔日并不代表实际改动。')}</small>
      ${button('recent','使用最近 57 天预览')}</div></div>`
}
const warningText={
  'zh-CN':'明细达到 1,000 行，导出可能不完整。请缩短时段或使用 API 分页。',
  'zh-TW':'明細達到 1,000 列，匯出結果可能不完整。請縮短期間或使用 API 分頁。',
  en:'At least 1,000 rows. This export may be incomplete. Shorten the date range or use API pagination.',
  ja:'明細が 1,000 行に達しました。期間を短くするか、API のページ分割でご確認ください。',
  ko:'세부 정보가 1,000행에 도달했습니다. 누락을 확인하려면 기간을 줄이거나 API 페이지를 나누세요.',
  es:'Hay 1.000 filas o más. La exportación puede estar incompleta. Reduce el período o usa la paginación de la API.',
  fr:'Au moins 1 000 lignes. L’export peut être incomplet. Réduisez la période ou utilisez la pagination de l’API.',
  de:'Mindestens 1.000 Zeilen. Der Export kann unvollständig sein. Zeitraum reduzieren oder API-Seiten abrufen.',
  'pt-BR':'Há pelo menos 1.000 linhas. A exportação pode estar incompleta. Reduza o intervalo ou use a paginação da API.'
}
function summaryHTML(s){
  const rate=s.impressions?(s.clicks/s.impressions).toLocaleString(locale(),{style:'percent',maximumFractionDigits:2}):x('未测')
  return `<div class="rvPeriod">
    <div class="row spread"><strong>${x(s.url?'网页搜索 · 单页':'网页搜索 · 整站')}</strong>
      <b>${x('已核对连续 {0} 天',s.days)}</b></div>
    ${s.url?`<div>${e(s.url)}</div>`:''}
    <div class="rvRanges"><time>${s.start} – ${s.end}</time>
      <span>${x('市场或地区')} · ${e(s.market)}</span><span>${x('设备范围')} · ${e(s.device)}</span></div>
    <div class="rvSearchMetrics">${metric('点击',num(s.clicks))}${metric('展示',num(s.impressions))}
      ${metric('点击率',rate)}${metric('平均排名',num(s.position))}</div>
    ${s.warnings?.length?`<p class="rvWarning">${e(s.warnings.map(k=>k==='pages_export_limit'?'Pages.csv':'Queries.csv').join(' · '))} · ${e(warningText[locale()]||warningText.en)}</p>`:''}
    ${s.url?pagePanel(s):sitePanel(s)}
    <div class="row">${button('save','下载搜索概况')}${button('clear','清除搜索概况','link')}</div>
    <small>${x('导出包含网址和搜索数据，请仅保存在本机。')}</small>
  </div>`
}
export function mountSearchImport(el,{getInput,storage,preview,select,download}){
  let generation=0
  el.innerHTML=`<div class="row spread"><h2>Google Search Console</h2>${button('pick','导入搜索 ZIP','gold compact')}</div>
    <small>${x('无需解压。仅在本机核对，原始文件不会上传。')}</small>
    <input id="rv-zip" type="file" accept=".zip,application/zip" hidden>
    <div id="rv-search-summary"></div><p role="status" tabindex="-1"></p>`
  const input=el.querySelector('input')
  const body=el.querySelector('#rv-search-summary')
  const note=el.querySelector('[role=status]')
  function show(msg,error=false){
    note.textContent=msg
    note.classList.toggle('rvWarning',error)
    if(error)note.focus()
  }
  const cutoff=()=>body.querySelector('#rv-zip-cutoff')
  function dateChanged(){
    if(cutoff())cutoff().value=getInput().changedAt||''
  }
  function paint(){
    body.innerHTML=storage.archive?summaryHTML(storage.archive.summary):''
    dateChanged()
  }
  async function read(files){
    const id=++generation
    el.setAttribute('aria-busy','true')
    body.inert=true
    try{
      if(files.length!==1||files[0].size>archiveLimit)throw Error()
      const bytes=new Uint8Array(await files[0].arrayBuffer())
      const archive=await openGSCArchive(bytes)
      if(id!==generation)return
      storage.archive=archive
      paint()
      show(t('已导入搜索 ZIP，不会保存原文件。'))
    }catch(error){
      if(id!==generation)return
      const detail=error?.code==='missing_dates'?t('缺少 {0} 的每日汇总，请核对原报表。',error.missingDates.join(', ')):t(message)
      show(detail+(storage.archive?' '+t('已保留上一份概况。'):''),true)
    }finally{
      if(id===generation){
        body.inert=false
        el.removeAttribute('aria-busy')
        el.scrollIntoView({block:'nearest'})
      }
    }
  }
  input.onchange=()=>{const files=[...input.files];input.value='';if(files.length)read(files)}
  el.onclick=event=>{
    const action=event.target.closest('button')?.dataset
    if(!action)return
    if(action.gsc==='pick')return input.click()
    const archive=storage.archive
    if(!archive)return
    const {summary}=archive
    if(action.gsc==='clear'){storage.archive=null;paint();show('');return}
    if(action.gsc==='save')return download('search-summary.json',JSON.stringify(summary,null,2),'application/json')
    const current=getInput(),url=current.url?.trim()
    const desired=action.page!=null?summary.pages[Number(action.page)].url:summary.url
    try{if(url&&target(url)!==desired)throw Error()}
    catch{return show(t(mismatch),true)}
    if(action.page!=null){
      select(desired)
      show(t('已选择单页，请导出该页的报表。'))
      return
    }
    const recent=action.gsc==='recent'
    if(!recent&&!cutoff().value){
      cutoff().required=true
      cutoff().reportValidity()
      return
    }
    try{
      const changes=archive.compare({url:url||undefined,recent,changedAt:recent?undefined:cutoff().value})
      // Existing observations refer to a specific cutoff. Never relabel them.
      if(current.changedAt&&current.changedAt!==changes.changedAt&&
        (current.orders?.length||current.geo?.length))throw Error()
      preview(changes)
    }catch{show(t('导出文件不完整，或不适用于本次对比。请核对网址和日期。'),true)}
  }
  paint()
  return {read,dateChanged,destroy(){generation++;input.onchange=el.onclick=null}}
}
