// A transparent set of local shortcuts. It only proposes a skill, never runs one.
export function routeIntent(raw){
 const q=raw.normalize('NFKC').toLowerCase().trim()
 if(!q)return []
 const out=new Set(),add=(...ids)=>ids.forEach(x=>out.add(x))
 const article=/文章|博客|部落格|指南|文稿|journal|blog|写一篇|长文|記事|ブログ|블로그|게시글|\b(?:articles?|artículos?|artigos?|beitrag|artikel|posts?)\b/.test(q)
 const metadata=/\bmeta[ -]?(?:description|title|tag|robots|descripción|beschreibung|descrição)|メタディスクリプション|메타 설명|网页摘要|頁面描述/.test(q)
 const ads=/投放|广告|廣告|広告|광고|付费|买量|拉新|cpc|roas|cpa|campaign|facebook|instagram|脸书|tiktok|出单|publicité|publicidad|werbung|campaña|campanha|kampagne|annonces?|anzeigen?|an[uú]ncios?|\b(?:ads?|fb)\b/.test(q)||(!metadata&&/\bmeta\b/.test(q))
 const drafting=/写|寫|起草|创意|编写|做几条|文案|设计|生成|執筆|書いて|작성|\b(?:write|draft|escribe|escribir|rédige|rédiger|schreibe|schreiben|escreva|escrever)\b/.test(q)
 if(article&&ads&&/转成|改成|变成|改编|转为|转广告/.test(q))add('blog-factcheck','blog-repurpose','ads-create')
 add(...pluginIntent(q,ads))
 if(ads){
  if(/竞品|竞争对手/.test(q))add('ads-competitor')
  if(/监测|监控|异常/.test(q))add('ads-monitor')
  if(/素材诊断|创意分析|创意疲劳/.test(q))add('ads-creative')
  if(/ab测试|a\/b|实验|测试/.test(q))add('ads-test')
  if(/落地页|着陆页|landing/.test(q))add('ads-landing')
  if(/归因|对账|核对转化|归属/.test(q))add('ads-attribution')
  if(/保本|回本|算一下|计算|测算/.test(q))add('ads-math')
  if(/预算|預算|予算|예산|budget|presupuesto|orçamento|分配|出价/.test(q))add('ads-budget')
  if(/追踪|埋点|pixel|capi|事件/.test(q))add('ads-server-side-tracking')
  if(/广告图|商品图|摄影/.test(q))add('ads-generate','ads-photoshoot')
  if(drafting)add('ads-create')
  if(/计划|策略|规划/.test(q))add('ads-plan')
  const platforms={meta:/facebook|instagram|meta\b|脸书|ins\b|\bfb\b/,google:/谷歌|google/,tiktok:/tiktok|抖音/,youtube:/youtube|油管/,amazon:/amazon|亚马逊/,linkedin:/linkedin|领英/,microsoft:/bing|微软/,apple:/apple|苹果/,pinterest:/pinterest/,reddit:/reddit/,snapchat:/snapchat/,x:/推特|twitter|^x 广告/}
  for(const [k,p] of Object.entries(platforms))if(p.test(q))add('ads-'+k)
  if(/优化|改善|调整/.test(q))add('ads-optimize')
  if(/复盘|汇报|报告/.test(q))add('ads-report')
  add('ads-audit','ads-plan')
 }
 if(article){
  if(/流量下滑|流量下降|衰退/.test(q))add('blog-decay')
  if(/内耗|蚕食|互抢/.test(q))add('blog-cannibalization')
  if(/配图|插图/.test(q))add('blog-image')
  if(/音频|朗读|播客/.test(q))add('blog-audio')
  if(/图表|柱状图|折线图/.test(q))add('blog-chart')
  if(/结构化|schema/.test(q))add('blog-schema')
  if(/排期|日历|一个月|下周/.test(q))add('blog-calendar')
  if(/事实|核查|出处|查证/.test(q))add('blog-factcheck')
  if(/改写|改寫|重写|更新|旧文|润色|リライト|다시 쓰|수정|rewrite|update|reescri|réécri|überarbeit|reescrev/.test(q))add('blog-rewrite')
  if(/大纲|提纲|框架/.test(q))add('blog-outline')
  if(/翻译|译成/.test(q))add('blog-translate')
  if(/选题|规划|策略/.test(q))add('blog-strategy')
  if(/引用|geo\b/.test(q))add('blog-geo')
  if(/审稿|质量|检查|评分/.test(q))add('blog-analyze')
  if(/seo|搜索优化/.test(q)&&!drafting)add('blog-seo-check')
  if(drafting)add('blog-write')
  add('blog-brief','blog-analyze')
 }
 if(/shopify/.test(q))add('seo-shopify')
 if(/站点地图|sitemap/.test(q))add('seo-sitemap')
 if(/hreflang/.test(q))add('seo-hreflang')
 if(/本地搜索|本地seo|本地店铺/.test(q))add('seo-local')
 if(/图片优化|图片seo/.test(q))add('seo-images')
 if(/gsc|点击|點擊|展示|クリック|表示回数|클릭|노출수|搜索表现|search console|\b(?:clicks?|impressions?|clics?|klicks?|impressionen|cliques?|impressões|impresiones)\b/.test(q))add('seo-google')
 if(/词群|选词|关键词|關鍵字|分组|キーワード|키워드|keywords?|palabras? clave|mots?[ -]clés?|suchbegriffe?|palavras?[ -]chave/.test(q))add('seo-cluster')
 if(/结构化|schema|json-ld/.test(q))add('seo-schema')
 if(/引用|인용|출처|\bgeo\b|ai 搜索|ai搜索|ai citations?|citations?|citas? de (?:la )?ia|ki[- ](?:zitate|quellen)|citaç(?:ão|ões)/.test(q))add('seo-geo')
 if(/外链|backlink/.test(q))add('seo-backlinks')
 if(/技术|抓取|索引|收录|性能|收錄|インデックス|색인|noindex|canonical|crawl|indexing|indexación|indexation|indexierung|indexação/.test(q))add('seo-technical')
 if(/整站|全站|网站体检/.test(q))add('seo-audit')
 if(/商品页|集合页|产品页|电商/.test(q))add('seo-ecommerce')
 if(metadata||/页面|頁面|标题|单页|ページ|페이지|\b(?:pages?|páginas?|seite|webseite)\b|https?:\/\//.test(q))add('seo-page')
 if(/seo|搜索/.test(q))add('seo','seo-audit')
 return [...out].slice(0,4)
}

// Explicit provider names take precedence over generic SEO labels. Suggestions
// are based on the user's instruction only, never on text from attachments.
function pluginIntent(q,commercial){
 const candidates=[]
 const add=suffix=>candidates.push('seo-'+suffix)
 const sr=/sem[\s-]?rush|seo-sr-/.test(q)
 const fc=/fire[\s-]?crawl|火爬虫|seo-fc-/.test(q)
 const mk=/marketing[\s-]?skills|营销技能包|seo-mk-/.test(q)
 if(sr){
  const start=candidates.length
  if(/外链|反链|backlinks?|来源域/.test(q))add('sr-backlinks')
  if(/审计|审核|站点问题|体检|site[\s_-]?audit/.test(q))add('sr-audit')
  if(/追踪|跟踪|排名变化|排名波动|position[\s_-]?tracking/.test(q))add('sr-position')
  if(/竞品|对手|差距|缺口|competitor|keyword gap/.test(q))add('sr-competitors')
  if(/自然排名|自然研究|自然搜索|organic/.test(q))add('sr-organic')
  if(/流量|渠道|访问量|traffic/.test(q))add('sr-traffic')
  if(/选词|关键词|词表|难度|搜索量|keyword|\bkd\b/.test(q))add('sr-keywords')
  if(start===candidates.length||/域名概览|domain overview/.test(q))add('sr-domain')
 }
 if(fc){
  const start=candidates.length
  if(/竞品|竞对|对手|变化|变化监测|competitiv/.test(q))add('fc-intel')
  if(/体验|表单|导航|跳转|移动端|qa\b/.test(q))add('fc-qa')
  if(/搜索结果|搜索意图|serp|search\b/.test(q))add('fc-search')
  if(/正文|提取|抽取|scrape/.test(q))add('fc-scrape')
  if(start===candidates.length||/审计|体检|audit/.test(q))add('fc-audit')
 }
 if(!commercial&&(/seo-site-review|site review/.test(q)||(/网站|站点|本站|目标页|落地页/.test(q)&&/审稿|选词|内容审查|核对证据|证据核查/.test(q))))add('site-review')
 if(mk||!commercial){
  if(/信息架构|站点架构|网站架构|站点结构|导航结构|site architecture|孤页/.test(q))add('mk-architecture')
  if(/引流工具|免费工具|free tools?/.test(q))add('mk-tools')
  if(/收录目录|行业目录|目录提交|directory submission/.test(q))add('mk-directory')
  if(/替代品页|对比页|替代方案页|alternatives? pages?/.test(q))add('mk-alternatives')
  if(/竞品档案|竞品画像|competitor profil/.test(q))add('mk-profile')
  if(/自然流量归因|自然搜索归因|ga4 渠道|ga4 分析/.test(q))add('mk-analytics')
  if(/内容优先级|内容机会|选题排序|选题优先级|content strategy/.test(q))add('mk-strategy')
  if(/外链拓展|外联机会|link building/.test(q))add('mk-links')
  if(/ai[- ]?seo|ai 答案|ai答案|答案引用/.test(q))add('mk-ai')
  if(/批量页面|模板建页|programmatic seo/.test(q))add('mk-programmatic')
  if(/富结果|富摘要/.test(q))add('mk-schema')
  if(!sr&&!fc&&/流量下跌|流量掉点|流量骤降/.test(q))add('mk-audit')
 }
 if(mk){
  if(/schema|结构化|json-ld/.test(q))add('mk-schema')
  if(/引用|geo\b/.test(q))add('mk-ai')
  if(/外链|反链/.test(q))add('mk-links')
  if(/策略|选题/.test(q))add('mk-strategy')
  if(/ga4|analytics|统计口径/.test(q))add('mk-analytics')
  if(/程序化/.test(q))add('mk-programmatic')
  if(!candidates.some(s=>s.startsWith('seo-mk-'))||/审计|体检|audit/.test(q))add('mk-audit')
 }
 return candidates
}
