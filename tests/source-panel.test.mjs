import test from 'node:test'
import assert from 'node:assert/strict'
import {compareSources,mountSources,sourcePanel} from '../public/desk/source-panel.mjs'
import translations from '../public/desk/source-i18n.mjs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import {sourceTemplates,parseSource,sourceWarnings} from '../public/review/gsc-sources.mjs'
import {importTable} from '../public/imports/index.mjs'

const current=sourceTemplates.gsc
const prior=current.replaceAll('2026-01-01','2025-12-30').replaceAll('2026-01-02','2025-12-31').replace('5,240','2,260')
const latest=parseSource(current),previous=parseSource(prior)

// Minimal event surface, so node --test needs no DOM dependency.
function panel(){
  const downloads=[],notices=[]
  const status={textContent:''}
  const body={innerHTML:sourcePanel(),querySelector:key=>key==='[role=status]'?status:{focus(){}}}
  const root={isConnected:true,querySelector:()=>body,setAttribute(){},removeAttribute(){}}
  const host={querySelector:selector=>selector==='[data-v8-sources]'?root:null}
  mountSources(host,{download:(...args)=>downloads.push(args),notify:text=>notices.push(text)})
  const click=key=>root.onclick({target:{closest:()=>({dataset:{sourceAction:key}})}})
  const change=(key,field)=>root.onchange({target:{...field,hasAttribute:name=>key===name}})
  const select=value=>change('data-source-kind',{value})
  const verify=checked=>change('data-source-confirm',{checked})
  const upload=(slot,data)=>change(null,{dataset:{sourceFile:slot},files:[
    typeof data==='string'?new Blob([data]):data]})
  return {body,root,status,downloads,notices,click,select,verify,upload}
}
test('coverage, scope, prior dates and explicit confirmation gate trend calculations',()=>{
  assert.equal(compareSources(latest,null).state,'missing')
  assert.equal(compareSources(latest,previous).state,'confirm')
  assert.equal(compareSources(latest,previous,true).changes.clicks,3)
  assert.equal(compareSources(latest,{...previous,url:'https://desk.example/lighting'},true).state,'scope')
  assert.equal(compareSources(latest,{...previous,sample:true},true).state,'scope')
  assert.equal(compareSources(latest,latest,true).state,'period')
  assert.equal(compareSources(latest,{...previous,start:previous.end},true).state,'period')
  for(const warning of ['query_limit','filtered','empty','export_limit','sampled','missing_dates'])
    assert.equal(compareSources(latest,{...previous,warnings:[warning]},true).state,'risk')
  const a=parseSource(sourceTemplates.ga4)
  assert.equal(compareSources(a,{...a,totals:{...a.totals,currency:'EUR'}},true).state,'scope')
  const zero=parseSource('date,clicks,impressions\n2026-01-02,0,0')
  const one=parseSource('date,clicks,impressions\n2026-01-01,1,2')
  assert.equal(compareSources(zero,one,true).changes.ctr,null)
})
test('nine languages have complete control and warning labels, source templates have no data',async()=>{
  const p=panel()
  try{
    for(const [key,row] of Object.entries(translations)){
      assert.equal(row.length,8,key)
      assert.ok(row.every(value=>value.trim().length>0))
    }
    for(const language of Object.keys(languages)){
      setLocale(language)
      for(const [kind,template] of Object.entries(sourceTemplates)){
        await p.select(kind)
        p.click('template')
        assert.equal(p.downloads.at(-1)[1],template.split('\n')[0]+'\n')
        p.click('demo')
        const html=sourcePanel()
        assert.match(html,/data-v8-sources/)
        assert.doesNotMatch(html,/<summary>[^<]*<button/)
        assert.match(html,/Δ/)
        assert.ok(html.includes(t('模拟数据')))
        assert.doesNotMatch(html,/data-source-file=/)
        if(!/^(zh|ja)/.test(language))assert.doesNotMatch(html,/\p{Script=Han}/u)
        p.click('live')
      }
    }
    setLocale('en')
    for(const label of sourceWarnings({warnings:['empty','missing_dates','query_scope','export_limit',
      'query_limit','filtered','analytics_scope','sampled','order_scope','site_scope']}))
      assert.doesNotMatch(t(label),/\p{Script=Han}/u)
  }finally{setLocale('zh-CN');p.click('live');p.click('clear')}
})
test('real imports survive redraws, sample isolation and invalid replacements, then clear across all sources',async()=>{
  let p=panel()
  await p.select('gsc')
  await p.upload('current',current)
  await p.upload('prior',prior)
  assert.match(sourcePanel(),/data-source-confirm/)
  assert.doesNotMatch(sourcePanel(),/Δ/)
  await p.verify(true)
  assert.match(sourcePanel(),/Δ \+3/)
  p.click('queries')
  assert.equal(importTable(p.downloads[0][1],{workflow:'queries'}).summary.clicks,7)
  p.click('demo')
  p.click('queries')
  assert.equal(importTable(p.downloads[1][1],{workflow:'queries'}).patch.sample,true)
  p.click('live')
  assert.match(sourcePanel(),/Δ \+3/)
  await p.upload('current',JSON.stringify({...latest,sample:true}))
  assert.match(p.status.textContent,/示例/)
  await p.upload('current','bad,private\n1,2')
  assert.match(p.status.textContent,/无法导入/)
  assert.match(sourcePanel(),/Δ \+3/)
  await p.select('ga4')
  assert.doesNotMatch(sourcePanel(),/Δ/)
  await p.upload('current',sourceTemplates.ga4)
  p=panel()
  assert.match(sourcePanel(),/129\.50/)
  await p.select('gsc')
  assert.match(sourcePanel(),/Δ \+3/)
  p.click('remove')
  assert.doesNotMatch(sourcePanel(),/Δ/)
  assert.match(sourcePanel(),/data-source-action="queries"/)
  p.click('clear')
  await p.select('ga4')
  assert.doesNotMatch(sourcePanel(),/129\.50/)
  assert.equal(p.notices.length,1)
})
test('late reads cannot replace a newer selection or repopulate a cleared panel',async()=>{
  const p=panel()
  await p.select('gsc')
  await p.upload('current',current)
  for(const action of ['clear','switch','redraw']){
    const deferred=Promise.withResolvers()
    const pending=p.upload('current',{size:400,arrayBuffer:()=>deferred.promise})
    if(action==='clear')p.click('clear')
    if(action==='switch')await p.select('shopify')
    if(action==='redraw')panel()
    deferred.resolve(new TextEncoder().encode(prior).buffer)
    await pending
    assert.doesNotMatch(sourcePanel(),/2025-12-30/)
  }
})
