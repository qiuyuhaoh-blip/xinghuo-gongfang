import {uniqueKeys} from '../public/workflow-input.mjs'
import {t} from '../public/i18n.mjs'
import {sampleLocal} from './local-sample.mjs'

export async function sampleCommand(body,localize){
  let input
  try{
    uniqueKeys(body)
    input=JSON.parse(body)
  }catch{
    return {status:'failed',reason:'invalid_input',error:localize(()=>t('请检查输入，使用公开页面的短文本。'))}
  }
  try{return await sampleLocal(input)}
  catch(error){
    const reason=error.code||'network'
    const message=['invalid_input','unsafe_content'].includes(reason)?'请检查输入，使用公开页面的短文本。':
      '本机模型不可用，请检查模型、云端禁用状态和本机服务。'
    return {status:'failed',reason,retryable:!!error.retryable,error:localize(()=>t(message))}
  }
}
