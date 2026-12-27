import test from 'node:test'
import assert from 'node:assert/strict'
import {fromExport,summarizeExport} from '../public/review/gsc-export.mjs'
import {invalid} from '../public/review/input.mjs'

const url='https://desk.example/lamp'
const columns='Clicks,Impressions,CTR,Position'
const filters='Filter,Value\nSearch type,Web (text-based)\nDate,"Jan 1, 2026-Jan 3, 2026"'
const only=filters+'\nPage,'+url
const chart=['Date,'+columns,'2026-01-03,0,0,—,—','2026-01-01,3,6,50%,2','2026-01-02,1,2,50%,6'].join('\r\n')
const page=(name,n=8)=>[name,4,n,(400/n).toFixed(2)+'%',3].join(',')
const pages=(...rows)=>['Top pages,'+columns,...rows].join('\n')
const summary=(f=filters,p=pages(page(url)),d=chart)=>summarizeExport([p,d,'\ufeff'+f])
const refuse=fn=>assert.throws(fn,e=>[invalid,'数据不完整，原有搜索数据已保留。'].includes(e.message))

test('site preview uses the chart and reports only the top ten pages, independent of page totals',()=>{
  const rows=Array.from({length:15},(_,i)=>page(url+'-'+i,10+i))
  const result=summary(filters+'\nCountry,United Kingdom\nDevice,Desktop',pages(...rows))
  assert.deepEqual(result,{
    kind:'site',url:null,start:'2026-01-01',end:'2026-01-03',days:3,market:'United Kingdom',device:'Desktop',
    clicks:4,impressions:8,position:3,listedPages:15,
    pages:Array.from({length:10},(_,i)=>({url:url+'-'+(14-i),clicks:4,impressions:24-i,position:3}))
  })
  assert.equal(summary().kind,'site')
  assert.equal(summary().url,null)
})

test('short page reports can be previewed without unlocking a two-window comparison',()=>{
  assert.deepEqual(summary(only),{
    kind:'page',url,start:'2026-01-01',end:'2026-01-03',days:3,market:'all',device:'all',
    clicks:4,impressions:8,position:3,listedPages:1,pages:[{url,clicks:4,impressions:8,position:3}]
  })
  for(const f of [filters,only])refuse(()=>fromExport([f,pages(page(url)),chart],{url,changedAt:'2026-01-02'}))
  refuse(()=>summary(only,pages(page(url,10))))
  refuse(()=>summary(only,pages(page(url+'-other'))))
  refuse(()=>summary(only,pages(page(url),page(url+'-other'))))
})

test('site rows with parameters, local addresses, credentials and private paths never reach the preview',()=>{
  const unsafe=[url+'?token=hidden',url+'#section',url.replace('https','http'),
    'https://pass@bookshop.example/','https://127.0.0.1/admin','https://work.local/lamp',
    'https://desk.example/customers/100','https://desk.example/private/data',
    'https://desk.example/%74oken/hidden','https://desk.example/person%40example.invalid',
    'https://desk.example/%252Ftoken%253Dhidden']
  const out=summary(filters,pages(page(url),...unsafe.map(v=>page(v,40))))
  assert.equal(out.listedPages,unsafe.length+1)
  assert.deepEqual(out.pages,[{url,clicks:4,impressions:8,position:3}])
  assert.doesNotMatch(JSON.stringify(out),/token|hidden|bookshop|127\.0|work\.local|customers|private|invalid/)
  for(const v of unsafe)refuse(()=>summary(filters+'\nPage,'+v,pages(page(v))))
})

test('empty measured positions remain unknown in localized site and page summaries',()=>{
  const cn='点击次数,展示次数,点击率,平均排名'
  const head='筛选条件,值\n搜索类型,网页\n日期,过去 3 个月'
  const result=summary(head,'热门网页,'+cn+'\n'+url+',0,0,0%,0','日期,'+cn+'\n2026-01-01,0,0,—,—')
  assert.equal(result.days,1)
  assert.equal(result.position,null)
  assert.equal(result.pages[0].position,null)
  assert.equal(result.start,result.end)
  assert.equal(result.impressions,0)
})

test('refuses missing or duplicate dates, duplicate pages, mixed filters, unsafe counts and invalid page rows',()=>{
  for(const f of [filters+'\nQuery,example',filters+'\nCountry,USA\nCountry,GBR',filters+'\nPage,',
    filters.replace('Web (text-based)','News'),filters.replace('Jan 1','Jan 2'),filters.split('\n')[0]])
    refuse(()=>summary(f))
  for(const d of [chart.split('\r\n').slice(0,-1).join('\n'),chart+'\n2026-01-02,0,1,0%,1',
    chart.replace('2026-01-01','2026-02-31'),chart.replace('3,6,','3,9007199254740991,')])
    refuse(()=>summary(filters,undefined,d))
  for(const p of [pages(),pages(page(url),page(url)),pages(page('not a URL')),pages(page(url,3)),
    pages(page(url),page('https://unrelated.example/')),pages(page(url+'?hidden',3))])
    refuse(()=>summary(filters,p))
  refuse(()=>summarizeExport([chart,chart,filters]))
})

test('explicit relative day counts must match the full chart, not merely consecutive rows',()=>{
  const relative=days=>filters.replace('"Jan 1, 2026-Jan 3, 2026"',days)
  for(const s of ['Last 3 days','最近 3 天'])assert.equal(summary(relative(s)).days,3)
  for(const s of ['Last 4 days','过去 4 天'])refuse(()=>summary(relative(s)))
})

test('long readable product slugs are distinct from opaque identifiers',()=>{
  const slug=url+'/adjustable-reading-light-for-a-small-home-office'
  assert.equal(summary(filters+'\nPage,'+slug,pages(page(slug))).url,slug)
  for(const key of ['b'.repeat(44),'a2Bc-d9EF-'.repeat(6),'0'.repeat(40)+'-desk'])
    assert.deepEqual(summary(filters,pages(page(url+'/'+key))).pages,[])
})

test('CTR respects the printed precision of daily and page cells, including rounding ties',()=>{
  const oneDay='Filter,Value\nSearch type,Web\nDate,Last 1 day\nPage,'+url
  const run=(daily,total=daily)=>summary(oneDay,pages(url+','+total),'Date,'+columns+'\n2026-01-01,'+daily)
  for(const value of ['1,3,33%,4','1,3,33.3%,4','1,3,33.33%,4','1,3,33.33,4',
    '1,32,3.12%,4','1,32,3.13%,4','1,100000,0.00%,4','0,0,—,—','0,0,0%,0']){
    assert.equal(run(value).kind,'page')
  }
  for(const value of ['1,3,33.0%,4','1,3,33.34%,4','1,32,3.14%,4','1,3,0%,4',
    '1,3,—,4','0,0,0.01%,0','0,0,1%,—'])refuse(()=>run(value))
  refuse(()=>run('1,3,33.33%,4','1,3,33.32%,4'))
  refuse(()=>summary(filters,pages(url+',4,8,0%,3')))
})

test('single-page positions must agree within the combined impression-weighted rounding intervals',()=>{
  // Daily ranks 2.00 and 6 give a weighted estimate of 3.00 ± 0.12875.
  const daily=chart.replace('50%,2','50%,2.00')
  const apply=position=>summary(only,pages(url+',4,8,50%,'+position),daily)
  for(const p of ['3.13','3.1','2.87','3'])assert.equal(apply(p).position,3)
  for(const p of ['3.14','2.86','3.2','600'])refuse(()=>apply(p))
  // The same numerals at finer precision give much tighter bounds.
  refuse(()=>summary(only,pages(url+',4,8,50%,3.02'),daily.replace('50%,6','50%,6.00')))
  // Two independently rounded integers may legitimately differ by less than one.
  const rounded=chart.replace('50%,2','50%,3')
  assert.equal(summary(only,pages(url+',4,8,50%,3'),rounded).position,3.75)
})

test('summary and direct three-table imports share the private-path policy',()=>{
  const rows=Array.from({length:57},(_,i)=>new Date(Date.UTC(2026,0,4+i)).toISOString().slice(0,10)+',1,2,50%,3')
  const dates=['Date,'+columns,...rows].join('\n')
  const filters='Filter,Value\nSearch type,Web\nDate,Last 57 days'
  const single=value=>filters+'\nPage,'+value
  const table=value=>pages(value+',57,114,50%,3')
  const options=value=>({url:value,changedAt:'2026-02-01'})
  assert.equal(fromExport([single(url),dates,table(url)],options(url)).rows.length,2)
  for(const path of ['invoice/12345678','billing/20260201','profile/5551234567','支付/1234567',
    'wallet/abc','receipt/example','%E8%AE%A2%E5%8D%95/test','a'.repeat(32),'a_1-'.repeat(12),
    '123e4567-e89b-12d3-a456-426614174000','preview/item','api/item']){
    const address='https://desk.example/'+path
    assert.deepEqual(summarizeExport([filters,dates,table(address)]).pages,[])
    refuse(()=>summarizeExport([single(address),dates,table(address)]))
    refuse(()=>fromExport([single(address),dates,table(address)],options(address)))
  }
  const masked='https://desk.example/private/../lamp'
  refuse(()=>fromExport([single(masked),dates,table(url)],options(url)))
  refuse(()=>fromExport([single(url),dates,table(masked)],options(url)))
})
