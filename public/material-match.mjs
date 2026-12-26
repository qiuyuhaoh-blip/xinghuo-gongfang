// Never choose a random article or send a library index to the model.
// Only an explicit title/key/URL, a named source or a unique quoted subject
// qualifies. Ambiguous matches stay out of the submission.
const fold=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/gu,' ').trim()
function hasKey(text,key){
 let index=text.indexOf(key)
 while(index!==-1){
  const isPart=c=>/[a-z0-9_-]/i.test(c||'')
  if(!isPart(text[index-1])&&!isPart(text[index+key.length]))return true
  index=text.indexOf(key,index+1)
 }
 return false
}
const normURL=s=>fold(s).split(/[?#]/,1)[0].replace(/\/+$/,'')
export function namedMaterial(goal,lib) {
 const q=fold(goal)
 // An opt-out takes precedence over every title, URL and shorthand.
 if(/請勿|请勿|不要|不使用|無需|不用|不讀取|使わず|使わない|使用しない|読み込まない|除外|사용하지|읽지|제외|don't|do not|never use|ignore |sin usar|sin utilizar|no (?:uses|usar|utilices)|sans |ne pas |n'utilise|nicht |ohne |não |sem usar/i.test(q))return null
 if(!q||/不使用|不用|不要(?:读取|引用|使用|加入|载入|选取|分析|看)|不看|无需|别(?:使用|读取|选)|禁止使用|do not use|without (using )?/i.test(q))return null
 const articles=lib.articles||[],targets=lib.targets||[]
 const quoted=[...q.matchAll(/[《“「"]([^》”」"]{2,190})[》”」"]/gu)].map(m=>fold(m[1]))
 const urls=(q.match(/https?:\/\/[^\s，。、》」"<>]+/g)||[]).map(normURL)
 const articleRequest=/定稿|文章|旧文|这篇|blog|journal|博文|原文|我的稿/.test(q)
 if(urls.length||quoted.length||articleRequest){
  const matches=articles.flatMap((a,i)=>{
   const title=fold(a.title),key=fold(a.key)
   const match=urls.some(u=>u&&u===normURL(a.url))||quoted.includes(title)||quoted.includes(key)||
    (articleRequest&&((title.length>=10&&q.includes(title))||(key.length>6&&hasKey(q,key))))
   return match?[{kind:'articles',index:i,name:a.title}]:[]
  })
  if(matches.length)return matches.length===1?matches[0]:null
 }
 if(/目标页|主题表|主题词|词组|选题表/.test(q)&&quoted.length){
  const hits=targets.flatMap((v,i)=>quoted.some(k=>k===fold(v.topic)||k===fold(v.keyword))?[{kind:'targets',index:i,name:v.topic}]:[])
  if(hits.length)return hits.length===1?hits[0]:null
 }
 if(/从|分析|统计|使用|查看|找出|汇总|研究|依据|根据|利用|用我|检查|筛选|排查|复盘|导入|读取|看看|找出|analyse|analyze|use my|using/i.test(q)&&/\bgsc\b|search console|搜索查询报表|搜索查询数据/i.test(q)&&lib.queries?.length)return {kind:'gsc',name:'GSC · '+lib.queries.length+' 行'}
 return null
}
