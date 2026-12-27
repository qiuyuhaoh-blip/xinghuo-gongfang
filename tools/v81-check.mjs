// Merchant regressions in a new profile. No account, private files or provider calls.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {crc32,deflateRawSync} from 'node:zlib'
import {makeApp} from '../server.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const target='https://desk.example/reading-lamp'
const other='https://desk.example/floor-lamp'
const content='# Reading lamp\n\nA shielded bulb helps reduce direct glare while reading.'
const errors=[]
const unexpected=async()=>{errors.push('unexpected provider call');throw Error('unexpected provider call')}
const dir=mkdtempSync(join(tmpdir(),'xinghuo-v81-'))
const server=makeApp({dir,model:unexpected,audit:unexpected,sync:unexpected,inspect:unexpected})

const word=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b}
const long=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
// Both exports contain the same single listed page. Only the filter proves
// an exact URL. Distinct terms make accidental reuse visible in the editor.
function report(single,large=false){
  const header='Clicks,Impressions,CTR,Position'
  const entries=[
    ['Filters','Filter,Value\nSearch type,Web\nDate,2026-01-01-2026-01-02\nCountry,USA\nDevice,Mobile'+
      (single?'\nPage,'+target:'')],
    ['Chart','Date,'+header+'\n2026-01-01,1,100,1%,4\n2026-01-02,0,100,0%,6'],
    ['Pages','Top pages,'+header+'\n'+target+',1,200,0.5%,5'],
    ['Queries','Top queries,'+header+'\n'+(single?'shielded reading lamp':'types of lamp')+',1,100,1%,5']
  ]
  if(large){
    entries[2][1]+='\n'+Array.from({length:12},(_,i)=>target+'-'+i+',0,10,0%,4').join('\n')+
      '\n'+target+'?hidden=yes,1,50,2%,5'
    entries[3][1]+='\n'+Array.from({length:999},(_,i)=>
      (i<32?'skip'+i+'@example.invalid':'desk lamp '+i)+',0,10,0%,6').join('\n')
  }
  const local=[],central=[]
  let offset=0
  for(const [filename,csv] of entries){
    const name=Buffer.from(filename+'.csv'),raw=Buffer.from(csv),packed=deflateRawSync(raw)
    const attrs=Buffer.concat([word(20),word(0x800),word(8),long(0),long(crc32(raw)),
      long(packed.length),long(raw.length),word(name.length),word(0)])
    const record=Buffer.concat([long(0x04034b50),attrs,name,packed])
    local.push(record)
    central.push(Buffer.concat([long(0x02014b50),word(20),attrs,Buffer.alloc(10),long(offset),name]))
    offset+=record.length
  }
  const directory=Buffer.concat(central)
  const buffer=Buffer.concat([...local,directory,long(0x06054b50),long(0),word(entries.length),word(entries.length),
    long(directory.length),long(offset),word(0)])
  return {name:'fixture.zip',mimeType:'application/zip',buffer}
}

let browser
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const home='http://127.0.0.1:'+server.address().port
  browser=await chromium.launch({channel:'chrome',headless:true})
  const context=await browser.newContext({locale:'en-US',serviceWorkers:'block',reducedMotion:'reduce',
    viewport:{width:1366,height:800}})
  await context.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin===home&&req.method()==='GET'&&!url.search)return route.continue()
    errors.push('unexpected network request')
    return route.abort()
  })
  await context.routeWebSocket('**/*',socket=>{errors.push('unexpected WebSocket');return socket.close()})
  const page=await context.newPage()
  page.setDefaultTimeout(6500)
  page.on('pageerror',error=>errors.push(error.message))
  const at=selector=>page.locator(selector)
  const field=name=>at('#wf-'+name)
  const growth=()=>at('#wfQuick [data-flow=growth]').click()
  const review=key=>at('[data-rv="'+key+'"]')
  const apply=at('[data-zip-action=apply]')
  const upload=async single=>{
    await at('[data-zip-file]').setInputFiles(report(single))
    await apply.waitFor()
  }
  const waitForField=(key,value)=>page.waitForFunction(([key,value])=>
    document.getElementById('wf-'+key)?.value===value,[key,value])
  const choose=async(button,yes)=>{
    const [type]=await Promise.all([
      page.waitForEvent('dialog').then(async dialog=>{
        if(yes)await dialog.accept()
        else await dialog.dismiss()
        return dialog.type()
      }),
      button.click()
    ])
    assert.equal(type,'confirm')
  }

  // Revisiting Growth review with a different page must never silently
  // replace an old measurement or attach its cutoff to the new target.
  await page.goto(home+'/')
  await field('url').fill(target)
  await growth()
  assert.equal(await at('#rv-url').inputValue(),target)
  assert.equal(await at('.rvTargetNotice').count(),0)
  await at('#rv-changedAt').fill('2026-02-01')
  await review('back').click()
  await field('url').fill(other)
  await growth()
  const notice=at('.rvTargetNotice[role=status]')
  assert.ok((await notice.innerText()).includes(other))
  assert.equal(await at('#rv-url').inputValue(),target)
  await review('keep').click()
  assert.equal(await notice.count(),0)
  assert.equal(await at('#rv-url').inputValue(),target)
  assert.equal(await at('#rv-changedAt').inputValue(),'2026-02-01')
  await review('back').click()
  await growth()
  await choose(review('switch'),false)
  assert.ok(await notice.isVisible())
  assert.equal(await at('#rv-url').inputValue(),target)
  assert.equal(await at('#rv-changedAt').inputValue(),'2026-02-01')
  await choose(review('switch'),true)
  assert.equal(await notice.count(),0)
  assert.equal(await at('#rv-url').inputValue(),other)
  assert.equal(await at('#rv-changedAt').inputValue(),'')

  // Start from the site ZIP, follow the actual page SEO handoff and replace
  // the query breakdown without losing the merchant's existing page copy.
  await page.reload()
  await upload(false)
  await apply.click()
  await waitForField('scope','2026-01-01..2026-01-02 | USA | Mobile | all')
  await at('[data-flow=run]').click()
  await at('[data-flow=continue-seo]').click()
  assert.equal(await field('question').count(),0)
  await field('url').fill(target)
  await field('page').fill(content)
  assert.match(await field('gsc').inputValue(),/types of lamp/)
  await upload(true)
  await choose(apply,false)
  assert.ok(await apply.isVisible())
  assert.equal(await field('page').inputValue(),content)
  assert.match(await field('gsc').inputValue(),/types of lamp/)
  await choose(apply,true)
  await waitForField('scope','2026-01-01..2026-01-02 | USA | Mobile | '+target)
  assert.equal(await apply.count(),0)
  assert.equal(await field('url').inputValue(),target)
  assert.equal(await field('page').inputValue(),content)
  assert.equal(await field('question').count(),0)
  assert.match(await field('gsc').inputValue(),/shielded reading lamp/)
  assert.doesNotMatch(await field('gsc').inputValue(),/types of lamp/)
  await at('[data-flow=run]').click()
  await at('#wfResult').waitFor()

  // A visible error must be inside the viewport, not merely present above
  // the fold. Exercise both remaining required fields on a narrow screen.
  await page.setViewportSize({width:320,height:719})
  await page.reload()
  await upload(true)
  await apply.click()
  await waitForField('url',target)
  for(const [key,value] of [['page',content],['question','How can I reduce glare while reading?']]){
    await at('[data-flow=run]').click()
    const alert=at('#wfError[role=alert]')
    await alert.waitFor()
    await page.waitForFunction(()=>{
      const rect=document.querySelector('#wfError')?.getBoundingClientRect()
      return rect&&rect.top>=0&&rect.bottom<=innerHeight+1&&rect.height>0
    })
    assert.ok((await alert.innerText()).trim())
    assert.equal(await field(key).getAttribute('aria-invalid'),'true')
    assert.equal(await field(key).getAttribute('aria-describedby'),'wfError')
    assert.ok(await field(key).evaluate(node=>document.activeElement===node))
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await field(key).fill(value)
    assert.equal(await alert.textContent(),'')
  }
  await at('[data-flow=run]').click()
  await at('#wfResult').waitFor()
  await page.reload()
  await field('url').waitFor()
  const largeReport=report(false,true)
  await at('[data-zip-file]').setInputFiles(largeReport)
  await at('.zipPages summary').click()
  await at('[data-zip-action=next]').click()
  assert.equal(await at('[data-zip-page]').count(),3)
  await at('[data-zip-action=prev]').click()
  const filter=at('[data-zip-filter]')
  await filter.fill('hidden')
  assert.equal(await at('[data-zip-page]').count(),0)
  await filter.fill(target+'-11')
  assert.equal(await at('[data-zip-page]').count(),1)
  await at('[data-zip-page]').click()
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await apply.click()
  await waitForField('url',target+'-11')
  assert.equal(await field('gsc').inputValue(),'')
  assert.equal(await field('keyword').inputValue(),'')

  // The final action is a file import, not another keystroke. The latest
  // imported document must survive reload, even when replacing an older draft.
  const load=async(key,value)=>{
    await at('[data-file='+key+']').setInputFiles({name:key+'.txt',mimeType:'text/plain',buffer:Buffer.from(value)})
    await waitForField(key,value)
  }
  await load('page',content)
  const stored=()=>page.evaluate(()=>sessionStorage.getItem('xinghuo.session.v8.search'))
  assert.equal(await stored(),null)
  await at('[data-autosave]').check()
  const revised=content+' Test the switch.'
  await load('page',revised)
  await page.reload()
  await at('[data-recover]').click()
  await waitForField('page',revised)
  const csv='Query,Clicks,Impressions,Position\nreading,3,60,8'
  await load('gsc',csv)
  await page.reload()
  await at('[data-recover]').click()
  await waitForField('gsc',csv)
  assert.equal(await field('page').inputValue(),revised)
  const good=await stored()
  await load('gsc','Query,Clicks,Impressions,Position,exportQueries\nreading,3,60,8,1')
  assert.match(await at('.v8Draft [role=status]').innerText(),/Not saved/)
  assert.equal(await stored(),good)
  await at('[data-forget]').click()
  assert.equal(await stored(),null)

  // Source coverage must remain visible after the sanitized CSV is passed
  // to the workflow, and in the machine-readable result.
  await page.reload()
  await at('[data-zip-file]').setInputFiles(largeReport)
  await apply.click()
  await at('[data-flow=run]').click()
  const warning=at('[data-query-coverage]')
  await warning.waitFor()
  assert.match(await warning.innerText(),/1,000/)
  assert.match(await warning.innerText(),/32 rows were omitted/)
  assert.match(await warning.innerText(),/968/)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  const [file]=await Promise.all([page.waitForEvent('download'),at('[data-flow=json]').click()])
  const chunks=[]
  for await(const chunk of await file.createReadStream())chunks.push(chunk)
  const result=JSON.parse(Buffer.concat(chunks))
  assert.equal(result.facts.queries.possibleTruncation,true)
  assert.equal(result.facts.queries.skipped,32)
  assert.doesNotMatch(JSON.stringify(result),/example.invalid|hidden=yes/)
  await context.close()
  assert.deepEqual(errors,[])
  console.log('Chrome passed target switching, searchable ZIP pages, coverage handoff, draft recovery and 320 px validation without external requests.')
}finally{
  await browser?.close()
  server.close()
  server.closeAllConnections()
  rmSync(dir,{recursive:true,force:true})
}
