import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {languages,setLocale,t} from '../public/i18n.mjs'
import {auditReports,auditError} from '../public/desk/audit.mjs'
import {targetPanel,shelfPanel,actionPanel} from '../public/desk/dashboard.mjs'
import {localReport} from '../public/workflow-report.mjs'

// The desk includes indirect translations through notify(), btn() and error
// codes. Check the strings at their call sites, not only the dictionary keys.
test('desk copy, error messages and data-entry prompts are present in every UI language',()=>{
  const keys=new Set(['本机分析','公开响应头中的 X-Robots-Tag noindex 或 none 指令，布尔值'])
  for(const section of ['audit','control','dashboard']){
    const source=readFileSync(new URL('../public/desk/'+section+'.mjs',import.meta.url),'utf8')
    for(const [,key] of source.matchAll(/'([^'\n]*\p{Script=Han}[^'\n]*)'/gu))keys.add(key)
  }
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      for(const key of keys){
        const text=t(key,'Lamp',4)
        assert.doesNotMatch(text,/\{\d+\}|undefined/u,lang+' '+key)
        if(['en','ko','es','fr','de','pt-BR'].includes(lang))assert.doesNotMatch(text,/\p{Script=Han}/u,lang+' '+key)
      }
    }
  }finally{setLocale('zh-CN')}
})

test('an end-to-end partial audit shows translated controls and keeps untrusted page text escaped',()=>{
  const url='https://desk.example/'
  const page='<head><title>Reading guide</title></head><body><h1>Desk &lt;lamp&gt;</h1><p>Choose a lamp for a small desk.</p></body>'
  const capture={url,pages:[{url,page},{url:url+'guide',page}],coverage:{attempted:3},errors:[{code:'rate_limited',status:429}]}
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      const jobs=auditReports(capture),{report,input}=jobs[0]
      const site={jobs,capture,overview:true,index:0}
      const display=localReport(report,input)
      const html=targetPanel('')+shelfPanel([{url,at:100}])+actionPanel({site,result:report,display,proposed:true})
      assert.ok(html.includes(t('检查公开网页')),lang)
      assert.ok(html.includes('HTTP 429'),lang)
      assert.ok(html.includes(t('已检查 {0} 页，尝试 {1} 页',2,3)),lang)
      assert.ok(html.includes(t('删除基线')),lang)
      assert.match(html,/Desk &lt;lamp&gt;/)
      assert.doesNotMatch(html,/<lamp>|undefined|\{\d+\}/u)
      if(['en','ko','es','fr','de','pt-BR'].includes(lang))assert.doesNotMatch(html,/\p{Script=Han}/u,lang)
      assert.equal(auditError({code:'unsupported'}),auditError({code:'network'}))
    }
  }finally{setLocale('zh-CN')}
})
