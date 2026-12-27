import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {runWorkflow} from '../public/workflow.mjs'
import {reviewSaved,snapshot,readShelf} from '../public/desk/history.mjs'
import {compareInputs} from '../public/comparison.mjs'
import {workflowDirectory,localReport} from '../public/workflow-report.mjs'
import {languages,setLocale} from '../public/i18n.mjs'

const url='https://shop.example/products/lamp'
const product=(color,availability)=>({'@type':'Product',name:'Desk lamp',color,offers:{
  '@type':'Offer',price:'24.00',priceCurrency:'USD',availability:'https://schema.org/'+availability
}})
const fixture=(variants=[product('Sky blue','OutOfStock'),product('Red','InStock')])=>{
  const schema={'@type':'ProductGroup',hasVariant:variants}
  return '<html><head><title>Lamp</title><script type="application/ld+json">'+JSON.stringify(schema)+
    '</script></head><body><main><h1>Lamp</h1><h2>Shade</h2><p>A lamp for reading at night.</p>'+
    '<a href="/products/bulb">Bulb</a></main></body></html>'
}
const page=fixture(),seo=page=>runWorkflow('seo',{page,url})
test('saved and full reviews cover H2, destination, price and availability without retaining raw offer fields',()=>{
  const saved=snapshot(seo(page))
  assert.doesNotMatch(JSON.stringify(saved),/bulb|shade|Sky blue|OutOfStock|24\.00/iu)
  for(const [from,to,key] of [['Shade','Switch','sectionTitles'],['/bulb','/base','destinations'],
    ['24.00','25.00','prices'],['OutOfStock','InStock','availability'],['24.00','24.0',null]]){
    const edited=page.replace(from,to)
    const results=[reviewSaved(saved,seo(edited)),compareInputs('seo',{page,url},{page:edited,url})]
    for(const result of results){
      const changed=result.sections.page.rows.filter(r=>r.changed).map(r=>r.key)
      assert.deepEqual(changed,key?[key]:[])
    }
  }
  const old=structuredClone(saved)
  old.page.signatures.version=2
  for(const k of ['destinations','availability','prices','sectionTitles'])delete old.page.signatures[k]
  assert.equal(readShelf({getItem:()=>JSON.stringify([old])}).length,1)
  assert.equal(reviewSaved(old,seo(page)).sections.page.rows.find(r=>r.key==='prices').changed,null)
})
test('stock evidence matches one requested variant and never substitutes unrelated sales copy',()=>{
  const input={page,url,question:'Is the Sky blue variant in stock?'}
  const result=runWorkflow('search',input)
  assert.equal(result.next.action,'verify_stock')
  assert.equal(result.next.action,result.actions[0].id)
  assert.equal(result.facts.answer.purchase.offer.stock,'OutOfStock')
  assert.equal(result.facts.answer.source,null)
  assert.equal(result.facts.answer.verified,false)
  for(const variants of [[product('Red','InStock')],[product('Sky blue','OutOfStock'),product('Sky blue','InStock')]]){
    const r=runWorkflow('geo',{...input,page:fixture(variants)})
    assert.equal(r.facts.answer.purchase.offer,undefined)
  }
  assert.equal(runWorkflow('search',{...input,headerNoindex:true}).next.action,'check_indexing')
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      const markdown=localReport(result,input).markdown
      assert.match(markdown,/OutOfStock/)
      if(!['zh-TW','zh-CN','ja'].includes(lang))assert.doesNotMatch(markdown,/\p{Script=Han}/u)
    }
  }finally{setLocale('zh-CN')}
})
test('purchase questions surface separate passages and retain unknown conditions',()=>{
  const r=runWorkflow('geo',{page:'# Desk\n\nAdjustable height.\n\nThe top is 90 cm across.',url,question:'How wide is this desk and where can I buy it?'})
  const p=r.facts.answer.purchase
  assert.equal(p.passages[0].paragraph,2)
  assert.deepEqual(p.unresolved,['delivery'])
})
test('route suggestions distinguish a prior choice from a new experiment',()=>{
  const links=Array.from({length:12},(_,i)=>'<a href="/products/'+i+'">Pick</a>').join('')
  const report=first=>runWorkflow('seo',{url:'https://shop.example/collections/desks',
    page:'<main><h1>Desks</h1><p>Size guide.</p>'+first+links+'</main>'})
  assert.ok(report('').actions.some(r=>r.id==='collection_choice'))
  assert.ok(report('<a href="/collections/small">Small</a>').actions.some(r=>r.id==='measure_choice'))
})
test('the agent directory supplies executable core commands',()=>{
  for(const k of ['flow','batch','compare']){
    const c=workflowDirectory().commands[k]
    const result=spawnSync(process.execPath,[c.entry,...c.demo],{encoding:'utf8'})
    assert.equal(result.status,0,result.stderr)
    assert.equal(JSON.parse(result.stdout).sample,true)
  }
})
