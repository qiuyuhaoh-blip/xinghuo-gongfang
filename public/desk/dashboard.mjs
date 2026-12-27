import {esc as e} from '../grimoire.mjs'
import {locale,t} from '../i18n.mjs'
import {auditError} from './audit.mjs'
import {snapshot} from './history.mjs'
import {buildPlan} from '../plan/index.mjs'

const x=(key,...args)=>e(t(key,...args))
const btn=(action,label,cls='link')=>`<button type="button" data-flow="${action}" class="${cls}">${x(label)}</button>`

export function targetPanel(urlField){
  return `<div class="deskStart">
    ${urlField}
    <div class="deskControls">
      <label>${x('检查页数')} <select id="deskLimit">${[1,2,3,4,5,6].map(n=>`<option ${n===4?'selected':''}>${n}</option>`).join('')}</select></label>
      ${btn('audit','检查公开网页','gold compact')}
      ${btn('cancelAudit','停止检查','minor')}
    </div>
    <small id="deskNetwork" role="status">${x('仅点击后访问此站的公开页面，不发送表格和回答。')}</small>
  </div>`
}

const date=ms=>new Intl.DateTimeFormat(locale(),{dateStyle:'medium'}).format(ms)
export function shelfPanel(entries){
  if(!entries.length)return ''
  return `<details class="wfMore deskShelf"><summary>${x('复查基线')} · ${entries.length}</summary>
    ${entries.map((row,n)=>`<div><b>${e(row.url)}</b>
      <small>${date(row.at)} · ${x('建议复查')} ${date(row.at+14*86400000)} / ${date(row.at+28*86400000)}</small>
      <div class="row">${btn('loadBase-'+n,'填入网址')}${btn('deleteBase-'+n,'删除基线')}</div></div>`).join('')}
  </details>`
}

export function savePanel(s){
  try{snapshot(s.result)}catch{return ''}
  return `<div class="deskSave">
    ${s.comparison?btn('goCompare','复查对比','minor'):''}
    ${btn('saveBase','保存复查基线','minor')}
    ${s.saved?btn('forgetBase','删除基线'):''}
    <small>${x('此浏览器最多保留 8 条基线，含网址、查询、范围、指标及页面文字与页头的指纹。网页和回答原文不保存。')}</small>
  </div>`
}

export function planFor(s){
  return s.site?.overview?buildPlan(s.site.jobs.map(job=>job.report),t):s.display.actions
}

function sitePanel({capture,jobs,index,overview}){
  const {coverage,errors}=capture
  return `<div class="deskCoverage">
    <div class="row spread"><b>${x('已检查 {0} 页，尝试 {1} 页',jobs.length,coverage.attempted)}</b>
    ${btn('siteExport','导出多页报告')}</div>
    ${errors.length||capture.stop?`<small role="alert">${x('部分结果')} · ${e(auditError(errors.at(-1)||{code:capture.stop}))}</small>`:''}
    ${jobs.length>1?`<label>${x('查看范围')} <select id="deskPage">
      <option value="-1" ${overview?'selected':''}>${x('全部页面')}</option>
      ${jobs.map(({input},i)=>`<option value="${i}" ${!overview&&i===index?'selected':''}>${i+1} · ${e(new URL(input.url).pathname)}</option>`).join('')}
    </select></label>`:''}
  </div>`
}

function destinations(site,urls){
  return urls.map(url=>{
    const index=site?.overview?site.jobs.findIndex(job=>job.input.url===url):-1
    if(index<0)return e(url)
    return `<button class="link" type="button" data-flow="inspectPage-${index}">${e(url)} ↗</button>`
  }).join('<br>')
}
export function actionPanel(s){
  const {site,display}=s
  const actions=planFor(s)
  return `${site?sitePanel(site):''}
    ${!actions.length?'':`<section class="deskPlan">
      <h3>${x('优先行动')} · ${actions.length}</h3>
      ${actions.map((a,i)=>`<details class="deskTask" ${i===0?'open':''} data-priority="${a.priority}">
        <summary><b>${a.priority}</b> ${e(a.title)} <small>${e(a.effort)}</small></summary>
        ${i===0?'<small class="today">'+x('今天先做这一项')+'</small>':''}
        <p class="deskEvidence">${x('依据')} · ${e(a.evidence)}</p>
        <p class="deskStep">${e(a.action)}</p>
        ${a.urls.length?`<small class="deskUrls">${destinations(site,a.urls)}</small>`:''}
        ${a.draft?`<blockquote>${e(a.draft)}</blockquote>${btn('taskCopy-'+i,'复制候选稿')}`:''}
        <div class="deskChecks"><b>${x('复核方法')}</b> ${e(a.metric)}<br><b>${x('回退')}</b> ${e(a.rollback)}</div>
      </details>`).join('')}
    </section>`}
    ${site?`<div class="deskFocus"><strong>${x('当前页面')}</strong> · ${e(display.focus.url)}</div>`:''}
    ${s.proposed&&!s.input?.observations?.length?`<small>${x('问题由页面建议，可返回编辑。尚未采样 AI 回答。')}<br>${e(display.focus.question)}</small>`:''}
    ${savePanel(s)}`
}
