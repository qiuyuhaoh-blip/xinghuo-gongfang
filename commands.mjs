// Explicit website access and offline table conversion are separate commands.
// Keep locale changes synchronous even when several embedders share the CLI.
import {auditSite,AuditError} from './site/audit.mjs'
import {auditReports,siteSummary,auditError,normalizeTarget} from './public/desk/audit.mjs'
import {importTable} from './public/imports/index.mjs'
import {t} from './public/i18n.mjs'

export async function auditCommand(options,localize){
  try{
    const capture=await auditSite({url:normalizeTarget(options.url),limit:options.limit})
    return localize(()=>siteSummary(capture,auditReports(capture)))
  }catch(error){
    const failure=error instanceof AuditError?error:{code:error.code==='invalid_url'?'invalid_url':'network'}
    return {status:'failed',reason:failure.code,error:localize(()=>auditError(failure))}
  }
}

export function importCommand(workflow,options,body){
  const {url,scope,start,end,market,channel,device,target}=options
  try{
    return importTable(body,{workflow,url,scope,start,end,market,channel,device,target,
      landingType:options['landing-type'],pageFiltered:options['page-filtered']})
  }catch(error){
    return {status:'failed',error:t(error.message)}
  }
}

export function auditText(result){
  return [result.url,t('已检查 {0} 页，尝试 {1} 页',result.pages.length,result.coverage.attempted),
    ...result.errors.map(auditError),...result.actions.flatMap(a=>[
      '',a.priority+' · '+a.title,a.urls.join(' · '),a.evidence,a.action,a.draft,a.effort,a.metric,a.rollback
    ])].filter(item=>item!=null).join('\n')
}
