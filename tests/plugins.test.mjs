import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {getCatalog} from '../catalog.mjs'
import {instructions} from '../runner.mjs'
import {routes} from '../public/routes.mjs'
import {routeIntent} from '../public/intent.mjs'
import {evidenceFor} from '../local-evidence.mjs'
const cards=getCatalog()
test('the extension pack is disjoint, addressable and every preset has known cards',()=>{
 const counts={}
 for(const s of cards.filter(s=>s.provider))counts[s.provider]=(counts[s.provider]||0)+1
 assert.deepEqual(counts,{marketing:12,firecrawl:5,semrush:8,site:1})
 for(const r of Object.values(routes)){
  assert.ok(r.steps.length<=6&&new Set(r.steps).size===r.steps.length)
  assert.ok(r.steps.every(id=>cards.some(s=>s.id===id)))
 }
})
test('separate namespaces for SEO Audit and Marketing Skills, verified plugin versions only',t=>{
 const temp=mkdtempSync(join(tmpdir(),'guild-discovery-'))
 t.after(()=>rmSync(temp,{recursive:true,force:true}))
 const opt={skillsDir:join(temp,'skills'),pluginCache:join(temp,'cache')}
 const write=(path,value)=>{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,value)}
 const manual=(id,body)=>'---\nname: '+id+'\ndescription: fixture\n---\n'+body
 const market=join(opt.pluginCache,'marketingskills','marketing-skills')
 const read=id=>getCatalog(opt).find(c=>c.id===id)
 assert.equal(read('seo-mk-audit').sourceType,'builtin')
 for(const v of ['1.9.0','1.10.0','5.0.0']){
  write(join(market,v,'.codex-plugin/plugin.json'),JSON.stringify({name:v==='5.0.0'?'other':'marketing-skills',version:v}))
  write(join(market,v,'skills/seo-audit/SKILL.md'),manual('seo-audit','extension '+v))
 }
 write(join(opt.skillsDir,'seo/SKILL.md'),manual('seo','original hub'))
 write(join(opt.skillsDir,'seo-audit/SKILL.md'),manual('seo-audit','original audit'))
 const c=getCatalog(opt)
 const extra=read('seo-mk-audit')
 assert.equal(extra.version,'1.10.0')
 assert.equal(extra.sourceType,'manual')
 assert.match(instructions(extra,c),/extension 1\.10\.0/)
 assert.doesNotMatch(instructions(extra,c),/original hub|original audit/)
 assert.match(instructions(read('seo-audit'),c),/original hub/)
 write(join(market,'1.10.0/skills/seo-audit/SKILL.md'),manual('wrong','wrong manual'))
 assert.equal(read('seo-mk-audit').sourceType,'builtin')
 assert.equal(read('seo-audit').sourceType,'manual')
 assert.equal(read('seo-sr-domain').sourceType,'report')
})
test('explicit plugin requests recommend the correct deck, original routes still work',()=>{
 for(const [text,id] of [
  ['用 Marketing Skills 检查富结果','seo-mk-schema'],['从 Firecrawl 快照提取正文','seo-fc-scrape'],
  ['检查 Semrush 的排名变化','seo-sr-position'],['站点审稿','seo-site-review'],['请核对目标页的内容审查依据','seo-site-review'],
  ['检查 Semrush 外链','seo-sr-backlinks'],['Firecrawl SEO审计','seo-fc-audit'],
  ['AI SEO 引用','seo-mk-ai'],['用 GSC 分析关键词','seo-google'],['整站体检','seo-audit']
 ])assert.equal(routeIntent(text)[0],id,text)
})
test('an incompatible report is not credited to a different data provider',()=>{
 const gsc='Top queries,Clicks,Impressions,CTR,Position\nbook,2,20,10%,8'
 assert.equal(evidenceFor({material:gsc},['seo-sr-keywords']).warning,true)
 assert.equal(evidenceFor({material:'Keyword,Volume,KD %\nbooks,50,30'},routes.research.steps).title,'Semrush 报表快检')
 assert.equal(evidenceFor({material:'{"data":[{"markdown":"intro","metadata":{"title":"Book"}}]}'},routes.snapshots.steps).title,'Firecrawl 快照快检')
})
