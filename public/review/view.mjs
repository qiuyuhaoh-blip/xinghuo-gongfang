import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'
import {sectionNames} from './index.mjs'
import {outcomeHTML} from './outcome-guide.mjs'
import {calendarHTML} from './follow-panel.mjs'
import {dailyTemplate} from './daily-orders.mjs'
import {columns} from './input.mjs'

const x=(s,...args)=>e(t(s,...args))
const btn=(key,name,cls='minor')=>`<button type="button" class="${cls}" data-rv="${key}">${x(name)}</button>`
const status={waiting:'待补充',review:'待复核',compared:'已对比'}
const sourceLabels={orders:'归因订单',search:'Google Search Console',geo:'GEO 引用'}
const field=(key,label,value='',type='text',hint='')=>`<label class="wfField">${x(label)}
  <input id="rv-${key}" data-rv-field="${key}" type="${type}" value="${e(value)}" autocomplete="off"
  maxlength="${key==='url'?2000:450}" placeholder="${e(hint)}"></label>`

function provider(ctx,form){
  if(ctx.offline)return ''
  if(ctx.google&&!ctx.sync)return ''
  if(!ctx.sync)return `<small>Google Search Console · ${x('未配置只读连接。可导入搜索报表。')}</small>`
  return `<details class="wfMore rvProvider">
    <summary>Google Search Console · ${x('只读同步')}</summary>
    <div class="rvFields">${field('market','市场或地区',form.market,'text','USA')}
      <label class="wfField">${x('设备范围')}<select id="rv-device" data-rv-field="device">
      ${['all','MOBILE','DESKTOP','TABLET'].map(d=>`<option value="${d}" ${d===form.device?'selected':''}>${d}</option>`).join('')}</select></label>
    </div>
    <small>${x('仅向 Google 查询目标页前后各 28 天的搜索汇总。')}</small>
    ${btn('sync','只读同步')}
  </details>`
}

export function evidence(input){
  return `<div class="rvSources">${Object.keys(sourceLabels).map(key=>`<div>
    <div class="row spread"><strong>${x(sourceLabels[key])}</strong><span>${input[key]?.length?x('{0} 行',input[key].length):x('未测')}</span></div>
    <div class="row">${btn('template-'+key,'下载空模板','link')}
    ${key==='orders'?btn('template-daily-orders','每日订单','link'):''}
    ${input[key]?.length?btn('remove-'+key,'移除','link'):''}</div>
    ${key==='orders'?`<small>${x('导入每日汇总，自动计算前后各 28 天。')}</small>`:''}
    </div>`).join('')}</div>`
}
export function cutoffHint(input){
  return input.changedAt&&input.cutoffSource!=='historical'
    ?t('已固定分隔日。清空日期可恢复自动分期。')
    :t('重新导入日表时，自动日期随数据更新。手动填写可固定日期。')
}
export function reviewForm(input,ctx,form){
  return `<div id="rv-plans"></div>
    <section id="rv-gsc" class="wfPaper"></section>
    ${ctx.google?'<details class="wfMore rvProvider" id="rv-google"></details>':''}
    <section id="rv-tracking" class="wfPaper"></section><div class="rvGrid">
    <section class="wfPaper">
      <div class="row spread"><h2>01　${x('确定改动')}</h2>${btn('reset','清空本次材料','link')}</div>
      ${field('url','目标网址',input.url,'url','https://example.org/guide')}
      ${field('changedAt','分隔日期',input.changedAt,'date')}
      <small id="rv-cutoff-mode" role="status">${e(cutoffHint(input))}</small>
      <div id="rv-calendar">${calendarHTML(input.changedAt)}</div>
      <small>${x('按同一页面、市场和设备取两段等长数据，排除分隔日。')}</small>
      <details class="wfMore" ${input.geo?.length?'open':''}><summary>GEO · ${x('固定问题')}</summary>
        ${field('question','固定问题',input.question)}${field('brand','品牌词',input.brand)}
      </details>
      <details class="wfMore" id="rv-inspect"></details>
      ${provider(ctx,form)}
      <div class="row">${btn('run','开始复盘','gold compact')}${btn('demo','查看复盘示例','minor')}</div>
    </section>
    <section class="wfPaper rvMaterials">
      <div class="row spread"><h2>02　${x('导入报表')}</h2>
        ${btn('choose','选择文件','minor')}
        <input id="rv-files" type="file" multiple accept=".csv,.tsv,.json,.zip" hidden>
      </div>
      <small>${x('可多选 CSV 或 TSV，也可载入一份复盘 JSON。只需一类数据即可开始。')}</small>
      <small>Google Search Console · ${x('单页导出可一起选择以下三个文件。')} Filters.csv + Pages.csv + Chart.csv</small>
      <div id="rv-sources">${evidence(input)}</div>
      <small>${x('仅在本机预览。请使用汇总表，移除客户信息。')}</small>
    </section>
  </div><section class="wfPaper" id="rv-capture"></section>`
}
function table(section){
  if(!section.metrics.length)return ''
  return `<table><thead><tr>${['检查项','改前','改后','变化'].map(key=>`<th scope="col">${x(key)}</th>`).join('')}</tr></thead>
    <tbody>${section.metrics.map(m=>`<tr><th scope="row">${e(m.label)}</th><td>${e(m.before)}</td>
      <td>${e(m.after)}</td><td>${e(m.delta)}</td></tr>`).join('')}</tbody></table>`
}
function reportSection(key,section,active){
  return `<details class="rvSection" data-rv-section="${key}" ${active?'open':''}>
    <summary><span>${x(sectionNames[key])}</span><b>${e(section.headline)}</b><small data-state="${section.state}">${x(status[section.state])}</small></summary>
    <p>${e(section.explanation)}</p>
    ${table(section)}
    ${section.warnings.filter(note=>note!==x('前后变化不能证明因果。请核对退款、促销、库存和归因窗口。')).map(note=>`<p class="rvWarning">${e(note)}</p>`).join('')}
    ${active?'':`<p class="rvNext"><strong>${x('下一步')}</strong>　${e(section.next)}</p>`}
    ${key==='geo'&&section.nextSample?.length?btn('queue','下载复测任务'):''}
  </details>`
}
export function reviewResult(r,preview,undo){
  const entries=Object.entries(r.sections)
  return `<section class="wfPaper rvReport">
    <div class="row spread"><h2 id="rv-result" tabindex="-1">${x(preview?'导入预览':r.sample?'模拟报告':'历史对比')}</h2>
      ${preview?btn('apply','确认导入','gold compact'):r.sample?'':btn('edit','返回编辑')}
      ${undo?btn('undo','撤销导入','link'):''}
      ${preview?btn('cancel','取消导入','link'):''}</div>
    <small>${e(r.url)} · ${x('分隔日期')} ${e(r.changedAt)}</small>
    ${r.followUp.decision?outcomeHTML(r):`<div class="rvAdvice"><span>${x('可比项目')}　${r.studied} / 3</span><p>${e(r.next)}</p></div>`}
    ${!preview&&!r.sample&&r.cutoffSource!=='historical'?calendarHTML(r.changedAt)+'<div id="rv-plans"></div>':''}
    ${r.notes.map(note=>`<small>${e(note)}</small>`).join('')}
    <div>${entries.map(([key,s])=>reportSection(key,s,r.focus===key)).join('')}</div>
    <small>${x('前后变化不能证明因果。请核对退款、促销、库存和归因窗口。')}</small>
    ${preview?'':`<div class="row">${btn('json','结果 JSON','gold compact')}${btn('text','导出报告')}
      ${r.sample?btn('example-file','输入 JSON','link'):''}</div>`}
  </section>`
}
export function reviewFrame(content,sample){
  return `<section class="rv"><div class="row spread rvTop">
    ${btn('back','返回搜索流程','link')}
    ${sample?`<b class="demoNote">${x('模拟数据 · 仅作演示')}</b>${btn('personal','回到我的材料')}`:''}
    <small>${x('本机分析')} · ${x('无需模型')}</small></div>
    <p id="rv-error" role="alert" tabindex="-1"></p><p id="rv-note" role="status"></p>
    <div id="rv-content">${content}</div>
    <div class="row" id="rv-busy" hidden>${btn('abort','停止检查')}</div></section>`
}
export const template=key=>key==='daily-orders'?dailyTemplate:columns[key]+'\n'
