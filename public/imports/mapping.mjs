// Only explicit columns are eligible. Keep event and session names disjoint.
// A report's language may differ from the current user interface.
import {queryHeaders,reportHeaders} from '../lab.mjs'

const metadata={
  sample:['示例','模拟','样例'],
  start:['Start date','From','开始日期','起始日期','開始日期'],
  end:['End date','To','结束日期','截止日期','結束日期'],
  device:['Device type','Session device type','设备','设备类型','裝置','端末','기기','Dispositivo','Appareil','Gerät'],
  path:['Page','Landing page','Landing page URL','Landing page path','URL','Top pages',
    '页面','网页','路径','落地页','落地页路径','着陆页','着陆页路径','登陸頁面','到達網頁','頁面','網頁',
    'ページ','페이지','Página','Seite']
}
const gsc={
  ...metadata,query:queryHeaders,clicks:reportHeaders.clicks,impressions:reportHeaders.imp,
  exportQueries:[],exportOmitted:[],exportPages:[],
  position:reportHeaders.pos,ctr:reportHeaders.ctr,
  market:['Country','Region','国家','国家/地区','市场','國家/地區','国','국가','País','Pays','Land']
}
const journey={
  ...metadata,channel:['Traffic channel','渠道','流量渠道','管道'],
  landingType:['Landing page type','页面类型','落地页类型','頁面類型'],
  sessions:['Landing sessions','会话','会话数','落地会话总数','工作階段','工作階段數'],
  viewedProductSessions:['Sessions with product views','Sessions that viewed a product','Product view sessions',
    '浏览商品的会话','浏览商品的会话数','商品浏览会话数','商品浏览会话','查看商品的会话数'],
  viewedCollectionSessions:['Sessions with collection views','Sessions that viewed a collection','Collection view sessions',
    '浏览集合的会话','浏览集合的会话数','集合浏览会话','集合浏览会话数'],
  anyCommerceSessions:['Sessions with product or collection views','浏览商品或集合的会话（去重）','商品或集合浏览会话数'],
  addToCartSessions:['Sessions with cart additions','Sessions with add to cart','加购会话','加购会话数','添加到购物车的会话数','加入购物车的会话数'],
  checkoutSessions:['Sessions that reached checkout','Sessions reaching checkout','进入结账的会话','结账会话','结账会话数','到达结账页面的会话数'],
  completedSessions:['Sessions that completed checkout','Sessions with purchases','Completed checkout sessions',
    '完成购买的会话','完成结账的会话数','成交会话','购买会话','购买会话数'],
  bounces:['Bounced sessions','跳出会话','跳出会话数','跳出次数'],
  // Recognized to make common exports usable, discarded before mapping.
  productsViewed:['Product views','商品浏览次数'],collectionsViewed:['Collection views','集合浏览次数'],
  pageviews:['页面浏览次数','页面浏览量'],orders:['订单数'],bounceRate:['跳出率'],conversionRate:['转化率']
}
export const dimensions={width:'宽度',length:'长度',height:'高度',depth:'深度',diameter:'直径',thickness:'厚度'}
const productFacts={
  sample:metadata.sample,
  name:['Model','Model name','Product title','Product','Product name','款式','商品名称','款式名称','产品名称'],
  source:['Source ID','Source URL','来源','来源编号','来源网址','来源编号或网址'],
  aliases:['Alias','别名'],options:['Verified options','已核实选项','选项'],
  optionsComplete:['Complete options','全部选项已核实','已核实全部选项','选项完整'],
  unit:['Measurement unit','计量单位','单位'],
  optionTerms:['Options to check','待检查的选项','待核选项']
}
for(const [key,cn] of Object.entries(dimensions)){
  productFacts[key]=[cn]
  for(const unit of ['mm','cm','m','in'])productFacts[key+'_'+unit]=[cn+unit]
}

const normalize=value=>value.normalize('NFKC').trim().toLowerCase().replace(/[\s_().:/-]+/g,'')
function schema(fields){
  const names=new Map()
  for(const [key,aliases] of Object.entries(fields)){
    for(const alias of [key,...aliases])names.set(normalize(alias),key)
  }
  return names
}
const schemas=[
  ['gsc',schema(gsc),['query','clicks','impressions']],
  ['journey',schema(journey),['path','sessions']],
  ['productFacts',schema(productFacts),['name','source']]
]
export function matchColumns(headers){
  const names=headers.map(normalize)
  for(const [kind,lookup,required] of schemas){
    const columns=names.map(name=>lookup.get(name))
    if(required.every(key=>columns.includes(key)))return {kind,columns}
  }
  return null
}

const headers={
  gsc:'Query,Clicks,Impressions,Position,Page,Start date,End date,Market,Device',
  journey:'Landing page path,Sessions,Sessions with product views,Sessions with collection views,Any commerce sessions,Sessions with cart additions,Sessions that reached checkout,Sessions that completed checkout,Bounces,Start date,End date,Channel,Device',
  productFacts:'Name,Source,Options,Options complete,Width,Length,Unit'
}
function makeFiles(content){
  return Object.freeze(Object.fromEntries(Object.entries(headers).map(([kind,header])=>[kind,content(kind,header)])))
}
export const templates=makeFiles((_,header)=>header+'\n')
const examples={
  gsc:['order reading lamp,0,59,6','desk light,2,72,9'].map(row=>row+',/guides/reading,2026-01-29,2026-02-25,UK,mobile,true'),
  journey:['/guides/reading,90,3,8,9,0,0,0,65','/guides/desks,42,12,5,15,4,2,1,7'].map(row=>row+',2026-01-29,2026-02-25,organic,mobile,true'),
  productFacts:['Birch,catalog-A,desk clamp,true,18,,cm,true','Maple,catalog-B,stand|wall mount,false,,32,cm,true']
}
export const samples=makeFiles((kind,header)=>[header+',Sample',...examples[kind]].join('\n')+'\n')
