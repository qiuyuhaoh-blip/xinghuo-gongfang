import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {languages,setLocale} from '../public/i18n.mjs'
import {geoDrop,mountGeoDrop,previewGeoImport} from '../public/review/geo-drop.mjs'
import {citationInsights} from '../public/citation-evidence.mjs'
import {importGeoResponse} from '../public/review/geo-provider.mjs'
import {buyerQuestions} from '../connectors/geo-collect.mjs'

const question=buyerQuestions['lamp-glare'],url='https://desk.example/lighting'
const fixture=path=>readFileSync(new URL('../docs/'+path,import.meta.url),'utf8').match(/^```json\n([\s\S]+?)^```$/m)[1]
const response=fixture('GEO采集.md')
const normalized=importGeoResponse(response,{question})
const [row]=normalized.observations
const batch=(...observations)=>JSON.stringify({question,observations})
const preview=(input,raw=response)=>previewGeoImport(input,raw)
const file=text=>({name:'answer.json',size:Buffer.byteLength(text),arrayBuffer:async()=>Buffer.from(text)})
// Exercise actual event handlers, without a browser, networking or dependencies.
function harness(input={question,url},options={}){
  const node=()=>{
    const actions=new Map()
    return {actions,isConnected:true,textContent:'',innerHTML:'',focus(){},replaceChildren(){this.innerHTML=''},
      addEventListener(name,fn){actions.set(name,fn)},removeEventListener(name){actions.delete(name)},
      setAttribute(){},removeAttribute(){}}
  }
  const card=node(),picker=node(),status=node(),box=node(),applied=[]
  const fields=Object.fromEntries('engine date text panel mode region urls manual links'.split(' ').map(k=>[k,node()]))
  card.querySelector=selector=>({'[data-geo-file]':picker,'[data-geo-status]':status,'[data-geo-preview]':box})[selector]||fields[selector.slice(10,-1)]
  const host={querySelector:selector=>selector==='[data-geo-drop]'?card:null,contains:el=>el===card}
  const controller=mountGeoDrop(host,{getInput:()=>input,apply:update=>applied.push(update),...options})
  const choose=source=>{picker.files=[source];return picker.actions.get('change')()}
  const click=geoAction=>card.actions.get('click')({target:{closest:()=>({dataset:{geoAction}})}})
  const set=(key,value)=>{
    fields[key].value=value
    card.actions.get('input')({target:fields[key]})
  }
  return {controller,choose,click,input,applied,status,box,card,set}
}

test('paste preview respects panel state, changes invalidate it and no plain prose can invent a citation',async()=>{
  for(const engine of ['Google AI Overviews','ChatGPT','Perplexity','Gemini','Copilot']){
    const ui=harness()
    for(const [key,value] of Object.entries({engine,date:'2026-02-03',mode:'Web',region:'GB',text:'Answer with '+url}))ui.set(key,value)
    await ui.click('paste')
    assert.match(ui.box.innerHTML,/尚未核对来源/)
    ui.set('panel','list')
    ui.click('apply')
    assert.equal(ui.applied.length,0)
    await ui.click('paste')
    assert.equal(ui.box.innerHTML,'')
    ui.set('urls',url+'\n'+url+'?utm_source=test\nhttps://desk.example/other\nhttps://other.example/')
    await ui.click('paste')
    for(const label of ['引用目标页','引用本站','其他网站'])assert.ok(ui.box.innerHTML.includes(label))
    ui.click('apply')
    assert.deepEqual(ui.applied[0].observations[0].citations,[url,'https://desk.example/other','https://other.example/'])
    assert.equal(ui.applied[0].observations[0].engine,engine)
    ui.controller.destroy()
  }
})

test('pasted JSON and file input share date validation, preview and duplicate protection',async()=>{
  const ui=harness()
  ui.set('engine','json')
  ui.set('text',response)
  ui.set('date','2026-01-01')
  await ui.click('paste')
  assert.equal(ui.box.innerHTML,'')
  ui.set('date','')
  await ui.click('paste')
  ui.click('apply')
  assert.deepEqual(ui.applied,[normalized])
  Object.assign(ui.input,normalized)
  await ui.choose(file(response))
  assert.equal(ui.box.innerHTML,'')
  assert.match(ui.status.textContent,/1/)
})

test('both published examples produce the same scoped preview without touching the current draft',()=>{
  assert.deepEqual(JSON.parse(response),JSON.parse(fixture('GEO-collection.md')))
  const initial={url,question,page:'# Original',brand:'Demo',orders:[{private:true}]}
  const before=structuredClone(initial)
  const trial=preview(initial)
  assert.deepEqual(trial.patch,normalized)
  assert.deepEqual(Object.keys(trial.patch),['question','observations'])
  assert.deepEqual(initial,before)
  assert.equal(trial.duplicates,0)
  const [group]=citationInsights(trial.added,url)
  assert.equal(group.cited,1)
  assert.equal(group.valid,1)
  assert.deepEqual(group.competitors,[{domain:'guide.example',count:1,withoutTarget:0,together:1,rows:[1]}])
  assert.deepEqual(preview({},batch(row)).patch,normalized)
  assert.throws(()=>preview({}))
  assert.throws(()=>preview({sample:true,question}))
})

test('duplicate copies skip, contradictory records and different questions block the entire batch',()=>{
  const reviewed={...row,correct:true}
  const current={question,observations:[reviewed]}
  const again=preview(current)
  assert.deepEqual(again.patch,current)
  assert.equal(again.duplicates,1)
  const other={...row,id:'resp_another',answer:'Another answer.'}
  const copy={...row,id:undefined,citations:[...row.citations].reverse().map(u=>u+'?gclid=xyz')}
  const mix=preview(current,batch(copy,other,other))
  assert.deepEqual(mix.patch.observations,[reviewed,other])
  assert.equal(mix.duplicates,2)
  const labels={...copy,engine:copy.engine.toUpperCase(),region:' '+copy.region.toUpperCase()+' ',mode:copy.mode.toLowerCase()}
  assert.equal(preview(current,batch(labels)).duplicates,1)
  assert.equal(preview(current,batch({...labels,region:'JP'})).added.length,1)
  assert.throws(()=>preview(current,batch(other,{...row,answer:'Changed'})))
  assert.throws(()=>preview(current,batch({...row,correct:false})))
  assert.throws(()=>preview({...current,question:'Different?'},batch(row)))
  assert.throws(()=>preview({question,observations:[{...row,question:'Other?'}]}))
  assert.throws(()=>preview({question,observations:Array(100).fill(reviewed)},batch(other)))
  assert.deepEqual(current.observations,[reviewed])
})

test('explicit original questions are checked in provider messages and unknown conditions stay unmeasured',()=>{
  const data=JSON.parse(response)
  for(const patch of [{input:'Other question?'},{question:'Other question?'},{input:[{role:'user',content:'Other?'}]}]){
    assert.throws(()=>preview({question},JSON.stringify({...data,...patch})))
  }
  data.input=[{role:'user',content:[{type:'input_text',text:question}]}]
  assert.deepEqual(preview({question},JSON.stringify(data)).patch,normalized)
  assert.deepEqual(citationInsights([{...row,engine:'unknown'}],url),[])
  assert.equal(citationInsights([{...row,region:'none',mode:'unknown'}],url)[0].mode,'未指定')
})

test('previews escape source text in all nine locales, and no draft is applied without confirmation',async()=>{
  try{
    for(const lang of Object.keys(languages)){
      setLocale(lang)
      const ui=harness()
      const hostile={...row,answer:'<img src=x onerror="fail()">\nSee this example.'}
      await ui.choose(file(batch(hostile)))
      assert.match(ui.box.innerHTML,/&lt;img/)
      assert.doesNotMatch(ui.box.innerHTML,/<img|<a href|<script/)
      assert.match(ui.box.innerHTML,/guide\.example/)
      const text=geoDrop()+ui.box.innerHTML+ui.status.textContent
      if(['en','es','fr','ko','de','pt-BR'].includes(lang))assert.doesNotMatch(text,/\p{Script=Han}/u)
      assert.doesNotMatch(text,/\{\d+\}/u)
      assert.equal(ui.applied.length,0)
      ui.click('cancel')
      ui.click('apply')
      assert.deepEqual(ui.applied,[])
      await ui.choose(file(response))
      ui.click('apply')
      ui.click('apply')
      assert.deepEqual(ui.applied,[normalized])
      ui.controller.destroy()
      assert.equal(ui.card.actions.size,0)
    }
  }finally{setLocale('zh-CN')}
})

test('changes during reading or preview, replacement files and unmount prevent stale merges',async()=>{
  const slow=()=>{
    let complete
    const deferred=new Promise(resolve=>{complete=()=>resolve(Buffer.from(response))})
    return [{...file(response),arrayBuffer:()=>deferred},complete]
  }
  const ui=harness()
  const [first,resolveFirst]=slow()
  const loading=ui.choose(first)
  ui.input.question='Different?'
  resolveFirst()
  await loading
  assert.equal(ui.box.innerHTML,'')
  ui.input.question=question
  await ui.choose(file(response))
  ui.input.url=url+'/changed'
  ui.click('apply')
  assert.equal(ui.applied.length,0)
  const [second,resolveSecond]=slow()
  const pending=ui.choose(second)
  await ui.choose(file('{"Sensitive":1}'))
  resolveSecond()
  await pending
  assert.equal(ui.box.innerHTML,'')
  assert.doesNotMatch(ui.status.textContent,/Sensitive/)
  const [third,resolveThird]=slow()
  const hidden=ui.choose(third)
  ui.controller.destroy()
  resolveThird()
  await hidden
  assert.deepEqual(ui.applied,[])
  assert.equal(ui.box.innerHTML,'')
})

test('bad UTF-8, oversized files and repeated imports offer no confirmation action',async()=>{
  const ui=harness(normalized)
  for(const source of [{...file(response),name:'response.txt'},file(response),
    {...file(response),size:2_000_001},{...file(response),arrayBuffer:async()=>Buffer.from([255])}]){
    await ui.choose(source)
    assert.equal(ui.box.innerHTML,'')
    ui.click('apply')
    assert.deepEqual(ui.applied,[])
  }
})

test('a single dropped file previews without navigation, and a second drop cancels the old preview',async()=>{
  const ui=harness()
  let prevented=0
  const drop=files=>ui.card.actions.get('drop')({preventDefault(){prevented++},dataTransfer:{files}})
  await drop([file(response)])
  assert.match(ui.box.innerHTML,/guide\.example/)
  assert.equal(ui.applied.length,0)
  await drop([file(response),file(response)])
  ui.click('apply')
  assert.equal(ui.applied.length,0)
  assert.equal(prevented,2)
  await drop([file(response)])
  ui.click('apply')
  assert.deepEqual(ui.applied,[normalized])
})

test('a declined target confirmation leaves the preview in place and never announces success',async()=>{
  let accepted=false,notifications=0
  const ui=harness({question,url},{apply:()=>accepted,notify:()=>{notifications++}})
  await ui.choose(file(response))
  ui.click('apply')
  assert.equal(notifications,0)
  assert.match(ui.box.innerHTML,/guide\.example/)
  accepted=true
  ui.click('apply')
  assert.equal(notifications,1)
  assert.equal(ui.box.innerHTML,'')
})
