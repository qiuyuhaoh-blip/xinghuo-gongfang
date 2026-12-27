import connection from '../public/review/connection-i18n.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {languages,locale,resolveLocale,setLocale,t} from '../public/i18n.mjs'
import business from '../public/i18n-business.mjs'
import productFacts from '../public/i18n-product-facts.mjs'
import journey from '../public/i18n-journey.mjs'
import diagnostics from '../public/i18n-diagnostics.mjs'
import queries from '../public/i18n-queries.mjs'
import citations from '../public/i18n-citations.mjs'
import outcomes from '../public/i18n-outcomes.mjs'
import shell from '../public/i18n-shell.mjs'
import table from '../public/i18n-table.mjs'
import desk from '../public/desk/i18n.mjs'
import plan from '../public/plan/i18n.mjs'
import tracking from '../public/review/tracking-i18n.mjs'
import inspection from '../public/review/inspection-i18n.mjs'
import follow from '../public/review/follow-i18n.mjs'
import capture from '../public/review/capture-i18n.mjs'
import daily from '../public/review/daily-i18n.mjs'
import review from '../public/review/i18n.mjs'
import geoReview from '../public/review/geo-i18n.mjs'
import ordersReview from '../public/review/orders-i18n.mjs'
import imports from '../public/imports/i18n.mjs'
import workflow from '../public/i18n-workflow.mjs'
import {localizeCatalog,localizeRoutes} from '../public/i18n-catalog.mjs'
import {routes} from '../public/routes.mjs'
import {getCatalog} from '../catalog.mjs'
import {localizedSample} from '../public/workflow-report.mjs'
import {samplePair,compareInputs} from '../public/comparison.mjs'
import {comparisonText} from '../public/comparison-view.mjs'
import {runCLI} from '../guild.mjs'

test('preferred locales respect order, regional variants and explicit choices',()=>{
  assert.deepEqual(Object.keys(languages),['zh-CN','zh-TW','en','ja','ko','es','fr','de','pt-BR'])
  for(const [tag,id] of [['de-CH','de'],['zh_Hant_HK','zh-TW'],['zh-MO','zh-TW'],['en-US','en'],['zh-SG','zh-CN'],['pt-PT','pt-BR'],['fr-ca','fr']]){
    assert.equal(resolveLocale(['xx',tag,'ja']),id)
  }
  assert.equal(resolveLocale(['xx']),'zh-CN')
  assert.equal(setLocale('constructor'),false)
  assert.equal(locale(),'zh-CN')
  setLocale('en')
  assert.ok(t('已填必填项 {0}/{1}','{1}',2).includes('{1}/2'))
  setLocale('zh-CN')
})

test('every translation has all eight alternatives and the expected substitutions',()=>{
  const slots=s=>s.match(/\{\d+\}/g)?.sort()||[]
  for(const dictionary of [shell,table,workflow,queries,citations,outcomes,business,productFacts,journey,diagnostics,desk,plan,imports,review,geoReview,ordersReview,follow,capture,daily,inspection,tracking,connection]){
    for(const [key,values] of Object.entries(dictionary)){
      assert.equal(values.length,8,key)
      for(const value of values){
        assert.ok(value?.trim(),key)
        assert.deepEqual(slots(value),slots(key),key)
      }
    }
  }
})

test('all languages preserve the full catalog, route identities and demo measurements',()=>{
  const cards=getCatalog(),raw=structuredClone(cards)
  assert.equal(cards.length,127)
  for(const lang of Object.keys(languages)){
    setLocale(lang)
    const localized=localizeCatalog(cards,lang)
    assert.deepEqual(localized.map(c=>c.id),cards.map(c=>c.id))
    assert.equal(new Set(localized.map(c=>c.title)).size,127)
    assert.ok(localized.every(c=>c.title&&c.description&&c.input&&c.output))
    for(const [id,route] of Object.entries(localizeRoutes(routes,lang))){
      assert.deepEqual(route.steps,routes[id].steps)
      assert.ok(route.goal&&route.name)
    }
    const {before,after}=samplePair('search',localizedSample('search'))
    const result=compareInputs('search',before,after)
    assert.equal(result.sections.queries.rows.find(r=>r.key==='clicks').after,3,lang)
    assert.equal(result.sections.citations.context.beforeN,2)
    const output=comparisonText(result)
    assert.ok(output.includes(t('复查对比')))
    if(['en','fr','de','ko','es','pt-BR'].includes(lang))assert.doesNotMatch(output,/\p{Script=Han}/u,lang)
  }
  assert.deepEqual(cards,raw)
  setLocale('zh-CN')
})

test('language selection affects the offline report only and does not leak between CLI runs',async()=>{
  async function run(...args){
    const out=[]
    const code=await runCLI(args,{port:-1,stdout:s=>out.push(s),stderr:s=>out.push(s),stdin:Readable.from(['# Title\n\nThe page contains a title.'])})
    return [code,out.join('\n')]
  }
  const [[code,en],[deCode,de],[original,zh]]=await Promise.all([
    run('flow','seo','--raw','--url','https://example.org/','--lang','en'),
    run('compare','search','--sample','--lang','de'),
    run('flow','seo','--sample')
  ])
  assert.deepEqual([code,deCode,original],[0,0,0])
  assert.match(en,/Xinghuo Gongfang/)
  assert.doesNotMatch(de,/\p{Script=Han}/u)
  assert.match(zh,/模拟材料/)
  assert.equal(locale(),'zh-CN')
  assert.equal((await run('flow','search','--sample','--lang','none'))[0],1)
  assert.equal((await run('play','--confirm','--lang','ja'))[0],1)
})

test('agents can discover the same inputs and step IDs in all nine languages',async()=>{
  for(const lang of Object.keys(languages)){
    const lines=[]
    const code=await runCLI(['flows','--lang',lang,'--json'],{port:-1,stdout:v=>lines.push(v),stderr:assert.fail})
    assert.equal(code,0)
    const {workflows:defs,inputRules,exitCodes}=JSON.parse(lines[0])
    assert.equal(exitCodes[3],'waiting')
    assert.equal(inputRules.minImpressions.default,'50')
    assert.deepEqual(inputRules.outcomeFields.allOrNone,['goal','sessions','convertingSessions','outcomeScope'])
    assert.deepEqual(defs.search.steps.map(s=>s.id),['queries','page','answer','citations','review'])
    assert.ok(defs.search.inputs.goal)
    if(!['zh-CN','zh-TW','ja'].includes(lang))assert.doesNotMatch(lines[0],/\p{Script=Han}/u,lang)
    assert.equal(locale(),'zh-CN')
  }
})
