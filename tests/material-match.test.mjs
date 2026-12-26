import {test} from 'node:test'
import assert from 'node:assert/strict'
import {namedMaterial} from '../public/material-match.mjs'

const articles=[{key:'post-1001',title:'Spring reading club',url:'https://example.org/posts/spring'},{key:'post-1002',title:'A summer walk',url:'https://example.org/posts/summer'}]
const lib={articles,targets:[{keyword:'reading club',topic:'春季书会'}],queries:[{},{}]}
test('selects an explicit known title, Journal key, or canonical URL',()=>{
 for(const q of ['核对《Spring reading club》','根据文章 post-1001 拟广告','分析 https://example.org/posts/spring/?x=1 。']){
  assert.deepEqual(namedMaterial(q,lib),{kind:'articles',index:0,name:articles[0].title})
 }
})
test('never autoloads a guessed, ambiguous or negated article',()=>{
 for(const q of ['检查这篇文章','文章《Spring》','不要使用文章《A summer walk》','检查《A summer walk》和《Spring reading club》','分析 https://another.org/posts/spring','分析文章 post-10012']){
  assert.equal(namedMaterial(q,lib),null)
 }
 assert.equal(namedMaterial('检查《Spring reading club》',{articles:[articles[0],articles[0]]}),null)
})
test('explicit opt-outs beat matches for local article titles across interface languages',()=>{
 for(const phrase of ['不要使用','請勿使用','Do not use','使用しない','사용하지 말 것','No usar','Ne pas utiliser','Nicht verwenden','Não usar']){
  assert.equal(namedMaterial(phrase+' "Spring reading club"',lib),null,phrase)
 }
})
test('matches the quoted target or an explicit request to analyze GSC, not a topic about GSC',()=>{
 assert.equal(namedMaterial('查找目标页“reading club”',lib)?.kind,'targets')
 assert.equal(namedMaterial('分析GSC数据',lib)?.kind,'gsc')
 for(const q of ['写篇文章介绍 GSC','不要读取 GSC 数据','不用 GSC，分析如下内容','GSC 是什么'])assert.equal(namedMaterial(q,lib),null)
 assert.equal(namedMaterial('核对搜索词',lib),null)
 assert.equal(namedMaterial('分析GSC',{}),null)
})
