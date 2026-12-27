// Distinct same-origin destinations in semantic body regions. These are
// source-code observations, not measured visits or proof the links are visible.
const collection=/\/(?:collections?|categories|category|catalog)\/[^/]/i
const product=/\/(?:products?|items?)\/[^/]/i
const article=/\/(?:guides?|articles?|journal|learn|blog)\/[^/]|\/blogs\/[^/]+\/[^/]/i
export function shoppingLinks(doc,url){
  if(!doc.mainLinks)return
  const target=new URL(url),path=target.pathname
  const type=product.test(path)?null:collection.test(path)?'collection':article.test(path)?'guide':null
  if(!type)return
  const products=new Set(),collections=new Set(),earlyChoices=new Set()
  let base
  try{base=doc.base?new URL(doc.base,target):target}catch{return}
  for(const href of doc.mainLinks){
    if(!href||href.length>2000)continue
    try{
      const link=new URL(href,base)
      if(link.origin!==target.origin||link.username||link.password)continue
      const route=link.pathname.replace(/\/+$/,'')
      if(route===path.replace(/\/+$/,''))continue
      if(product.test(route))products.add(route)
      else if(collection.test(route)){
        collections.add(route)
        if(!products.size)earlyChoices.add(route)
      }
    }catch{/* An unresolvable href is not a destination. */}
  }
  return {type,products:products.size,collections:collections.size,...(type==='collection'?{beforeProducts:earlyChoices.size}:{})}
}
