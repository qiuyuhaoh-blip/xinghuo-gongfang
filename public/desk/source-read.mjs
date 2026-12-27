// Pure view helpers. Only the standard edition injects a network callback.
// Source tokens, account names and service endpoints never enter this form.
import {esc as e} from '../grimoire.mjs'
import {t} from '../i18n.mjs'
import {publicAddress} from './history.mjs'
import {gaChannels,parseSource,reportZone,sourceRange,sourceReport} from '../review/gsc-sources.mjs'

const x=key=>e(t(key))
const slots={current:'本期',prior:'上期'}
const button=(action,label)=>`<button type="button" class="minor" data-source-action="${action}">${x(label)}</button>`
const field=(key,label,html)=>`<label class="wfField">${x(label)}<input autocomplete="off" data-scope="${key}" ${html}></label>`
const check=value=>{if(!value)throw Error('invalid_input')}
const manual=report=>!report.scopeId&&!report.localSite
const needsDates=report=>report.source==='gsc'&&!report.calendar
const needsScope=report=>manual(report)||!report.timeZone||needsDates(report)

export function scopeState(a,b){
  if(a.scopeId!==b.scopeId||a.channel!==b.channel||
    a.timeZone&&b.timeZone&&a.timeZone!==b.timeZone||
    a.localSite&&b.localSite&&(a.localSite!==b.localSite||a.localFilter!==b.localFilter))return 'scope'
  if(needsScope(a)||needsScope(b))return 'incomplete'
  if(!a.scopeId&&(!a.localFilter||!b.localFilter))return 'incomplete'
}
export function scopeSummary(report,period){
  const id=report.scopeId?report.scopeId.slice(0,10):report.localSite
  const parts=[id,report.timeZone,report.channel,report.localFilter,report.url].filter(Boolean)
  return parts.length?`<small>${x(slots[period])} · ${parts.map(e).join(' · ')}</small>`:''
}
function form(report,slot){
  if(!report||!needsScope(report))return ''
  const zone=report.source==='gsc'?'America/Los_Angeles':report.source==='shopify'?'UTC':'Asia/Shanghai'
  return `<div class="v8SourceResult" data-source-scope="${slot}"><strong>${x(slots[slot])}</strong>
    ${manual(report)?field('site','站点代号','maxlength="40" placeholder="shop-A"')+
      field('filter','筛选代号','maxlength="40" placeholder="all"'):''}
    ${!report.timeZone?field('zone','报表时区',`maxlength="64" placeholder="${zone}"`):''}
    ${needsDates(report)?`<label class="wfField">${x('每日日期，每行一个。可粘贴首列为日期的日表。')}
      <textarea rows="3" autocomplete="off" spellcheck="false" maxlength="100000" data-scope="calendar" placeholder="YYYY-MM-DD"></textarea></label>`:''}
  </div>`
}
export function scopeEditor({current,prior,original}){
  const fields=form(current,'current')+form(prior,'prior')
  return (fields?`<details data-scope-editor class="v8SourceResult" ${prior?'open':''}>
    <summary>${x('补充两期范围')}</summary>
    <small>${x('使用匿名代号。范围相同才用同一代号。请勿填写账号或密钥。')}</small>
    ${fields}${button('scope','核对范围')}</details>`:'')+
    (original?`<div class="row">${button('resetScope','重新填写范围')}</div>`:'')
}
function alias(raw){
  check(typeof raw==='string'&&/^[\p{L}][\p{L}\p{N} _-]{0,39}$/u.test(raw)&&!/[0-9]{7,}|[A-Za-z0-9]{30,}/.test(raw))
  return raw
}
function dateKeys(text){
  check(text.length<=100000)
  const rows=text.split(/\r?\n/).filter(row=>row.trim()!=='')
  if(/^"?(?:date|day|日期)"?(?:[,\t;]|$)/i.test(rows[0]))rows.shift()
  check(rows.length>0&&rows.length<=366)
  return rows.map(row=>{
    const key=row.split(/[,\t;]/,1)[0].trim()
    return /^"[^"]+"$/.test(key)?key.slice(1,-1):key
  })
}
// Supplements are kept next to the original object, never in public exports.
// Already-known calendars, provider scopes and time zones are immutable.
export function supplement(report,get){
  if(!report||!needsScope(report))return report
  const timeZone=report.timeZone||reportZone(get('zone'))
  const calendar=needsDates(report)?dateKeys(get('calendar')):report.calendar
  const normalized=sourceReport(report.source,report.rows,{...report,timeZone,calendar})
  return manual(report)?{...normalized,localSite:alias(get('site')),localFilter:alias(get('filter'))}:normalized
}
export function applyScopes(pair,body){
  const read=slot=>supplement(pair[slot],k=>body.querySelector(`[data-source-scope="${slot}"] [data-scope="${k}"]`).value.trim())
  const original=pair.original||{current:pair.current,prior:pair.prior}
  return {current:read('current'),prior:read('prior'),confirmed:false,original}
}
export function readControls(kind,{readSource,configureSource}){
  const settings=configureSource?button('settings','连接设置'):''
  if(!readSource)return settings
  const input=(key,label,type='date')=>`<label class="wfField">${x(label)}${type==='url'?' · '+x('可选'):''}
    <input type="${type}" autocomplete="off" data-read="${key}" ${type==='url'?'maxlength="2000" placeholder="https://example.org/page"':''}></label>`
  return `<div class="row">${settings}</div><details data-read-form>
    <summary>${x('从平台只读获取')}</summary>
    <div class="v8SourceResult">
      <div class="row">${input('start','开始日期')}${input('end','结束日期')}</div>
      ${kind==='ga4'||kind==='gsc'?input('url','目标网址','url'):''}
      ${kind==='ga4'?`<label class="wfField">${x('渠道')} · GA4<select data-read="channel">
      <option value="">${x('全部')}</option>${gaChannels.map(k=>`<option>${e(k)}</option>`).join('')}</select></label>`:''}
      <label class="v8SourceConfirm"><input type="checkbox" data-read="consent">
        ${x('仅本次向所选平台发送日期和筛选条件，读取并替换所选期间。')}</label>
      <div class="row">${button('readCurrent','读取本期')}${button('readPrior','读取上期')}</div>
    </div></details>`
}
export function readRequest(source,body){
  const get=k=>body.querySelector(`[data-read="${k}"]`)
  const consent=get('consent')
  if(!consent.checked)throw Object.assign(Error('consent'),{code:'consent'})
  consent.checked=false
  const value=k=>get(k)?.value?.trim()
  const start=value('start'),end=value('end'),url=value('url'),channel=value('channel')
  sourceRange(start,end)
  if(url)check(['ga4','gsc'].includes(source)&&url.startsWith('https://')&&publicAddress(url))
  if(channel)check(source==='ga4'&&gaChannels.includes(channel))
  return {source,start,end,confirm:true,...(url?{url}:{}),...(channel?{channel}:{})}
}
export function checkedResponse({report},request){
  const value=parseSource(JSON.stringify(report),request.source)
  check(!value.sample&&value.scopeId&&['start','end','url','channel'].every(key=>value[key]===request[key]))
  return value
}
export function readFailure(code){
  if(code==='consent')return '请先确认本次读取。'
  if(['not_configured','unauthorized','forbidden','property_mismatch'].includes(code))return '请检查连接设置、站点和只读权限。'
  if(['invalid_input','invalid_dates','shopify_dates'].includes(code))return '请检查日期、网址和筛选条件。'
  return '读取失败。原有报告已保留，请稍后重试。'
}
