import {readGSCArchive} from './gsc-archive.mjs'
import {fromExport,summarizeExport} from './gsc-export.mjs'
import {day,requireValid,target,validateInput} from './input.mjs'

export const archiveLimit=8_000_000
export const lastCutoff=summary=>new Date((day(summary.end)-28)*86400000).toISOString().slice(0,10)

// The raw tables live only as long as the current preview. Callers can
// serialize the aggregate or a validated review input, never the archive.
export async function openGSCArchive(bytes,options){
  const tables=await readGSCArchive(bytes,options)
  const summary=summarizeExport(tables)
  const {url,days}=summary
  function compare({url:requested,changedAt,recent=false}){
    requireValid(url&&days>=57&&(requested===undefined||target(requested)===url))
    requireValid(recent?changedAt===undefined:typeof changedAt==='string')
    const cutoff=recent?lastCutoff(summary):changedAt
    const {rows}=fromExport(tables,{url,changedAt:cutoff})
    return validateInput({url,changedAt:cutoff,cutoffSource:recent?'historical':'provided',search:rows})
  }
  return {summary,compare}
}
