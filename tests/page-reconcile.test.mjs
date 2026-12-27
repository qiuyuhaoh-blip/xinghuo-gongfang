import test from 'node:test'
import assert from 'node:assert/strict'
import {reconcilePage,pageExample} from '../public/desk/reconcile.mjs'
test('separate query clicks, organic visits, purchase events and attributed orders on the exact page',()=>{
  const demo=pageExample(),r=reconcilePage(demo)
  assert.deepEqual([r.clicks,r.sessions,r.purchases,r.orders],[9,12,4,3])
  assert.equal(r.sample,true)
  assert.ok(!('conversion' in r))
  for(const change of [
    {gsc:demo.gsc.replace('/desk','/other')},{timeZone:'UTC'},
    {ga4:demo.ga4.replace('Organic Search','Paid Search')},
    {ga4:demo.ga4.replace('USD','EUR')},{ga4:demo.ga4.replace('"sample":true','"sample":false')},
    {orders:demo.orders.replaceAll('/desk','/other')},{orders:demo.orders.replaceAll('Organic Search','Referral')},
    {orders:demo.orders.replaceAll(',all,all,',',mobile,all,')},
    {orders:demo.orders.split('\n').slice(0,2).join('\n')},{orders:demo.orders+'\n'+demo.orders.split('\n')[1]}
  ])assert.throws(()=>reconcilePage({...demo,...change}))
  const g=JSON.parse(demo.gsc)
  delete g.calendar
  assert.throws(()=>reconcilePage({...demo,gsc:JSON.stringify(g)}))
})
test('source-specific normalization never discards a data quality warning or merges damaged labels',()=>{
  const demo=pageExample()
  for(const key of ['ga4','gsc'])for(const code of ['filtered','sampled','truncated','export_limit','query_limit']){
    const report={...JSON.parse(demo[key]),warnings:[code]}
    assert.throws(()=>reconcilePage({...demo,[key]:JSON.stringify(report)}))
  }
  assert.throws(()=>reconcilePage({...demo,orders:demo.orders.replaceAll('last click','\uFFFD')}))
})
