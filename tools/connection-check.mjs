// Real browser and local server, synthetic exports and account states only.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {crc32} from 'node:zlib'
import {makeApp} from '../server.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const url='https://desk.example/lighting',cutoff='2026-02-01'
const sites=['https://shop.example/','sc-domain:desk.example']
const consent='https://accounts.google.com/o/oauth2/v2/auth?state=synthetic'
const actions=[],failures=[]
let state='idle'
const google={
  environment:()=>({}),
  close(){},
  action(input){
    actions.push(input)
    if(input.action==='start'&&state==='idle'){
      state='waiting'
      return {state,url:consent}
    }
    if(input.action==='status'){
      if(state==='waiting')state='choose'
    }else if(input.action==='select'&&state==='choose'&&input.property===sites[1])state='ready'
    else if(input.action==='disconnect'&&state==='ready')state='idle'
    else throw Error('Unexpected account action')
    return {state,sites,minutes:30,property:state==='ready'?sites[1]:null}
  }
}

// Stored ZIP, assembled in memory. No sample archive is kept on disk.
const word=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b}
const long=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
function archive(single){
  const columns='Clicks,Impressions,CTR,Position'
  const days=Array.from({length:57},(_,i)=>new Date(Date.UTC(2026,0,4+i)).toISOString().slice(0,10)+
    (i>28?',2,10,20%,4':',1,10,10%,4'))
  const tables=[
    ['Filters.csv','Filter,Value\nSearch type,Web (text-based)\nDate,"Jan 4, 2026-Mar 1, 2026"'+(single?'\nPage,'+url:'')],
    ['Chart.csv',['Date,'+columns,...days].join('\r\n')],
    ['Pages.csv','Top pages,'+columns+'\n'+url+',85,570,14.91%,4'+(single?'':'\n'+url+'?omit=fixture,1,11,9.09%,3')]
  ]
  const records=[],directory=[]
  let offset=0
  for(const [file,text] of tables){
    const name=Buffer.from(file),data=Buffer.from(text)
    const fields=Buffer.concat([word(20),Buffer.alloc(8),long(crc32(data)),long(data.length),long(data.length),
      word(name.length),word(0)])
    const row=Buffer.concat([long(0x04034b50),fields,name,data])
    records.push(row)
    directory.push(Buffer.concat([long(0x02014b50),word(20),fields,Buffer.alloc(10),long(offset),name]))
    offset+=row.length
  }
  const index=Buffer.concat(directory)
  const buffer=Buffer.concat([...records,index,long(0x06054b50),long(0),word(tables.length),word(tables.length),
    long(index.length),long(offset),word(0)])
  return {name:single?'page.zip':'site.zip',mimeType:'application/zip',buffer}
}

// Never inherit the operator's preconfigured connector.
delete process.env.XINGHUO_GSC_PROPERTY
delete process.env.XINGHUO_GSC_TOKEN
const dir=mkdtempSync(join(tmpdir(),'connection-check-'))
const server=makeApp({dir,google,model:async()=>{failures.push('Unexpected model call')}})
let browser
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const local='http://127.0.0.1:'+server.address().port+'/'
  browser=await chromium.launch({channel:'chrome',headless:true})
  const context=await browser.newContext({locale:'en-US',serviceWorkers:'block',reducedMotion:'reduce'})
  await context.route('**/*',route=>{
    const req=route.request()
    if(req.url().startsWith(local)&&(req.method()==='GET'||
      req.method()==='POST'&&req.url()===local+'api/google'))return route.continue()
    failures.push('Unexpected request')
    return route.abort()
  })
  const page=await context.newPage()
  page.setDefaultTimeout(6000)
  page.on('pageerror',error=>failures.push(error.message))
  const el=s=>page.locator(s)
  const account=key=>el('[data-google="'+key+'"]').click()
  const search=key=>el('[data-gsc="'+key+'"]').click()
  const remote=el('[data-rv=sync],[data-inspect=sync]')
  await page.goto(local+'#workflow')
  await el('#wfQuick [data-flow=growth]').click()

  const chooser=page.waitForEvent('filechooser')
  await search('pick')
  await (await chooser).setFiles(archive(false))
  await el('#rv-search-summary summary').click()
  assert.deepEqual(await el('.rvSearchMetrics b').allTextContents(),['85','570','14.91%','4'])
  assert.equal(await el('[data-gsc=recent],[data-gsc=compare]').count(),0)
  assert.deepEqual(await el('#rv-search-summary [data-page]').allTextContents(),[url])
  assert.doesNotMatch(await el('#rv-search-summary').innerText(),/omit=fixture/)
  await el('#rv-search-summary [data-page]').click()
  assert.equal(await el('#rv-url').inputValue(),url)

  await el('#rv-zip').setInputFiles(archive(true))
  await search('recent')
  assert.match(await el('.rvReport > small').first().innerText(),/2026-02-01/)
  assert.match(await el('[data-rv-section=search]').innerText(),/28 → 56/)
  await el('[data-rv=cancel]').click()
  assert.equal(await el('#rv-changedAt').inputValue(),'')
  assert.equal(await el('[data-rv=remove-search]').count(),0)
  await el('#rv-changedAt').fill(cutoff)
  assert.equal(await el('#rv-zip-cutoff').inputValue(),cutoff)
  await search('compare')
  await el('[data-rv=apply]').waitFor()
  assert.match(await el('[data-rv-section=search]').innerText(),/28 → 56/)
  await el('[data-rv=cancel]').click()
  await search('clear')
  assert.equal(await el('#rv-search-summary').textContent(),'')
  assert.equal(await el('#rv-changedAt').inputValue(),cutoff)
  assert.equal(await el('[data-rv=remove-search]').count(),0)
  assert.deepEqual(actions,[])

  assert.equal(await remote.count(),0)
  await el('#rv-google summary').click()
  await account('start')
  const link=el('#rv-google a')
  assert.equal(await link.getAttribute('href'),consent)
  assert.equal(await link.getAttribute('target'),'_blank')
  assert.match(await link.getAttribute('rel'),/noreferrer/)
  await account('status')
  await el('#rv-google select').selectOption(sites[1])
  assert.equal(await link.count(),0)
  assert.equal(await remote.count(),0)
  await account('select')
  await el('#rv-google b').waitFor()
  assert.equal(await el('#rv-google select').inputValue(),sites[1])
  for(const selector of ['[data-rv=sync]','[data-inspect=sync]']){
    await el('.rvProvider:has('+selector+') > summary').click()
    await el(selector).waitFor()
  }
  await account('disconnect')
  await el('[data-google=start]').waitFor()
  assert.equal(await remote.count(),0)
  assert.equal(await el('#rv-google select').count(),0)
  assert.equal(await el('#rv-url').inputValue(),url)
  assert.equal(await el('#rv-changedAt').inputValue(),cutoff)
  assert.deepEqual(actions.filter(a=>a.action!=='status'),[
    {action:'start'},{action:'select',property:sites[1]},{action:'disconnect'}
  ])
  for(const a of actions)if(a.action==='status')assert.deepEqual(a,{action:'status'})
  await context.close()
  assert.deepEqual(failures,[])
  console.log('Chrome passed local ZIP summaries, page comparisons, cancellation, mock sign-in and disconnect')
}finally{
  await browser?.close()
  server.closeAllConnections()
  server.close()
  rmSync(dir,{recursive:true,force:true})
}
