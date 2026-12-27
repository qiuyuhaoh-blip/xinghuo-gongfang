import test from 'node:test'
import assert from 'node:assert/strict'
import {compareSources,mountSources,sourcePanel} from '../public/desk/source-panel.mjs'
import translations from '../public/desk/source-i18n.mjs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import {sourceTemplates,parseSource,sourceWarnings} from '../public/review/gsc-sources.mjs'
import {supplement} from '../public/desk/source-read.mjs'
import {importTable} from '../public/imports/index.mjs'

const current=sourceTemplates.gsc
const prior=current.replaceAll('2026-01-01','2025-12-30').replaceAll('2026-01-02','2025-12-31').replace('5,240','2,260')
const identity={scopeId:'a'.repeat(64),timeZone:'America/Los_Angeles'}
const scoped=csv=>{
  const {source,rows,start,end}=parseSource(csv)
  return parseSource(JSON.stringify({source,start,end,rows,...identity,calendar:[start,end]}))
}
const latest=scoped(current),previous=scoped(prior)

// Minimal event surface, so node --test needs no DOM dependency.
function panel(options={},fields={}){
  const downloads=[],notices=[]
  const status={textContent:''}
  const body={innerHTML:sourcePanel(),querySelector:key=>key==='[role=status]'?status:fields[key]||{focus(){}}}
  const root={isConnected:true,querySelector:()=>body,setAttribute(){},removeAttribute(){}}
  const host={querySelector:selector=>selector==='[data-v8-sources]'?root:null}
  const mounted=mountSources(host,{...options,download:(...args)=>downloads.push(args),notify:text=>notices.push(text)})
  const click=key=>root.onclick({target:{closest:()=>({dataset:{sourceAction:key}})}})
  const change=(key,field)=>root.onchange({target:{...field,hasAttribute:name=>key===name}})
  const select=value=>change('data-source-kind',{value})
  const verify=checked=>change('data-source-confirm',{checked})
  const upload=(slot,data)=>change(null,{dataset:{sourceFile:slot},files:[
    typeof data==='string'?new Blob([data]):data]})
  return {body,root,status,downloads,notices,click,select,verify,upload,destroy:mounted.destroy}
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
  assert.equal(compareSources(zero,one,true).state,'incomplete')
  assert.equal(compareSources({...zero,...identity},{...one,...identity},true).changes.ctr,null)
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
  await p.upload('current',JSON.stringify(latest))
  await p.upload('prior',JSON.stringify(previous))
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

test('different identities, filters and clocks cannot be overridden with a confirmation',()=>{
  const make=(csv,params={})=>parseSource(JSON.stringify({...parseSource(csv),...identity,...params}))
  const recent=make(sourceTemplates.ga4)
  const earlier=make(sourceTemplates.ga4.replaceAll('2026-01-01','2025-12-30').replaceAll('2026-01-02','2025-12-31'))
  assert.equal(compareSources(recent,earlier,true).state,'compared')
  for(const patch of [{timeZone:'UTC'},{scopeId:'b'.repeat(64)},{url:'https://desk.example/light'},
    {channel:'Organic Search'}])assert.equal(compareSources(recent,{...earlier,...patch},true).state,'scope')
  assert.equal(compareSources(recent,{...earlier,warnings:['truncated']},true).state,'risk')
  assert.equal(compareSources(recent,{...earlier,timeZone:undefined},true).state,'incomplete')
  assert.equal(compareSources(parseSource(current),parseSource(prior),true).state,'incomplete')
  const full=supplement(parseSource(current),k=>({site:'alias',filter:'all',zone:'America/Los_Angeles',
    calendar:'Date,Clicks\n2026-01-01,3\n2026-01-02,0'})[k])
  const before=options=>supplement(parseSource(prior),k=>({site:'alias',filter:'all',zone:'America/Los_Angeles',
    calendar:'2025-12-30\n2025-12-31',...options})[k])
  assert.equal(compareSources(full,before(),true).state,'compared')
  assert.equal(compareSources(full,before({site:'another'}),true).state,'scope')
  assert.equal(compareSources(full,before({filter:'mobile'}),true).state,'scope')
  assert.equal(compareSources(full,before({calendar:'2025-12-30'}),true).state,'risk')
  assert.throws(()=>before({calendar:'2025-12-30\n2025-12-30'}))
  assert.throws(()=>before({zone:'Asia/Shanghai'}))
  assert.throws(()=>before({site:'https://desk.example/'}))
  assert.throws(()=>before({filter:'123456789'}))
  assert.equal(supplement(latest,()=>assert.fail()),latest)
})
test('manual daily evidence is entered for each period and aliases never enter a download',async()=>{
  const fields={}
  function set(slot,k,value){fields['[data-source-scope="'+slot+'"] [data-scope="'+k+'"]']={value}}
  const p=panel({},fields)
  await p.select('gsc')
  await p.upload('current',current)
  await p.upload('prior',prior)
  assert.doesNotMatch(p.body.innerHTML,/data-source-confirm/)
  await p.verify(true)
  assert.doesNotMatch(p.body.innerHTML,/Δ/)
  for(const [slot,dates] of [['current',latest.calendar],['prior',previous.calendar]]){
    set(slot,'calendar',dates.join('\n'))
    set(slot,'zone','America/Los_Angeles')
    set(slot,'filter','all-filter')
    set(slot,'site','local-alias')
  }
  p.click('scope')
  assert.match(p.body.innerHTML,/data-source-confirm/)
  await p.verify(true)
  assert.match(p.body.innerHTML,/Δ \+3/)
  p.click('json')
  const payload=p.downloads.at(-1)[1]
  assert.doesNotMatch(payload,/local-alias|all-filter/)
  assert.deepEqual(parseSource(payload).calendar,latest.calendar)
  p.click('resetScope')
  assert.doesNotMatch(p.body.innerHTML,/data-source-confirm|Δ/)
  p.click('clear')
})
test('reading requires a fresh consent and a matching response, with cancellation and no credential fields',async()=>{
  const requests=[],settings=[],fields={}
  const set=(k,o)=>fields['[data-read="'+k+'"]']=o
  for(const [k,value] of Object.entries({start:'2026-01-01',end:'2026-01-02',url:'https://desk.example/lighting',
    channel:'Organic Search'}))set(k,{value})
  const consent=set('consent',{checked:false})
  const ga={...parseSource(sourceTemplates.ga4),...identity,url:'https://desk.example/lighting',channel:'Organic Search'}
  let reply=async()=>({report:ga})
  const p=panel({readSource:(request,signal)=>{requests.push({request,signal});return reply()},
    configureSource:source=>settings.push(source)},fields)
  await p.select('ga4')
  assert.match(p.body.innerHTML,/data-read-form/)
  assert.doesNotMatch(p.body.innerHTML,/type="password"|data-read="token"/)
  p.click('settings')
  assert.deepEqual(settings,['ga4'])
  await p.click('readCurrent')
  assert.equal(requests.length,0)
  consent.checked=true
  await p.click('readCurrent')
  assert.equal(consent.checked,false)
  assert.deepEqual(requests[0].request,{source:'ga4',start:ga.start,end:ga.end,confirm:true,url:ga.url,channel:ga.channel})
  assert.match(p.body.innerHTML,/129\.50/)
  p.click('json')
  assert.deepEqual(JSON.parse(p.downloads.at(-1)[1]),ga)
  await p.click('readCurrent')
  assert.equal(requests.length,1)
  reply=async()=>({report:{...ga,channel:'Direct'}})
  consent.checked=true
  await p.click('readCurrent')
  assert.match(p.status.textContent,/读取失败/)
  assert.match(p.body.innerHTML,/129\.50/)
  const deferred=Promise.withResolvers()
  reply=()=>deferred.promise
  consent.checked=true
  const pending=p.click('readCurrent')
  p.click('clear')
  assert.equal(requests.at(-1).signal.aborted,true)
  deferred.resolve({report:ga})
  await pending
  assert.doesNotMatch(p.body.innerHTML,/129\.50/)
  assert.doesNotMatch(sourcePanel(),/data-read-form|data-source-action="settings"/)
  const closing=Promise.withResolvers()
  reply=()=>closing.promise
  consent.checked=true
  const stale=p.click('readCurrent')
  p.destroy()
  assert.equal(requests.at(-1).signal.aborted,true)
  closing.resolve({report:ga})
  await stale
  assert.doesNotMatch(sourcePanel(),/129\.50/)
})
test('all localized import and read forms have translated prompts and no accidental network request',async()=>{
  const p=panel({readSource:()=>assert.fail(),configureSource:()=>assert.fail()})
  try{
    for(const language of Object.keys(languages)){
      setLocale(language)
      await p.select('gsc')
      await p.upload('current',current)
      await p.upload('prior',prior)
      for(const kind of ['gsc','ga4','bing','shopify']){
        await p.select(kind)
        assert.match(p.body.innerHTML,/data-read-form/)
        if(!/^(zh|ja)/.test(language))assert.doesNotMatch(p.body.innerHTML,/\p{Script=Han}/u)
      }
      p.click('clear')
    }
  }finally{setLocale('zh-CN')}
})
