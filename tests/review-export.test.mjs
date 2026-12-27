import test from 'node:test'
import assert from 'node:assert/strict'
import {fromExport} from '../public/review/gsc-export.mjs'
import {invalid,mergeSources} from '../public/review/input.mjs'
import {runReview} from '../public/review/index.mjs'

const url='https://desk.example/guides/lighting'
const changedAt='2024-03-01'
const args={url,changedAt}
const date=i=>new Date(Date.parse(changedAt)+i*86400000).toISOString().slice(0,10)
const filters=`Filter,Value\nSearch type,Web (text-based)\nDate,Last 3 months\nPage,${url}`
const pages=`Top pages,Clicks,Impressions,CTR,Position\n${url},66,168,39.29%,5`
const header='Date,Clicks,Impressions,CTR,Position'
const daily=Array.from({length:57},(_,n)=>{
  const i=n-28
  return date(i)+','+(i===0?'10,56,17.86%,1':i>0?'1,2,50%,7':i%2?'1,1,100%,2':'1,3,33.33%,6')
})
const chart=rows=>[header,...rows].join('\r\n')
const dates=chart(daily)
const read=(a=filters,b=pages,c=dates)=>fromExport([c,a,b],args)
const rejected=fn=>assert.throws(fn,e=>[invalid,'数据不完整，原有搜索数据已保留。'].includes(e.message))

test('three unordered, unnamed original reports exclude cutoff and weight daily positions by impressions',()=>{
  const result=read('\uFEFF'+filters+'\nCountry,USA\nDevice,Mobile',pages,chart([...daily].reverse()))
  assert.deepEqual(result,{kind:'search',rows:[
    {url,start:'2024-02-02',end:'2024-02-29',market:'USA',device:'Mobile',clicks:28,impressions:56,position:5},
    {url,start:'2024-03-02',end:'2024-03-29',market:'USA',device:'Mobile',clicks:28,impressions:56,position:7}
  ]})
  assert.equal(runReview(mergeSources(args,[result])).sections.search.state,'compared')
  assert.equal(read().rows[0].market,'all')
  assert.equal(read().rows[0].device,'all')
})

test('Chinese report headers and quoted values work, no impressions leave position unknown',()=>{
  const f=`筛选条件,值\n搜索类型,网页\n日期,过去 3 个月\n网页,"${url}"`
  const cols='点击次数,展示次数,点击率,排名'
  const p=`热门网页,${cols}\n${url},0,0,0%,0`
  const d=[`日期,${cols}`,...daily.map(row=>row.slice(0,10)+',0,0,—,—')].join('\n')
  for(const r of read(f,p,d).rows)assert.equal(r.position,null)
})

test('partial exports, repeated days, missing cutoff and all mismatched totals fail closed',()=>{
  for(const rows of [daily.slice(1),daily.slice(0,-1),daily.filter((_,i)=>i!==28),[...daily,daily[0]],
    daily.map((row,i)=>i===1?row.replace(date(-27),'2024-02-31'):row)])rejected(()=>read(filters,pages,chart(rows)))
  for(const p of [pages.replace(',66,',',67,'),pages.replace(',168,',',169,'),pages.replace(url,url+'/other'),
    pages+'\n'+pages.split('\n')[1],pages.replace(',66,',',-1,'),pages.replace('CTR','Secret')])rejected(()=>read(filters,p))
  const subset=chart(daily.slice(1))
  rejected(()=>read(filters,pages.replace('66,168','65,165'),subset))
  rejected(()=>read(filters,pages.replace('66,168','56,112'),chart(daily.filter((_,i)=>i!==28))))
  rejected(()=>read(filters.replace('Last 3 months','2024-02-31 - 2024-03-29')))
  assert.deepEqual(read(filters.replace('Last 3 months','2024-02-02 - 2024-03-29')),read())
  rejected(()=>fromExport([pages,filters,filters],args))
  rejected(()=>fromExport([pages,dates],args))
})

test('reject wrong pages, non-web filters, query filters, credentials and unknown columns with static errors',()=>{
  for(const f of [filters.replace('Web (text-based)','News'),filters.replace(url,url+'/next'),
    filters.replace(url,url+'?token=test'),filters+'\nQuery,desk',filters+'\nDevice,Mobile\nDevice,Mobile',
    filters+'\nCountry,token=privateValue',filters+'\nProduct,privateValue',filters.replace('Filter,Value','Filter,Value,Name')])
    rejected(()=>read(f))
  for(const d of [dates.replace('100%','secret=privateValue'),dates.replace('50%','=privateValue'),
    dates.replace('100%','100%,privateValue'),dates.replace('Position','Position,Extra')])rejected(()=>read(filters,pages,d))
  rejected(()=>fromExport([pages,filters,dates],{...args,url:'https://pass@bookshop.example/guides/lighting'}))
})

test('localized custom date ranges must match both outer boundaries, including days outside the comparison',()=>{
  const custom=range=>filters.replace('Last 3 months',range)
  for(const range of ['"Feb 2, 2024-Mar 29, 2024"','"February 02, 2024 – March 29, 2024"',
    '2024年2月2日-2024年3月29日','2024 年 02 月 02 日 至 2024 年 03 月 29 日'])
    assert.deepEqual(read(custom(range)),read())
  for(const range of ['"Feb 1, 2024-Mar 29, 2024"','"Feb 2, 2024-Mar 28, 2024"',
    '"Feb 31, 2024-Mar 29, 2024"','"Abc 2, 2024-Mar 29, 2024"','2024年2月2日至2024年3月30日',
    '2024年2月1日到2024年3月29日','2024年2月2日至2024年3月29日附加文字'])
    rejected(()=>read(custom(range)))
  const padded=chart([date(-29)+',0,0,0%,0',...daily,date(29)+',0,0,0%,0'])
  assert.deepEqual(read(custom('"Feb 1, 2024-Mar 30, 2024"'),pages,padded),read())
  rejected(()=>read(custom('2024年2月2日-2024年3月29日'),pages,padded))
})
