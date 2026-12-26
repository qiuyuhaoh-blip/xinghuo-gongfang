// Presentation only. All numbers come from the local engine output.
const labels={
  'missing-title':'缺少页面标题，核对 HTML 中的 title 标签。',
  'title-too-short':'标题较短，核对能否明确说明页面内容。',
  'title-too-long':'标题较长，把关键内容放在前面。',
  'duplicate-meta-tags':'头部存在重复标签，请核对模板和页面设置。',
  'missing-meta-description':'缺少摘要描述，请补充页面实际能回答的问题。',
  'meta-description-too-long':'摘要较长，优先保留有助于选择的信息。',
  'missing-h1':'未找到有文字的一级标题，检查主题是否负责显示标题。',
  'multiple-h1':'出现多个一级标题，核对各段标题的层级。',
  'heading-level-skip':'标题存在跳级，复核小节归属。',
  'missing-canonical':'未声明 canonical 规范网址，检查同一内容的主页面。',
  'canonical-points-elsewhere':'canonical 指向其他网址，核对是否需要合并到该页面。',
  'noindex':'源码中有禁止收录的指令，先确认页面是否需要公开收录。',
  'noindex-header':'HTTP 响应头的禁止收录指令',
  'charset-mismatch':'HTTP 响应头与页面字符编码的一致性',
  'missing-charset':'源码中未声明字符编码，另查响应头。',
  'missing-viewport':'缺少移动端视口声明，需实测手机显示。',
  'missing-lang':'没有声明页面语言。',
  'missing-doctype':'缺少文档类型声明。',
  'images-missing-alt':'图片缺少 alt 属性。为内容图补充可见细节，装饰图可使用空值。',
  'images-missing-dimensions':'图片缺少尺寸属性，核实加载时是否发生布局跳动。',
  'first-image-lazy-loaded':'首张图使用延迟加载，若在首屏请核实实际加载时间。',
  'missing-open-graph':'缺少社交分享的标题和预览图。',
  'missing-og-image':'缺少社交分享预览图。',
  'invalid-jsonld':'结构化标记 JSON-LD 无法解析。',
  'links-without-text':'链接缺少可识别的文字说明。',
  'generic-anchor-text':'链接文字较笼统，建议说明点击后能看到什么。',
  'links-to-http':'部分链接使用 HTTP，核实是否有 HTTPS 地址。',
  'mixed-content':'安全页面中引用了非安全资源。',
  'thin-content':'正文较短，请确认买家问题是否得到回答。无需为达到字数而扩写。',
  'title-not-reflected-in-content':'标题与正文表述差异较大，请核对实际主题。',
  'description-not-reflected-in-content':'摘要与正文内容可能不一致，请核对承诺。',
  'meta-refresh-redirect':'页面声明自动跳转，请核对目的地。',
  'placeholder-text':'存在疑似占位文字，请核对正式文案。',
  'url-has-parameters':'当前网址含参数，请核对规范网址。',
  'hreflang-missing-self':'多语言标记缺少当前页面自身的版本。'
};
const levels={Critical:'紧急',High:'高',Medium:'中',Low:'低'};
const value=n=>n===null||n===undefined||n===''?'未知':String(n);
const safe=x=>value(x).replace(/\s+/g,' ').slice(0,250).replace(/[&<>\[\]|`*_\\]/g,c=>'&#'+c.charCodeAt(0)+';');
const metric=(label,n)=>({label,value:value(n)});
function original(raw,lang){
  // Ensure a pasted fence cannot close the evidence block early.
  let size=3;
  for(const m of raw.matchAll(/^ {0,3}(~{3,})/gm))size=Math.max(size,m[1].length+1);
  const fence='~'.repeat(size);
  return '## 原始报告\n\n'+fence+lang+'\n'+raw+'\n'+fence;
}
function seoReport(raw){
  const start=raw.search(/^\s*\{/m);
  let data;
  try { data=JSON.parse(raw.slice(start)); }catch{throw Error('无法解析本机 SEO 检查结果，请检查脚本输出。')}
  if(!data?.summary||!data.facts||!Array.isArray(data.findings))throw Error('本机 SEO 报告缺少检查摘要或证据。');
  const {facts:f,summary:s,findings}=data;
  const skipped=Array.isArray(data.not_checked)?data.not_checked:null;
  const metrics=[metric('已检查',s.checks_run),metric('发现项',s.total),metric('紧急',s.Critical),metric('高优先级',s.High),metric('未检查',skipped?.length)];
  const lines=['# 页面源码检查','仅检查输入的 HTML。没有验证线上访问、Google 收录、排名或购买。',
    '检查项 '+value(s.checks_run)+'　·　发现项 '+value(s.total)+'　·　'+Object.entries(levels).map(([k,l])=>l+' '+value(s[k])).join('　·　'),
    '## 页面证据',
    ['| 项目 | 输入中观察到的内容 |','|---|---|',
      '| 标题 | '+safe(f.title||'未提供')+' |',
      '| 摘要 | '+safe(f.meta_description||'未提供')+' |',
      '| 一级标题 | '+value(f.h1_count)+' 个　'+safe(f.h1?.[0]||'未见文字')+' |',
      '| 规范网址 canonical | '+safe(f.canonical||'未声明')+' |',
      '| 图片 | 共 '+value(f.images?.total)+' 张，缺 alt '+value(f.images?.missing_alt)+' 张，空 alt '+value(f.images?.empty_alt)+' 张 |',
      '| 链接 | 共 '+value(f.links?.total)+' 个，缺少文字 '+value(f.links?.without_text)+' 个 |',
      '| JSON-LD | 共 '+value(f.jsonld_blocks)+' 段，未通过解析 '+value(f.jsonld_invalid)+' 段 |'
    ].join('\n'),'## 按优先级复核'];
  const order=Object.keys(levels);
  const sorted=[...findings].sort((a,b)=>order.indexOf(a.severity)-order.indexOf(b.severity));
  if(!sorted.length)lines.push('本次已运行的检查没有返回问题。请继续核对未覆盖的部分。');
  else lines.push(['| 优先级 | 建议核实 | 原始证据 |','|---|---|---|',...sorted.map(item=>
    '| '+(levels[item.severity]||safe(item.severity))+' | '+(labels[item.id]||safe(item.message||item.id))+' | '+safe(item.evidence)+' |')].join('\n'));
  if(skipped?.length)lines.push('## 本次未检查',skipped.map(item=>{
    const reason=/no response headers/i.test(item.reason)?'未提供 HTTP 响应头':safe(item.reason);
    return '- '+(labels[item.id]||safe(item.id))+'　'+reason;
  }).join('\n'));
  if(!data.headers_available)lines.push('如果使用的是文章定稿或源码片段，请先在完整页面和响应头复核模板项。');
  lines.push(original(raw.slice(start).trim(),'json'));
  return {markdown:lines.join('\n\n'),metrics};
}

const categories={
  'Content Quality':'内容质量','SEO Optimization':'搜索优化','E-E-A-T Signals':'经验与可信度',
  'Technical Elements':'技术要素','AI Citation Readiness':'AI 引用准备度'
};
const advice=[
  [/coverage is thin/i,'检查是否遗漏了读者必须知道的比较依据，优先加入可验证的实例。'],
  [/missing title|missing meta description/i,'核对文章的标题和搜索摘要，检查是否由网站主题生成。'],
  [/no h2/i,'按读者问题增加二级标题，帮助快速定位答案。'],
  [/no internal links/i,'选择与当前问题直接相关的站内商品、集合或指南作为下一步。'],
  [/author attribution/i,'补充可核实的作者或编辑信息。'],
  [/no source citations|evidence|no differentiated/i,'为具体主张补充一手来源、实例或方法，删减没有依据的承诺。'],
  [/no json-ld/i,'检查正式页面是否由主题提供文章结构化标记，避免重复添加。'],
  [/title does not clearly/i,'让标题与文章实际回答的买家问题一致。'],
  [/reader utility/i,'增加可执行的选择步骤或对照示例。']
];
function blogReport(raw){
  const score=raw.match(/^#+\s*Overall Score:\s*(\d+(?:\.\d+)?\s*\/\s*\d+)/im)?.[1];
  if(!score)throw Error('未找到本机 Blog Quality 报告的原始评分。');
  const rows=[...raw.matchAll(/^\|[ \t]*([^|\n]+?)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|/gm)]
    .filter(m=>Object.hasOwn(categories,m[1]));
  const issues=[...raw.matchAll(/^-\s*\[(HIGH|MEDIUM|LOW|CRITICAL)\]\s*(.+)$/gm)];
  const actions=advice.filter(([re])=>issues.some(m=>re.test(m[2]))).map(([,hint])=>'- '+hint);
  const stat=name=>raw.match(new RegExp('^- '+name+': *([0-9,]+)','im'))?.[1];
  const metrics=[metric('原生评分',score),metric('标题数',stat('Headings')),metric('站内链接',stat('Internal links')),metric('站外链接',stat('External links')),metric('图片',stat('Images'))];
  const lines=['# 文章质量检查','本机脚本原始评分 **'+score+'**。只反映当前输入和脚本规则，无法据此判断收录、排名、AI 引用或订单。'];
  if(rows.length)lines.push(['| 项目 | 脚本得分 | 满分 |','|---|---|---|',...rows.map(m=>'| '+categories[m[1]]+' | '+m[2]+' | '+m[3]+' |')].join('\n'));
  lines.push('## 复核建议',actions.length?actions.join('\n'):'对照原始报告中的具体提示，核实目标读者、事实依据和下一步链接。',
    '英文词数和可读性公式对中文可能失真。前置信息、作者、链接和结构化标记还需对照完整发布模板。',original(raw,'markdown'));
  return {markdown:lines.join('\n\n'),metrics};
}

export function engineReport(group,raw){
  if(typeof raw!=='string'||!raw.trim())throw Error('本机脚本未返回报告。');
  if(group==='seo')return seoReport(raw);
  if(group==='blog')return blogReport(raw);
  throw Error('请选择页面或文章原生检查。');
}
