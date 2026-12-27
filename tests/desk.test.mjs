import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Readable} from 'node:stream'
import {runCLI} from '../guild.mjs'
import {runWorkflow} from '../public/workflow.mjs'
import {localReport} from '../public/workflow-report.mjs'
import {snapshot,reviewSaved,readShelf,saveItem,forgetItem} from '../public/desk/history.mjs'
import {auditReports,normalizeTarget,siteSummary} from '../public/desk/audit.mjs'
import {languages,setLocale} from '../public/i18n.mjs'
const input=()=>JSON.parse(readFileSync(new URL('../examples/diagnostic.json',import.meta.url)))
const base='https://store.example/'
const html='<html><head><title>Book shop</title></head><body><h1>Lamps</h1><p>Buy a reading lamp for a desk.</p><script>very-private-cookie</script></body></html>'
const capture={url:base,limit:4,pages:[{url:base,page:html,headerNoindex:true},{url:base+'two',page:html}],errors:[{code:'rate_limited',status:429}],coverage:{attempted:3,skipped:1,discovered:4},stop:'rate_limited'}
test('url checks distinguish partial coverage, preserve HTTP gates and never echo raw HTML into agent summaries',()=>{
  assert.equal(normalizeTarget(' store.example '),base)
  const jobs=auditReports(capture)
  assert.equal(jobs[0].report.next.action,'check_indexing')
  assert.equal(jobs[0].report.facts.page.gate,'noindex')
  assert.deepEqual(jobs[0].report.facts.page.changes,[])
  assert.equal(jobs[0].input.page,html)
  assert.equal(jobs[1].report.facts.citations.status,'unmeasured')
  const s=siteSummary(capture,jobs)
  assert.equal(s.pages.length,2)
  assert.equal(s.partial,true)
  assert.equal(s.pages[0].source.proposedQuestion,true)
  assert.doesNotMatch(s.pages[0].markdown,/未联网/)
  assert.equal(s.actions[0].priority,'P0')
  assert.doesNotMatch(JSON.stringify(s),/very-private-cookie|<html>/)
})
test('a URL is never a substitute for offline data and a page update cannot silently transfer mismatched evidence',()=>{
  assert.equal(runWorkflow('search',{url:base}).status,'waiting')
  assert.throws(()=>auditReports(capture,{url:base+'wrong',brand:'X'}))
  const jobs=auditReports(capture,{url:base,brand:'X',question:'desk lamp?'})
  assert.equal(jobs[0].input.brand,'X')
  assert.equal(jobs[1].input.brand,undefined)
  assert.notEqual(jobs[1].input.question,'desk lamp?')
})
test('one shared action contract for people and agents, also in translated user reports',()=>{
  for(const code of Object.keys(languages)){
    setLocale(code)
    const data=input(),r=localReport(runWorkflow('search',data),data)
    assert.equal(r.actions[0].id,'verify_product')
    assert.match(r.actions[0].evidence,/Birch/)
    assert.equal(r.actions[1].id,'product_discovery')
    assert.equal(r.actions.length,3)
    if(['es','en','fr','de','pt-BR'].includes(code))assert.doesNotMatch(JSON.stringify(r.actions),/\p{Script=Han}/u)
  }
  setLocale('zh-CN')
})
test('explicit snapshots persist metrics only and compare matching periods without storing answers, markup or private parameters',()=>{
  const x=input()
  x.sample=false
  x.page+='<!--very-private-cookie-->'
  x.observations[0].answer+=' Private reply.'
  const old=runWorkflow('search',x)
  const snap=snapshot(old,100)
  assert.doesNotMatch(JSON.stringify(snap),/Private reply|very-private-cookie|catalog-A|<html>|museum tickets|Birch lamp/i)
  const store=new Map()
  const storage={getItem:key=>store.get(key),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
  saveItem(storage,snap)
  const saved=readShelf(storage)[0]
  assert.equal(saved.at,100)
  assert.equal(reviewSaved(saved,old).sections.journey.state,'skipped')
  x.journey.scope=x.journey.scope.replace('2026-01-29..2026-02-25','2026-02-26..2026-03-25')
  x.journey.viewedProductSessions=5
  const compared=reviewSaved(saved,runWorkflow('search',x))
  assert.equal(compared.sections.journey.state,'compared')
  assert.equal(compared.sections.queries.state,'skipped')
  assert.equal(reviewSaved(saved,{...old,sample:true}),null)
  assert.equal(reviewSaved(saved,{...old,focus:{...old.focus,url:base}}),null)
  assert.throws(()=>snapshot({...old,focus:{...old.focus,url:base+'?private=foo'}}))
  forgetItem(storage,saved.key)
  assert.deepEqual(readShelf(storage),[])
  assert.equal(store.size,0)
})
test('failed saves and invalid local records cannot take down the workbench',()=>{
  assert.deepEqual(readShelf({getItem:()=>'{'}),[])
  assert.deepEqual(readShelf({getItem:()=>JSON.stringify([{key:'x',at:1}])}),[])
  assert.deepEqual(readShelf({getItem:()=>{throw Error()}}),[])
  assert.throws(()=>saveItem({getItem:()=>null,setItem:()=>{throw Error()}},snapshot(runWorkflow('search',{...input(),sample:false}))))
})
async function cli(args,body=''){
  const out=[]
  const code=await runCLI([...args,'--json'],{port:-1,stdin:Readable.from([body]),stdout:s=>out.push(s),stderr:assert.fail})
  return {code,...JSON.parse(out[0])}
}
test('network use requires an explicit command and separate affirmative flag, CSV conversion is offline',async()=>{
  assert.equal((await cli(['audit','--url',base])).code,1)
  assert.equal((await cli(['audit','--url',base,'--fetch','--limit','9'])).code,1)
  assert.equal((await cli(['audit','--url','https://127.0.0.1','--fetch'])).code,1)
  const result=await cli(['import','queries','--stdin'],'Top queries,Clicks,Impressions,Position\nreading lamp,1,300,4')
  assert.equal(result.code,0)
  assert.equal(result.kind,'gsc')
  assert.equal(runWorkflow('queries',result.patch).facts.queries.rows,1)
})
