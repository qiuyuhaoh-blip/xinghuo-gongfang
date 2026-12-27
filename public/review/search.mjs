import {atRecord} from './issues.mjs'
import {day,requireValid,target} from './input.mjs'

function number(value){
  requireValid(typeof value==='number'||typeof value==='string'&&/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value))
  const n=Number(value)
  requireValid(Number.isFinite(n)&&n>=0)
  return n
}
function observation(row,url){
  const start=day(row.start),end=day(row.end)
  requireValid(start<=end&&target(row.url)===url)
  const clicks=number(row.clicks),impressions=number(row.impressions)
  requireValid(clicks<=impressions&&[clicks,impressions].every(Number.isSafeInteger))
  const position=row.position==null||row.position===''?null:number(row.position)||null
  const {market,device}=row
  requireValid([market,device].every(x=>typeof x==='string'&&x.trim()&&x.length<=60))
  return {start:row.start,end:row.end,days:end-start+1,market,device,clicks,impressions,
    position,ctr:impressions?clicks/impressions:null}
}
const format=(v,percent)=>v==null?'—':+(v*(percent?100:1)).toFixed(2)+(percent?'%':'')
export function reviewSearch(rows,{url,changedAt},t){
  const all=rows.map((row,index)=>atRecord('search',index,()=>observation(row,url)))
  const sorted=all.sort((a,b)=>a.start.localeCompare(b.start))
  const [a,b]=sorted
  const change=day(changedAt)
  const paired=all.length===2&&a.market===b.market&&a.device===b.device&&a.days===b.days&&
    day(a.end)<change&&change<day(b.start)
  const next=t('按同一页面、市场和设备取两段等长数据，排除分隔日。')
  if(!paired)return {state:all.length?'review':'waiting',headline:t('等待可比数据'),explanation:next,
    next,groups:sorted.map(row=>({observed:row})),metrics:[],warnings:[]}
  const fields={clicks:'点击',impressions:'展示',ctr:'CTR',position:'平均排名'}
  const delta={}
  const metrics=Object.entries(fields).map(([key,label])=>{
    const before=a[key],after=b[key],percent=key==='ctr'
    const diff=delta[key]=before==null||after==null?null:after-before
    return {label:t(label),before:format(before,percent),after:format(after,percent),
      delta:diff==null?'—':(diff>0?'+':'')+(percent?(+(diff*100).toFixed(2))+' pp':format(diff,false))}
  })
  const context=[a.market,a.device,a.start+' – '+a.end,b.start+' – '+b.end].join('  ·  ')
  const advice=b.impressions>a.impressions&&b.clicks<=a.clicks&&a.ctr>0?
    '展示增加，点击没有跟上。先按查询和设备找出新增展示，再对照排名。排名稳定时，核对标题和首屏是否回答了这些问题。':
    b.impressions<a.impressions&&b.clicks<a.clicks?
      '点击和展示都下降。先查目标页的收录状态，再分查询比较排名和需求变化。':
      '同步检查订单和每次会话收入，点击变化不能证明销售增长。'
  return {state:'compared',headline:t('点击')+' '+a.clicks+' → '+b.clicks,explanation:context,
    next:t(advice),metrics,
    groups:[{before:a,after:b,delta}],warnings:[]}
}
