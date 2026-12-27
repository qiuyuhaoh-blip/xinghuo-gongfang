// One bounded scan per workbench. Never persist requested URLs or response bodies.
import {AuditError,auditSite} from './audit.mjs'

export function createAuditHandler(audit=auditSite){
  let active=false
  return async function handle(input,res,send){
    if(active)return send(409,{code:'busy'})
    if(!input||typeof input.url!=='string'||Object.keys(input).some(k=>!['url','limit'].includes(k)))
      return send(400,{code:'invalid_url'})
    const controller=new AbortController()
    const cancel=()=>controller.abort()
    active=true
    res.once('close',cancel)
    try{
      const capture=await audit(input,{signal:controller.signal})
      if(!res.destroyed)send(200,capture)
    }catch(error){
      const {code,status}=error instanceof AuditError?error:{code:'network'}
      if(!res.destroyed)send(400,{code,status})
    }finally{
      res.off('close',cancel)
      active=false
    }
  }
}
