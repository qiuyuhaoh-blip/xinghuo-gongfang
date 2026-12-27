import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyOrders,dailyTemplate,isDaily} from '../public/review/daily-orders.mjs'
import translations from '../public/review/daily-i18n.mjs'
import {mergeSources} from '../public/review/input.mjs'
import {runReview} from '../public/review/index.mjs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import {describeIssue} from '../public/review/issues.mjs'

const url='https://desk.example/guides/lighting',changedAt='2024-03-01'
const scope={url,changedAt}
const date=offset=>new Date(Date.parse(changedAt)+offset*86400000).toISOString().slice(0,10)
const keys='date,url,channel,device,market,attribution,sessions,orders,revenue,currency,convertingSessions'.split(',')
const days=Array.from({length:57},(_,index)=>index-28).filter(i=>i!==0)
function row(i){
  return {date:date(i),url,channel:'organic',device:'mobile',market:'US',attribution:'last_click',sessions:2,
    orders:i<0?3:1,revenue:i<0?'0.1001':'0.20',currency:'USD',convertingSessions:1}
}
function sheet(rows=days.map(row),columns=keys,sep=','){
  return [columns.join(sep),...rows.map(r=>columns.map(k=>r[k]??'').join(sep))].join('\r\n')
}
const parse=(rows,columns)=>dailyOrders(sheet(rows,columns),scope)
const patch=change=>days.map(i=>i===-1?{...row(i),...change}:row(i))

test('daily aggregates accept any order, exactly two 28-day windows and a leap day',()=>{
  assert.equal(dailyTemplate,keys.join(',')+'\n')
  assert.equal(isDaily(dailyTemplate),true)
  const result=parse([...days.map(row).reverse(),{...row(0),orders:900,revenue:900},row(30)])
  assert.equal(result.kind,'orders')
  assert.deepEqual(result,parse())
  const {date:ignored,...base}=row(-1)
  assert.deepEqual(result.rows,[
    {...base,start:'2024-02-02',end:'2024-02-29',sessions:56,orders:84,revenue:2.8028,convertingSessions:28},
    {...base,start:'2024-03-02',end:'2024-03-29',sessions:56,orders:28,revenue:5.6,convertingSessions:28}
  ])
  const reviewed=runReview(mergeSources(scope,[result])).sections.orders
  assert.equal(reviewed.state,'compared')
  assert.equal(reviewed.groups[0].before.ordersPer100,150)
  assert.equal(reviewed.groups[0].delta.revenue,2.7972)
})

test('recognizes localized headers, UTF-8 BOM and TSV without misrouting other reports',()=>{
  const headers=['日期','落地页网址','渠道','设备','市场','归因方式','会话数','订单数','净销售额','币种','购买会话数']
  for(const names of [headers,['Day','Landing page URL','Channel','Device','Market','Attribution model','Sessions','Orders','Net sales','Currency code','Sessions with purchases']]){
    const text='\uFEFF'+sheet(undefined,keys,'\t').replace(keys.join('\t'),names.join('\t'))
    assert.equal(isDaily(text),true)
    assert.deepEqual(dailyOrders(text,scope),parse())
  }
  for(const text of [null,'','date,engine,region,question,answer','Date,Clicks,Impressions,CTR,Position',
    'start,end,url,channel,device,market,attribution,sessions,orders,revenue,currency'])assert.equal(isDaily(text),false)
})

test('unknown daily measures cannot turn into observed partial totals, zeros are evidence',()=>{
  const partial=parse(patch({sessions:'',revenue:'未测',convertingSessions:'N/A'}))
  for(const k of ['sessions','revenue','convertingSessions']){
    assert.equal(partial.rows[0][k],null)
    assert.equal(partial.rows[1][k],parse().rows[1][k])
  }
  const required=keys.filter(k=>!['sessions','revenue','convertingSessions'].includes(k))
  assert.equal(parse(undefined,required).rows[0].sessions,null)
  const zero=parse(days.map(i=>({...row(i),orders:0,revenue:0,sessions:0,convertingSessions:0})))
  assert.equal(zero.rows[0].orders,0)
  assert.equal(zero.rows[0].revenue,0)
  assert.equal(runReview(mergeSources(scope,[zero])).sections.orders.groups[0].before.ordersPer100,null)
  assert.equal(parse(patch({revenue:'-2.7026'})).rows[0].revenue,0.0001)
  assert.throws(()=>parse(patch({orders:''})),/订单/)
})

test('missing or duplicate dates, impossible values, and inconsistent slices identify the issue safely',()=>{
  assert.throws(()=>parse(days.map(row).filter(r=>r.date!==date(-1))),err=>err.issue?.source==='orders'&&/2024-02-29/.test(err.message))
  assert.throws(()=>parse([...days.map(row),row(4)]),/2024-03-05/)
  assert.throws(()=>parse([...days.map(row),row(0),row(0)]),/2024-03-01/)
  for(const field of ['channel','device','market','attribution','currency','url']){
    const value=field==='currency'?'EUR':field==='url'?url+'/other':'privateValue'
    assert.throws(()=>parse(patch({[field]:value})),err=>err.issue?.record===28&&!err.message.includes(value))
    assert.throws(()=>parse(undefined,keys.filter(k=>k!==field)))
  }
  for(const bad of [{date:'2024-02-30'},{market:''},{url:url+'?token=test'},{orders:'1.1'},
    {revenue:'1e5'},{revenue:'0.12345'},{revenue:'450000000001'},{currency:'Y'},{sessions:-1},
    {sessions:'9007199254740991'},{convertingSessions:3},{orders:0,convertingSessions:1}]){
    assert.throws(()=>parse(patch(bad)))
  }
})

test('unexpected fields, duplicated aliases, sensitive cells and malformed quoting stay out of errors',()=>{
  const raw=sheet()
  for(const input of [sheet(patch({contact:'privateValue'}),[...keys,'contact']),
    sheet(undefined,[...keys,'订单数']),sheet(patch({channel:'test@example.invalid'})),
    sheet(patch({market:'=privateValue'})),sheet(patch({device:'Bearer privateValue'})),
    raw.replace('organic','"privateValue'),raw.replace('organic','organic,privateValue')]){
    assert.throws(()=>dailyOrders(input,scope),err=>!JSON.stringify(err).includes('privateValue')&&!err.message.includes('privateValue'))
  }
})

test('daily diagnostics retain all localized placeholders and report missing dates in every locale',()=>{
  const slots=key=>(key.match(/\{\d+\}/gu)||[]).sort()
  for(const [key,values] of Object.entries(translations)){
    assert.equal(values.length,8)
    for(const text of values){assert.ok(text.trim());assert.deepEqual(slots(text),slots(key))}
  }
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      for(const data of [days.map(row).slice(1),patch({channel:'privateValue'}),patch({sessions:'invalid'})]){
        assert.throws(()=>parse(data),err=>{
          const text=describeIssue(err,t)
          if(data.length===55)assert.match(text,/2024-02-02/)
          if(!['zh-CN','zh-TW','ja'].includes(lang))assert.doesNotMatch(text,/\p{Script=Han}/u)
          return !/privateValue|\{\d+\}/u.test(text)
        })
      }
    }
  }finally{setLocale('zh-CN')}
})

test('the bilingual spreadsheet walkthrough reproduces the preview without a store connection',async()=>{
  const {readFileSync}=await import('node:fs')
  const {readFiles}=await import('../public/review/files.mjs')
  for(const name of ['每日订单','en/daily-orders']){
    const doc=readFileSync(new URL('../docs/'+name+'.md',import.meta.url),'utf8')
    const block=lang=>doc.split('```'+lang+'\n')[1].split('\n```')[0]
    const original=JSON.parse(block('json'))
    const [header,first]=block('csv').split('\n')
    assert.equal(header+'\n',dailyTemplate)
    const start=Date.parse(first.slice(0,10))
    const rows=Array.from({length:57},(_,i)=>{
      const values=first.split(',')
      values[0]=new Date(start+i*86400000).toISOString().slice(0,10)
      if(values[0]>original.changedAt)values.splice(6,3,'200','4','120.00')
      return values.join(',')
    })
    const file=new Blob([[header,...rows].join('\n')])
    const imported=await readFiles([file],original)
    const {before,after,delta}=runReview(imported).sections.orders.groups[0]
    assert.deepEqual([before.orders,after.orders,delta.orders],[84,112,28])
    assert.deepEqual([before.revenue,after.revenue,delta.revenue],[4200,3360,-840])
    assert.deepEqual([before.revenuePerSession,after.revenuePerSession],[1.5,0.6])
    assert.deepEqual([before.ordersPer100,after.ordersPer100],[3,2])
    await assert.rejects(readFiles([file,file],original))
  }
})
