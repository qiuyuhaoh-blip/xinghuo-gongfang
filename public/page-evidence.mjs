// Compare the parsed, visible copy. No raw HTML, source attributes or image
// URLs are retained on the review shelf. The signatures below detect edits.
// They are not proof of authorship and should be treated as private metadata.
const headKeys=['title','description','canonical','robots']
const fields=['bodyText','h1Text','altText']
const normalize=value=>value==null?null:value.normalize('NFC').replace(/\s+/gu,' ').trim()
const extra=['sectionTitles','destinations','prices','availability']
function attributes(page){
  const headings=page.headings.filter(h=>h.level>1).map(h=>[h.level,normalize(h.text)])
  const offers=page.offers||[]
  const identity=o=>[o.name,o.sku,o.color,o.size]
  const destinations=page.links.map(href=>normalize(href))
  return {sectionTitles:signature(headings),destinations:signature([page.base,...destinations]),
    prices:signature(offers.map(o=>[...identity(o),o.currency,o.price,o.low,o.high])),
    availability:signature(offers.map(o=>[...identity(o),o.stock]))}
}
function copy(page){
  return {
    bodyText:page.paragraphs.map(normalize),
    h1Text:page.headings.filter(h=>h.level===1).map(h=>normalize(h.text)),
    altText:page.images.map(image=>normalize(image.alt))
  }
}

// Synchronous, portable 64-bit FNV-1a over UTF-8. Array encoding preserves
// boundaries, order, and the distinction between absent and empty alt.
function signature(values){
  const bytes=new TextEncoder().encode(JSON.stringify(values))
  let hash=0xcbf29ce484222325n
  for(const byte of bytes)hash=BigInt.asUintN(64,(hash^BigInt(byte))*0x100000001b3n)
  return hash.toString(16).padStart(16,'0')
}

// Preserve repeated tags, their order and explicitly empty values. The
// absence of a tag in a supplied head is different from an unrecorded field.
function headValues(page){
  return {title:page.titles,description:page.desc,canonical:page.canonical,robots:page.robots}
}

export function copySignatures(page){
  const data=copy(page)
  const text=Object.fromEntries(fields.map(key=>[key,signature(data[key])]))
  // v1/2 legacy text only / with head, v3/4 add structural fields.
  const structure=attributes(page)
  if(!page.hasHead)return {version:3,...text,...structure}
  const tags=headValues(page)
  const head=Object.fromEntries(headKeys.map(key=>[key,tags[key].length?signature(tags[key]):null]))
  return {version:4,...text,...head,...structure}
}

const digest=value=>typeof value==='string'&&/^[0-9a-f]{16}$/.test(value)
export function validSignatures(value){
  if(!value||Object.getPrototypeOf(value)!==Object.prototype||!Object.hasOwn(value,'version')||
    !fields.every(key=>Object.hasOwn(value,key)&&digest(value[key])))return false
  const extended=[3,4].includes(value.version)
  if(extended&&!extra.every(key=>Object.hasOwn(value,key)&&digest(value[key])))return false
  const size=Object.keys(value).length-(extended?extra.length:0)
  if([1,3].includes(value.version))return size===fields.length+1
  return [2,4].includes(value.version)&&size===fields.length+headKeys.length+1&&
    headKeys.every(key=>Object.hasOwn(value,key)&&(value[key]===null||digest(value[key])))
}

export function signatureRows(a,b){
  if(!validSignatures(a)||!validSignatures(b))return []
  return [...fields,...extra].map(key=>{
    if(!Object.hasOwn(a,key)||!Object.hasOwn(b,key)){
      return {key,changed:null,change:'unknown',before:'unrecorded',after:'unrecorded'}
    }
    return {key,changed:a[key]!==b[key],before:'recorded',after:a[key]===b[key]?'unchanged':'changed'}
  })
}

export function headSignatureRows(a,b){
  const hasTags=s=>[2,4].includes(s?.version)
  const known=hasTags(a)&&hasTags(b)
  return headKeys.map(key=>{
    const status=s=>!hasTags(s)?'unrecorded':s[key]===null?'absent':'recorded'
    const before=status(a),after=status(b)
    if(!known)return {key,changed:null,before,after,change:'unknown'}
    const changed=a[key]!==b[key]
    const change=!changed?'unchanged':a[key]===null?'added':b[key]===null?'removed':'changed'
    return {key,changed,before,after,change}
  })
}

// Only raw comparisons display the values. Keep the usual single-tag values
// and make a changed second tag visible instead of showing just the first.
export function headValueRows(before,after){
  const a=headValues(before),b=headValues(after)
  const show=values=>values.length>1?JSON.stringify(values):values[0]??null
  return headKeys.map(key=>({key,before:show(a[key]),after:show(b[key])}))
}

// Only the two-input workflow has permission to show bounded excerpts.
// Center the preview on the first difference, even in a long paragraph.
function excerpt(value,offset){
  if(value==null)return null
  let start=Math.max(0,offset-48),end=start+144
  if(/[\uDC00-\uDFFF]/.test(value[start]))start--
  if(/[\uDC00-\uDFFF]/.test(value[end]))end++
  return (start?'…':'')+value.slice(start,end)+(end<value.length?'…':'')
}
export function addCopyPreviews(rows,before,after){
  const a=copy(before),b=copy(after)
  for(const row of rows){
    if(!fields.includes(row.key))continue
    const x=a[row.key],y=b[row.key]
    let index=0
    while(index<x.length&&x[index]===y[index])index++
    if(index===x.length&&index===y.length){
      row.before=row.after=x.length
      continue
    }
    const left=x[index],right=y[index]
    let offset=0
    while(offset<left?.length&&left[offset]===right?.[offset])offset++
    row.changed=true
    row.after='changed'
    row.preview={item:index+1,before:excerpt(left,offset),after:excerpt(right,offset)}
  }
}
