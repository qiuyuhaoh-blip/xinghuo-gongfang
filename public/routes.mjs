export const groups={
 seo:{name:'搜索侦察',label:'SEO',tag:'SEARCH',desc:'关键词、页面诊断与 AI 引用',type:'SEO / GEO'},
 blog:{name:'文章工坊',label:'文章',tag:'EDITORIAL',desc:'选题、大纲、写作与审稿',type:'BLOG'},
 ads:{name:'广告作战室',label:'广告',tag:'PAID MEDIA',desc:'创意、投放诊断与预算测算',type:'ADS'}
}
export const routes={
 story:{name:'从搜索词到文章',icon:'book',g:'blog',steps:['seo-cluster','blog-brief','blog-outline','blog-write','blog-factcheck','blog-seo-check'],goal:'从买家问题出发，先核对现有目标页，再决定是补充旧文还是写新稿。'},
 store:{name:'店铺搜索体检',icon:'compass',g:'seo',steps:['seo-page','seo-technical','seo-schema','seo-geo'],goal:'先核查页面是否便于理解，再检查技术障碍、结构化数据和 AI 引用准备度。'},
 social:{name:'文章转广告',icon:'bolt',g:'ads',steps:['blog-factcheck','blog-repurpose','ads-create','ads-landing'],goal:'保留原文，提取可证实的卖点，形成广告草稿并检查落地页。'},
 campaign:{name:'广告复盘与优化',icon:'chart',g:'ads',steps:['ads-meta','ads-attribution','ads-optimize','ads-test'],goal:'核清数据来源和转化口径，按证据给出优化草案、测试窗口和停止条件。'},
 update:{name:'旧文更新',icon:'quill',g:'blog',steps:['blog-analyze','blog-rewrite','blog-geo','blog-seo-check'],goal:'保留 URL 与已有买家意图，核查文章缺口，生成改稿和发布前检查。'},
 research:{name:'从关键词到站点结构',icon:'compass',g:'seo',steps:['seo-sr-keywords','seo-mk-strategy','seo-mk-architecture'],goal:'从 Semrush 词表筛查机会，按意图排好内容，再安排页面和内链。'},
 snapshots:{name:'从快照到 AI 引用',icon:'gem',g:'seo',steps:['seo-fc-audit','seo-mk-schema','seo-mk-ai'],goal:'读 Firecrawl 快照，核对结构化标记，找出适合被引用的答案。'},
}
export const extensions=[
 ['chatgpt-seo','ChatGPT 搜索检查','页面证据、创作简报与报表解读','seo-page'],
 ['jev-seo','Jev 网站审计','整站规则与证据检查','seo-audit'],
 ['on-page-seo','页面批量诊断','站内页面结构与元数据检查','seo-technical'],
 ['keywordpro','关键词研究','关键词库、搜索意图与机会分析','seo-cluster'],
 ['claude-obsidian','Obsidian 知识库','整理文章资料、归档和关联主题','blog-taxonomy'],
 ['banana-claude','图片创意','画面构思与素材制作简报','ads-create'],
 ['compass','计划与回顾','个人计划与回顾模板','blog-calendar'],
 ['claude-youtube','YouTube 创作','选题、视频结构与频道规划','blog-repurpose'],
 ['youtubepro','视频研究','选题、脚本与封面策划','blog-brief'],
 ['claude-shorts','短视频剪辑','长内容改编与竖屏短视频脚本','blog-repurpose'],
 ['claude-canvas','画布与可视化','整理视觉提纲、分镜与关系图','blog-outline'],
 ['pya','安全审查','独立的代码安全审查项目',null],
 ['claude-repurpose','多渠道改编','长内容拆分和社交分发','blog-repurpose'],
 ['claude-email','邮件营销','邮件策略和内容编排','blog-repurpose'],
 ['flow','FLOW 搜索框架','证据驱动的搜索策略','seo-flow'],
 ['seo-os','SEO 协同办公','面向代理机构的独立应用','seo-plan']
]
export const kinds={draft:'已存草稿',brief:'任务单',quick:'本地快检',engine:'专项脚本',math:'广告测算',codex:'Codex 分析'}
export const stages={draft:'草稿',running:'运行中',review:'待复核',waiting:'待继续',done:'已确认',failed:'未完成',cancelled:'已停止'}
export const popular=['seo-page','blog-write','ads-meta','seo-geo','blog-rewrite','ads-math','seo-audit','blog-outline','ads-create']
