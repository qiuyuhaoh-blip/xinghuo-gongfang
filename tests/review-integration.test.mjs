import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {runCLI} from '../guild.mjs'
import {languages,setLocale} from '../public/i18n.mjs'
import {runReview,demoReview} from '../public/review/index.mjs'
import {decodeTable,decodeInput,mergeSources} from '../public/review/input.mjs'
const page='https://store.example/guides/lighting'
const input={url:page,changedAt:'2026-02-01'}
const data='start,end,url,market,device,clicks,impressions,position\n'+
  '2026-01-04,2026-01-31,'+page+',USA,all,0,100,0\n'+
  '2026-02-02,2026-03-01,'+page+',USA,all,10,120,2.2'
const run=text=>runReview({...input,search:decodeTable(text).rows})

test('one combined report has separate outcomes, dates, no raw source rows or unsupported claims',()=>{
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      const sample=demoReview(),r=runReview(sample)
      assert.ok(r.sample&&r.usesModel===false)
      assert.equal(r.status,'review')
      for(const k of ['geo','orders','search'])assert.equal(r.sections[k].state,'compared',k)
      assert.ok(!JSON.stringify(r).includes(sample.geo[0].answer))
      if(['en','es','de','pt-BR','fr','ko'].includes(lang))assert.doesNotMatch(JSON.stringify(r),/\p{Script=Han}/u)
    }
  }finally{setLocale('zh-CN')}
})
test('zero survives, ambiguous windows cannot be added or pooled, search is never revenue',()=>{
  const r=run(data)
  assert.equal(r.sections.search.state,'compared')
  assert.equal(r.sections.search.groups[0].before.clicks,0)
  assert.equal(r.sections.orders.state,'waiting')
  assert.equal(r.sections.geo.state,'waiting')
  for(const bad of [data.replace('2026-02-02','2026-02-01'),data.replace('USA','CAN'),data.replace('01-04','01-05'),data+'\n'+data.split('\n')[1]])
    assert.notEqual(run(bad).sections.search.state,'compared')
  assert.throws(()=>run(data.replace(page,'https://other.example/')))
  assert.throws(()=>run(data.replace('0,100','101,100')))
  assert.throws(()=>run(data.replace('0,100',',100')))
  assert.throws(()=>run(data.replace('01-04','01-40')))
})
test('private or malformed files never silently poison a valid report',()=>{
  const original=mergeSources(input,[decodeTable(data)])
  for(const bad of [data.replace('market','email'),data.replace('market','clicks'),data.replace('USA','p@example.org'),
    data.replace('USA','=SUM(2)'),data.replace('USA','"XX"1'),data.replace('market','market,other'),data.replace('position','position,')])
    assert.throws(()=>decodeTable(bad))
  assert.throws(()=>mergeSources(original,[decodeTable(data),decodeTable(data)]))
  assert.throws(()=>decodeInput('{"url":"x","url":"y"}'))
  assert.throws(()=>runReview({...original,password:'ignored'}))
  assert.throws(()=>runReview({...original,url:page+'?id=1'}))
  assert.equal(original.search.length,2)
  assert.equal(runReview(input).status,'waiting')
})
async function call(args,body=''){
  const out=[]
  const code=await runCLI([...args,'--json'],{port:-1,stdin:Readable.from([body]),stdout:s=>out.push(s),stderr:assert.fail})
  return {code,data:JSON.parse(out[0])}
}
test('agent review works without a server, sync never runs by accident',async()=>{
  const result=await call(['review','--sample','--lang','en'])
  assert.equal(result.code,0)
  assert.equal(result.data.kind,'review')
  const real=await call(['review','--stdin'],JSON.stringify(input))
  assert.equal(real.code,3)
  assert.equal((await call(['sync','--url',page,'--changed-at',input.changedAt])).code,1)
  assert.equal((await call(['review','--stdin','--sample'])).code,1)
  assert.equal((await call(['review','--stdin'],'{"secret":"private"}')).code,1)
})

test('increased impressions with fewer clicks directs attention to queries and preserves rate evidence',()=>{
  const value=run(data.replace('0,100,0','20,100,5'))
  assert.equal(value.focus,'search')
  assert.match(value.next,/排名/)
  assert.equal(value.sections.search.metrics[2].delta,'-11.67 pp')
  assert.doesNotMatch(run(data).next,/排名/)
  const demo=demoReview()
  const geo=runReview({...input,geo:demo.geo,question:demo.question})
  assert.equal(geo.next,geo.sections.geo.next)
  const reviews=runReview({...demo,orders:demo.orders.map(x=>({...x,orders:1,convertingSessions:1}))})
  assert.match(reviews.sections.orders.next,/样本/)
  assert.match(reviews.notes.join(''),/相除/)
})

test('reviewing a folder uses only named files and rejects duplicate or linked evidence',async t=>{
  const {mkdtempSync,writeFileSync,rmSync,symlinkSync,unlinkSync}=await import('node:fs')
  const {join}=await import('node:path')
  const {tmpdir}=await import('node:os')
  const dir=mkdtempSync(join(tmpdir(),'review-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const save=(k,s)=>writeFileSync(join(dir,k),s)
  const review=()=>call(['review','--dir',dir])
  save('review.json',JSON.stringify(input))
  save('extra.csv','invalid')
  assert.equal((await review()).code,3)
  save('search.csv',data)
  assert.equal((await review()).data.studied,1)
  save('Filters.csv','Filter,Value')
  assert.equal((await review()).code,1)
  unlinkSync(join(dir,'Filters.csv'))
  save('review.json',JSON.stringify({...input,search:[]}))
  assert.equal((await review()).code,1)
  save('review.json',JSON.stringify(input))
  symlinkSync(join(dir,'extra.csv'),join(dir,'orders.csv'))
  assert.equal((await review()).code,1)
})

test('local generation needs explicit consent and refuses duplicate input fields before any request',async()=>{
  const args=['sample-geo','--local','--stdin']
  const denied=await call(args,'{}')
  assert.equal(denied.code,1)
  assert.match(denied.data.error,/confirm/)
  const rejected=await call([...args,'--confirm'],'{"question":"x","question":"y"}')
  assert.equal(rejected.data.reason,'invalid_input')
})

test('invalid amounts or metrics point to the right record without reflecting cell contents',async()=>{
  const bad=demoReview()
  bad.orders[1].revenue='invalid-price'
  const result=await call(['review','--stdin','--lang','en'],JSON.stringify(bad))
  assert.equal(result.code,1)
  assert.deepEqual(result.data.issue,{source:'orders',record:2})
  assert.match(result.data.error,/2/)
  assert.doesNotMatch(JSON.stringify(result),/invalid-price|desk\.example|\p{Script=Han}/u)
  const second=await call(['review','--stdin'],JSON.stringify({...input,search:[{...decodeTable(data).rows[0],clicks:'x'}]}))
  assert.deepEqual(second.data.issue,{source:'search',record:1})
})
