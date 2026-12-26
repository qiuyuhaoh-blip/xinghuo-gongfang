import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze, inspectPage, isSearchTable, queryRows, readPage, resolveCanonical} from '../public/lab.mjs'
import {runWorkflow} from '../public/workflow.mjs'
import {compareInputs} from '../public/comparison.mjs'

const metrics = text => Object.fromEntries(analyze('seo',text).metrics.map(({label,value})=>[label,value]))
const candidates = gsc => runWorkflow('queries',{gsc}).facts.queries

test('localized GSC query exports give identical evidence regardless of UI language',()=>{
  const exports=[
    ['热门查询,点击次数,展示次数,平均排名','灯,0,1234,4.3'],
    ['熱門查詢,點擊次數,曝光次數,排名','灯,0,"1,234",4.3'],
    ['"Top queries",Clicks,Impressions,Average position','灯,0,"1,234",4.3'],
    ['上位のクエリ,クリック数,表示回数,掲載順位','灯,０,１，２３４,４．３'],
    ['인기 검색어\t클릭수\t노출수\t게재순위','灯\t0\t1,234\t4.3'],
    ['Consultas principales;Clics;Impresiones;Posición','灯;0;1.234;4,3'],
    ['Requêtes les plus fréquentes\tClics\tImpressions\tPosition','灯\t0\t1\u202f234\t4,300'],
    ['Häufigste Suchanfragen;Klicks;Impressionen;Position','灯;0;1.234;4,30'],
    ['Principais consultas,Cliques,Impressões,Posição','灯,0,1.234,"4,30"']
  ]
  for(const [header,row] of exports){
    const text='\uFEFFReport\r\n'+header+'\r\n'+row
    assert.equal(isSearchTable(text),true,header)
    assert.deepEqual(candidates(text).focus,{query:'灯',clicks:0,impressions:1234,position:4.3,ctr:0},header)
    assert.deepEqual(metrics(text),{'点击':'0','展示':'1,234','CTR':'0.00%','平均位置':'4.3'},header)
  }
})

test('page and device exports cannot be used as keyword evidence',()=>{
  for(const header of ['熱門網頁,點擊次數,曝光次數','上位のページ,クリック数,表示回数','기기,클릭수,노출수',
    'Páginas principales,Clics,Impresiones','Pages principales,Clics,Impressions','Gerät,Klicks,Impressionen','Principais páginas,Cliques,Impressões']){
    const text=header+'\nexample,1,50'
    assert.equal(isSearchTable(text),true)
    assert.throws(()=>queryRows(text),/查询维度/)
    assert.equal(metrics(text).CTR,'2.00%')
  }
  assert.equal(isSearchTable('<p>Queries,Clicks,Impressions</p>'),false)
  assert.equal(isSearchTable('Heading\n\nBuy, compare, save.'),false)
})

test('malformed and impossible search counts never become valid opportunities',()=>{
  const text='Query,Clicks,Impressions,Position\nUSD,USD0,750,2\nAmount,€0,700,2\nFractions,0.4,600,2\nBad,90,60,2\nMissing,,500,3\n,0,200,9\nValid,0,40,0.3'
  const result=candidates(text)
  assert.equal(result.skipped,6)
  assert.equal(result.zeroClick,1)
  assert.deepEqual(result.focus,{query:'Valid',clicks:0,impressions:40,position:null,ctr:0})
  const quick=analyze('seo',text)
  assert.match(quick.markdown,/共 40 次展示/)
  assert.doesNotMatch(quick.markdown,/USD|Amount|Fractions|Bad/)
  assert.equal(metrics('Query,Clicks,Impressions\nInvalid,2,1\nValid,0,50').CTR,'未知')
  assert.equal(candidates('Query,Clicks,Impressions\nBad,ABC0,1000').focus,null)
  assert.equal(candidates('Query,Clicks,Impressions\nBad,0,"1 234,500"').focus,null)
})

test('identical metrics in multiple languages and conflicting query headings fail closed',()=>{
  for(const header of ['Query,Clicks,Impressions,点击次数','Query,Keyword,Clicks,Impressions','Query,Clicks,Impressions,Impressionen']){
    assert.throws(()=>queryRows(header+'\nq,0,100,10'),/重复列名/)
  }
  const table='Häufigste Suchanfragen;Klicks;Impressionen;Position\na;0;3.400;2,6\nb;3;1.700;5,6\nGesamt;3;5.100;3,6'
  assert.deepEqual(metrics(table),{'点击':'3','展示':'5,100','CTR':'0.06%','平均位置':'3.6'})
})

test('canonical resolution honors the document base, fragment and exact path',()=>{
  const url='https://example.org/guide/desk'
  for(const [tags,expected] of [
    ['<link rel="canonical" href="/guide/desk#part">',url],
    ['<base href="/guide/"><link rel="canonical" href="desk">',url],
    ['<base href="https://other.example/"><link rel="canonical" href="desk">','https://other.example/desk'],
    ['<link rel="canonical" href="/guide/desk?a=1">',url+'?a=1']
  ]){
    const page=readPage('<html><head>'+tags+'</head><body><p>Draft.</p></body></html>')
    assert.equal(resolveCanonical(page,url),expected)
    const {issues}=inspectPage(page,[],{url})
    assert.equal(issues.some(x=>x.includes('规范网址与目标网址不同')),url!==expected)
    assert.equal(issues.some(x=>x.includes('建议提供完整')),false)
  }
  assert.throws(()=>resolveCanonical({canonical:['file:///local']},url))
  assert.throws(()=>resolveCanonical({canonical:['https://p@example.org']},url))
})

test('the workflow rejects a misplaced localized export and compares equivalent queries across locales',()=>{
  const before={scope:'2026-01-01..2026-01-07 | DE | mobile | page',gsc:'Häufigste Suchanfragen;Klicks;Impressionen;Position\nLicht;0;1.000;5,3'}
  const after={scope:'2026-01-08..2026-01-14 | DE | mobile | page',gsc:'Top queries,Clicks,Impressions,Position\nLicht,4,"1,200",4.1'}
  assert.throws(()=>runWorkflow('seo',{page:before.gsc,url:'https://example.org/desk'}),/gsc/)
  const section=compareInputs('queries',before,after).sections.queries
  assert.equal(section.state,'compared')
  assert.deepEqual(section.rows.map(r=>[r.key,r.before,r.after]),[
    ['impressions',1000,1200],['clicks',0,4],['ctr',0,4/1200],['position',5.3,4.1]
  ])
  const bad={...before,gsc:before.gsc.replace(';0;',';EUR0;')}
  assert.equal(runWorkflow('queries',bad).next.action,'check_export')
  assert.equal(compareInputs('queries',bad,after).sections.queries.state,'skipped')
})
