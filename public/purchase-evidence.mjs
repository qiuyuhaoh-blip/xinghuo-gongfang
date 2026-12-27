// Extract offer fields only. Never render a document or follow a supplied URL.
const text=x=>['string','number'].includes(typeof x)?String(x).normalize('NFC').replace(/\s+/gu,' ').trim().slice(0,300):''
const list=x=>Array.isArray(x)?x:[x]
const kind=x=>list(x?.['@type']).map(t=>text(t).split(/[/#]/).pop())
export function collectOffers(root,rows){
  const todo=[[root,null]]
  while(todo.length){
    const [value,owner]=todo.pop()
    if(!value||typeof value!=='object')continue
    if(Array.isArray(value)){
      for(let i=value.length-1;i>=0;i--)todo.push([value[i],owner])
      continue
    }
    const types=kind(value)
    const product=types.some(t=>t==='Product'||t==='ProductGroup')?value:owner
    if(types.some(t=>t==='Offer'||t==='AggregateOffer')||owner&&('price' in value||'availability' in value)){
      const spec=list(value.priceSpecification)[0]
      const amount=text(value.price??spec?.price)
      rows.push({
        name:text(product?.name||value.name),sku:text(value.sku||product?.sku),
        color:text(product?.color),size:text(product?.size),
        currency:text(value.priceCurrency??spec?.priceCurrency),
        price:amount&&/^\d+(?:\.\d+)?$/.test(amount)?amount.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,''):amount,
        low:text(value.lowPrice),high:text(value.highPrice),
        stock:text(value.availability?.['@id']??value.availability).split(/[/#]/).pop()
      })
    }
    for(const key of ['@graph','mainEntity','hasVariant','offers','itemListElement','item']){
      if(value[key])todo.push([value[key],product])
    }
  }
}

const phrases=[
  ['availability',/\b(?:available|availability|in stock|out of stock|sold out|backorder|buy .*today)\b|库存|有货|缺货|现货|售罄/iu,/\b(?:in stock|out of stock|sold out|unavailable|backorder)\b|库存|有货|缺货|现货|售罄/iu],
  ['size',/\b(?:how (?:large|long|wide|tall|big)|dimensions?|measurements?|size|length|width|height)\b|尺寸|多长|多大|长度/iu,/\d(?:[\d., ]*)?(?:mm|cm|inches|inch|in\b|ft\b|["″]|厘米|毫米|英寸)/iu],
  ['fit',/\b(?:pierc\w*|(?:are|is)\b.{0,100}\bclip[- ]?ons?|backing|fasten\w*)\b|耳洞|夹式|佩戴/iu,/\b(?:pierc\w*|non[- ]?pierced|clip[- ]?back|clip[- ]?on (?:back|mechanism)|push[- ]?back|post back|butterfly back|screw back)\b|耳洞|背扣|夹式/iu],
  ['delivery',/\b(?:shipping|delive\w*|where can I buy)\b|配送|发货|哪里买/iu,/\b(?:ship(?:s|ped|ping)?|delive\w*|dispatch\w*)\b|配送|发货/iu]
]
const normal=s=>s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function matchOffer(offers,question){
  const q=' '+normal(question)+' '
  // Prefer the most specific identifier. A shared product name must not
  // hide a more specific option or decide between two sizes of one color.
  const score=o=>Math.max(...[o.color,o.size,o.sku,o.name].map(v=>{
    const id=normal(v)
    return id&&(/[\p{Script=Han}]/u.test(id)?q.includes(id):q.includes(' '+id+' '))
      ?id.length:0
  }))
  const scores=offers.map(score)
  const high=scores.reduce((a,b)=>Math.max(a,b),0)
  const matches=offers.filter((_,i)=>high>0&&scores[i]===high)
  if(matches.length===1)return matches[0]
  // Do not select a default product when a buyer specifies a different variant.
  if(offers.length===1&&!/\b(?:variant|color|colour|size|model)\b|款式|型号|颜色/iu.test(question))return offers[0]
}

export function purchaseEvidence(page,question){
  const asks=phrases.filter(([,questionRule])=>questionRule.test(question))
  if(!asks.length)return
  const result={passages:[],unresolved:[],verified:false}
  for(const [field,,evidence] of asks){
    if(field==='availability'){
      const offer=matchOffer(page.offers,question)
      if(offer?.stock){
        const {name,sku,color,size,stock}=offer
        result.offer={name,sku,color,size,stock,basis:'JSON-LD',verified:false}
        // A markup observation cannot establish current inventory.
      }
      result.unresolved.push(field)
      continue
    }
    const index=page.paragraphs.findIndex(p=>evidence.test(p))
    if(index<0){result.unresolved.push(field);continue}
    const p=page.paragraphs[index],start=Math.max(0,p.search(evidence)-100)
    result.passages.push({field,paragraph:index+1,excerpt:p.slice(start,start+280)})
  }
  return result
}

export function purchaseLines(evidence,md,t=k=>k){
  if(!evidence)return []
  const rows=[],o=evidence.offer
  if(o)rows.push('JSON-LD · '+[o.name,o.color,o.size,o.sku,o.stock].filter(Boolean).map(md).join(' · '))
  for(const p of evidence.passages)rows.push('#'+p.paragraph+' · '+md(p.excerpt))
  if(evidence.unresolved.length)rows.push(t('待核对')+' · '+evidence.unresolved.map(id=>t({availability:'款式与实时库存',size:'实际尺寸',fit:'佩戴方式',delivery:'配送范围'}[id])).join(' / '))
  return rows
}
