// A capture is temporary evidence. Only the requested page may inherit a
// user's question or measurements. Neither the CLI nor the UI submits them.
import {readPage} from '../lab.mjs'
import {runWorkflow} from '../workflow.mjs'
import {localReport} from '../workflow-report.mjs'
import {buildPlan} from '../plan/index.mjs'
import {t} from '../i18n.mjs'

export function normalizeTarget(value){
  const raw=String(value??'').trim()
  try{
    if(!raw||/[\s?#\\@]/u.test(raw)||raw.startsWith('/'))throw Error()
    const target=new URL(raw.includes('://')?raw:'https://'+raw)
    if(target.protocol==='https:'&&!target.port&&target.href.length<=2000)return target.href
  }catch{}
  throw Object.assign(Error('invalid_url'),{code:'invalid_url'})
}

function suggest(page,url){
  const doc=readPage(page)
  const question=doc.headings.find(h=>/[?？]$/u.test(h.text)&&h.text.length<=200)?.text
  const subject=doc.headings.find(h=>h.level===1)?.text||doc.titles[0]||new URL(url).hostname
  return (question||t('选择「{0}」前要核实什么？',subject.slice(0,120))).replace(/[\u0000-\u001f\u007f]/gu,' ')
}

export function auditReports(capture,existing={}){
  if(existing.sample||existing.url&&normalizeTarget(existing.url)!==capture.url)throw Error('target')
  if(existing.observations?.length&&!existing.question?.trim())throw Error('先固定问题和目标网址。')
  return capture.pages.map(({url,page,headerNoindex,status,bytes},i)=>{
    const prior=i===0?existing:{}
    if(!i&&url!==capture.url&&Object.keys(existing).some(k=>!['url','page','headerNoindex'].includes(k)&&existing[k]))
      throw Object.assign(Error('redirect'),{code:'redirect'})
    const proposed=!prior.question?.trim()
    const input={...prior,url,page,question:proposed?suggest(page,url):prior.question,headerNoindex:!!headerNoindex}
    const report=runWorkflow('search',input,{status,bytes,proposedQuestion:proposed})
    return {input,report,proposed}
  })
}

export function siteSummary(capture,jobs){
  const {url,limit,coverage,errors,stop}=capture
  const partial=!!(errors.length||stop||jobs.some(job=>job.report.status==='waiting'))
  return {schemaVersion:1,kind:'audit',usesModel:false,url,limit,coverage,errors,stop,partial,
    actions:buildPlan(jobs.map(job=>job.report),t),
    pages:jobs.map(({report,input})=>localReport(report,input))}
}

const messages={
  invalid_url:'请填写不含参数和登录信息的公开 HTTPS 网址。',
  unsafe_url:'仅支持公开网站，请检查域名和网络。',
  invalid_limit:'每次可检查 1 至 6 页。',
  robots:'网站的访问规则不允许读取。',
  rate_limited:'网站限制了请求，请稍后再试。',
  timeout:'读取超时，请稍后再试。',
  too_large:'页面超过读取上限。',
  not_html:'该地址没有返回 HTML 网页。',
  redirect:'请改用跳转后的公开网址，并核对材料。',
  busy:'已有检查在进行。',
  aborted:'已停止检查。',
  http:'网站未返回可用页面。',
  network:'无法读取网站，请检查网络。'
}
export function auditError({code,status}={}){
  return [t(Object.hasOwn(messages,code)?messages[code]:messages.network),
    status?'HTTP '+status:'',t('也可粘贴源码离线检查。')].filter(Boolean).join(' ')
}
