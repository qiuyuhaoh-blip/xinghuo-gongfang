import {Readable} from 'node:stream'
import {tmpdir} from 'node:os'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import {runCLI} from '../guild.mjs'

const input={url:'https://store.example/page',changedAt:'2026-02-01'}
const base=['inspect','--url',input.url]
async function command(args,body=''){
  const output=[]
  const code=await runCLI([...args,'--lang','en','--json'],{
    port:-1,stdin:Readable.from([body]),stdout:s=>output.push(s),stderr:assert.fail})
  return {code,value:JSON.parse(output[0])}
}
test('agents must identify source, cannot send a file to Google or read unrelated rows',async()=>{
  const table='URL,Last crawled\nhttps://store.example/other,2026-01-02\n'+input.url+',2026-02-05'
  for(const args of [[],['--stdin'],['--status','indexed'],['--status','invalid','--stdin'],
    ['--fetch','--stdin','--status','indexed'],['--fetch','--status','excluded']])
    assert.equal((await command([...base,...args],table)).code,1)
  const result=await command([...base,'--status','indexed','--stdin'],table)
  assert.equal(result.code,0)
  assert.equal(result.value.source,'coverage')
  assert.equal(result.value.verdict,'PASS')
  assert.equal(result.value.lastCrawlTime,'2026-02-05')
  assert.doesNotMatch(JSON.stringify(result),/other|\p{Script=Han}/u)
  assert.equal((await command([...base,'--status','excluded','--stdin'],table.replace(input.url,'https://store.example/no'))).code,3)
})
test('one authorized directory can combine daily order totals and the three single-page CSVs',async t=>{
  const root=mkdtempSync(join(tmpdir(),'review-day-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const save=(k,s)=>writeFileSync(join(root,k),s)
  const run=()=>command(['review','--dir',root])
  const dates=Array.from({length:57},(_,i)=>new Date(Date.parse(input.changedAt)+(i-28)*86400000).toISOString().slice(0,10))
  save('review.json',JSON.stringify(input))
  save('Chart.csv',['Date,Clicks,Impressions,CTR,Position',...dates.map(d=>d+',1,10,10%,3')].join('\n'))
  save('Pages.csv','Top pages,Clicks,Impressions,CTR,Position\n'+input.url+',57,570,10%,3')
  save('Filters.csv','Filter,Value\nSearch type,Web\nPage,'+input.url+'\nDate,Last 3 months')
  const rows=['date,url,channel,device,market,attribution,sessions,orders,revenue,currency,convertingSessions',
    ...dates.map(d=>d+','+input.url+',organic,all,US,last_click,10,1,9.99,USD,1')]
  save('daily-orders.csv',rows.join('\n'))
  const {value}=await run()
  assert.equal(value.studied,2)
  assert.equal(value.sections.orders.groups[0].before.orders,28)
  assert.equal(value.sections.orders.groups[0].after.revenue,279.72)
  save('review.json',JSON.stringify({...input,orders:[]}))
  assert.equal((await run()).code,1)
  save('review.json',JSON.stringify(input))
  save('daily-orders.csv',rows.slice(0,-1).join('\n'))
  const bad=await run()
  assert.equal(bad.code,1)
  assert.match(bad.value.error,/2026-03-01/)
})
test('a local sampling receipt appends to the right topic only and remains separate from online answers',async()=>{
  const {readFiles}=await import('../public/review/files.mjs')
  const {runReview}=await import('../public/review/index.mjs')
  const question='Does the book have illustrations?'
  const original={...input,question,geo:[{date:'2026-02-02',engine:'Reader',region:'GB',mode:'Search',question,
      answer:'No details available.',citations:[]}]}
  const row={question,engine:'Ollama/demo#321',region:'local',mode:'local-corpus',date:'2026-02-03',
    id:'run1',answer:'The sample mentions artwork.',citations:[input.url]}
  const receipt={ok:true,source:'local-corpus',usesModel:true,url:input.url,rows:[row]}
  const load=body=>readFiles([new File([JSON.stringify(body)],'sample-geo.json')],original)
  const merged=await load(receipt)
  assert.equal(runReview(merged).sections.geo.groups.length,2)
  assert.equal(original.geo.length,1)
  for(const part of [{url:'https://store.example/other'},{ok:false},{rows:[]},{other:'unknown'},
    {rows:[{...row,question:'Different?'}]},{rows:[{...row,mode:'Search'}]},{rows:[{...row,correct:true}]}])
    await assert.rejects(load({...receipt,...part}))
})
