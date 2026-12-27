// A narrow, read-only ZIP reader for a single CSV export. Nothing is extracted
// to disk. Both server-side Node and the offline browser use the same limits.
import {parseCSV} from '../lab.mjs'
import {byteLimit} from '../imports/table.mjs'
import {invalid,requireValid as check} from './input.mjs'
import {isExport,exportQueries} from './gsc-export.mjs'

const totalLimit=8_000_000
const decoder=new TextDecoder('utf-8',{fatal:true})
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)
  return n
})
function crc32(bytes){
  let sum=0xffffffff
  for(const b of bytes)sum=(sum>>>8)^crcTable[(sum^b)&255]
  return (sum^0xffffffff)>>>0
}

function records(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
  // Match the end record and its declared comment, not a magic string in data.
  let end=bytes.length-22
  const min=Math.max(0,end-65535)
  while(end>=min&&(u32(end)!==0x06054b50||end+22+u16(end+20)!==bytes.length))end--
  check(end>=min&&u32(end+4)===0)
  const count=u16(end+10),start=u32(end+16)
  check(count>=3&&count<=16&&u16(end+8)===count&&start+u32(end+12)===end)
  const entries=[],seen=new Set()
  let offset=start,total=0,folder
  for(let i=0;i<count;i++){
    check(offset+46<=end&&u32(offset)===0x02014b50&&u16(offset+34)===0)
    const flags=u16(offset+8),method=u16(offset+10),crc=u32(offset+16)
    const compressed=u32(offset+20),size=u32(offset+24),at=u32(offset+42)
    const nameLength=u16(offset+28),attrs=u32(offset+38)
    const nameEnd=offset+46+nameLength
    const next=nameEnd+u16(offset+30)+u16(offset+32)
    check(nameLength>0&&nameLength<=1024&&next<=end&&at+30<=start)
    // Accept UTF-8, deflate level flags and streamed data descriptors only.
    check((flags&~0x080e)===0&&(method===8||method===0&&compressed===size))
    total+=size
    check(size<=byteLimit&&total<=totalLimit&&size<=Math.max(65536,compressed*256))
    const rawName=bytes.subarray(offset+46,nameEnd)
    const path=decoder.decode(rawName).normalize('NFKC')
    check(!/[\\:\p{Cc}\p{Cf}]/u.test(path)&&!seen.has(path.toLowerCase()))
    seen.add(path.toLowerCase())
    const directory=path.endsWith('/')
    const parts=path.split('/')
    check(parts.length<=2&&parts.every((part,j)=>directory&&j===1||
      part.trim()!==''&&part.trim()!=='.'&&part.trim()!=='..'))
    const root=parts.length===2?parts[0]:''
    folder??=root
    check(folder===root)
    const type=attrs>>>28
    check(type===0||type===(directory?4:8))
    if(directory)check(size===0)
    else check(!(attrs&16)&&/\.csv$/i.test(path))
    entries.push({at,rawName,flags,method,compressed,size,crc,directory})
    offset=next
  }
  check(offset===end)
  // Physical records must cover exactly the region before the directory.
  // Validate local names, sizes and optional descriptors before decompressing.
  entries.sort((a,b)=>a.at-b.at)
  check(entries[0].at===0)
  for(const [i,entry] of entries.entries()){
    const {at,rawName,flags,method,compressed,size,crc}=entry
    const limit=entries[i+1]?.at??start
    const data=at+30+rawName.length+u16(at+28),after=data+compressed
    check(u32(at)===0x04034b50&&u16(at+6)===flags&&u16(at+8)===method&&after<=limit)
    check(u16(at+26)===rawName.length&&rawName.every((b,j)=>b===bytes[at+30+j]))
    for(const [j,value] of [crc,compressed,size].entries()){
      const local=u32(at+14+4*j)
      check(local===value||((flags&8)&&local===0))
    }
    if(flags&8){
      check(limit-after===12||limit-after===16&&u32(after)===0x08074b50)
      check(u32(limit-12)===crc&&u32(limit-8)===compressed&&u32(limit-4)===size)
    }else check(after===limit)
    entry.payload=bytes.subarray(data,after)
  }
  return entries
}

async function inflate({payload,size},inflateRaw){
  // The CLI can supply a bounded zlib adapter without importing Node in the browser.
  if(inflateRaw)return inflateRaw(payload,size)
  // Cap actual output while reading. Never use a ZIP size as evidence that a
  // deflated stream is safe to materialize with Response.arrayBuffer().
  const input=new Blob([payload]).stream()
  const reader=input.pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const out=new Uint8Array(size)
  let used=0
  try{
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      check(used+value.byteLength<=size)
      out.set(value,used)
      used+=value.byteLength
    }
    check(used===size)
    return out
  }finally{
    await reader.cancel().catch(()=>{})
  }
}

const optional=new Map([
  ['queries',['Top queries','热门查询','最热门的查询','热门查询词','最热门的查询词']],
  ['countries',['Country','国家/地区','国家/地域']],
  ['devices',['Device','设备']],
  ['appearance',['Search appearance','Search Appearance','搜索结果呈现','搜索结果呈现方式','搜索结果外观']]
].flatMap(([kind,names])=>names.map(name=>[name,kind])))

function classify(text){
  const header=text.split(/[\r\n]/,1)[0]
  check(header.length>0&&header.length<=8000)
  const fields=parseCSV(header,',')[0]
  check(fields&&fields.every(k=>!k.includes(',')))
  if(isExport(header)){
    if(fields.length===2)return 'filters'
    return ['Date','日期'].includes(fields[0])?'dates':'pages'
  }
  const kind=optional.get(fields[0])
  const tail=fields.slice(1).join(',')
  check(kind&&(isExport('Date,'+tail)||isExport('日期,'+tail)))
  return kind
}

// Return just the original three CSVs. fromExport still verifies the target,
// filters, complete calendar and cross-table totals against the review form.
export async function readGSCArchive(bytes,{inflateRaw,onQueryLimit,onQueries}={}){
  try{
    check(bytes instanceof Uint8Array&&bytes.length<=totalLimit)
    const tables=[],seen=new Set()
    let queries
    for(const record of records(bytes)){
      const data=record.method===8?await inflate(record,inflateRaw):record.payload
      check(data instanceof Uint8Array&&data.length===record.size&&crc32(data)===record.crc)
      if(record.directory)continue
      const text=decoder.decode(data)
      const kind=classify(text)
      check(!seen.has(kind))
      seen.add(kind)
      if(['filters','pages','dates'].includes(kind))tables.push(text)
      // Count records without retaining query text or counting quoted newlines.
      if(kind==='queries'&&onQueries)queries=exportQueries(text)
      else if(kind==='queries'&&onQueryLimit){
        let quoted=false,rows=0,content=false
        for(const c of text+'\n'){
          if(c==='"')quoted=!quoted
          if(!quoted&&(c==='\r'||c==='\n')){
            if(content&&++rows>1000){onQueryLimit();break}
            content=false
          }else if(c.trim())content=true
        }
      }
    }
    check(tables.length===3)
    if(queries){
      onQueries(queries)
      if(queries.queryCount>=1000)onQueryLimit?.()
    }
    return tables
  }catch{
    throw Object.assign(Error(invalid),{code:'invalid_archive'})
  }
}
