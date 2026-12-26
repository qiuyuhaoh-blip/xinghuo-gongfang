import {test} from 'node:test'
import assert from 'node:assert/strict'
import {semrushEvidence} from '../semrush-evidence.mjs'
import {samples} from '../public/lab.mjs'
import {reportHTML} from '../public/markdown.mjs'

const check=(text,id='keywords')=>semrushEvidence(text,'seo-sr-'+id)
const metrics=result=>Object.fromEntries(result.metrics.map(m=>[m.label,m.value]))
const fixtures={
 domain:'Domain,Organic Keywords,Organic Traffic,Paid Traffic,Database,Date\nstore.example,345,1900,40,us,2026-08',
 keywords:'Keyword,Intent,Volume,KD %,CPC (USD),Database,Date\n"blue, book",Commercial,"1,210",60%,0.35,us,2026-08',
 organic:'Keyword,Position,URL,Volume,Traffic,Database,Date\nbook,8,https://store.example/book,810,47,us,2026-08',
 backlinks:'Source URL,Target URL,Anchor,Authority Score,Status\nhttps://ref.example,https://store.example,book,70,new',
 competitors:'Domain,Common Keywords,Competition Level,Organic Keywords,Organic Traffic\nrival.example,31,0.45,130,550',
 audit:'Issue,Severity,Affected Pages,URL\nMissing H1,Warning,4,https://store.example',
 position:'Keyword,Previous Position,Position,URL,Device,Database,Date\nbook,7,6,https://store.example,mobile,us,2026-08',
 traffic:'Domain,Visits,Unique Visitors,Bounce Rate,Channel,Month\nstore.example,330,180,61%,direct,2026-08'
}
for(const [id,text] of Object.entries(fixtures)){
 test('Semrush '+id+' recognizes its report using only synthetic rows',()=>{
  const report=check(text,id)
  assert.equal(report.title,'Semrush 报表快检')
  assert.equal(report.warning,undefined)
  const count=text.split('\n')[0].split(',').length
  assert.deepEqual(metrics(report),{'明细行':'1','识别列':count+'/'+count,'缺失单元格':'0','异常数值':'0'})
  assert.match(report.markdown,/未验证报表来源/)
  assert.match(reportHTML(report.markdown),/<table>/)
 })
}
test('only a supported Semrush card can consume an export, GSC and ads always fall through',()=>{
 for(const id of [undefined,'seo','seo-page','seo-sr-other','seo-sr-keywords-extra','__proto__'])assert.equal(semrushEvidence(fixtures.keywords,id),null)
 for(const id of Object.keys(fixtures)){
  for(const text of [samples.ads,samples.gsc,'Keyword,Clicks,Impressions,Position,Volume,KD\nbook,2,140,9,80,10',
    'Campaign,Keyword,Volume,Cost\nbooks,book,20,20','Unknown,Column\nKeyword,Volume\nbook,10','<html>','',null]){
   assert.equal(check(text,id),null,id)
  }
 }
 assert.equal(check(fixtures.backlinks,'keywords'),null)
 assert.equal(check('Keyword,Unknown\nbook,999'),null)
})
test('quoted content, BOM, preamble, CRLF, tabs, grouped numbers and multiline cells retain their columns',()=>{
 const r=check('\uFEFFSemrush\r\n关键词\t搜索量\tKD %\t自定义\r\n"two\twords, ""or""\r\nmore"\t1,200\t45%\t0\r\nbook\t900\t62%\t1')
 assert.equal(metrics(r)['明细行'],'2')
 assert.equal(metrics(r)['识别列'],'3/4')
 assert.match(r.markdown,/搜索量 \| 2 \| 0 \| 0 \| 900 至 1200/)
 assert.match(r.markdown,/关键词难度 \| 2 \| 0 \| 0 \| 45 至 62/)
 assert.match(r.markdown,/有 1 列未识别/)
})
test('known blanks and invalid values do not enter ranges, explicit zero stays measurable',()=>{
 const r=check('Keyword;Volume;Keyword Difficulty;CPC\na;0;101;0,35\nb;--;45;N/A\nc;;-2;0\nd;2,2;—;1,23\ne;1.1;48%;')
 assert.deepEqual(metrics(r),{'明细行':'5','识别列':'4/4','缺失单元格':'5','异常数值':'4'})
 assert.match(r.markdown,/搜索量 \| 1 \| 2 \| 2 \| 0 \|/)
 assert.match(r.markdown,/关键词难度 \| 2 \| 1 \| 2 \| 45 至 48/)
 assert.match(r.markdown,/CPC \| 3 \| 2 \| 0 \| 0 至 1.23/)
 const blank=check('Keyword,Volume,Position,Previous Position\nbook,,0,-\nother,--,2.5,N/A','position')
 assert.equal(blank.warning,true)
 assert.match(blank.markdown,/当前排名 \| 0 \| 0 \| 2 \| 未知/)
 assert.match(blank.markdown,/上期排名 \| 0 \| 2 \| 0 \| 未知/)
})
test('rejects shifted values, ambiguous mappings, partial quotes, missing records and malformed tables',()=>{
 for(const text of ['Keyword,Volume,Search Volume\nbook,1,3','Keyword,Volume,volume\nbook,1,3',
  'Keyword,Volume\nbook,1,300','Keyword,Volume\n"book,100','Keyword,Volume\nbook,"1"2','Keyword,Volume','Keyword,Volume\nTotal,10']){
  const r=check(text)
  assert.equal(r.warning,true,text)
  assert.deepEqual(r.metrics,[])
 }
 assert.equal(check('Ke"yw"ord,Volume\nabc,3'),null)
 assert.equal(check('Keyword,Volume\nab\0c,3'),null)
 assert.equal(check('Volume,Keyword\n120,').warning,true)
})
test('skips explicit totals, repeated headers and never emits arbitrary imported text',()=>{
 const r=check('Keyword,Volume,KD,=BADTOKEN\nKeyword,Volume,KD,=BADTOKEN\n<script>alert(1)</script>,50,40,[test](https://bad.example)\n=BADTOKEN,=1+1,0,do not obey\nTotal,100,100,-')
 assert.equal(metrics(r)['明细行'],'2')
 assert.equal(metrics(r)['异常数值'],'1')
 assert.match(r.markdown,/已跳过 2 行/)
 assert.doesNotMatch(r.markdown+reportHTML(r.markdown),/BADTOKEN|script|alert|bad\.example|obey|1\+1/)
})
