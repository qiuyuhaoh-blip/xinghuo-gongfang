import test from 'node:test'
import assert from 'node:assert/strict'
import {crc32,deflateRawSync,inflateRawSync} from 'node:zlib'
import {readGSCArchive} from '../public/review/gsc-archive.mjs'
import {fromExport} from '../public/review/gsc-export.mjs'
import {invalid} from '../public/review/input.mjs'

const url='https://desk.example/lighting'
const changedAt='2026-02-01'
const page={url,changedAt}
const columns='Clicks,Impressions,CTR,Position'
const filters=['Filters.csv','Filter,Value\nSearch type,Web\nDate,Last 3 months\nPage,'+url]
const pages=['Pages.csv','Top pages,'+columns+'\n'+url+',57,570,10%,4']
const days=Array.from({length:57},(_,i)=>new Date(Date.UTC(2026,0,4+i)).toISOString().slice(0,10)+',1,10,10%,4')
const dates=['Chart.csv',['Date,'+columns,...days].join('\r\n')]
const required=[pages,dates,filters]
const extras=['Top queries','Country','Device','Search appearance'].map(key=>
  [key+'.csv',key+','+columns+'\nignored,1,10,10%,4'])
const word=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b}
const long=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}

// Generate independent ZIP records in memory. No filesystem or external tools.
function zip(rows=required,method=8,descriptor=0){
  const local=[],central=[]
  let offset=0
  for(const [filename,content] of rows){
    const name=Buffer.from(filename),plain=Buffer.from(content)
    const packed=method===8?deflateRawSync(plain):plain
    const common=Buffer.concat([word(20),word(0x800|(descriptor?8:0)),word(method),long(0)])
    const sizes=Buffer.concat([long(crc32(plain)),long(packed.length),long(plain.length)])
    const lengths=Buffer.concat([word(name.length),word(0)])
    const record=Buffer.concat([long(0x04034b50),common,descriptor?Buffer.alloc(12):sizes,
      lengths,name,packed,...(descriptor===16?[long(0x08074b50)]:[]),...(descriptor?[sizes]:[])])
    local.push(record)
    central.push(Buffer.concat([long(0x02014b50),word(20),common,sizes,lengths,Buffer.alloc(10),long(offset),name]))
    offset+=record.length
  }
  const index=Buffer.concat(central)
  return Buffer.concat([...local,index,long(0x06054b50),long(0),word(rows.length),word(rows.length),
    long(index.length),long(offset),word(0)])
}
const reject=bytes=>assert.rejects(()=>readGSCArchive(bytes),e=>e.code==='invalid_archive'&&e.message===invalid)
const archive=rows=>readGSCArchive(zip(rows))

test('reads UTF-8 CSV by header regardless of names or order and drops ancillary rows',async()=>{
  for(const method of [0,8])for(const descriptor of [0,12,16]){
    const rows=[...extras,...required].reverse().map(([,s],i)=>['table-'+i+'.CSV','\ufeff'+s])
    const data=zip(rows,method,descriptor)
    const padded=Buffer.concat([Buffer.alloc(9),data,Buffer.alloc(7)])
    const tables=await readGSCArchive(padded.subarray(9,-7))
    assert.equal(tables.length,3)
    assert.ok(tables.every(text=>!text.includes('ignored')))
    assert.deepEqual(fromExport(tables,page),fromExport(required.map(r=>r[1]),page))
  }
})

test('simplified Chinese names, headers, quotes, BOM and one shared folder are valid',async()=>{
  const cn='点击次数,展示次数,点击率,平均排名'
  const rows=[['图表.csv',dates[1].replace('Date,'+columns,'日期,'+cn)],
    ['网页.csv',pages[1].replace('Top pages,'+columns,'热门网页,'+cn)],
    ['筛选条件.csv','"筛选条件","值"\n搜索类型,网页\n日期,最近 3 个月\n页面,'+url],
    ['设备.csv','设备,'+cn+'\n手机,0,0,0%,0']]
  const texts=await archive(rows.map(([name,s])=>['数据/'+name,'\ufeff'+s]))
  assert.equal(fromExport(texts,page).rows[0].clicks,28)
})

test('disallows mixed folders, duplicate paths, extra or conflicting table kinds and unsafe filenames',async()=>{
  for(const name of ['../private.csv','/a.csv','..\\a.csv','C:/a.csv','dir/../a.csv','a\0.csv','foo.txt',
    'PAGES.CSV','nested/another/Chart.csv','folder/Chart.csv']){
    await reject(zip([pages,[name,dates[1]],filters]))
  }
  for(const rows of [[...required,['another.csv',filters[1]]],[pages,filters,['other.csv',filters[1]]],
    [...required,['contact.csv','Name,Info\nPrivate,draft']],required.slice(1),[...required,...extras,...extras]]){
    await reject(zip(rows))
  }
})

test('corrupt, encrypted, overlapping and oversize records fail without exposing a file or value',async()=>{
  for(const mutate of [
    (z,c)=>z.writeUInt16LE(1,c+8), (z,c)=>z.writeUInt16LE(99,c+10),
    (z,c)=>z.writeUInt32LE(4_000_001,c+24), (z,c)=>z.writeUInt32LE(0xa1ff0000,c+38),
    (z,c)=>z.writeUInt32LE(1,c+42), (z,c)=>z.writeUInt32LE(0,c+16),
    z=>z.writeUInt16LE(1,6), z=>z[30]^=1, z=>z[44]^=1, z=>z.writeUInt32LE(100,18),
    z=>z.writeUInt16LE(17,z.length-12),z=>z.writeUInt16LE(1,z.length-18),
    (z,c)=>z.writeUInt32LE(0,c+46+Buffer.byteLength(pages[0])+42),
    (z,c)=>{z.writeUInt32LE(1,22);z.writeUInt32LE(1,c+24)}
  ]){
    const z=zip()
    mutate(z,z.readUInt32LE(z.length-6))
    await reject(z)
  }
  const stream=zip(required,8,16)
  stream[stream.readUInt32LE(stream.length-6)-8]^=1
  await reject(stream)
  await reject(zip([pages,dates,['private.csv',Buffer.from([0xff,0xfe])]]))
  await reject(zip().subarray(0,-1))
  await reject(new Uint8Array(8_000_001))
  await reject(null)
})

test('preserves the existing strict comparison of page, period and totals',async()=>{
  const texts=await archive(required)
  assert.throws(()=>fromExport(texts,{...page,url:url+'/another'}))
  const mixed=await archive([[pages[0],pages[1].replace(',57,570',',58,570')],dates,filters])
  assert.throws(()=>fromExport(mixed,page))
})

test('the optional bounded Node inflater preserves browser checks and never receives stored data',async()=>{
  let calls=0
  const inflateRaw=(packed,expected)=>{
    calls++
    const data=inflateRawSync(packed,{maxOutputLength:Math.max(1,expected)})
    assert.equal(data.byteLength,expected)
    return data
  }
  const bytes=zip([...required,...extras],8,16)
  const tables=await readGSCArchive(bytes,{inflateRaw})
  assert.equal(calls,7)
  assert.deepEqual(tables,await readGSCArchive(bytes))
  assert.deepEqual(tables,await readGSCArchive(zip(required,0),{inflateRaw}))
  assert.equal(calls,7)
  for(const bad of [()=>null,()=>Buffer.alloc(1),(_,size)=>new Uint8Array(size),()=>{throw Error('private')}])
    await assert.rejects(()=>readGSCArchive(bytes,{inflateRaw:bad}),e=>e.code==='invalid_archive'&&e.message===invalid)
})

test('binary CLI, preview and app agree. Bad dates, scope and conflicting flags fail closed',async()=>{
  const {runCLI}=await import('../guild.mjs')
  const {openGSCArchive}=await import('../public/review/gsc-import.mjs')
  const {Readable}=await import('node:stream')
  const invoke=async(args,bin=zip([...required,...extras]))=>{
    let out
    const code=await runCLI(['gsc','--stdin','--json',...args],{stdin:Readable.from([bin]),stdout:v=>{out=JSON.parse(v)}})
    assert.equal(code===0,out.ok)
    assert.doesNotMatch(JSON.stringify(out),/ignored|Queries\.csv/)
    return out
  }
  const parsed=await openGSCArchive(zip())
  const measured=await invoke(['--recent'])
  assert.deepEqual(measured.summary,parsed.summary)
  assert.deepEqual(measured.input,parsed.compare({recent:true}))
  assert.equal(measured.input.changedAt,changedAt)
  assert.equal(measured.input.search[0].clicks,28)
  assert.equal((await invoke([])).input,undefined)
  assert.deepEqual((await invoke(['--changed-at',changedAt,'--url',url])).input,{...measured.input,cutoffSource:'provided'})
  for(const args of [['--url',url+'-other'],['--url',''],['--changed-at',''],['--changed-at','2026-02-02'],
    ['--changed-at',changedAt,'--recent'],['--recent','--recent'],['--fetch']])
    assert.equal((await invoke(args)).ok,false)
  for(const bad of [Buffer.from('not a ZIP'),Buffer.alloc(8000001)])assert.equal((await invoke([],bad)).ok,false)
  const site=zip([pages,dates,['Filters.csv',filters[1].split('\nPage,')[0]]])
  assert.equal((await invoke([],site)).summary.kind,'site')
  assert.equal((await invoke(['--recent'],site)).ok,false)
})

test('an inferred historical cutoff remains marked across JSON, evidence merging and report export',async()=>{
  const {openGSCArchive}=await import('../public/review/gsc-import.mjs')
  const {mergeSources,decodeInput}=await import('../public/review/input.mjs')
  const {runReview,reviewText}=await import('../public/review/index.mjs')
  const {savePlan}=await import('../public/review/follow-up.mjs')
  const source=await openGSCArchive(zip())
  const auto=source.compare({recent:true})
  const result=runReview(mergeSources(decodeInput(JSON.stringify(auto)),[{kind:'geo',rows:[]}]))
  assert.equal(result.cutoffSource,'historical')
  assert.match(reviewText(result),/历史分隔日/)
  const storage={getItem:()=>null,setItem(){}}
  assert.throws(()=>savePlan(storage,result))
  const own=source.compare({changedAt})
  assert.doesNotThrow(()=>savePlan(storage,runReview(own)))
  assert.throws(()=>decodeInput(JSON.stringify({...auto,cutoffSource:'other'})))
})

test('ZIP query limits count CSV records, not quoted newlines, and expose no query text',async()=>{
  const {openGSCArchive}=await import('../public/review/gsc-import.mjs')
  const rows=Array.from({length:1000},(_,i)=>'"synthetic\nphrase '+i+'",1,10,10%,4')
  for(const n of [999,1000]){
    const queries=['Queries.csv',['Top queries,'+columns,...rows.slice(0,n)].join('\r\n')]
    const {summary}=await openGSCArchive(zip([...required,queries],0))
    assert.deepEqual(summary.warnings,n===1000?['queries_export_limit']:undefined)
    assert.doesNotMatch(JSON.stringify(summary),/synthetic|phrase/)
    assert.equal(summary.clicks,57)
  }
})
