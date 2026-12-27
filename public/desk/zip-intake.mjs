// Home-screen intake. The ZIP, CSV text, file name and unrelated breakdowns
// never enter the draft. Only the user's confirmed projection can leave here.
import {esc as e} from '../grimoire.mjs'
import {locale,t} from '../i18n.mjs'
import {archiveLimit,readSearchIntake} from '../review/gsc-import.mjs'
import {importTable} from '../imports/index.mjs'
import {matchesPage,queryPeriod} from '../evidence-scope.mjs'

const invalid=()=>{throw Object.assign(Error('invalid_selection'),{code:'invalid_selection'})}
const quote=value=>'"'+String(value).replaceAll('"','""')+'"'
const text=values=>values.map(quote).join(',')
function workflowInput(summary,rows,queryCount,omitted){
  const {url,start,end,market,device}=summary
  const workflow=url?'search':'queries'
  const scope=[start+'..'+end,market,device,url||'all'].join(' | ')
  if(!queryPeriod(scope)||url&&!matchesPage(scope,url))invalid()
  // Keep the original scope both in the table and in the editable controls.
  // An explicit all marker cannot be relabelled as an exact-page export.
  const head='query,clicks,impressions,position,start,end,market,device,path,exportQueries,exportOmitted,exportPages'
  const lines=[head]
  let size=head.length
  for(const {query,clicks,impressions,position} of rows){
    const line=text([query,clicks,impressions,position,start,end,market,device,url||'all',queryCount,omitted,summary.listedPages])
    size+=line.length+1
    if(size>1_000_000||scope.length>450)return null
    lines.push(line)
  }
  const {patch}=importTable(lines.join('\n'),{workflow,url})
  if(patch.scope!==scope||patch.sample)invalid()
  return {workflow,input:{...(url?{url}:{}),gsc:patch.gsc,scope}}
}

function intake({summary,rows,queryCount,omitted},approved){
  const warnings=[...(summary.warnings||[])]
  if(!queryCount)warnings.push('no_queries')
  if(omitted)warnings.push('queries_omitted')
  const proposal=rows.length?workflowInput(summary,rows,queryCount,omitted):null
  if(rows.length&&!proposal)warnings.push('query_too_large')
  const queries=rows.slice().sort((a,b)=>b.impressions-a.impressions||b.clicks-a.clicks).slice(0,5)
  const pages=approved.map((row,index)=>Object.freeze({...row,index}))
  const keys=pages.map(({url})=>{
    const path=new URL(url).pathname
    return [url,decodeURIComponent(url),path,decodeURIComponent(path)].map(key=>key.normalize('NFC').toLowerCase())
  })
  function findPages(filter='',offset=0){
    const value=filter.trim().normalize('NFC').toLowerCase()
    const exact=[],partial=[]
    if(value)for(const row of pages){
      const aliases=keys[row.index]
      if(aliases.includes(value))exact.push(row)
      else if(aliases.some(key=>key.includes(value)))partial.push(row)
    }
    const matches=value?exact.concat(partial):pages
    return {count:matches.length,rows:matches.slice(offset,offset+10)}
  }
  const terms=queries.map(row=>row.query)
  const site=summary.kind==='site'
  function propose(selection={}){
    if(!selection||Object.getPrototypeOf(selection)!==Object.prototype||
      Object.keys(selection).some(key=>!['page','query'].includes(key)))invalid()
    const {page,query}=selection
    if(page!==undefined){
      if(!site||query!==undefined||!Number.isInteger(page)||!pages[page])invalid()
      return {workflow:'search',input:{url:pages[page].url}}
    }
    if(!proposal||query!==undefined&&(!Number.isInteger(query)||!terms[query]))invalid()
    return {workflow:proposal.workflow,input:{...proposal.input,...(query!==undefined?{keyword:terms[query]}:{})}}
  }
  return {summary,queries,queryCount,usableQueries:rows.length,omitted,warnings,canImport:!!proposal,propose,findPages}
}

export async function inspectSearchZip(bytes,options={}){
  let approved
  const data=await readSearchIntake(bytes,{...options,onPages:pages=>{approved=pages}})
  return intake(data,approved)
}

const x=(key,...args)=>e(t(key,...args))
const button=(name,key,style='minor')=>
  `<button type="button" class="${style}" data-zip-action="${name}">${x(key)}</button>`
const number=n=>n==null?'—':e(n.toLocaleString(locale(),{maximumFractionDigits:2}))
const percentage=(n,total)=>!total?'—':e((n/total).toLocaleString(locale(),{style:'percent',maximumFractionDigits:2}))
const metric=(name,value)=>`<span>${x(name)}<b>${value}</b></span>`
const rowMetrics=r=>`${number(r.impressions)} ${x('展示')} · ${number(r.clicks)} ${x('点击')} · ${percentage(r.clicks,r.impressions)} ${x('点击率')}`
const names={
  none:'请在效果报告中选择网页搜索，导出原始 ZIP。只在当前标签页预览，不授予账号访问权。',
  invalid:'无法核对这份 ZIP。请使用同一批次的原始导出，移除查询筛选，文件不超过 8 MB。',
  stale:'预览后材料已修改，请重新选择文件以免覆盖。',
  denied:'未应用，原有材料已保留。'
}
let preview=null,selection={},version=0,baseline,owner,pageFilter='',pageOffset=0
export function resetZip(){
  version++
  preview=null
  selection={}
  pageFilter=''
  pageOffset=0
  baseline=undefined
  const root=owner?.deref()
  if(!root)return
  root.removeAttribute('aria-busy')
  root.querySelector('[data-zip-status]').textContent=''
  root.querySelector('[data-zip-preview]').innerHTML=''
  root.querySelector('[data-zip-file]').value=''
}
function pageList(){
  const {count,rows}=preview.findPages(pageFilter,pageOffset)
  const items=rows.map(row=>`<li><button class="link" type="button" data-zip-page="${row.index}"
    aria-pressed="${row.index===selection.page}">${e(row.url)}</button>
    <small>${rowMetrics(row)}</small></li>`).join('')
  return `<small role="status" tabindex="-1">${x('匹配 {0} 页，显示 {1} – {2}',count,count?pageOffset+1:0,pageOffset+rows.length)}</small>
    <ol>${items}</ol><div class="row">
      ${pageOffset?button('prev','上一页'):''}
      ${pageOffset+rows.length<count?button('next','下一页'):''}
    </div>`
}
function details(){
  if(!preview)return ''
  const {summary:s,queries,queryCount,omitted,warnings,canImport}=preview
  const site=s.kind==='site'
  const chosen=selection.page!==undefined
  const terms=queries.map((row,i)=>`<li>${canImport?`<button class="link" type="button" data-zip-query="${i}"
    aria-pressed="${i===selection.query}">${e(row.query)}</button>`:e(row.query)}
    <small>${rowMetrics(row)}</small></li>`).join('')
  const limit=warnings.includes('pages_export_limit')||warnings.includes('queries_export_limit')
  const next=chosen?'仅填入选定网址。请按该网址精确筛选并重新导出，再判断改稿。':
    !canImport?'没有可导入的查询。请核对查询表，或导出单页报告。':
    site?'整站查询不能归给某个页面。先筛选需求，或单独选择一个网址。':
    '选择重点查询，再核对该页标题和首屏是否回答了这个问题。'
  return `<div class="row spread"><strong>${x(site?'网页搜索 · 整站':'网页搜索 · 单页')}</strong>
      <span>${x('已核对连续 {0} 天',s.days)}</span></div>
    ${s.url?`<b>${e(s.url)}</b>`:''}
    <small><time>${s.start} – ${s.end}</time> · ${x('市场或地区')} ${e(s.market)} · ${x('设备范围')} ${e(s.device)}</small>
    <div class="zipTotals rvSearchMetrics">${metric('点击',number(s.clicks))}${metric('展示',number(s.impressions))}
      ${metric('点击率',percentage(s.clicks,s.impressions))}${metric('平均排名',number(s.position))}</div>
    <small>${x('总计取自每日图表。页面和查询是独立明细，不能相加。')}</small>
    ${limit?`<small class="rvWarning">${x('已达到 1,000 行。网页端导出可能只含部分明细。')}</small>`:''}
    ${omitted?`<small class="rvWarning">${x('已略过 {0} 行敏感、汇总或无展示的查询。',omitted)}</small>`:''}
    ${warnings.includes('query_too_large')?`<small class="rvWarning">${x('请缩短日期范围后再导出。')}</small>`:''}
    ${terms?`<div class="zipTerms"><strong>${x('按展示排序的查询 · 显示 {0} / {1}',queries.length,queryCount)}</strong>
      <ol>${terms}</ol></div>`:''}
    ${site&&s.pages.length?`<details class="zipPages" ${chosen||pageFilter||pageOffset?'open':''}><summary>${x('最常展示的页面')}</summary>
      <small>${x('原表共 {0} 行，仅在本机检索通过检查的网址。',s.listedPages)}</small>
      <label>${x('搜索网址或路径')}<input type="search" data-zip-filter autocomplete="off" spellcheck="false" maxlength="2000" value="${e(pageFilter)}"></label>
      <div data-zip-pages>${pageList()}</div></details>`:''}
    <p>${x(next)}</p>
    ${chosen?`<strong>${e(preview.propose(selection).input.url)}</strong>`:''}
    ${selection.query!==undefined?`<strong>${x('目标查询词')} · ${e(queries[selection.query].query)}</strong>`:''}
    <div class="row">
      ${chosen||canImport?button('apply',chosen?'确认仅填入网址':site?'确认进入查询筛选':'确认填入单页搜索','gold compact'):''}
      ${chosen||selection.query!==undefined?button('reset','取消选择','link'):''}
      ${button('cancel','取消导入','link')}
    </div>`
}

export function zipIntake(){
  return `<section class="zipIntake" data-zip-intake>
    <div class="row spread"><strong>Google Search Console</strong>
      ${button('pick','导入搜索 ZIP','minor')}</div>
    <small>${x(names.none)}</small>
    <input hidden type="file" data-zip-file accept=".zip,application/zip">
    <small data-zip-status role="status" tabindex="-1"></small>
    <div class="zipPreview" data-zip-preview>${details()}</div>
  </section>`
}

// Keep a one-way fingerprint in memory only. The host owns confirmation
// when the destination already contains material.
async function changes(input){
  const bytes=new TextEncoder().encode(JSON.stringify(input))
  const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes)
  return new Uint8Array(digest).join('.')
}
export function mountZip(host,{getInput,apply,notify}){
  const root=host.querySelector('[data-zip-intake]')
  if(!root)return
  const file=root.querySelector('[data-zip-file]'),status=root.querySelector('[data-zip-status]')
  const body=root.querySelector('[data-zip-preview]')
  const paint=()=>{body.innerHTML=details()}
  owner=new WeakRef(root)
  version++
  const live=id=>owner?.deref()===root&&id===version&&root.isConnected!==false
  function clear(){
    preview=null
    selection={}
    pageFilter=''
    pageOffset=0
    baseline=undefined
    status.textContent=''
    root.removeAttribute('aria-busy')
    paint()
  }
  function show(text){
    status.textContent=text
    status.focus()
  }
  file.onchange=async()=>{
    if(!file.files?.length||!live(version))return
    const chosen=file.files[0]
    file.value=''
    const id=++version
    clear()
    root.setAttribute('aria-busy','true')
    status.textContent=t('读取中…')
    body.innerHTML=button('cancel','取消导入','link')
    try{
      if(!chosen.size||chosen.size>archiveLimit)throw Error()
      const [stamp,buffer]=await Promise.all([changes(getInput()),chosen.arrayBuffer()])
      const data=new Uint8Array(buffer)
      if(!live(id))return
      const result=await inspectSearchZip(data)
      if(!live(id))return
      baseline=stamp
      preview=result
      paint()
      show(t('已读取搜索报告，请核对后再应用。'))
    }catch(error){
      if(!live(id))return
      clear()
      show(error?.code==='missing_dates'?t('缺少 {0} 的每日汇总，请核对原报表。',error.missingDates.join(', ')):t(names.invalid))
    }finally{if(live(id))root.removeAttribute('aria-busy')}
  }
  body.oninput=event=>{
    if(!preview||!live(version)||!event.target.matches('[data-zip-filter]'))return
    pageFilter=event.target.value
    pageOffset=0
    body.querySelector('[data-zip-pages]').innerHTML=pageList()
  }
  root.onclick=async event=>{
    if(!live(version))return
    const target=event.target.closest('button')
    if(!target)return
    const {zipAction:action,zipPage,zipQuery}=target.dataset
    if(action==='pick')return file.click()
    if(action==='cancel'){
      resetZip()
      root.querySelector('[data-zip-action=pick]').focus()
      return
    }
    if(!preview)return
    if(action==='prev'||action==='next'){
      const offset=pageOffset+(action==='next'?10:-10)
      if(offset<0||offset>=preview.findPages(pageFilter).count)return
      pageOffset=offset
      const list=body.querySelector('[data-zip-pages]')
      list.innerHTML=pageList()
      list.querySelector('[role=status]').focus()
      return
    }
    if(action==='apply'){
      const old=preview,selected=selection,id=++version
      try{
        const stamp=await changes(getInput())
        if(!live(id)||selected!==selection)return
        if(baseline!==stamp){show(t(names.stale));return}
        const patch=old.propose(selected)
        if(apply(patch)!==true){if(live(id))show(t(names.denied));return}
      }catch{
        if(live(id))show(t(names.denied))
        return
      }
      // The host may have synchronously redrawn this panel while applying.
      // Reset the currently mounted preview only after explicit acceptance.
      resetZip()
      notify?.(t('已填入搜索材料。'))
      return
    }
    if(zipPage!==undefined)selection={page:Number(zipPage)}
    else if(zipQuery!==undefined)selection={query:Number(zipQuery)}
    else if(action==='reset')selection={}
    else return
    paint()
    const next=action==='reset'?'[data-zip-action=apply]':
      zipPage!==undefined?'[data-zip-page="'+Number(zipPage)+'"]':'[data-zip-query="'+Number(zipQuery)+'"]'
    body.querySelector(next)?.focus()
  }
}
