import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {runCLI} from '../guild.mjs'
import {shopHeaders,shopAnalytics,shopSummary} from '../public/review/shop-analytics.mjs'
import {prepareZipDraft} from '../public/desk/zip-merge.mjs'
import {runReview,reviewText} from '../public/review/index.mjs'
import {readFiles} from '../public/review/files.mjs'
import {readDirectory} from '../connectors/commands.mjs'
import {dailyTemplate} from '../public/review/daily-orders.mjs'

const iso=i=>new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10)
const daily=(n,values)=>Array.from({length:n},(_,i)=>iso(i)+','+values(i))
const csv=(source,rows)=>[shopHeaders[source],...rows].join('\r\n')
const funnel=csv('funnel',daily(32,i=>i<4?'20,7,9,1':'10,2,3,1').reverse())
const sales=csv('sales',daily(56,i=>(i%2?'0.30':'-0.10')+',USD,Direct'))
const url='https://books.example/guide'
test('the checkout file distinguishes sessions, stage counts and a missing denominator',()=>{
  const {observed,previous,recent}=shopAnalytics('\ufeff'+funnel,'funnel')
  assert.equal(observed.sessions,360)
  assert.equal(observed.completed,32)
  assert.equal(previous.start,iso(4))
  assert.equal(previous.end,iso(17))
  assert.equal(recent.start,iso(18))
  assert.equal(recent.rate,.1)
  assert.equal(shopAnalytics(csv('funnel',[iso(0)+',0,0,0,0'])).observed.rate,null)
  assert.ok(!Object.hasOwn(observed,'orders'))
})
test('any-click values add exactly with returns and never imply orders, sessions or target pages',()=>{
  const result=shopSummary(sales)
  assert.equal(result.source,'sales')
  assert.equal(result.observed.sales,5.6)
  assert.equal(result.recent.sales,2.8)
  assert.equal(result.previous.days,28)
  assert.equal(result.currency,'USD')
  assert.doesNotMatch(JSON.stringify(result),/Direct|orders|sessions|url/i)
})
test('absent days stop comparisons. Invalid schemas, extra identifiers, duplicate days or mixed scopes fail closed',()=>{
  const report=shopAnalytics(funnel.replace(iso(17)+',10,2,3,1\r\n',''))
  assert.deepEqual(report.missingDates,[iso(17)])
  assert.equal(report.recent,null)
  for(const body of [sales.replace('USD','CAD'),sales.replace('Direct','Other'),sales.replace('Direct','test@example.invalid'),
    sales.replace('Direct','=SUM(1)'),sales.replace(iso(1),iso(2)),sales.replace('0.30','1e5'),sales.replace('channel','channel,email'),
    funnel.replace('10,2,3,1','10,2,3,11'),funnel.replace('10,2,3,1','10,2.5,3,1'),funnel.replace(iso(1),'2026-02-30')])
    assert.throws(()=>shopAnalytics(body),/^Error: invalid_shop_aggregate$/)
  assert.throws(()=>shopAnalytics(sales,'funnel'))
})
test('shop CLI returns a minimal aggregate and never echoes a rejected cell',async()=>{
  const result=async text=>{
    let out
    const code=await runCLI(['shop','--stdin','--json'],{stdin:Readable.from([Buffer.from(text)]),stdout:v=>{out=v}})
    return {code,out}
  }
  const ok=await result(sales)
  assert.equal(ok.code,0)
  assert.deepEqual(JSON.parse(ok.out),{ok:true,kind:'shop',...shopSummary(sales)})
  const bad=await result(sales.replace('USD','test@example.invalid'))
  assert.equal(bad.code,1)
  assert.doesNotMatch(bad.out,/test@example|Direct/)
})
test('ZIP replacement cannot leak another page, stale keywords, demo content or unfinished business filters',()=>{
  const old={input:{url,keyword:'old',page:'text',gsc:'old',business:{},question:'Where?'},edited:true,editors:{business:'pending',journey:'draft'}}
  const incoming={workflow:'search',input:{url,gsc:'new',scope:'exact'}}
  const {next,confirm}=prepareZipDraft(old,incoming,'en')
  assert.equal(confirm,true)
  assert.deepEqual(next.input,{url,gsc:'new',scope:'exact',page:'text',question:'Where?'})
  assert.deepEqual(next.editors,{journey:'draft'})
  assert.equal(old.editors.business,'pending')
  for(const other of [{...old,binding:{url:url+'/other'}},{input:{...old.input,sample:true}},{input:{...old.input,url:url+'/new'}}])
    assert.deepEqual(prepareZipDraft(other,incoming,'en').next.input,incoming.input)
  assert.deepEqual(prepareZipDraft(old,{workflow:'search',input:{url}},'en').next.input,{url})
  assert.equal(prepareZipDraft(undefined,incoming,'en').confirm,false)
})
test('daily CSV only works in the browser and CLI with an explicitly historical cutoff, without mixing a second report',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'shop-daily-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const body=dailyTemplate+daily(84,()=>url+',search,all,US,last,20,2,12.3,USD,2').join('\n')
  writeFileSync(join(dir,'daily-orders.csv'),body)
  const browser=await readFiles([new File([body],'orders.csv')],{})
  const cli=readDirectory(dir)
  assert.deepEqual(browser,cli)
  const a=runReview(browser),b=runReview(cli)
  assert.deepEqual(a,b)
  assert.equal(a.cutoffSource,'historical')
  assert.equal(a.changedAt,iso(55))
  assert.equal(a.followUp.decision.historical,true)
  assert.deepEqual(a.followUp.decision.daily.before.weeks,[14,14,14,14])
  assert.equal(a.next,a.followUp.decision.next)
  assert.ok(reviewText(a).includes(a.next))
  writeFileSync(join(dir,'search.csv'),'unrelated')
  assert.throws(()=>readDirectory(dir))
})
