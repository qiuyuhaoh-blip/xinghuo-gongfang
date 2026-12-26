// Only these named methods become cards. No downloaded script is loaded or executed.
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'

const packs={
 mk:{provider:'marketing',providerName:'Marketing Skills',stamp:'MKT',repo:'https://github.com/coreyhaines31/marketingskills',needs:'按所给材料分析，实测指标需附相应导出。'},
 fc:{provider:'firecrawl',providerName:'Firecrawl',stamp:'FIRE',repo:'https://www.firecrawl.dev/',needs:'可分析已有抓取结果，或拟定采集方案。牌桌不请求 Firecrawl API，不消耗采集额度。'},
 sr:{provider:'semrush',providerName:'Semrush',stamp:'SEMRUSH',repo:'https://www.semrush.com/',needs:'使用 Semrush 已导出的数据。牌桌支持 CSV 与 TSV 快检，不会登录账户或调用付费查询。'},
 site:{provider:'site',providerName:'站点审稿',stamp:'SITE',repo:'',needs:'需提供目标页内容、可核实的事实和读者问题。缺少来源时先列出待核实项。'}
}

// [card suffix, installed method, title, description, inputs, deliverable, method]
const records=[
 ['mk-audit','seo-audit','流量下滑排查','从流量下降的时间点定位受影响的页面。','变化前后同口径的查询、页面、设备和改版记录','受影响页面、可能原因和逐条验证办法','区分需求变化、排名下降、点击率变化、索引和统计遗漏。逐项列反证，不把同期改版写成已证实的原因。'],
 ['mk-ai','ai-seo','AI 答案引用','找出哪些内容便于 AI 摘录和核验。','目标问题、页面原文、带日期的 AI 答案样本（如有）','可独立引用的答案段落和引用复测表','基于原文给出短答案和证据出处。没有真实回答样本时只评估可引用性，不报告提及率。'],
 ['mk-programmatic','programmatic-seo','批量页面模板','筛出值得独立建页的关键词组合。','词表、页面字段、模板和有代表性的样例','页面分组、模板、去重与不建页条件','逐类判断页面是否提供独有价值，列出内容不足时的合并规则。先抽样核验，再建议规模。'],
 ['mk-schema','schema','富结果标记','用网页可见事实校对 JSON-LD。','页面正文、页面类型和现有标记','标记差异、修订草稿和验证步骤','只映射页面上可查证的字段。缺价格、评价或库存时不补写。区分语法、资格与实际展示。'],
 ['mk-architecture','site-architecture','站点结构地图','将页面关系整理为导航、层级和内链。','页面清单、站点地图、目标页和买家意图','带路径的树状结构、孤页清单及推荐内链','避免自行发明现有网址。标明哪些是建议路径，哪些是已提供的页面，逐条解释链接起点和目的。'],
 ['mk-links','link-building','外链拓展','为有引用价值的页面匹配外链机会。','目标内容、受众和候选来源或外链导出','机会排序、被引用的理由和联系草稿','区分已获链接、提及和待核实候选。只草拟联系内容，不发送，不购买链接。'],
 ['mk-strategy','content-strategy','内容机会排序','按买家问题与已有内容缺口排列选题。','受众、查询词、已有内容、业务目标和约束','主题优先级、承接页面与验证指标','给每个选题指定意图和页面，区分更新与新建。把证据不足的机会列为待验证假设。'],
 ['mk-profile','competitor-profiling','竞品搜索档案','给竞品的定位和证据标上来源与日期。','公开页面样本、日期、市场和竞品名称','竞品档案、证据强度和需核实的差异','核对卖点、目标受众及价格条件，不从排名或广告推断营收。来源过期时标注时间。'],
 ['mk-alternatives','competitors','对比页策划','为替代品与对比型搜索设计页面。','目标查询、两方可验证的差异、用户选择标准','对比页结构、选用场景和公平对照表','按可核实的相同维度比较，说明哪些人适合另一方案。没有证据的差异留空。'],
 ['mk-analytics','analytics','自然流量归因','核对从搜索进入到转化的统计口径。','GA4 报表、渠道定义、事件条件和时间窗口','指标口径、关键断点及复核表','分别核对用户、会话、事件、归因和真实成交。保留时间窗口与去重条件，不强行对齐不同平台。'],
 ['mk-directory','directory-submissions','收录目录筛选','判断产品适合出现在哪些行业目录。','产品类型、市场、候选目录和现有收录情况','适配目录、排除理由与提交内容草稿','检查受众与收录条件，不把付费展示当作自然推荐。不要注册、提交或联系目录。'],
 ['mk-tools','free-tools','引流工具设计','把有搜索需求的问题设计成实用小工具。','目标查询、受众、可提供的数据与实现限制','工具功能、输入输出示例、页面结构和验证法','以使用者能独立完成的任务为起点。提供一组可复算样例和引流验证办法，不估造流量。'],

 ['fc-audit','firecrawl-seo-audit','抓取结果审计','从抓取快照定位标题、层级和收录障碍。','Firecrawl 逐页结果、元数据、链接和采集时间','问题网址、原始证据和复查顺序','核对抓取范围与成功率后再做逐页比较。页面不可抓取与未收录分开描述，不声称已重爬。'],
 ['fc-search','firecrawl-search','搜索结果采样','从搜索结果样本判断意图与内容形态。','带市场、日期、查询词和排名的搜索结果样本','样本分类、搜索意图及内容差距','保留每个结果的来源和位置。区分搜索摘要与实际网页，不能用少量样本推算搜索量。'],
 ['fc-scrape','firecrawl-scrape','网页正文提取','将给定的页面快照整理成可复用的证据。','网页 HTML、Markdown 或 Firecrawl 文档导出','正文、标题、元数据和待查缺口','分开正文、导航、页脚与营销提示，标注原始定位。仅有链接时说明需要快照，不假装已联网读取。'],
 ['fc-intel','firecrawl-competitive-intel','竞品页面变化','对齐两期快照，找出有依据的页面变化。','相同页面的两期抓取、采集日期和市场','前后差异、原句依据和影响假设','核实页面版本、地区和采集差异。只报告可验证变化，无资料时给出采样方案，不启动监控。'],
 ['fc-qa','firecrawl-qa','页面体验复查','核对落地页跳转、导航与移动端问题。','页面抓取、跳转记录、设备与测试证据','问题路径、重现步骤和待实测清单','只记录已有证据中的可重现问题，区分静态快照与交互实测。没有实测不宣布通过。'],

 ['sr-domain','domain_overview','域名概览','读懂一个域名在指定市场的搜索表现。','域名概览、国家库、设备和统计日期','搜索规模、来源构成和变化说明','区分域名、子域名和具体网址。单列自然与付费估算，保留数据库和统计月份。'],
 ['sr-keywords','keyword_research','关键词潜力','比较搜索量、难度和关键词意图。','关键词、搜索量、KD、市场和导出日期','关键词候选、目标页及机会依据','在同一国家库比较 Volume、KD 与意图。缺失数字留空。CPC 和难度都不能代表转化率。'],
 ['sr-organic','organic_research','自然排名机会','找出已有排名、值得更新的页面。','关键词、排名、对应 URL 和时间点','可更新的页面、词页冲突和改进建议','区分估算流量与实测点击。按页面合并意图重复的查询，保留原始位置和网址。'],
 ['sr-backlinks','backlinks_research','外链来源分析','分辨来源域、目标页面和链接状态。','来源域、来源网址、目标网址及增减状态','来源域分布、新增流失与需核查样本','按来源域去重，区分丢失、失效与未核实链接。不得仅凭评分建议拒绝链接。'],
 ['sr-competitors','competitors_research','竞品词差距','对比竞品覆盖与本域名缺失的查询。','竞品及本站相同地区的关键词与排名导出','共有词、缺口、候选目标页和验证顺序','先对齐市场、搜索引擎和时间。未列出的关键词只说明样本未见，不断言完全没排名。'],
 ['sr-audit','site_audit','站点问题清单','从 Site Audit 导出找出共性错误。','审计条目、影响网址、严重程度和抓取范围','按模板合并的问题、样本和复查路径','区分错误、警告、提示及未抓取页面，避免把条目数当成受影响页面数。'],
 ['sr-position','position_tracking','排名变化追踪','对比相同追踪范围内的排名变化。','追踪词、两期位置、地区、设备和对应页面','上升、下降、缺测清单和优先复查页','按同词同设备同地区对齐日期。排名数字变小才是上升，未跟踪或超范围不得填成零。'],
 ['sr-traffic','traffic_overview','访问渠道对比','对比渠道构成和访问趋势。','流量估算、渠道、月份、市场和设备','同口径渠道趋势和需要一方数据验证的结论','分别列出 Visits、Unique Visitors 和渠道占比。样本估算不能当作站内访客、订单或收入。'],

 ['site-review','site-review','站点审稿','检查读者的问题能否在目标页找到有依据的答案。','读者问题、目标页、查询证据和可核实的事实','页面选择、原文与修改稿对照、证据缺口和复查办法','按意图选择一个主页面，逐项列出问题、原句和事实来源。先标待核实的承诺，再给出最小修改与复查指标。不得推定已发布、已收录或已获引用。']
]

function readManifest(path){
 try{return JSON.parse(readFileSync(path,'utf8'))}catch{return null}
}
function marketingPlugin(cache){
 const root=join(cache,'marketingskills/marketing-skills')
 let versions=[]
 try{versions=readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()&&/^\d+\.\d+\.\d+$/.test(d.name)).map(d=>d.name)}catch{}
 for(const version of versions.sort((a,b)=>b.localeCompare(a,'en',{numeric:true}))){
  const dir=join(root,version),source=join(dir,'.codex-plugin','plugin.json')
  const manifest=readManifest(source)
  if(manifest?.name!=='marketing-skills'||manifest.version!==version)continue
  return {dir,version}
 }
 return null
}

export function extraCards(root,cache,inspect){
 const marketing=cache && marketingPlugin(cache)
 return records.map(([suffix,method,title,description,input,output,guide])=>{
  const code=suffix.split('-')[0],id='seo-'+suffix,meta=packs[code],report=code==='sr'
  const dir=code==='mk'&&marketing ? join(marketing.dir,'skills') : code==='fc' ? root : null
  const path=dir && join(dir,method,'SKILL.md')
  const source=path && inspect(path,method) ? path : ''
  return {...meta,id,group:'seo',title,description,input,output,guide,source,available:true,
    version:source&&code==='mk'?marketing.version:'',
    missing:path&&!source?[method]:[],internal:false,
    sourceType:report?'report':source?'manual':'builtin',method,invokeId:id}
 })
}

// Pin each report method to a curated, read-only task. Never feed the connector
// configuration or its operational instructions into the model.
export function reportNotes(skill){
 const row=records.find(([suffix])=>suffix.startsWith('sr-')&&skill.id==='seo-'+suffix)
 if(!row||row[1]!==skill.method)throw Error('没有对应的 Semrush 报表方法。')
 return ['Semrush · '+row[1],'这是用户提供的报表分析任务。没有账户或 API 访问。',row[4],row[6],
  '先注明国家库、设备、时间、单位和行覆盖率。未提供的维度留为未知。把报表估算与 GSC、GA4 实测分开说明。仅凭域名或目标不得生成模拟指标。'].join('\n')
}
