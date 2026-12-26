import {test} from 'node:test'
import assert from 'node:assert/strict'
import {routeIntent} from '../public/intent.mjs'
import {getCatalog} from '../catalog.mjs'
import {routes,extensions} from '../public/routes.mjs'

test('recommendations keep a specific goal and start article reuse with facts',()=>{
 const pairs=[
  ['Facebook 花了钱为什么没出单','ads-meta'],['帮我把这篇文章改成广告','blog-factcheck'],['本月广告投放保本 ROAS','ads-math'],
  ['给旧文章做配图','blog-image'],['GSC 展示和点击','seo-google'],['复查整站 SEO','seo-audit'],['Shopify 商品页','seo-shopify'],['文章流量下滑','blog-decay'],['更新文章大纲','blog-rewrite']
 ]
 for(const [q,id] of pairs)assert.equal(routeIntent(q)[0],id,q)
 assert.deepEqual(routeIntent(' '),[])
 assert.deepEqual(routeIntent('我的工作'),[])
})
test('common goals in all nine languages lead to relevant choices without executing tasks',()=>{
 for(const [goal,skill] of [
   ['检查引用','seo-geo'],['核對關鍵字','seo-cluster'],['Audit the meta description','seo-page'],
   ['クリック数を調べる','seo-google'],['광고 예산','ads-budget'],['Comparar las impresiones','seo-google'],
   ['Vérifier les mots-clés','seo-cluster'],['KI-Zitate prüfen','seo-geo'],['Conferir as impressões','seo-google']
 ])assert.equal(routeIntent(goal)[0],skill,goal)
 assert.ok(!routeIntent('Review the meta description').some(id=>id.startsWith('ads-')))
})
test('route steps, related links and local shortcuts point to existing skills',()=>{
 const ids=new Set(getCatalog().map(s=>s.id))
 const check=id=>assert.ok(ids.has(id),id)
 for(const r of Object.values(routes))r.steps.forEach(check)
 for(const row of extensions)if(row[3])check(row[3])
 for(const t of ['点击','广告预算','广告创意测试','文章检查','文章写作','SEO文章改成广告','AI搜索引用','Facebook投放优化','网站体检','文章流量下滑']){
  const result=routeIntent(t)
  assert.ok(result.length<=4&&new Set(result).size===result.length)
  result.forEach(check)
 }
})
