// Local viewer and editor. The selected file is never sent to a provider or cached.
import {esc as e} from '../grimoire.mjs'
import {locale,t} from '../i18n.mjs'
import {readTracking,demoTracking} from './tracking.mjs'
import {mountWeekEditor} from './week-editor.mjs'

const x=(key,...args)=>e(t(key,...args))
const button=(name,key,cls='minor')=>
  `<button type="button" class="${cls}" data-track="${name}">${x(key)}</button>`
const label=value=>value==null?x('未测'):e(value)
const number=(value,options)=>value==null?x('未测'):e(value.toLocaleString(locale(),options))
const metric=(key,display)=>`<span>${x(key)}　<strong>${display}</strong></span>`
function counts(row){
  return [
    metric('引用本站',row.checked?number(row.cited)+' / '+number(row.checked):x('未测')),
    metric('引用目标页',row.checked?number(row.exact)+' / '+number(row.checked):x('未测'))
  ].join('')
}

function period(row,currency){
  const {start,end,observedAt,checked,planned,sessions,converted,conversion,orders,net}=row
  const allChecked=planned>0&&checked===planned
  const title=row.weeks?x('近 {0} 周',row.weeks)+' · ':''
  const sampling=row.weeks?'':metric('采样日期',label(observedAt))
  return `<li>
    <div class="row spread"><strong>${title}${e(start)} – ${e(end)}</strong>
      <b data-phase="${allChecked?'reviewed':'due'}">${x('已核来源 {0}/{1}',checked,planned)}${allChecked?'':' · '+x('待核实')}</b></div>
    <div class="rvRanges">${sampling}${counts(row)}</div>
    <div class="rvRanges">${metric('完成结账会话 / 会话',number(converted)+' / '+number(sessions))}
      ${metric('会话转化率',number(conversion,{style:'percent',maximumFractionDigits:2}))}</div>
    <div class="rvRanges">${metric('归因订单',number(orders))}
      ${metric('净销售额',number(net,{style:'currency',currency,currencyDisplay:'code'}))}</div>
    ${row.attributionGap?`<small><b data-phase="due">${x('两表计数不同，不能用归因订单除以会话。')}</b></small>`:''}
    ${row.sparse?`<small><b data-phase="due">${x('样本少，扩大观察窗口。')}</b></small>`:''}
  </li>`
}

function windowHTML({windows=[],currency}){
  return `<div class="rvSaved" data-track="windows">
    <strong>${x('所选经营范围 · 4 / 8 / 12 周累计')}</strong>
    <small>${x('仅统计连续周。各期重叠，请勿相加。')}</small>
    ${windows.length?`<ul>${windows.map(row=>period(row,currency)).join('')}</ul>`:
      `<b data-phase="due">${x('最近连续周不足 4 周。')}</b>`}
  </div>`
}

function reportHTML(data){
  const {site,engine,mode,region,channel,trafficScope,scope,timezone,rounds,progress,questions}=data
  const latest=rounds.at(-1)
  const next=!data.comparable?'下周按相同条件复测全部问题，逐一核对来源。':
    latest.conversion==null?'核对同一时段、同一渠道的会话和完成结账会话。':
    '对照引用和结账变化，核查落地页与归因口径。'
  return `${data.sample?`<div class="rvSaved"><b class="demoNote" data-phase="due">${x('模拟数据 · 仅作演示')}</b></div>`:''}
    <div class="rvPeriod">
      <div class="row spread"><b>${e(site)}</b><span>${x('建议复查日')}　<time>${label(progress.due)}</time></span></div>
      <div class="rvRanges">${x('完整周 {0} · 缺周 {1}',progress.complete,progress.gaps)}</div>
      <small>${x('引擎')}　${label(engine)} · ${label(mode)} · ${label(region)}</small><br>
      <small>${x('渠道')}　${label(channel)} · ${label(timezone)}</small><br>
      <small>${x('会话范围')}　${label(trafficScope)}</small><br>
      <small>${x('归因订单')}　${label(scope)}</small>
      <div><strong>${x('来源引擎与经营渠道不同时，请分别解读。')}</strong></div>
    </div>
    <div class="rvAdvice"><span>${x('下一步')}</span><p>${x(next)}</p></div>
    ${windowHTML(data)}
    <div class="rvSaved">
      <strong>${x('每周明细')}</strong>
      <small>${x('引用按已核来源的问题计算。单条回答与订单无法直接关联。')}</small>
      ${!data.comparable?`<b data-phase="due">${x('最近两周的同题引用暂不可比。')}</b>`:''}
      <ul>${rounds.slice(-2).reverse().map(row=>period(row,data.currency)).join('')}</ul>
      ${rounds.length>2?`<details class="wfMore"><summary>${x('更早的记录')} · ${rounds.length-2}</summary>
        <ul>${rounds.slice(0,-2).reverse().map(row=>period(row,data.currency)).join('')}</ul></details>`:''}
    </div>
    <details class="rvSaved"><summary>${x('逐题汇总')} · ${questions.length}</summary>
      <ul>${questions.map(q=>`<li><strong>${e(q.question)}</strong>
        <small>${e(q.url)}</small><div class="rvRanges">${counts(q)}</div></li>`).join('')}</ul>
    </details>`
}

// Export an explicit projection. Future raw fields must never leak into a summary.
function metrics({start,end,checked,planned,cited,exact,sessions,converted,conversion,orders,net,attributionGap,sparse}){
  return {start,end,checked,planned,cited,exact,sessions,converted,conversion,orders,net,attributionGap,sparse}
}
function summary({sample,currency,timezone,comparable,progress,rounds,windows=[],questions}){
  const {complete,gaps,due}=progress
  return {sample,currency,timezone,comparable,progress:{complete,gaps,due},
    rounds:rounds.map(row=>({...metrics(row),observedAt:row.observedAt,evidence:row.evidence})),
    windows:windows.map(row=>({...metrics(row),weeks:row.weeks})),
    questions:questions.map(({checked,cited,exact},i)=>({number:i+1,checked,cited,exact}))}
}

export function mountTracking(host,{download}){
  host.innerHTML=`<details class="capCard"><summary>${x('每周跟踪 AI 引用与转化')}</summary>
    <div class="capBody">
      <small>${x('本地读取一份跟踪 JSON，最大 2 MiB。关闭页面后需重新导入。')}</small>
      <div class="row">
        ${button('choose','导入跟踪文件','gold compact')}
        <input type="file" data-track="file" accept=".json,application/json" hidden>
        ${button('demo','查看周报示例')}${button('template','下载示例模板','link')}
      </div>
      <div class="rvSaved" data-track="error" role="alert" hidden><b data-phase="due"></b></div>
      <div role="status" aria-atomic="true" data-track="status" hidden></div>
      <div data-track="editor"></div>
      <div class="capBody" data-track="result" hidden></div>
      <div class="row" data-track="tools" hidden>
        ${button('export','导出汇总 JSON')}${button('clear','清空本次跟踪','link')}
        <small>${x('汇总含经营数字，不含网址、问题或回答原文。')}</small>
      </div>
    </div></details>`
  const find=name=>host.querySelector('[data-track="'+name+'"]')
  const file=find('file'),error=find('error'),status=find('status'),result=find('result'),tools=find('tools')
  const listeners=new AbortController()
  const on=(name,fn)=>find(name).addEventListener(name==='file'?'change':'click',fn,{signal:listeners.signal})
  let current=null,revision=0
  const editor=mountWeekEditor(find('editor'),{download,onChange(text){revision++;show(text,true)}})
  function show(text,fromEditor=false){
    const data=readTracking(text)
    const content=reportHTML(data)
    if(!fromEditor){
      if(!editor.canDiscard())return
      editor.load(text)
    }
    result.innerHTML=content
    current=data
    result.hidden=tools.hidden=false
    error.firstElementChild.textContent=''
    error.hidden=true
    status.hidden=false
    status.textContent=t('已载入 {0} 周',data.rounds.length)
  }
  function failed(reason='未导入。请按模板核对格式、周次和来源。'){
    error.hidden=false
    error.firstElementChild.textContent=t(reason)+(current?' '+t('仍显示上次载入的结果。'):'')
  }
  on('choose',()=>file.click())
  on('file',async()=>{
    const selected=file.files?.[0]
    file.value=''
    if(!selected)return
    const id=++revision
    try{
      if(selected.size>2*1024*1024)return failed('未导入。文件超过 2 MiB。')
      if(!selected.size)return failed()
      const bytes=await selected.arrayBuffer()
      if(id===revision)show(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
    }catch{if(id===revision)failed()}
  })
  on('demo',()=>{
    revision++
    try{show(demoTracking())}catch{failed()}
  })
  on('template',()=>download('tracking-example.json',demoTracking(),'application/json'))
  on('export',()=>{
    if(current)download('tracking-summary.json',JSON.stringify(summary(current),null,2),'application/json')
  })
  function reset(){
    revision++
    editor.load()
    current=null
    file.value=error.firstElementChild.textContent=status.textContent=''
    result.replaceChildren()
    error.hidden=status.hidden=tools.hidden=result.hidden=true
  }
  on('clear',()=>{if(editor.canDiscard()){reset();find('choose').focus()}})
  return {canDiscard:editor.canDiscard,destroy(){listeners.abort();reset();editor.destroy();host.replaceChildren()}}
}
