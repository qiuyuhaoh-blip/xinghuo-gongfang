import {inspectPage} from './inspect.mjs'
import {fromCoverage,describeInspection} from '../public/review/inspection.mjs'
import {publicCode} from './endpoint.mjs'
import {syncMessage} from '../public/review/messages.mjs'
import {invalid} from '../public/review/input.mjs'
import {t} from '../public/i18n.mjs'

export async function inspectCommand({url,status,stdin},body,localize){
  try{
    const result=stdin?fromCoverage(body,{url,status}):await inspectPage({url})
    const summary=localize(()=>describeInspection(result,t))
    const waiting=['VERDICT_UNSPECIFIED','PARTIAL'].includes(result.verdict)
    return {kind:'inspection',status:waiting?'waiting':'review',usesModel:false,...result,...summary}
  }catch(error){
    const reason=stdin?'invalid_input':publicCode(error)
    return {status:'failed',reason,error:localize(()=>stdin?t(invalid):syncMessage(reason))}
  }
}
