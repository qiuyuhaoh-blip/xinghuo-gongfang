import test from 'node:test'
import assert from 'node:assert/strict'
import {getCatalog} from '../catalog.mjs'
import {capability} from '../public/capabilities.mjs'
import {analyze} from '../public/lab.mjs'
const html='<html><head><meta name="robots" content="noindex"><link rel="alternate" hreflang="en" href="/en"><script type="application/ld+json">{"@type":"Product"}</script></head><body><p>模拟法庭</p><img src="x"><img alt="" src="y"></body></html>'
test('specific checks have different observations on the same input',()=>{
 const checks=['technical','images','schema','ecommerce','hreflang'].map(id=>analyze('seo',html,{skillId:'seo-'+id}))
 assert.equal(new Set(checks.map(r=>r.title)).size,5)
 for(const [i,text] of ['限制收录指令 有','缺少 alt 1','Product','商品实体 有','格式待查 1'].entries())assert.ok(checks[i].markdown.includes(text))
 assert.ok(checks.every(c=>!c.warnings.join('').includes('模拟')))
})
test('every method explicitly describes the execution mode and requirements',()=>{
 const cards=getCatalog()
 for(const s of cards)assert.ok(capability(s).label)
 assert.equal(capability({id:'seo-backlinks'}).mode,'method')
 assert.equal(capability({id:'ads-math'}).ready,false)
 assert.equal(capability({id:'ads-math'},{ads:true}).ready,true)
 assert.equal(capability({provider:'semrush'}).mode,'file')
})
