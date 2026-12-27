import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'
import {planWindows,planState,readPlans,savePlan,removePlan,markReviewed,clearPlans} from './follow-up.mjs'
import {sectionNames} from './index.mjs'

const x=(key,...args)=>e(t(key,...args))
const today=()=>{
  const d=new Date()
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
const status={waiting:'待补充',review:'待复核',compared:'已对比'}
const phase={reviewed:'已复查',due:'可复查',collecting:'汇集数据中'}
const summaryKey='仅在此浏览器保存公开网址、日期和核对状态。不会自动运行。'
const btn=(action,text,cls='link')=>`<button class="${cls}" type="button" data-plan="${action}">${x(text)}</button>`
export function pendingCount(){
  try{return readPlans(window.localStorage).filter(row=>planState(row,today())==='due').length}
  catch{return 0}
}
export function calendarHTML(cutoff){
  if(!cutoff)return ''
  try{
    const {before,after,reviewOn}=planWindows(cutoff)
    return `<div class="rvPeriod"><div class="row spread"><b>${x('28 天取数参考')}</b>
        <span>${x('建议复查日')}　<time>${reviewOn}</time></span></div>
        <div class="rvRanges"><span>${before.join(' – ')}</span><span>${after.join(' – ')}</span></div>
        <small>${x('分隔日前后各 28 天。复查前请确认报表已更新。')}</small></div>`
  }catch{return ''}
}
function entry(row,i){
  const state=planState(row,today())
  const when=planWindows(row.changedAt).reviewOn
  const checks=Object.values(sectionNames).map((name,j)=>x(name)+' · '+x(status[row.states[j]])).join('　')
  return `<li><div class="row spread"><strong>${e(row.url)}</strong><b data-phase="${state}">${x(phase[state])}</b></div>
    <div>${x('分隔日期')} ${row.changedAt}　→　${x('建议复查日')} ${when}</div>
    <small>${checks}</small>
    <div class="row">${btn('load-'+i,'载入网址和日期','minor')}
      ${btn('toggle-'+i,row.done?'重新打开':'标记已复查')}
      ${btn('remove-'+i,'移除')}</div></li>`
}

// Only this view has access to browser storage. Reading the list is harmless
// when storage is unavailable. A subsequent change always reloads the key.
export function mountPlans(host,{report,load,notify}){
  let rows=[],broken=false
  function draw(expand=false){
    try{rows=readPlans(window.localStorage);broken=false}
    catch{rows=[];broken=true}
    const count=rows.filter(row=>planState(row,today())==='due').length
    if(!report&&!broken&&!rows.length){host.innerHTML='';return}
    host.innerHTML=`<details class="rvSaved" ${expand||report?'open':''}>
      <summary>${x('复查清单')}　${rows.length} / 12 ${count?' · '+x('可复查')+' '+count:''}</summary>
      <small>${x(summaryKey)} ${x('在此浏览器最多保存 12 项。重新保存会更新同一网址和日期的记录。')}</small>
      ${broken?`<p>${x('清单无法读取，原有内容未被覆盖。')}</p>`:''}
      <div class="row">${report&&!broken?btn('save','添加到复查清单','minor'):''}
      ${rows.length||broken?btn('clear','清空复查清单'):''}</div>
      <ul>${rows.map(entry).join('')}</ul>
    </details>`
  }
  host.onclick=event=>{
    const command=event.target.closest('[data-plan]')?.dataset.plan
    if(!command)return
    const [op,index]=command.split('-'),row=rows[index]
    if(op==='load')return load({url:row.url,changedAt:row.changedAt})
    try{
      if(op==='save'&&report)savePlan(window.localStorage,report)
      if(op==='remove')removePlan(window.localStorage,row)
      if(op==='toggle')markReviewed(window.localStorage,row,!row.done)
      if(op==='clear'){
        if(!window.confirm(t('清空复查清单')+'?'))return
        clearPlans(window.localStorage)
      }
      draw(true)
      if(op==='save')notify(t('已保存到此浏览器'))
      const focus=host.querySelector('[data-plan="'+command+'"]')||host.querySelector('summary')
      focus?.focus({preventScroll:true})
    }catch(error){
      notify(t(error.message==='full'?'清单已满，请先移除一项。':'无法保存。请检查公开网址和浏览器存储权限。'))
    }
  }
  draw()
}
