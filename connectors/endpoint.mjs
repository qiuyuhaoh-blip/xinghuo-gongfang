import {fetchSearch} from './search-console.mjs'

// Server-only capability. Keep credentials, raw provider failures and access
// to arbitrary endpoints outside the browser, agent payload and job database.
const allowed=new Set(['url','changedAt','days','market','device'])
const errors=new Set(['not_configured','invalid_input','property_mismatch','invalid_dates','unauthorized',
  'forbidden','rate_limited','network','timeout','aborted','invalid_response','too_large'])
export const publicCode=error=>errors.has(error?.code)?error.code:'network'
export function searchEndpoint(sync=fetchSearch){
  let pending=false
  return async(input,res,send)=>{
    if(!input||Object.getPrototypeOf(input)!==Object.prototype||
      Object.keys(input).some(k=>!allowed.has(k))||!input.url||!input.changedAt)return send(400,{code:'invalid_input'})
    if(pending)return send(409,{code:'busy'})
    const controller=new AbortController()
    const stop=()=>controller.abort()
    pending=true
    res.once('close',stop)
    try{
      const result=await sync(input,{signal:controller.signal})
      if(!res.destroyed)send(200,result)
    }catch(error){
      if(!res.destroyed)send(400,{code:publicCode(error)})
    }finally{
      pending=false
      res.off('close',stop)
    }
  }
}
