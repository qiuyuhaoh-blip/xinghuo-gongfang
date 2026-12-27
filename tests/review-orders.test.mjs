import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reviewOrders,orderExample} from '../public/review/orders.mjs'
import translations from '../public/review/orders-i18n.mjs'

const url='https://desk.example/guides/lighting'
const settings={url,changedAt:'2026-02-01'}
const before={start:'2026-01-04',end:'2026-01-31',url,market:'UK',channel:'search',device:'mobile',
  attribution:'last_click',currency:'GBP',sessions:'400',orders:'12',revenue:'118.53',convertingSessions:'10'}
const after={...before,start:'2026-02-02',end:'2026-03-01',sessions:800,orders:18,revenue:'140.68',convertingSessions:14}
const run=(rows=[before,after],config=settings,t)=>reviewOrders(rows,config,t)
const pair=(a={},b={})=>run([{...before,...a},{...after,...b}])
const sample=()=>{
  const [headers,...rows]=orderExample.trim().split('\n').map(row=>row.split(','))
  return rows.map(row=>Object.fromEntries(headers.map((key,i)=>[key,row[i]])))
}

test('attributed orders, purchasing sessions and revenue have distinct denominators and actionable deltas',()=>{
  const report=run([after,before])
  assert.equal(report.state,'compared')
  const [group]=report.groups
  assert.equal(group.days,28)
  assert.equal(group.before.orders,12)
  assert.equal(group.after.orders,18)
  assert.equal(group.delta.orders,6)
  assert.equal(group.delta.revenue,22.15)
  assert.equal(group.before.ordersPer100,3)
  assert.equal(group.delta.ordersPer100,-0.75)
  assert.equal(group.after.revenuePerSession,0.17585)
  assert.equal(group.before.conversionRate,0.025)
  assert.equal(group.delta.conversionRate,-0.0075)
  assert.match(report.next,/流量|构成/)
  assert.match(report.explanation,/2026-01-04/)
  assert.match(report.explanation,/2026-03-01/)
  assert.ok(report.metrics.every(row=>['label','before','after','delta'].every(k=>typeof row[k]==='string')))
  assert.ok(report.metrics.some(row=>row.delta.includes('22.15')&&row.delta.includes('GBP')))
  assert.deepEqual(run([before,after]),report)
  assert.ok(report.warnings.some(w=>w.includes('因果')))
  assert.equal(run(sample()).state,'compared')
})

test('multiple orders can share a session, missing values never become zero and zero denominators stay unknown',()=>{
  const report=pair({sessions:2,orders:4,convertingSessions:2},{sessions:8,orders:12,convertingSessions:5})
  assert.equal(report.groups[0].after.ordersPer100,150)
  assert.equal(report.groups[0].before.orders,4)
  assert.ok(report.warnings.some(w=>w.includes('样本')))
  const partial=pair({sessions:'',convertingSessions:'',revenue:''},{orders:0,revenue:'0',convertingSessions:0})
  assert.equal(partial.groups[0].before.revenue,null)
  assert.equal(partial.groups[0].after.revenue,0)
  assert.equal(partial.groups[0].delta.revenuePerSession,null)
  assert.equal(partial.groups[0].delta.orders,-12)
  const zero=pair({sessions:0,orders:0,revenue:0,convertingSessions:0})
  assert.equal(zero.groups[0].before.ordersPer100,null)
  assert.equal(zero.groups[0].delta.ordersPer100,null)
  assert.ok(!/NaN|Infinity/.test(JSON.stringify(zero)))
  assert.notEqual(pair({orders:''}).state,'compared')
  assert.equal(pair({convertingSessions:''}).groups[0].before.conversionRate,null)
  assert.equal(pair({revenue:'-12.50'},{revenue:'-0.70'}).groups[0].delta.revenue,11.8)
})

test('neither cross-site metrics nor different filters, attribution models or currencies may be compared',()=>{
  for(const [k,value] of Object.entries({url:url+'/other',market:'US',channel:'email',device:'desktop',attribution:'first_click',currency:'USD'})){
    const report=pair({},{[k]:value})
    assert.notEqual(report.state,'compared',k)
    assert.equal(report.metrics.length,0,k)
    assert.ok(report.groups.every(g=>!g.delta))
  }
  assert.equal(run([{...before,url:url+'/else'},{...after,url:url+'/else'}]).state,'waiting')
  assert.equal(run([]).state,'waiting')
  assert.equal(run([before]).state,'waiting')
  assert.equal(run([before,after],{url}).state,'waiting')
  assert.equal(run([before,after],{changedAt:settings.changedAt}).state,'waiting')
  assert.notEqual(pair({market:''}).state,'compared')
  assert.notEqual(pair({attribution:'unknown'}).state,'compared')
})

test('date checks exclude the change day and never pick or sum ambiguous periods',()=>{
  for(const input of [
    [before,{...after,start:settings.changedAt,end:'2026-02-28'}],
    [{...before,start:'2026-01-05',end:settings.changedAt},after],
    [before,{...after,end:'2026-02-28'}],
    [before,after,after],
    [before,after,{...before,start:'2025-11-01',end:'2025-11-28'}],
    [{...before,start:'2026-01-30',end:'2026-02-03'},after]
  ]){
    const r=run(input)
    assert.notEqual(r.state,'compared')
    assert.deepEqual(r.metrics,[])
  }
  const leap=run([{...before,start:'2024-02-28',end:'2024-02-29'},
    {...after,start:'2024-03-02',end:'2024-03-03'}],{url,changedAt:'2024-03-01'})
  assert.equal(leap.groups[0].days,2)
})

test('independent series keep dates and scope, even if another cohort needs correction',()=>{
  const desktop=[before,after].map(x=>({...x,device:'desktop'}))
  const week=[{...before,start:'2026-01-25'},{...after,end:'2026-02-08'}]
  const input=[...desktop,before,after,...week]
  const saved=structuredClone(input)
  const r=run(input)
  assert.equal(r.state,'compared')
  assert.equal(r.groups.length,3)
  assert.equal(r.groups.filter(g=>g.scope.device==='mobile').length,2)
  assert.ok(r.metrics.some(item=>item.label.includes('desktop')))
  assert.deepEqual(input,saved)
  const bad=run([...input,desktop[1]])
  assert.equal(bad.state,'review')
  assert.equal(bad.groups.filter(g=>g.state==='compared').length,2)
  assert.ok(bad.groups.some(g=>g.reason==='ambiguous'))
  assert.ok(!bad.metrics.some(item=>item.label.includes('desktop')))
})

test('malformed data raises bounded static diagnostics, without echoing private cells',()=>{
  for(const patch of [{start:'2026-02-30'},{end:'2026-01-01'},{url:'https://desk.example/?contact=privateValue'},
    {channel:'test@example.invalid'},{market:'=privateValue'},{attribution:' ' + String.fromCharCode(1) + 'privateValue'},
    {orders:'1.5'},{sessions:'-4'},{orders:'3e4'},{convertingSessions:'401'},{convertingSessions:'13'},
    {currency:'privateValue'},{revenue:'1,200.50'},{revenue:Infinity},{revenue:NaN},{customer:'privateValue'}]){
    assert.throws(()=>pair(patch),error=>!error.message.includes('privateValue'))
  }
  assert.throws(()=>run([before,after],{url,changedAt:'invalid'}))
})

test('all nine variants have complete templates, translated decisions and stable metric keys',()=>{
  const slots=key=>(key.match(/\{\d+\}/gu)||[]).sort()
  for(const [key,terms] of Object.entries(translations)){
    assert.equal(terms.length,8,key)
    for(const term of terms){assert.ok(term.trim(),key);assert.deepEqual(slots(term),slots(key),key)}
  }
  for(let i=0;i<8;i++){
    const t=(k,...args)=>{
      assert.ok(translations[k]?.[i],k)
      return translations[k][i].replace(/\{(\d+)\}/gu,(_,j)=>args[j])
    }
    for(const rows of [[before,after],[],[before],[before,after,after],sample(),[before,{...after,revenue:''}],
      [before,{...after,revenue:90}],[{...before,orders:0,convertingSessions:0},after]]){
      const report=run(rows,settings,t)
      assert.doesNotMatch(JSON.stringify(report),/undefined|\{\d+\}/u)
      if([1,3,4,5,6,7].includes(i))assert.doesNotMatch(JSON.stringify(report),/\p{Script=Han}/u)
    }
  }
})

test('more orders but less revenue takes priority over traffic advice and reports attributed revenue per order',()=>{
  const report=pair({sessions:2800,orders:84,revenue:4200},{sessions:5600,orders:112,revenue:3360})
  const [group]=report.groups
  assert.equal(group.before.revenuePerOrder,50)
  assert.equal(group.after.revenuePerOrder,30)
  assert.equal(group.delta.revenuePerOrder,-20)
  assert.deepEqual(group.metrics.find(m=>m.label.includes('每笔归因收入')),
    {label:'平均每笔归因收入',before:'50.00 GBP',after:'30.00 GBP',delta:'-20.00 GBP'})
  for(const word of ['订单增加','总收入下降','实收','退款','折扣','商品组合'])assert.ok(report.next.includes(word),word)
  assert.equal(report.next,group.next)
  assert.match(pair({sessions:'',revenue:200},{sessions:'',revenue:120}).next,/总收入下降/)
  const sparse=pair({orders:3,convertingSessions:2,revenue:1000},{orders:20,revenue:250})
  assert.match(sparse.next,/样本较小/)
  assert.equal(sparse.groups[0].next,sparse.next)
  assert.ok(sparse.warnings.some(s=>s.includes('总收入下降')))
  const mixed=run([before,after,{...before,device:'desktop'},{...after,device:'desktop',revenue:10}])
  assert.ok(mixed.warnings.some(s=>s.includes('desktop')&&s.includes('总收入下降')))
  assert.doesNotMatch(pair({revenue:''},{revenue:120}).next,/总收入下降/)
})

test('a comparable revenue-per-order metric needs both revenues and positive order counts, independently of sessions',()=>{
  for(const [a,b] of [[{orders:0,convertingSessions:0},{}],[{},{orders:0,convertingSessions:0}],[{revenue:''},{}],[{},{revenue:''}]]){
    const group=pair(a,b).groups[0]
    for(const where of ['before','after','delta'])assert.equal(group[where].revenuePerOrder,null)
    const metric=group.metrics.find(m=>m.label.includes('每笔归因收入'))
    assert.deepEqual([metric.before,metric.after,metric.delta],['未测','未测','未测'])
  }
  const result=pair({currency:'KWD',revenue:0,sessions:''},{currency:'KWD',revenue:'-18.0027',sessions:''})
  const [group]=result.groups
  assert.equal(group.before.revenuePerOrder,0)
  assert.equal(group.after.revenuePerOrder,-1.00015)
  assert.equal(group.delta.revenuePerOrder,-1.00015)
  const metric=group.metrics.find(m=>m.label.includes('每笔归因收入'))
  assert.deepEqual([metric.before,metric.after,metric.delta],['0.000 KWD','-1.0002 KWD','-1.0002 KWD'])
})
