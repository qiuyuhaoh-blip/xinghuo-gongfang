import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runWorkflow} from '../public/workflow.mjs'
import {localReport} from '../public/workflow-report.mjs'
import {languages,setLocale} from '../public/i18n.mjs'

const url='https://desk.example/guides/lighting'
const page=links=>'<html><head><title>Desk lighting</title></head><body>'+
  '<nav><a href="/products/menu">Menu</a></nav><main><h1>Desk light</h1><p>Read the fit guide.</p>'+
  links+'<aside><a href="/products/ad">Ad</a></aside></main></body></html>'
const link='<a href="/collections/lighting">Options</a>'
const run=(links,extra={})=>runWorkflow('search',{url,page:page(links),question:'Lamp?',...extra})

test('article handoff counts only distinct body destinations, never navigation, unrelated domains or raw tracking tokens',()=>{
  const r=run(link+link+'<a href="https://elsewhere.example/products/ad"></a>'+
    '<script>const x=\'<a href="/products/ads">\'</script>')
  const m=r.facts.page.shoppingLinks
  assert.deepEqual(m,{type:'guide',products:0,collections:1})
  assert.equal(r.actions[0].id,'guide_entry')
  assert.match(r.actions[0].evidence,/Desk light/)
  const item=run(link+'<a href="/products/lamp?token=fake"></a><a href="/products/lamp"></a>')
  assert.equal(item.facts.page.shoppingLinks.products,1)
  assert.doesNotMatch(JSON.stringify(item.actions),/token=fake/)
  assert.equal(item.actions.some(a=>a.id==='guide_entry'),false)
  assert.ok(!run(link,{headerNoindex:true}).actions.some(a=>a.id==='guide_entry'))
})
test('do not infer a missing route without main/article scope, or count article tags on a blog list as a guide',()=>{
  assert.ok(!run(link,{page:'<p><a href="/collections/f">shop</a></p>'}).facts.page.shoppingLinks)
  assert.ok(!run(link,{url:'https://desk.example/blogs/news'}).facts.page.shoppingLinks)
})
test('a large collection offers a measurable experiment, not a performance claim, in every locale',()=>{
  const links=Array.from({length:17},(_,i)=>'<a href="/products/p'+i+'">Name</a>').join('')
  const input={url:'https://desk.example/collections/lighting',page:page(links)}
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      const r=localReport(run(links,input),input)
      const item=r.actions.find(a=>a.id==='collection_choice')
      assert.match(item.evidence,/17/)
      if(['en','fr','pt-BR','de','es'].includes(lang))assert.doesNotMatch(JSON.stringify(item),/\p{Script=Han}/u)
      assert.ok(r.markdown.includes(item.title))
    }
  }finally{setLocale('zh-CN')}
})

test('a machine-suggested question cannot displace concrete page observations',async()=>{
  const {auditReports,siteSummary}=await import('../public/desk/audit.mjs')
  const links=Array.from({length:14},(_,i)=>'<a href="/products/'+i+'">See</a>').join('')
  const body=page(links).replace('</head>','<meta name="description" content="Shop the catalog."></head>')
  const entry='https://desk.example/collections/desks'
  const capture={url:entry,limit:1,pages:[{url:entry,page:body.replace('</main>','<img alt=""></main>')}],
    coverage:{attempted:1},errors:[],stop:null}
  const result=siteSummary(capture,auditReports(capture))
  assert.equal(result.pages[0].source.proposedQuestion,true)
  assert.deepEqual(result.actions.slice(0,2).map(a=>a.id),['collection_choice','review_alt'])
  assert.doesNotMatch(result.actions[1].title,/缺少/)
  assert.equal(result.pages[0].facts.page.missingAlt,0)
})
