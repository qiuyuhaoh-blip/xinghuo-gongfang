import test from 'node:test'
import assert from 'node:assert/strict'
import {detectTable,importTable,samples,templates} from '../public/imports/index.mjs'
import translations from '../public/imports/i18n.mjs'
import {messages} from '../public/imports/table.mjs'
import {runWorkflow} from '../public/workflow.mjs'

const url='https://desk.example/guides/reading'
const dates={start:'2026-01-29',end:'2026-02-25',device:'mobile'}
const shop={url,...dates,channel:'organic'}
const query={url,...dates,market:'UK',pageFiltered:true}
const gsc='Top queries,Clicks,Impressions,CTR,Position\n"desk, lamp",2,121,1.65%,5.1'
const journey='landing_page_path,sessions,sessions_with_cart_additions\n/guides/reading,56,2'
const product='name,source,options,optionsComplete,width,unit\nBirch,catalog-A,clamp|hook,true,18,cm'
const fail=(csv,opts)=>assert.throws(()=>importTable(csv,opts))

test('three independent CSV examples stay marked as samples in the workflow',()=>{
  for(const kind of Object.keys(templates)){
    const meta=detectTable(samples[kind])
    assert.equal(meta.kind,kind)
    assert.equal(meta.sample,true)
    assert.equal(meta.rows,2)
    assert.ok(templates[kind].endsWith('\n'))
    assert.ok(!templates[kind].includes('Birch'))
    const {patch}=importTable(samples[kind],{url})
    assert.equal(patch.sample,true)
    const result=runWorkflow('search',{url,page:'<p>Choose a desk lamp.</p>',question:'Does Birch have a stand?',...patch})
    assert.equal(result.sample,true)
    assert.equal(result.usesModel,false)
  }
})

test('system-wide search exports never silently attach to a URL',()=>{
  fail(gsc,{url})
  fail(gsc,{...query,pageFiltered:'true'})
  fail(gsc,{...query,pageFiltered:false,scope:'2026-01-29..2026-02-25 | UK | mobile | all'})
  const all=importTable(gsc,{workflow:'queries'})
  assert.equal(all.patch.scope,'')
  assert.equal(all.rows,1)
  const chosen=importTable(gsc,query)
  assert.equal(chosen.patch.scope,'2026-01-29..2026-02-25 | UK | mobile | /guides/reading')
  const result=runWorkflow('seo',{url,page:'<p>Read by a desk lamp.</p>',...chosen.patch})
  assert.equal(result.facts.queries.focus.query,'desk, lamp')
  assert.equal(result.facts.queries.pageMatch,true)
  assert.equal(result.facts.queries.focus.position,5.1)
  assert.equal(chosen.summary.clicks,2)
  assert.equal(chosen.summary.impressions,121)
  fail(gsc,{...query,market:'UK | desktop'})
  fail(gsc,{...query,start:'2026-02-30'})
  fail(gsc,{...query,start:'2026-03-01'})
  fail(gsc,{...query,device:''})
  fail(gsc,{...query,workflow:'geo'})
})

test('BOM, localized GSC numbers and exact filters are preserved without unrelated rows',()=>{
  const csv='\uFEFFSuchanfragen;Klicks;Impressionen;Position;Page\r\nBücher;3;1.230;9,6;/guides/reading\r\nArt;7;11;9,1;/unrelated'
  const out=importTable(csv,{...query,pageFiltered:false})
  assert.equal(out.rows,2)
  assert.equal(out.matched,1)
  assert.equal(out.summary.impressions,1230)
  assert.doesNotMatch(out.patch.gsc,/unrelated|Art/)
  assert.equal(runWorkflow('queries',out.patch).facts.queries.focus.position,9.6)
  fail(csv,{...query,url:url+'?color=plain'})
  fail(csv,{...query,url:url+'-desk'})
  fail(csv,{...query,scope:'2026-01-29..2026-02-25 | UK | mobile | /elsewhere'})
  fail(csv,{...query,scope:'2026-01-29..2026-02-25 | US | mobile | /guides/reading'})
  assert.equal(importTable('热门查询\t点击次数\t展示次数\t平均排名\n台灯\t0\t500\t8.2',query).summary.impressions,500)
})

test('journey uses independent session counts, never pageviews, order or product events',()=>{
  const csv=journey.replace('sessions_with_cart_additions','sessions_with_cart_additions,products_viewed,orders').replace(',56,2',',56,2,400,7')
  const {patch}=importTable(csv,shop)
  assert.equal(patch.journey.addToCartSessions,2)
  assert.equal(patch.journey.sessions,56)
  assert.equal(patch.journey.viewedProductSessions,undefined)
  assert.equal(patch.journey.completedSessions,undefined)
  assert.equal(patch.journey.scope,'2026-01-29..2026-02-25 | organic | mobile | /guides/reading')
  fail(journey,{...shop,workflow:'queries'})
  fail(journey,{...shop,url:'https://desk.example/'})
  fail(journey,{...shop,channel:'unknown'})
  fail(journey,{url})
  fail(journey+'\n/guides/reading,15,0',shop)
  fail(journey.replace(',56,2',',56,57'),shop)
  fail(journey.replace(',56,2',',56,-1'),shop)
  fail(journey.replace(',56,2',',56,2.1'),shop)
  fail(journey.replace('/guides/reading','https://outside.example/guides/reading'),shop)
  fail(journey.replace('/guides/reading','/guides/../guides/reading'),shop)
  fail(journey.replace('/guides/reading','/guides/reading#x'),shop)
  fail(journey.replace('/guides/reading','//desk.example/guides/reading'),shop)
  fail('sessions,products_viewed\n50,100',shop)
})

test('local session templates allow confirmed zero, blank fields, disjoint page rows and exact dates',()=>{
  const csv='落地页,会话数,商品浏览会话数,加购会话,结账会话,购买会话,开始日期,结束日期,渠道,设备\n/guides/reading,22,0,0,,,2026-01-29,2026-02-25,自然搜索,移动\n/else,10,1,0,0,0,2026-01-29,2026-02-25,自然搜索,移动'
  const {patch,rows,matched}=importTable(csv,{url,landingType:'guide'})
  assert.equal(rows,2)
  assert.equal(matched,1)
  const out=runWorkflow('seo',{url,page:'<p>Learn how to read at night.</p>',...patch})
  assert.equal(out.facts.journey.diagnosis,'product_discovery')
  assert.equal(out.facts.journey.counts.completedSessions,null)
  assert.equal(out.facts.journey.counts.viewedProductSessions,0)
  fail(csv,{url,start:'2026-01-01'})
  fail(csv,{url,channel:'social'})
})

test('catalog records keep model, option claims, source, dimensions and unknowns separate',()=>{
  const {patch}=importTable(product,{workflow:'geo'})
  assert.deepEqual(patch.productFacts.items[0].options,['clamp','hook'])
  assert.equal(patch.productFacts.items[0].optionsComplete,true)
  assert.deepEqual(patch.productFacts.items[0].measurements,[{dimension:'width',value:18,unit:'cm'}])
  assert.equal(patch.productFacts.target,'Birch')
  const multi=importTable('款式名称,来源编号,已核实选项,宽度(cm),长度(mm)\n桌灯,ref1,桌夹,20,15\n夜灯,ref2,桌脚,,',{target:'桌灯'})
  assert.equal(multi.patch.productFacts.items[0].measurements[1].unit,'mm')
  assert.equal(multi.patch.productFacts.items[1].optionsComplete,false)
  assert.equal(multi.patch.productFacts.target,'桌灯')
  fail(product.replace('18,cm','18,'),{})
  fail(product.replace('true','not sure'),{})
  fail(product.replace('catalog-A','https://desk.example/model?tracking=1'),{})
  fail(product,{target:'unknown'})
  fail(product,{workflow:'queries'})
  fail(product+'\nBirch,ref1,hook,false,,',{})
})

test('invalid numbers, mixed scopes and private customer data cannot leak through patches or errors',()=>{
  const bad=[
    '',gsc+'x'.repeat(1_000_000),gsc.replace('2,121','9,1'),gsc.replace('2,121','0,2.5'),
    gsc.replace('Clicks','Clicks,点击'),gsc.replace('Clicks','Clicks,Cost'),gsc.replace('lamp"','lamp'),
    gsc.replace('Position','Position,Customer ID').replace('5.1','5.1,private-ID'),
    gsc.replace('desk, lamp','test@example.invalid'),product.replace('Birch','=SUM(B2)'),
    product.replace('catalog-A','test@example.invalid'),journey.replace('landing_page_path','landing_page_path,phone'),
    samples.journey.replace('true','false'),journey.replace('56','0x45'),gsc+'\0',gsc.replace('desk, lamp','<img onerror=x>')
  ]
  for(const csv of bad)assert.throws(()=>importTable(csv,query),e=>!e.message.includes('example.invalid')&&!e.message.includes('private-ID'))
})

test('malformed quoting, URL-encoded contacts and mixed blank scope rows fail closed',()=>{
  fail(gsc.replace('2,121','"1"2,121'),query)
  fail(gsc.replace('desk, lamp','x%40fake.invalid'),query)
  fail(samples.gsc.replace('UK,mobile','UK,'),{url})
  fail('\tQuery\tClicks\tImpressions\n\tdesk\t2\t23',query)
  const partial=journey.replace('sessions_with_cart_additions','sessions_with_cart_additions,start,end').replace('56,2','56,2,,')
  assert.deepEqual(detectTable(partial).blank,['start','end'])
  assert.equal(importTable(partial,shop).summary.sessions,56)
  assert.equal(importTable(gsc.replace('desk, lamp','desk ""lamp""'),query).summary.impressions,121)
})

test('all import diagnostics have eight translations with identical substitutions',()=>{
  for(const message of Object.values(messages))assert.ok(translations[message],message)
  const fields=text=>[...text.matchAll(/\{\d+\}/g)].map(m=>m[0]).sort()
  for(const [key,values] of Object.entries(translations)){
    assert.equal(values.length,8,key)
    for(const value of values){
      assert.ok(value.trim())
      assert.deepEqual(fields(value),fields(key))
    }
  }
})

test('quoted multi-line queries and soft breaks preserve counts and never disguise private or invalid fields',()=>{
  const raw='Query,Clicks,Impressions,Position\r\n"reading\r\nlight",1,73,7.2\r\n"fold\u200bing shade",0,21,3'
  const converted=importTable(raw,query)
  assert.equal(converted.rows,2)
  assert.equal(converted.summary.normalized,2)
  assert.equal(converted.summary.clicks,1)
  assert.equal(converted.summary.impressions,94)
  assert.match(converted.patch.gsc,/reading light/)
  assert.match(converted.patch.gsc,/folding shade/)
  for(const replacement of ['read\n=SUM(B2)','test@example.invalid'.replace('es','e\u200bs'),'API_\nKEY=bad','42\n123456789','\u202edesk'])
    fail(raw.replace('reading\r\nlight',replacement),query)
  fail(raw.replace('73','"7\n3"'),query)
  const overlap=importTable(raw.replace('fold\u200bing shade','reading light'),query)
  assert.equal(overlap.summary.collisions,1)
  assert.equal(runWorkflow('queries',overlap.patch).facts.queries.band,'duplicate')
  assert.equal(runWorkflow('queries',overlap.patch).facts.queries.rows,2)
  fail(raw.replace('fold\u200bing shade','reading\r\nlight'),query)
  fail(raw.replace('light"','light"x'),query)
  fail(product.replace('Birch','"fold\ning"'),{})
})
