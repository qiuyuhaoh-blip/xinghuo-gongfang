import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze,readPage} from '../public/lab.mjs'

const root='https://books.example/'
const en=root+'en',fr=root+'fr'
const html=head=>'<html><head>'+head+'</head><body><p>Book guide</p></body></html>'
const link=(code,url)=>'<link rel="alternate" hreflang="'+code+'" href="'+url+'">'
const canonical=url=>'<link rel="canonical" href="'+url+'">'
const source=(english=en,french=fr)=>html(link('en',english)+link('fr',french))
const doc=(url,html)=>({url,html})
const bundle=(...pages)=>JSON.stringify({pages})
const run=(id,material,url='')=>analyze('seo',material,{skillId:'seo-'+id,url})
const metrics=report=>Object.fromEntries(report.metrics.map(({label,value})=>[label,value]))
const tags=(...docs)=>metrics(run('hreflang',bundle(...docs)))
const schema=obj=>html('<script type="application/ld+json">'+JSON.stringify(obj)+'</script>')

test('technical checks distinguish equivalent canonical duplicates, conflicts and unresolved addresses',()=>{
  const inspect=(head,url=en)=>metrics(run('technical',html(head),url))
  const same=inspect(canonical('/en')+canonical(en+'#book'))
  assert.equal(same['目标'],'指向当前页')
  assert.equal(same['不同规范目标'],'1')
  assert.equal(same['重复规范链接'],'1')
  const conflict=inspect('<base href="'+root+'guides/">'+canonical('en')+canonical('/en')+canonical(''))
  assert.equal(conflict['目标'],'目标冲突')
  assert.equal(conflict['不同规范目标'],'2')
  assert.equal(conflict['无效规范链接'],'1')
  assert.equal(inspect(canonical('javascript:void(0)'))['目标'],'格式待查')
  assert.equal(inspect(canonical('/en'),'')['待解析'],'1')
  assert.equal(inspect('<meta name="robots" content="follow;noindex">')['限制收录指令'],'有')
  assert.match(run('technical',html(canonical(en)),en).markdown,/未读取 HTTP 状态码/)
})

test('supplied alternates verify both directions without fetching links or equating missing material with failure',()=>{
  const a=doc(en,source()),b=doc(fr,source())
  const single=metrics(run('hreflang',a.html,en))
  assert.equal(single['回链未核实'],'1')
  assert.equal(single['回链已核实'],'0')
  assert.equal(single['回链缺失'],'0')
  const valid=tags(a,b)
  assert.equal(valid['回链已核实'],'1')
  assert.equal(valid['回链未核实'],'0')
  assert.equal(tags(a,doc(fr,html(link('fr',fr))))['回链缺失'],'1')
  assert.equal(tags(a,doc(fr,link('fr',fr)))['回链未核实'],'1')
  assert.equal(tags(a,doc(fr,source(root+'other')))['语言或目标冲突'],'1')
  const duplicated=doc(en,html(link('en',en)+link('fr',fr)+link('fr',root+'other')))
  assert.equal(tags(duplicated,b)['同语言多条'],'1')
  assert.equal(tags(duplicated,b)['回链已核实'],'0')
  assert.equal(tags(doc(en,html(link('fr',fr))),b)['回链未核实'],'1')
  assert.equal(metrics(run('hreflang',bundle(a,b),fr))['回链已核实'],'1')
  const unverified=tags(a,doc(fr,html(link('en',en))))
  assert.equal(unverified['回链未核实'],'1')
})

test('multiple page files reject ambiguous assignments, duplicate JSON keys and embedded credentials',()=>{
  const a=doc(en,source())
  for(const material of [bundle(),bundle(a,a),bundle(a,doc(en+'#two',source())),bundle({...a,token:'sample'}),
    bundle(doc('https://user:pass@bookshop.example/en',source())),bundle(doc(en,'# Not HTML')),
    '{"pages":[],"pages":['+JSON.stringify(a)+']}',bundle(...Array.from({length:21},(_,i)=>doc(root+i,source())))]){
    assert.throws(()=>run('hreflang',material),/pages/)
  }
  assert.throws(()=>run('hreflang',bundle(a),fr),/目标页/)
})

test('product fields are checked per entity and per offer without exposing original customer material',()=>{
  const offer={'@type':'Offer',price:0,priceCurrency:'USD',availability:'https://schema.org/InStock'}
  const good={'@type':['Thing','https://schema.org/Product'],name:'Private book name',image:{url:root+'photo.png'},offers:offer}
  const other={...good,offers:[offer,{'@type':'Offer',price:'-1',priceCurrency:'$'}]}
  const sample=schema({'@graph':[good,other,{'@type':'Product'}]})
  for(const id of ['schema','ecommerce']){
    const report=run(id,sample)
    assert.equal(metrics(report)['商品实体数'],'3')
    assert.equal(metrics(report)['待核商品实体'],'2')
    assert.match(report.markdown,/第 2 个商品实体的第 2 个报价，待核对 price、priceCurrency、availability/)
    assert.match(report.markdown,/第 3 个商品实体，待核对 name、image、offers/)
    assert.doesNotMatch(report.markdown,/Private book name|photo\.png/)
    assert.match(report.markdown,/未验证外部引用/)
  }
  assert.equal(readPage(sample).productReview,undefined)
  assert.equal(metrics(run('schema',schema(good)))['待核商品实体'],'0')
  assert.equal(metrics(run('schema',schema({...good,offers:{'@type':'AggregateOffer',priceCurrency:'USD',lowPrice:8,highPrice:3}})))['待核商品实体'],'1')
  const group={'@type':'ProductGroup',name:'Guide',image:'cover.jpg',hasVariant:[good,{...good,offers:{'@id':'#offer'}}]}
  const result=run('schema',schema(group))
  assert.equal(metrics(result)['商品实体数'],'3')
  assert.equal(metrics(result)['待核商品实体'],'1')
  assert.match(result.markdown,/@id 引用未核实/)
  const many=run('schema',schema(Array.from({length:28},()=>({'@type':'Product'}))))
  assert.equal(metrics(many)['待核商品实体'],'28')
  assert.equal((many.markdown.match(/待核对 name/g)||[]).length,10)
})
