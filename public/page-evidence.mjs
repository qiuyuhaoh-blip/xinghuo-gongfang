// Compare the parsed, visible copy. No raw HTML, source attributes or image
// URLs are retained on the review shelf. The signatures below detect edits.
// They are not proof of authorship and should be treated as private metadata.
const fields=['bodyText','h1Text','altText']
const normalize=value=>value==null?null:value.normalize('NFC').replace(/\s+/gu,' ').trim()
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

export function copySignatures(page){
  const data=copy(page)
  return {version:1,...Object.fromEntries(fields.map(key=>[key,signature(data[key])]))}
}

export function validSignatures(value){
  return !!value&&Object.getPrototypeOf(value)===Object.prototype&&
    Object.keys(value).length===fields.length+1&&Object.hasOwn(value,'version')&&value.version===1&&
    fields.every(key=>Object.hasOwn(value,key)&&typeof value[key]==='string'&&/^[0-9a-f]{16}$/.test(value[key]))
}

export function signatureRows(a,b){
  if(!validSignatures(a)||!validSignatures(b))return []
  return fields.map(key=>({key,changed:a[key]!==b[key],before:'recorded',after:a[key]===b[key]?'unchanged':'changed'}))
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
