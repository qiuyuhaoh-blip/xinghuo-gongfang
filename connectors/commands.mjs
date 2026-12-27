import {openSync,readFileSync,closeSync,constants,fstatSync,realpathSync,lstatSync} from 'node:fs'
import {join} from 'node:path'
import {describeIssue} from '../public/review/issues.mjs'
import {runReview,demoReview} from '../public/review/index.mjs'
import {decodeInput,decodeTable,mergeSources,invalid,requireValid} from '../public/review/input.mjs'
import {readReviewJSON} from '../public/review/files.mjs'
import {dailyOrders,dailyOrderContext} from '../public/review/daily-orders.mjs'
import {fromExport} from '../public/review/gsc-export.mjs'
import {fetchSearch} from './search-console.mjs'
import {publicCode} from './endpoint.mjs'
import {syncMessage} from '../public/review/messages.mjs'
import {t} from '../public/i18n.mjs'

// An agent may rerun a curated directory without globbing, executing files,
// following symlinks, reading a growing stream, or persisting a connection.
function optional(root,name){
  const path=join(root,name)
  const info=lstatSync(path,{throwIfNoEntry:false})
  if(!info)return null
  requireValid(info.isFile()&&!info.isSymbolicLink()&&info.size<=4000000)
  const file=openSync(path,constants.O_RDONLY|(constants.O_NOFOLLOW||0)|(constants.O_NONBLOCK||0))
  try{
    const stat=fstatSync(file)
    requireValid(stat.isFile()&&stat.dev===info.dev&&stat.ino===info.ino&&stat.size<=4000000)
    const text=readFileSync(file)
    requireValid(text.length===stat.size)
    return new TextDecoder('utf-8',{fatal:true}).decode(text)
  }finally{closeSync(file)}
}
export function readDirectory(path){
  try{
    requireValid(lstatSync(path).isDirectory())
    const root=realpathSync(path)
    const config=optional(root,'review.json')
    const daily=optional(root,'daily-orders.csv')
    if(config===null&&daily!==null){
      // The standalone shortcut never infers the scope of a second source.
      for(const name of ['search.csv','orders.csv','geo.csv','Filters.csv','Chart.csv','Pages.csv','sample-geo.json'])
        requireValid(optional(root,name)===null)
      const base=dailyOrderContext(daily)
      return mergeSources(base,[dailyOrders(daily,base)])
    }
    let input=decodeInput(config)
    const tables=[]
    for(const key of ['search','orders','geo']){
      const csv=optional(root,key+'.csv')
      if(csv==null)continue
      const table=decodeTable(csv)
      requireValid(table.kind===key&&!Object.hasOwn(input,key))
      tables.push(table)
    }
    if(daily!=null){
      requireValid(!Object.hasOwn(input,'orders')&&!tables.some(t=>t.kind==='orders'))
      if(input.cutoffSource==='historical')input=dailyOrderContext(daily,input)
      tables.push(dailyOrders(daily,input))
    }
    const files=['Filters.csv','Chart.csv','Pages.csv'].map(name=>optional(root,name))
    if(files.some(text=>text!==null)){
      requireValid(files.every(Boolean)&&!Object.hasOwn(input,'search'))
      tables.push(fromExport(files,input))
    }
    const result=mergeSources(input,tables)
    const receipt=optional(root,'sample-geo.json')
    return receipt===null?result:readReviewJSON(receipt,result,true)
  }catch(error){throw error.issue?error:Error(invalid)}
}
export function reviewCommand(v,body){
  try{return runReview(v.sample?demoReview():v.dir?readDirectory(v.dir):decodeInput(body))}
  catch(error){return {status:'failed',issue:error.issue,error:describeIssue(error,t)}}
}
export async function syncCommand(v,localize){
  try{
    const {url,days,market,device}=v
    const data=await fetchSearch({url,days,market,device,changedAt:v['changed-at']})
    const review=localize(()=>runReview({url,changedAt:v['changed-at'],search:data.rows}))
    return {...review,source:data.source,windows:data.windows,patch:{search:data.rows}}
  }catch(error){
    const code=publicCode(error)
    return {status:'failed',reason:code,retryable:!!error.retryable,error:localize(()=>syncMessage(code))}
  }
}
