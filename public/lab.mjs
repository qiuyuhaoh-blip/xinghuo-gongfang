import {collectOffers} from './purchase-evidence.mjs'
import {canonicalEvidence,languageBundle,languageEvidence,reviewProducts} from './specialist-evidence.mjs'

// Local, deterministic checks. No page loads, dynamic HTML or external dependencies.
export const samples = Object.freeze({
  seo: `<!doctype html>
<html lang="en"><head>
<title>Reading lamps for your desk | 模拟店铺</title>
<meta name="description" content="Compare two adjustable reading lamps by base size and desk space.">
<link rel="canonical" href="https://example.com/reading-lamps">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"CollectionPage","name":"Reading lamps"}</script>
</head><body><main><h1>Reading lamps</h1>
<p>Measure your desk before choosing a lamp.</p>
<img src="/front.jpg" alt="Reading lamp with a round base"><img src="/back.jpg">
<a href="/products/round">See the round base</a>
</main></body></html>`,
  gsc: `Top queries,Clicks,Impressions,CTR,Position
模拟 · desk lamps,15,590,2.54%,6.9
模拟 · lamps for small desks,0,325,0%,5.4
模拟 · desk lamp with a round base,3,237,1.27%,14.8
模拟 · reading lamps for a study,2,93,2.15%,26.5`,
  blog: `# 阅读灯怎么选？（模拟草稿）

先量桌面的空余宽度，再比较灯座大小。所有款式都能保证不占空间吗？

## 对照底座照片

从正面很难看出底座占用的空间。可以用同一角度的俯视图，比较不同底座的大小。

## 确认安装条件

下单前请核实尺寸、重量与退换条件。[查看阅读灯系列](/reading-lamps)`,
  ads: `Campaign,Platform,Currency,Amount spent,Impressions,Link clicks,Landing page views,Adds to cart,Purchases,Purchases conversion value
模拟 · 春季系列,Meta,USD,60,4000,120,101,9,3,156
模拟 · 书架系列,Meta,USD,45,3000,72,36,4,0,0
模拟 · 阅读灯系列,Meta,USD,35,2550,51,45,3,1,52`
});

const short = (s, max = 96) => {
  const t = String(s ?? '').replace(/\s+/gu, ' ').trim();
  const chars=Array.from(t.slice(0,max*2+2));
  return chars.slice(0,max).join('') + (chars.length>max ? '…' : '');
};
// User input is data even if the exported Markdown is later rendered as HTML.
const quote = (s, max) => short(s, max).replace(/[\\`*_{}\[\]()<>|~!&#]/g, c => '&#' + c.charCodeAt(0) + ';');
const ratio = (n,d) => n != null && d > 0 ? n / d : null;
const fmt = (n, digits = 2) => Number.isFinite(n) ? n.toLocaleString('en-US', {maximumFractionDigits:digits}) : '未知';
const pct = n => Number.isFinite(n) ? (n > 0 && n < 0.00005 ? '<0.01%' : (n * 100).toFixed(2) + '%') : '未知';
const multiple = n => Number.isFinite(n) ? n.toFixed(2) + '×' : '未知';
const sum = (rows,key) => rows.length && rows.every(r => Number.isFinite(r[key])) ? rows.reduce((n,r) => n+r[key],0) : null;
const lower = s => (s || '').normalize('NFKC').toLowerCase().trim();
const norm = s => lower(s).replace(/[\s_\-./（）():：]+/gu,'');
const count = s => [...s].length;
const list = rows => rows.map(line => '- ' + line).join('\n');
const table = (cols, rows) => [
  '| ' + cols.join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|',
  ...rows.map(row => '| ' + row.join(' | ') + ' |')
].join('\n');

function result(title, metrics, content, warnings, opts) {
  const notes = [...new Set(warnings)];
  const context = [['任务', opts.title], ['目标页', opts.url], ['目标词',opts.keyword], ['目标',opts.goal]]
    .filter(([,v]) => String(v ?? '').trim()).map(([k,v]) => k + '　' + quote(v,180));
  const values = metrics.map(([label,value]) => ({label,value:String(value)}));
  const markdown = ['# '+title, ...context, values.map(v => v.label+' '+v.value).join('　·　'), ...content,
    ...(notes.length ? ['## 数据边界', list(notes)] : [])].join('\n\n');
  return {title, metrics:values, markdown, warnings:notes};
}

// Keep aliases exact. In particular, rates, conversion value, results and clicks
// are different columns. Binding "results" to purchases would inflate sales.
// The export locale can differ from the interface language. Match query
// fields explicitly so page, date and device reports cannot supply keywords.
const queryHeaders = [
  'Top queries','Query','Queries','Search query','Keyword',
  '热门查询','热门搜索查询','查询','查询字词','搜索查询','关键词','关键字','示例主查询',
  '熱門查詢','熱門搜尋查詢','熱門查詢項目','查詢','查詢字詞','搜尋查詢','關鍵字','關鍵詞',
  '上位のクエリ','検索クエリ','クエリ','人気のクエリ',
  '인기 검색어','상위 검색어','검색어','검색 쿼리','쿼리',
  'Consultas principales','Principales consultas','Consultas más frecuentes','Consulta','Consultas',
  'Requêtes les plus fréquentes','Requêtes principales','Principales requêtes','Requêtes','Requête',
  'Häufigste Suchanfragen','Häufige Suchanfragen','Top-Suchanfragen','Suchanfragen','Suchanfrage',
  'Principais consultas','Consultas mais frequentes','Principais pesquisas','Pesquisas','Consulta de pesquisa'
];
const queryNames = new Set(queryHeaders.map(norm));
const alias = {
  dim:[...queryHeaders,'Top pages','Page','Pages','Landing page','热门网页','熱門網頁','网页','页面','網頁','頁面',
    '上位のページ','ページ','인기 페이지','상위 페이지','페이지','Páginas principales','Páginas','Página',
    'Pages les plus populaires','Pages les plus fréquentes','Pages principales','Häufigste Seiten','Die häufigsten Seiten','Seiten','Seite','Principais páginas',
    'URL','Date','日期','日付','날짜','Fecha','Datum','Data','Country','国家/地区','國家/地區','国','국가','País','Pays','Land',
    'Device','设备','裝置','デバイス','기기','Dispositivo','Appareil','Gerät'],
  imp:['Impressions','Impression','Impr.','Total impressions','展示','展示次数','展示量','曝光','曝光量','曝光次数','曝光數','曝光次數','显示次数','顯示次數','主查询GSC展示（仅可见行）',
    '表示回数','合計表示回数','노출수','총 노출수','Impresiones','Impressionen','Impressões'],
  clicks:['Clicks','Clicks (all)','Total clicks','点击','点击量','点击次数','点击次数（全部）','点击量（全部）','总点击次数','點擊次數','點擊數','點擊','主查询GSC点击（仅可见行）',
    'クリック数','合計クリック数','클릭수','총 클릭수','Clics','Klicks','Cliques'],
  pos:['Average position','Position','平均排名','平均位置','排名','主查询GSC平均位置','掲載順位','平均掲載順位','順位',
    '게재순위','평균 게재순위','순위','Posición','Posición media','Position moyenne','Durchschnittliche Position','Durchschnittliche Platzierung','Posição','Posição média'],
  ctr:['CTR','Click through rate','点击率','平均点击率','點閱率','點擊率','クリック率','클릭률'],
  campaign:['Campaign name','Campaign','Ad set name','Ad name','Ad group','Campaign ID','Name','广告系列名称','广告系列','广告活动','广告活动名称','广告组名称','广告名称','广告计划','推广计划','广告','名称'],
  spend:['Amount spent','Spend','Spent','Cost','Ad spend','Total cost','花费金额','花费','已花费金额','消耗','金额','费用','广告花费','总费用','总花费','广告消耗','總花費','花費金額'],
  currency:['Currency','Currency code','Account currency','币种','货币','帐号币种','账户币种','账户货币','货币代码','帳戶幣別','幣別'],
  platform:['Platform','Channel','Publisher platform','Source','平台','渠道','发布平台'],
  window:['Attribution setting','Attribution window','归因设置','归因窗口','归因期'],
  link:['Link clicks','Outbound clicks','Destination clicks','Clicks (destination)','链接点击次数','链接点击量','链接点击','出站点击次数','连结点击次数','連結點擊次數','外链点击次数','目标页面点击次数'],
  lp:['Landing page views','Landing page view','LPV','落地页浏览量','落地页浏览次数','着陆页浏览量','落地页访问量','登陆页面浏览量'],
  cart:['Add to cart','Adds to cart','Website adds to cart','ATC','加入购物车','加入购物车次数','加购','加购次数','网站加入购物车次数'],
  purchases:['Purchases','Purchase','Website purchases','Orders','Website orders','购买','购买次数','网站购买次数','网站购物次数','购物次数','购物','订单数','订单','成效购买次数','購買次數'],
  conv:['Conversions','Conversion','转化次数','转化','转化量','转化数','轉換次數'],
  purchaseValue:['Purchase conversion value','Purchases conversion value','Website purchases conversion value','Purchases value','Purchase value','Sales revenue','购买转化价值','网站购买转化价值','购物转化价值','购物转化金额','购买金额','订单金额','購買轉換值'],
  revenue:['Conversion value','Conv. value','Revenue','Sales','Total conversion value','转化价值','转化金额','收入','销售额','营收','总转化价值']
};
function header(s, key) {
  if (['spend','purchaseValue','revenue'].includes(key)) {
    s = s.replace(/\s*[\[(（][a-z]{3}[\])）]\s*$/i,'');
  }
  return norm(s);
}
function mapping(headers) {
  const idx = {};
  for (const [key,names] of Object.entries(alias)) {
    const normalized = headers.map(h=>header(h,key));
    for (const name of names) {
      const at = normalized.indexOf(norm(name));
      if (at >= 0) { idx[key]=at; break; }
    }
  }
  return idx;
}

function parseCSV(text,sep) {
  const records = [];
  let cell='', row=[], quoted=false;
  function endRow() {
    row.push(cell.trim());
    if (row.some(Boolean)) records.push(row);
    if (records.length>25001) throw Error('单次最多处理 25,000 行，请按时间或账户拆分文件。');
    row=[];cell='';
  }
  for(let i=0;i<text.length;i++) {
    const ch=text[i];
    if (ch==='"' && quoted && text[i+1]==='"') {cell+='"'; i++;}
    else if (ch==='"' && (quoted || !cell.trim())) quoted=!quoted;
    else if (!quoted && ch===sep) {row.push(cell.trim()); cell='';if(row.length>300)throw Error('表格列数过多，请仅保留分析需要的字段。');}
    else if (!quoted && (ch==='\n'||ch==='\r')) endRow();
    else cell+=ch;
  }
  if(quoted)throw Error('CSV 的引号未闭合，请核对导出文件。');
  endRow();
  return records;
}

function detect(text,group) {
  // Google exports can carry a report title and date before the header.
  const lines = text.split(/\r\n?|\n/,9);
  for (let n=0;n<lines.length;n++) {
    const line=lines[n];
    if(line.length>8000 || /<[a-z!][^>]*>/i.test(line)) continue;
    for(const sep of [',','\t',';']) {
      if(!line.includes(sep))continue;
      let cells;
      try {cells=parseCSV(line,sep)[0]}catch{continue}
      if(!cells?.length)continue;
      const idx=mapping(cells);
      if (Object.keys(idx).length<2)continue;
      const ads=idx.spend!=null || idx.purchases!=null || idx.conv!=null || idx.campaign!=null;
      const gsc=idx.dim!=null && (idx.imp!=null || idx.clicks!=null || idx.pos!=null);
      if(group==='probe'){
        if(gsc)return true;
        continue;
      }
      if(!gsc&&!ads){
        if(idx.imp!=null&&idx.clicks!=null&&group==='seo')throw Error('请补充查询、日期或页面列，才能定位搜索机会。');
        continue;
      }
      if(group==='seo' && ads && (idx.spend!=null||!gsc))throw Error('输入看起来是广告导出，请切换到广告快检。');
      if(group==='ads' && !ads)throw Error('没有找到广告花费或转化列。请使用广告平台导出的 CSV。');
      if(group==='seo' && (!gsc||idx.clicks==null||idx.imp==null))throw Error('搜索快检需要查询或网页、点击次数、展示次数三列。');
      if(group==='ads' && idx.spend==null)throw Error('请提供花费列，例如 Amount spent、Cost 或花费金额。');
      const [headers,...rows]=parseCSV(text.split('\n').slice(n).join('\n'),sep);
      if(group==='seo'){
        const names=headers.map(norm);
        const ambiguous=keys=>names.filter(h=>keys.has(h)).length>1;
        if(ambiguous(queryNames)||['imp','clicks','pos'].some(k=>ambiguous(new Set(alias[k].map(norm))))) {
          throw Error('有重复列名，请检查表头并只保留同一口径的一组数据。');
        }
      }
      return {headers,rows,idx,sep,search:group==='seo'};
    }
  }
  return null;
}

// Header-only check for misplaced exports, without parsing the whole page as CSV.
export function isSearchTable(text) {
  return !!detect(text.replace(/^\uFEFF/,''),'probe');
}

const missing = /^(?:|--?|—|–|n\/a|na|null|none|unknown|未知|未见于导出|不可用|无数据|\(not set\))$/i;
function number(s,decimalComma=false) {
  if(s==null || missing.test(s))return null;
  let val=String(s).trim().replace(/^(?:[A-Za-z]{3}\s*|[$€£¥￥₹])|(?:\s*[A-Za-z]{3})$/g,'').trim();
  val=val.replace(/[\u00a0\u202f ](?=\d{3}(?:\D|$))/g,'');
  if(decimalComma && /^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(val))val=val.replaceAll('.','').replace(',','.');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(val))val=val.replaceAll(',','');
  if(!/^(?:\d+\.?\d*|\.\d+)$/.test(val))return null;
  const n=Number(val);
  return Number.isFinite(n)&&n<=Number.MAX_SAFE_INTEGER?n:null;
}

// Search counts are whole numbers, never currency or percentages. A position
// can have decimal places even in a quoted CSV or a tab-delimited export.
const dotGroupHeaders=new Set(['Impresiones','Impressionen','Impressões'].map(norm));
function searchNumber(raw,position,dotGroups) {
  const value=raw.replace(/[０-９，．]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0)).replace(/[\u00a0\u202f]/g,' ');
  if(position){
    if(!/^\d+(?:[.,]\d+)?$/.test(value))return null;
    const rank=Number(value.replace(',','.'));
    return rank>=1 && rank<=Number.MAX_SAFE_INTEGER ? rank : null;
  }
  let digits=value;
  if(!/^\d+$/.test(value)){
    const group=value.match(/^[1-9]\d{0,2}([., ])\d{3}(?:\1\d{3})*$/);
    if(!group || (group[1]==='.'&&!dotGroups) || (group[1]===','&&dotGroups))return null;
    digits=value.replace(/[., ]/g,'');
  }
  const n=Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

function records(csv,warnings) {
  const {headers,rows,idx,sep,search}=csv;
  const dotGroups=search && dotGroupHeaders.has(norm(headers[idx.imp]));
  const names=headers.map(norm);
  if(new Set(names.filter(Boolean)).size!==names.filter(Boolean).length)throw Error('有重复列名，请检查表头并只保留同一口径的一组数据。');
  let total=0,invalid=0,dupes=0;
  const clean=[], seen=new Set();
  const dim=search ? idx.dim : idx.campaign??idx.dim;
  for(const row of rows){
    if (row.length!==headers.length)throw Error('有行的列数与表头不同。请将含千分位逗号、换行或逗号的单元格用双引号括起来。');
    const label=row[dim] || row[0];
    if(/^(?:(?:grand )?total|summary|合计|总计|汇总|總計|總和|共计|全部)(?:$|[:：])/i.test(label??'') ||
      (search && /^(?:合計|総計|전체|합계|총계|gesamt|gesamtsumme|insgesamt|total général|total general|total geral)(?:$|[:：])/i.test(label??''))){total++;continue}
    if (row.every((c,i)=>norm(c)===names[i]))continue;
    const fingerprint=JSON.stringify(row);
    if(seen.has(fingerprint))dupes++;
    seen.add(fingerprint);
    const obj={};
    for(const [k,i] of Object.entries(idx)){
      const s=row[i];
      if(['dim','campaign','platform','currency','window','ctr'].includes(k))obj[k]=s;
      else {
        obj[k]=search ? searchNumber(s,k==='pos',dotGroups) : number(s,sep===';');
        if(obj[k]==null&&!missing.test(s))invalid++;
      }
    }
    obj.raw=row; clean.push(obj);
  }
  if(total)warnings.push('跳过 '+total+' 行有明确标记的合计，避免重复计算。');
  if(invalid)warnings.push('有 '+invalid+' 个数值无法可靠识别或为负数，按未知处理。请检查币种、千分位、退款和分隔符。');
  if(dupes)warnings.push('检测到 '+dupes+' 行完全重复的记录，仍按原表逐行计入。请先确认是否重复导入。');
  if(!clean.length)throw Error('没有可用的明细行。请保留表头，并提供至少一行明细。');
  return clean;
}


// Reuse the same import rules in the local CLI and the browser workflow.
export function queryRows(text, warnings=[]) {
  const csv=detect(text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'),'seo');
  if(!csv)throw Error('请提供带查询、点击和展示列的 GSC 查询表。');
  const dimension=norm(csv.headers[csv.idx.dim]);
  if(!queryNames.has(dimension))throw Error('请使用查询维度的导出，不能用网页、日期或设备代替查询词。');
  const rows=records(csv,warnings);
  return rows.map(({dim,clicks,imp,pos})=>({query:dim,clicks,impressions:imp,position:pos>0?pos:null}));
}

function searchReport(csv,warnings,opts) {
  const rows=records(csv,warnings);
  if(rows.every(r=>r.imp==null&&r.clicks==null))throw Error('无法读取点击或展示数据，请检查 GSC 导出。');
  const inconsistent=rows.some(r=>r.clicks!=null&&r.imp!=null&&r.clicks>r.imp);
  const clicks=sum(rows,'clicks'), imp=sum(rows,'imp'), ctr=inconsistent?null:ratio(clicks,imp);
  const pos=imp>0&&rows.every(r=>r.imp===0||r.pos>0)?rows.reduce((a,r)=>a+r.imp*(r.pos??0),0)/imp:null;
  const dimension=quote(csv.headers[csv.idx.dim]);
  const missingRows=rows.filter(r=>r.imp==null||r.clicks==null).length;
  if(missingRows)warnings.push('有 '+missingRows+' 行缺少点击或展示，相关合计和比率保留未知，完整行仍可单独评估。');
  if(pos==null)warnings.push('缺少有效排名或展示权重，未推算平均位置。');
  if(inconsistent)warnings.push('存在点击大于展示的记录，请核对维度及统计口径后再用 CTR。');
  if(rows.some(r=>!r.dim))warnings.push('有行缺少查询或页面名，请先补全维度。');
  const ranked=rows.filter(r=>r.imp>0&&r.clicks!=null&&r.clicks<=r.imp&&r.dim).sort((a,b)=>b.imp-a.imp);
  const noClick=ranked.filter(r=>r.clicks===0);
  const rest=ranked.filter(r=>r.clicks!==0);
  const chosen=noClick.slice(0,5).concat(rest.slice(0,5));
  function tip(r) {
    if(r.pos==null||r.pos<=0)return '补同一词页的平均排名和设备条件';
    if(r.pos>10)return '先检查承接页、意图和站内入口';
    if(!r.clicks)return '抽查搜索摘要是否准确回答买家问题';
    return '核对落地到商品或询盘的路径';
  }
  const notes=['## 在所给明细中观察到的信号',
    '按「'+dimension+'」读取 '+rows.length+' 行。展示大于零、点击为零的有 '+noClick.length+' 行'+(noClick.length?'，共 '+fmt(sum(noClick,'imp'))+' 次展示。':'。')];
  if(chosen.length)notes.push('分别列出零点击与已有点击中展示较多的前五行。平均位置只用于排查先后，10 是本工具的分组参考。',table([dimension,'点击','展示','CTR','平均位置','优先核实'],chosen.map(r=>[
    quote(r.dim,75),fmt(r.clicks),fmt(r.imp),pct(ratio(r.clicks,r.imp)),r.pos>0?fmt(r.pos):'未知',tip(r)
  ])));
  const first=chosen[0];
  notes.push('## 下一步',list([
    first?'先锁定「'+quote(first.dim,65)+'」和实际承接网址。'+tip(first)+'。':'先补齐能与查询、页面对应的点击和展示。',
    '固定国家、设备、搜索类型和等长日期窗，复查同一查询与页面组合。优先更新已有页面，避免为同一需求重复建页。',
    '先记录展现、点击和站内行为，再与可归因订单或有效询盘分开核对。'
  ]));
  warnings.push('仅统计导出明细。CTR 用点击总和除以展示总和，平均位置按展示加权。导出限制、匿名查询或不同维度会影响对账，不能据此还原整站流量或断言排名变化。');
  return result('搜索表现快检',[['点击',fmt(clicks)],['展示',fmt(imp)],['CTR',pct(ctr)],['平均位置',fmt(pos)]],notes,warnings,opts);
}

function moneyColumn(raw) {
  const s=String(raw||'').trim();
  const code=s.match(/^(?:([A-Za-z]{3})\s*[\d.])|(?:\d\s*([A-Za-z]{3}))$/);
  if(code)return (code[1]||code[2]).toUpperCase();
  if(s.startsWith('€'))return 'EUR';
  if(s.startsWith('₹'))return 'INR';
  return null;
}
function currencyFor(csv,r) {
  const keys=['spend',csv.idx.purchaseValue!=null?'purchaseValue':'revenue'].filter(k=>csv.idx[k]!=null);
  const labels=keys.map(k=>csv.headers[csv.idx[k]].match(/[\[(（]([a-z]{3})[\])）]\s*$/i)?.[1]?.toUpperCase());
  const cells=keys.map(k=>moneyColumn(r.raw[csv.idx[k]]));
  const explicit=missing.test(r.currency||'')?'':r.currency.toUpperCase();
  const codes=[...new Set([explicit,...labels,...cells].filter(Boolean))];
  if(codes.length>1)throw Error('同一行的花费、收入或币种标注不一致。请核对币种后分表分析。');
  const symbols=new Set(keys.map(k=>r.raw[csv.idx[k]].replace('￥','¥').match(/^[$¥£]/)?.[0]).filter(Boolean));
  if(symbols.size>1)throw Error('同行包含不同的币种符号，请先确认花费和价值使用相同币种。');
  const symbol=[...symbols][0];
  if(symbol && codes.length){
    const possible={'$':['USD','CAD','NZD','AUD','HKD','SGD','TWD','MXN','ARS','CLP','COP','BRL','美元','港币','加元','澳元'],'¥':['CNY','RMB','CNH','JPY','人民币','日元'],'£':['GBP','英镑']};
    if(!possible[symbol].includes(codes[0]))throw Error('币种符号与币种代码不符，请核实后重新上传。');
  }
  return codes[0]||(symbol?symbol+' 币种未标明':'币种未标明');
}
function adReport(csv,warnings,opts) {
  const rows=records(csv,warnings),{idx,headers}=csv;
  for(const k of ['spend','currency']){
    if(headers.filter(h=>alias[k].map(norm).includes(header(h,k))).length>1)
      throw Error('发现多个花费或币种列，请只保留一套统计口径。');
  }
  const ck=idx.link!=null?'link':'clicks';
  const cv=idx.purchases!=null?'purchases':'conv';
  const rev=idx.purchaseValue!=null?'purchaseValue':'revenue';
  const clickName=ck==='link'?'链接点击':'点击';
  const conversion=cv==='purchases'?'购买':'转化';
  const valueName=rev==='purchaseValue'?'购买价值':'转化价值或收入';
  const groups=new Map();
  if(rows.every(r=>r.spend==null))throw Error('未读取到有效花费，请确认金额列为非负数，并把币种放在单独一列。');
  for(const r of rows){
    const currency=currencyFor(csv,r);
    const names=[currency,r.platform||'平台未标明',r.window||'归因窗未标明'];
    const key=JSON.stringify(names);
    if(!groups.has(key))groups.set(key,{names,rows:[]});
    groups.get(key).rows.push(r);
  }
  if(groups.size>50)throw Error('币种、平台或归因窗口组合超过 50 种，请按平台或日期拆分导出。');
  if(groups.size>1)warnings.push('按币种、平台和归因窗口分组，未跨组加总花费、价值或转化。');
  if([...groups.values()].some(g=>g.names[0].endsWith('币种未标明')))warnings.push('有记录未标明币种。未标明组仅在所有金额使用同一币种时有效，未做汇率换算。');
  if(ck==='link'&&idx.clicks!=null)warnings.push('同时有链接点击与其他点击列，CTR 和 CPC 统一按「'+quote(headers[idx.link])+'」计算。');
  if(ck==='clicks'&&idx.clicks!=null)warnings.push('仅有「'+quote(headers[idx.clicks])+'」，点击可能包含站外访问以外的互动。');
  if(idx.purchases==null)warnings.push(idx.conv==null?'缺少购买或转化列，未把笼统的“结果”视为订单。':'采用平台转化列，转化可能是表单或其他事件，不能当作购买订单。');
  const fields=[['spend','花费'],['imp','展示'],[ck,clickName],['lp','落地页浏览'],['cart','加购'],[cv,conversion],[rev,valueName]];
  const gaps=fields.filter(([k])=>rows.some(r=>r[k]==null)).map(([,n])=>n);
  if(gaps.length) warnings.push('以下指标缺列或包含空值，受影响分组不按零补齐。'+gaps.join('、')+'。');
  if(rows.some(r=>!r.platform||!r.window))warnings.push('部分行缺少平台或归因窗口，需确认同组记录使用相同口径，避免重复计算。');
  function calc(data) {
    const {spend,imp,clicks,lp,cart,conversions,value}={spend:sum(data,'spend'),imp:sum(data,'imp'),clicks:sum(data,ck),lp:sum(data,'lp'),cart:sum(data,'cart'),conversions:sum(data,cv),value:sum(data,rev)};
    return {spend,imp,clicks,lp,cart,conversions,value,ctr:ratio(clicks,imp),cpc:ratio(spend,clicks),cpa:ratio(spend,conversions),roas:ratio(value,spend)};
  }
  const notes=['## 统计口径','CTR = '+clickName+' ÷ 展示，CPC = 花费 ÷ '+clickName+'，CPA = 花费 ÷ '+conversion+'，ROAS = '+valueName+' ÷ 花费。分母为零或缺少数据时不推算。'];
  const labels=m=>[['花费',fmt(m.spend)],['CTR',pct(m.ctr)],['CPC',fmt(m.cpc)],['CPA',fmt(m.cpa)],['ROAS',multiple(m.roas)]];
  for(const {names,rows:subset} of groups.values()) {
    const m=calc(subset);
    const next=[];
    notes.push('## '+names.map(n=>quote(n,65)).join(' · ')+'（'+subset.length+' 行）',
      table(fields.map(([,s])=>s),[[m.spend,m.imp,m.clicks,m.lp,m.cart,m.conversions,m.value].map(n=>fmt(n))]),
      '本组　'+labels(m).slice(1).map(([name,v])=>name+' '+v).join('　·　'));
    const funnel=[];
    for(const [name,from,to] of [[clickName+' → 落地页浏览',m.clicks,m.lp],['落地页浏览 → 加购',m.lp,m.cart],...(cv==='purchases'?[['加购 → 购买',m.cart,m.conversions]]:[]),[clickName+' → '+conversion,m.clicks,m.conversions]]){
      if(from!=null&&to!=null) {
        funnel.push(name+'　'+pct(ratio(to,from)));
        if(to>from)next.push(name+'的后段事件数高于前段。先核对归因窗、浏览归因、重复事件和各事件统计范围。');
      }
    }
    if(funnel.length)notes.push('### 事件数之比',list(funnel));
    const paid=subset.filter(r=>r.spend>0);
    if(paid.length&&idx.campaign!=null) {
      const lines=paid.slice().sort((a,b)=>b.spend-a.spend).slice(0,6);
      notes.push('### 花费较高的明细行（最多六条）',table(['原表名称','花费',clickName,conversion,'CPA','ROAS'],lines.map(r=> {
        const t=calc([r]);
        return [quote(r.campaign||'未命名',60),fmt(t.spend),fmt(t.clicks),fmt(t.conversions),fmt(t.cpa),multiple(t.roas)];
      })));
    }
    const empty=paid.filter(r=>r[cv]===0);
    if(empty.length)next.push('有 '+empty.length+' 行已花费且平台记录的'+conversion+'为零，合计花费 '+fmt(sum(empty,'spend'))+'。按原表日期核对事件回传和归因延迟，再看落地页与商品路径。');
    if(m.spend>0&&m.clicks===0)next.push('本组有花费但未记录'+clickName+'，检查投放目标、素材入口和点击列选择。');
    if(m.clicks>0&&m.lp!=null&&m.lp<m.clicks)next.push('落地页浏览比'+clickName+'少 '+fmt(m.clicks-m.lp)+' 次。用手机实测打开速度、跳转和同意设置，并对照浏览事件。差额无法直接解释为流失人数。');
    if(m.cart>0&&m.conversions===0&&cv==='purchases')next.push('有加购记录但购买为零，检查结账路径与购买回传，和店铺订单按时间、渠道分别核对。');
    if(m.spend===0&&m.value>0)next.push('价值为正而花费为零，应核对归因跨期和表格切片。');
    if(!next.length)next.push('用同一时间段的商品访问、结账与店铺归因记录交叉验证，再判断需要测试的环节。');
    notes.push('### 建议核实',list(next));
  }
  warnings.push('仅按所给平台记录计算，事件数之比不等于用户转化率。平台归因、店铺订单和利润须分别核实。未调整预算或投放状态。');
  const metrics=groups.size===1?labels(calc(rows)):[['明细行',fmt(rows.length)],['统计分组',fmt(groups.size)],['合并结果','分开查看']];
  if(groups.size===1)metrics[0][1]+=' '+quote(groups.values().next().value.names[0],16);
  return result('广告表现快检',metrics,notes,warnings,opts);
}


const entities={amp:'&',apos:"'",quot:'"',lt:'<',gt:'>',nbsp:' ',ndash:'–',mdash:'—',hellip:'…'};
function decode(s) {
  return s.replace(/&(#(?:x[\da-f]+|\d+)|[a-z]+);/gi,(all,key)=>{
    if(key[0]!=='#')return Object.hasOwn(entities,key)?entities[key]:all;
    const n=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
    return n>0&&n<=0x10ffff?String.fromCodePoint(n):all;
  });
}
function attrs(s) {
  const out=Object.create(null);
  for(const m of s.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/gu)){
    out[m[1].toLowerCase()]=decode(m[2]??m[3]??m[4]??'').trim();
  }
  return out;
}
function scanSchema(body,page) {
  try{
    const value=JSON.parse(body);
    collectOffers(value,page.offers);
    if(page.productReview)reviewProducts(value,page.productReview);
    const pending=[value];let found=false;
    while(pending.length) {
      const obj=pending.pop();
      if(!obj||typeof obj!=='object')continue;
      if(Array.isArray(obj)){for(const v of obj)pending.push(v);continue;}
      for(const type of [obj['@type']].flat())if(typeof type==='string'&&type.trim()){page.types.add(type);found=true}
      if(obj['@graph'])pending.push(obj['@graph']);
    }
    if(!found)page.noType++;
    page.parsed++;
  }catch{page.invalid++}
}
const blockTag=/^(?:p|div|article|section|main|ul|ol|li|blockquote|address|figure|figcaption|br|hr|table|tr|td|dl|dt|dd|aside|h[1-6])$/;
// Tag context only. The same tokenizer records technical evidence (links,
// images, canonical URLs, etc.) even in regions excluded from the copy.
const voidTag=/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/;
const chromeTag=/^(?:nav|aside|footer|dialog|button|select|textarea|option|label)$/;
const chromeRole=/^(?:navigation|dialog|alertdialog|complementary|contentinfo|menu|menubar|toolbar|button|search)$/;
const chromeUI=/(?:^|\s)(?:modal|popup|newsletter[_-]*(?:modal|popup)|site[_-]*(?:nav|footer)|navbar|announcement[_-]*bar|breadcrumbs?)(?:\s|$)/i;
const consentUI=/(?:^|\s)(?:(?:cookie|consent|privacy|gdpr)[_-]*(?:banner|popup|modal|notice|bar|dialog|widget|overlay)|cookie[_-]*consent|onetrust-banner-sdk|shopify-pc__banner|CybotCookiebotDialog)(?:\s|$)/i;
const cookies=/cookies?|クッキー|쿠키|饼干|餅乾/iu;
const noticeStart=/^(?:we use|(?:our|this) (?:web)?site uses|by (?:using|continuing|clicking)|本(?:网|網)?站|我们使用|我們使用|当サイト|この(?:ウェブ)?サイト|본 (?:웹)?사이트|이 (?:웹)?사이트|사용자 경험|utilizamos|usamos|este (?:sitio|site)|nous utilisons|ce site|wir verwenden|wir nutzen|diese (?:web)?seite)/iu;
const noticePurpose=/experience|personaliz|personalis|analytics|accept|体验|體驗|同意|利便性|快適|경험|동의|experiencia|experiência|expérience|erlebnis|erfahrung/iu;
function consentNotice(text){
  const s=decode(text).trim();
  return s.length<600&&cookies.test(s)&&noticeStart.test(s)&&
    (noticePurpose.test(s)||/^(?:we use|this (?:web)?site uses) cookies[.!]?$/i.test(s));
}

function contentReader(){
  const blocks=[],open=new Map();
  let frame={scope:0},scope=0,part='',prose=false;
  function flush(){
    const value=part.trim();
    if(value&&(frame.heading||prose))blocks.push({value,heading:frame.heading,scope:frame.scope});
    part='';prose=false;
  }
  function append(text){
    if(frame.skip||frame.banner&&!frame.heading)return;
    part+=text;
    // A standalone navigation link is not an opening paragraph. Retain link
    // text when it forms part of a sentence, or the text of a heading.
    if(!frame.anchor&&/\p{L}|\p{N}/u.test(text))prose=true;
  }
  function start(tag,a,single){
    const role=lower(a.role),classes=[a.id,a.class].join(' ');
    const skip=frame.skip||chromeTag.test(tag)||chromeRole.test(role)||
      Object.hasOwn(a,'hidden')||Object.hasOwn(a,'inert')||lower(a['aria-hidden'])==='true'||
      /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\b/i.test(a.style||'')||
      Object.hasOwn(a,'popover')||lower(a['aria-modal'])==='true'||chromeUI.test(classes)||consentUI.test(classes);
    const level=tag==='main'||role==='main'?2:tag==='article'||role==='article'?1:0;
    // Hidden inline icons must not split a sentence into two paragraphs.
    const boundary=blockTag.test(tag)||tag==='header'||role==='banner'||level||chromeTag.test(tag)||chromeRole.test(role);
    if(boundary)flush();
    if(single||voidTag.test(tag))return;
    frame={tag,parent:frame,prior:open.get(tag),boundary,skip,
      scope:Math.max(frame.scope,level),anchor:frame.anchor||tag==='a',
      banner:frame.banner||tag==='header'&&!frame.scope||role==='banner',
      heading:/^h[1-6]$/.test(tag)?Number(tag[1]):frame.heading};
    open.set(tag,frame);
    if(!skip)scope=Math.max(scope,frame.scope);
  }
  function end(tag){
    // An unmatched closing tag must not end an enclosing modal. Recording
    // the nearest open element per name also avoids repeated stack scans.
    const match=open.get(tag);
    if(!match)return;
    while(frame!==match.parent){
      if(frame.boundary)flush();
      if(frame.prior)open.set(frame.tag,frame.prior);
      else open.delete(frame.tag);
      frame=frame.parent;
    }
  }
  function finish(titles){
    flush();
    const cookieTopic=titles.some(title=>cookies.test(title))||
      blocks.some(b=>b.heading===1&&cookies.test(b.value));
    return blocks.filter(b=>b.heading||b.scope===scope&&(cookieTopic||!consentNotice(b.value)))
      .map(b=>b.heading?'#'.repeat(b.heading)+' '+b.value:b.value).join('\n\n');
  }
  return {append,start,end,finish};
}

export function readPage(source,{checkProducts=false}={}) {
  const page={offers:[],alternates:[],titles:[],desc:[],canonical:[],robots:[],types:new Set(),parsed:0,invalid:0,noType:0,links:[],images:[],meta:new Set(),body:'',base:''};
  if(checkProducts)page.productReview={total:0,flagged:0,notes:[]};
  source=source.replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*$/gm,'\n');
  const isHTML=/<(?:!doctype|html|body|head|p|h[1-6]|a|div|article|main|section|title|link|meta|img|script|ul|li|span|table|figure|nav|footer|header|dialog|button|aside|select|textarea|label|svg)\b/i.test(source);
  page.format=isHTML?'HTML':/^#{1,6} |^---\s*$|\]\(/m.test(source)?'Markdown':'纯文本';
  page.hasHead=/<(?:head|html|!doctype)\b/i.test(source);
  let text=source;
  if(!isHTML){
    const front=text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
    if(front){
      for(const m of front[1].matchAll(/^(title|description|canonical|robots)\s*:[ \t]*(.+)$/gmi)){
        const field={title:'titles',description:'desc',canonical:'canonical',robots:'robots'}[m[1].toLowerCase()];
        page[field].push(m[2].trim().replace(/^["']|["']$/g,''));
      }
      text=text.slice(front[0].length);page.format='Markdown';
    }
  }else{
    text=text.replace(/<!doctype[^>]*>/ig,'').replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|svg|noscript|pre|code)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi,(_,tag,a,body)=>{
      if(tag.toLowerCase()==='script'&&/^application\/ld\+json(?:\s*;|$)/i.test(attrs(a).type||''))scanSchema(body,page);
      return ' ';
    });
    // Limited source tokenizer. Do not create a DOM — parsing must not initiate
    // a request for any images, scripts or styles in the supplied document.
    const tokens=/<(\/?)([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
    let mainDepth=0,chromeDepth=0;
    const reader=contentReader();let last=0,inTitle=false,title='',head=false;
    function append(s){
      if(inTitle)title+=s;
      else if(!head)reader.append(s);
    }
    for(const m of text.matchAll(tokens)){
      append(text.slice(last,m.index).replace(/\s+/gu,' '));last=m.index+m[0].length;
      const tag=m[2].toLowerCase(),closing=!!m[1];
      if(tag==='title'){
        if(closing)page.titles.push(decode(title).trim());
        title='';inTitle=!closing;continue;
      }
      if(tag==='head'){head=!closing;continue}
      if(tag==='body'){head=false;continue}
      if(tag==='main'||tag==='article'){
        mainDepth=Math.max(0,mainDepth+(closing?-1:1));
        if(!closing)page.mainLinks??=[];
      }
      if(['nav','header','footer','aside'].includes(tag))chromeDepth=Math.max(0,chromeDepth+(closing?-1:1));
      if(closing){reader.end(tag);continue}
      const a=attrs(m[3]);
      reader.start(tag,a,/\/\s*$/.test(m[3]));
      if(tag==='a'&&Object.hasOwn(a,'href')){
        page.links.push(a.href);
        if(mainDepth&&!chromeDepth)page.mainLinks.push(a.href);
      }
      if(tag==='base'&&!page.base)page.base=a.href||'';
      if(tag==='img')page.images.push({alt:a.alt,src:a.src||a.srcset||a['data-src']||''});
      if(tag==='link'&&lower(a.rel).split(/\s+/).includes('alternate')&&a.hreflang!==undefined)
        page.alternates.push({lang:lower(a.hreflang),href:a.href||''});
      if(tag==='link'&&lower(a.rel).split(/\s+/).includes('canonical'))page.canonical.push(a.href||'');
      if(tag==='meta'){
        const key=lower(a.name||a.property);
        if(a.content)page.meta.add(key);
        if(key==='description')page.desc.push(a.content||'');
        if(['robots','googlebot'].includes(key))page.robots.push(a.content||'');
      }
    }
    append(text.slice(last).replace(/\s+/gu,' '));
    text=reader.finish(page.titles);
  }
  text=text.replace(/(!?)\[([^\]\n]{0,1000})\]\(\s*<?([^)\s>]{0,1800})>?(?:\s+"[^"\n]*")?\s*\)/gu,(_,img,label,href)=>{
    if(img){page.images.push({alt:label.trim(),src:href});return ' '}
    page.links.push(href);return label;
  }).replace(/^([^\n]+)\n(=+|-{3,})[ \t]*$/gm,(_,line,bar)=>(bar.startsWith('=')?'# ':'## ')+line);
  page.body=decode(text).replace(/[ \t]+/g,' ').trim();
  const heading=/^ {0,3}(#{1,6})[ \t]+([^\n]*)/gm;
  page.headings=[...page.body.matchAll(heading)].map(m=>({level:m[1].length,text:m[2].replace(/\s+#+\s*$/,'').trim()}));
  page.paragraphs=page.body.replace(heading,'\n\n').split(/\n[ \t]*\n+/).map(s=>s.replace(/\s+/gu,' ').trim()).filter(Boolean);
  if(!isHTML&&!page.titles.some(t=>cookies.test(t))&&!page.headings.some(h=>h.level===1&&cookies.test(h.text))){
    page.paragraphs=page.paragraphs.filter(p=>!consentNotice(p));
  }
  return page;
}

function linkStats(page,opts) {
  const detail={internal:0,external:0,unknown:0,local:0,other:0,empty:0,invalid:0};
  let base;
  try{base=new URL(opts.url||page.canonical[0]);if(!/^https?:$/.test(base.protocol))base=null}catch{}
  let documentBase=base;
  if(page.base)try{documentBase=new URL(page.base,base)}catch{}
  for(const path of page.links) {
    if(!path||path==='#'){detail.empty++;continue}
    if(/^#/.test(path)){detail.local++;continue}
    if(/^(mailto|tel|sms):/i.test(path)){detail.other++;continue}
    try{
      const link=new URL(path,documentBase??'https://local.invalid/');
      if(!/^https?:$/.test(link.protocol)){detail.invalid++;continue}
      if(!base&&(/^(?:https?:)?\/\//i.test(path)||documentBase))detail.unknown++;
      else if(!base||link.origin===base.origin)detail.internal++;
      else detail.external++;
    }catch{detail.invalid++}
  }
  return detail;
}
// Resolve a relative canonical against the document's base, as for links.
// URL parsing is local. The source string remains unchanged in the report.
export function resolveCanonical(page,url) {
  const base=page.base?new URL(page.base,url||undefined):url||undefined;
  const target=new URL(page.canonical[0],base);
  if(!/^https?:$/.test(target.protocol)||target.username||target.password)throw Error('请检查网址，需为不含账号和密码的完整 HTTP(S) 地址。');
  target.hash='';
  return target.href;
}
export function inspectPage(page,warnings,opts) {
  const {titles,desc,canonical,images,headings,robots}=page;
  const h1=headings.filter(h=>h.level===1),missingAlt=images.filter(i=>i.alt===undefined).length;
  const blankAlt=images.filter(i=>i.alt==='').length;
  const links=linkStats(page,opts),issues=[],checks=[];
  const fields=[['页面标题',titles],['摘要描述',desc],['规范网址',canonical]];
  for(const [name,items] of fields){
    const value=items[0]||'';
    checks.push([name,value?quote(value,125):page.hasHead?'未找到有效值':'未提供',value?(items.length+' 处，首个 '+count(value)+' 字符'):'—']);
    if(items.length>1)issues.push(name+'有 '+items.length+' 处，请对照模板保留唯一版本。');
    if(!value&&page.hasHead)issues.push('补充'+name+'，确认它反映当前页面的实际内容。');
  }
  if(!page.hasHead)warnings.push('所给内容没有完整 HTML 页头。未见的标题、摘要或规范网址可能由站点模板提供。');
  if(canonical[0]){
    try{
      const canon=resolveCanonical(page,opts.url);
      if(opts.url){
        const target=new URL(opts.url);target.hash='';
        if(canon!==target.href)issues.push('规范网址与目标网址不同。核对参数、变体及预期归并页，避免把有效内容指向另一页。');
      }
    }catch{issues.push('核实规范网址与目标网址，建议提供完整的 HTTP 或 HTTPS 地址。')}
  }
  if(robots.some(s=>/(^|[\s,;:])(?:noindex|none)\b/i.test(s)))issues.unshift('检测到 noindex 或 none 指令。若需要搜索收录，先核对目标页的索引意图和响应头。');
  if(!h1.length)issues.push('本片段未见 H1。核对发布模板是否已有文章或商品标题。');
  if(h1.length>1)issues.push('核对 '+h1.length+' 个 H1 的职责，将章节标题下移到合适层级。');
  const gap=headings.find((h,i)=>i>0&&h.level>headings[i-1].level+1);
  if(gap)issues.push('「'+quote(gap.text,44)+'」出现标题跳级，检查前一级是否缺失。');
  if(missingAlt)issues.push('有 '+missingAlt+' 张图片缺少 alt，优先描述买家能看到的区别。装饰图可设为空值。');
  if(blankAlt)issues.push('复核 '+blankAlt+' 张空 alt 图片是否纯属装饰，勿用猜测的材质填充。');
  if(links.empty+links.invalid)issues.push('核对 '+(links.empty+links.invalid)+' 个空、占位或非网页链接，确认是否需要真实去向。');
  if(links.unknown)warnings.push('缺少可比较的站点来源，部分绝对链接无法判断是否跨站。');
  if(page.invalid)issues.unshift('有 '+page.invalid+' 段 JSON-LD 无法解析，请核对引号、逗号和嵌入模板。');
  if(page.noType)issues.push('有 '+page.noType+' 段 JSON-LD 未发现顶层或 @graph 类型，请核对嵌套结构。');
  if(!page.parsed&&!page.invalid&&page.hasHead)issues.push('代码中未见 JSON-LD。先确认页面类型和可见事实，再决定是否需要结构化数据。');
  checks.push(['H1',h1.length?quote(h1[0].text,80):'片段未见',h1.length+' 个'],
    ['图片',images.length+' 张','缺 alt '+missingAlt+'，空 alt '+blankAlt],
    ['链接',page.links.length+' 个','同源或相对 '+links.internal+'，跨站 '+links.external+'，来源未定 '+links.unknown+'，页内 '+links.local+'，联系方式 '+links.other+'，待核 '+(links.empty+links.invalid)],
    ['索引指令',robots.length?quote(robots.join(' / ')):'片段未见','仅检查 robots、googlebot 元标签'],
    ['JSON-LD',[...page.types].slice(0,8).map(t=>quote(t,35)).join('、')||'未识别类型','可解析 '+page.parsed+' 段，解析失败 '+page.invalid+' 段']);
  if(page.hasHead)checks.push(['分享预览',['og:title','og:description','og:image','twitter:card'].filter(k=>page.meta.has(k)).join('、')||'片段未见','仅计有值的标签']);
  if(opts.keyword?.trim()){
    const kw=lower(opts.keyword),match=s=>lower(s).includes(kw);
    checks.push(['目标词',quote(opts.keyword,50),'字面匹配　标题 '+(titles.some(match)?'有':'未见')+'，H1 '+(h1.some(h=>match(h.text))?'有':'未见')+'，正文 '+(page.paragraphs.some(match)?'有':'未见')]);
    if(!match(page.body))issues.push('未见目标词的完整写法。先确认问题和页面意图一致，保留自然表达。');
  }
  return {checks,issues,links,h1,missingAlt,blankAlt};
}


function pageReport(page,warnings,opts) {
  const report=inspectPage(page,warnings,opts);
  const content=['## '+page.format+' 中可见的内容',table(['项目','观察','范围'],report.checks)];
  if(page.format!=='HTML'){
    content.push('正文共 '+page.paragraphs.length+' 段。'+(page.paragraphs[0]?'首段摘录「'+quote(page.paragraphs[0])+'」。':''));
    if(!report.links.internal)report.issues.push('核实是否有对应集合、商品或指南，补充能直接帮助下一步选择的链接。');
  }
  content.push('## 优先核实',list(report.issues.length?report.issues:['本片段未检出以上规则适用的明显异常。对照实际页面，复查正文、搜索意图和购买入口。']),
    '## 后续验证','核对实际响应、移动端渲染和链接目的地。用搜索平台的 URL 检查核实收录，再按同一查询和日期窗观察点击，单独记录商品访问及订单。');
  warnings.push('只分析粘贴的源码或文字，不执行脚本。JSON 可解析不代表标记合规。未访问网站，无法确认链接可用性、抓取、收录、性能或排名。');
  return result('单页搜索快检',[['H1',report.h1.length],['图片',page.images.length],['缺 alt',report.missingAlt],['链接',page.links.length],['可解析 JSON-LD',page.parsed]],content,warnings,opts);
}

const han=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
function units(s){
  const chars=(s.match(han)||[]).length;
  const words=(s.replace(han,' ').match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)||[]).length;
  return {chars,words,total:chars+words};
}
const claims=[
  ['材质、年代或来源',/\b(?:sterling|solid gold|genuine|authentic|antique|handmade|nickel[- ]free|made in|natural gemstones?)\b|纯银|足金|纯金|天然|真品|真古董|原产地|纯手工|无镍/i],
  ['保证或健康表述',/\b(?:guarantee[ds]?|hypoallergenic|always|never|waterproof|all[- ]day comfort)\b|保证|一定|绝不|永不|防过敏|不过敏|全天舒适|防水/i],
  ['价格、交付或库存',/\b(?:free shipping|in stock|ships? in|delivery within|money[- ]back)\b|免邮|包邮|现货|发货|送达|退换无忧/i],
  ['数字或研究结论',/(?:\d+(?:\.\d+)?\s*[%％]|[$¥￥€£]\s*\d|\b(?:studies|research) (?:show|find)|研究显示|据统计)/i]
];
function articleReport(page,warnings,opts) {
  const {headings,paragraphs}=page;
  if(!paragraphs.length)throw Error('只找到标题或标记，请粘贴包含正文的文章。');
  const detail=inspectPage(page,warnings,opts),counts=units(paragraphs.join(' '));
  const lengths=paragraphs.map(p=>units(p).total);
  const longest=lengths.reduce((best,len,i)=>len>lengths[best]?i:best,0);
  const long=lengths.map((n,i)=>n>100?i+1:0).filter(Boolean);
  const first=paragraphs[0],h2=headings.filter(h=>h.level===2);
  const content=['## 正文结构','按 '+page.format+' 读取。正文含 '+fmt(counts.chars)+' 个中日韩文字字符和 '+fmt(counts.words)+' 个其他词或数字，不计主标题和小标题。段落按空行或 HTML 块级边界拆分。','首段「'+quote(first,128)+'」'];
  if(headings.length)content.push('### 标题层级',list(headings.slice(0,16).map(h=>'H'+h.level+'　'+quote(h.text,70)))+(headings.length>16?'\n\n仅列前 16 项。':''));
  const findings=[];
  for(const [i,para] of [...headings.map(h=>['H'+h.level,h.text]),...paragraphs.map((p,n)=>['第 '+(n+1)+' 段',p])]){
    for(const [name,re] of claims){
      const at=para.search(re);
      if(at>=0)findings.push([i,name,quote(para.slice(Math.max(0,at-24),at+54),78)]);
    }
  }
  content.push('## 事实复核',findings.length?table(['位置','需核实','相关片段'],findings.slice(0,12))+(findings.length>12?'\n\n只列前 12 项。':''):'未命中预置的事实提示词，仍需逐项对照来源。');
  const edit=[];
  if(long.length)edit.push('先拆分第 '+(longest+1)+' 段「'+quote(paragraphs[longest],44)+'」。将结论、例子和下一步分开。检查超过 100 个混合计数单位的段落共 '+long.length+' 处。');
  if(!h2.length&&paragraphs.length>1)edit.push('把核心问题、比较依据与下一步拆成二级标题，让读者能直接跳到要解决的选择。');
  if(new Set(headings.map(h=>lower(h.text))).size<headings.length)edit.push('存在重复标题，请合并重复内容，或在标题点明不同使用情境。');
  if(findings.length)edit.push('先核对「'+findings[0][2]+'」及上下文。对照商品记录、当前政策或原始研究，标清适用范围和日期。无法证实时删减承诺。');
  if(!detail.links.internal)edit.push('在读者做出选择的位置，补一条经过验证、锚文本具体的站内链接。未提供来源域时先判断已有链接去向。');
  if(!edit.length)edit.push('以首段为起点，核对结论是否直接回答标题问题，再让每节提供一个可检查的判断依据。');
  if(opts.keyword?.trim()&&!lower(first).includes(lower(opts.keyword)))edit.push('首段未字面出现目标词。核对它是否已回答「'+quote(opts.keyword)+'」背后的需求，避免为匹配而堆词。');
  content.push('## 改稿顺序',list(edit),'## 标题、链接和配图',table(['项目','观察','范围'],detail.checks));
  if(detail.issues.length)content.push(list(detail.issues));
  warnings.push('事实提示按关键词扫描，也可能命中提问或否定句。未核实来源、图片权属和商品状态。长段分组仅用于编辑，不代表搜索评分、AI 引用或发布验收。');
  return result('文章结构与事实快检',[['正文段落',paragraphs.length],['中日韩字',fmt(counts.chars)],['其他词',fmt(counts.words)],['H2',h2.length],['待核线索',findings.length]],content,warnings,opts);
}

function specialist(page,warnings,opts,bundle){
  const {images,parsed,invalid,types,robots,canonical,hasHead}=page;
  const limited='仅核对当前源码，不代表在线状态或平台审核结果。';
  const report=(heading,metrics,actions)=>result(heading,metrics,['## 下一步',list(actions)],warnings.concat(limited),opts);
  if(page.format!=='HTML')throw Error('请提供此专项所需的 HTML 源码。');
  if(!hasHead)warnings.push('仅提供了片段。未出现的字段需要核对完整源码。');
  switch(opts.skillId){
    case 'seo-hreflang':{
      const {metrics,tasks}=languageEvidence(page,bundle?.url||opts.url,bundle?.pages);
      return report('多语言标签专项检查',metrics,tasks);
    }
    case 'seo-images':{
      const missing=images.filter(i=>i.alt===undefined).length,blank=images.filter(i=>i.alt==='').length;
      return report('图片可访问性专项检查',[['图片',images.length],['缺少 alt',missing],['空 alt',blank],['未见图片来源',images.filter(i=>!i.src).length]],
        [missing?'按图片顺序核对缺失项 '+images.flatMap((im,i)=>im.alt===undefined?[i+1]:[]).slice(0,20).join('、')+'。为有信息量的商品图写明区别。':'对照图片检查描述是否准确。',
         '装饰图片允许空 alt。另行检查实际画面、文件大小与移动端加载。']);
    }
    case 'seo-schema':
    case 'seo-ecommerce':{
      const commerce=opts.skillId==='seo-ecommerce';
      const {total,flagged,notes}=page.productReview;
      const product=total>0;
      const tasks=[...(invalid?['先修复无法解析的 JSON-LD，重新检查源码。']:[]),
        ...(parsed?['核对实体类型与正文，使用富媒体结果测试复核适用字段。']:['未见可解析的 JSON-LD，核实客户端渲染及其他标记格式。'])];
      if(product){
        tasks.unshift(...notes);
        if(commerce&&page.offers.length){
          for(const offer of page.offers.slice(0,10)){
            const values=[/^[A-Z]{3}$/.test(offer.currency)&&offer.currency,
              /^\d+(?:\.\d+)?$/.test(offer.price)&&offer.price,
              /^(InStock|OutOfStock|PreOrder|Discontinued|LimitedAvailability|BackOrder|SoldOut)$/.test(offer.stock)&&offer.stock].filter(Boolean);
            if(values.length)tasks.push('JSON-LD · '+quote(values.join(' · '),200));
          }
        }
        warnings.push('商品字段仅按所给 JSON-LD 逐项筛查，最多列出前 10 条提示。未验证外部引用、可见内容或富媒体资格。');
      }
      if(commerce)tasks.push(product?'逐个款式核对价格、货币、库存及所选变体。':'先确认是否为商品详情页，再核对 Product 标记。');
      return report(commerce?'商品实体专项检查':'结构化数据专项检查',
        [['可解析 JSON-LD',parsed],['解析失败',invalid],['未识别类型',page.noType],['类型',Array.from(types).slice(0,12).map(t=>quote(t,50)).join('、')||'—'],
         ['商品实体数',total],['待核商品实体',flagged],
         ...(commerce?[['商品实体',product?'有':'未见'],['正文链接',page.mainLinks?.length??'未测']]:[])],tasks);
    }
    case 'seo-technical':{
      const blocked=robots.some(v=>/(^|[\s,;:])(?:noindex|none)(?=$|[\s,;])/i.test(v));
      const {metrics,tasks}=canonicalEvidence(page,opts.url,resolveCanonical);
      warnings.push('未读取 HTTP 状态码、响应头、重定向或渲染结果。');
      return report('抓取与索引专项检查',[['限制收录指令',blocked?'有':'未见'],['规范链接',canonical.length],...metrics,['页面标题',page.titles.length]],
        [...tasks,blocked?'先核实排除收录是否符合预期，再决定是否改动。':'检查 HTTP 状态、响应头与搜索平台的收录报告。',
         '核实规范目标最终落地地址和站内链接一致。']);
    }
  }
}

export function analyze(group,text,options={}) {
  if(!['seo','blog','ads'].includes(group))throw Error('请选择 SEO、文章或广告。');
  if(typeof text!=='string'||!text.trim())throw Error('请先粘贴待检查的内容，或载入模拟示例。');
  if(text.length>2_000_000)throw Error('输入超过 200 万个字符，请分段检查。');
  const source=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
  if(source.includes('\0'))throw Error('无法识别二进制数据，请将文件另存为 UTF-8 文本或 CSV。');
  if(/^https?:\/\/\S+$/i.test(source))throw Error('本地快检不会访问网址。请把网址填入目标页，并另外粘贴源码、正文或表格。');
  const opts={};
  for(const k of ['title','keyword','goal','url','skillId'])opts[k]=String(options?.[k]??'').trim();
  const warnings=[];
  if(options?.sample===true||Object.values(samples).some(value=>value.trim()===source))warnings.push('内容标有“模拟”，结果仅供演示，请换成实际材料后再判断。');
  if(group==='seo'&&opts.skillId==='seo-hreflang'&&source.startsWith('{')){
    const bundle=languageBundle(source,opts.url,readPage);
    return specialist(bundle.page,warnings,opts,bundle);
  }
  const csv=detect(source,group);
  if(group==='ads'){
    if(!csv)throw Error('请提供带表头的广告 CSV 或 TSV，例如 Campaign、Amount spent、Impressions、Clicks、Purchases、Purchase conversion value。');
    return adReport(csv,warnings,opts);
  }
  if(csv&&group==='seo')return searchReport(csv,warnings,opts);
  if(csv)throw Error('这里需要一篇文章的正文。请在 SEO 或广告快检中分析表格。');
  const page=readPage(source,{checkProducts:group==='seo'&&['seo-schema','seo-ecommerce'].includes(opts.skillId)});
  if(group==='seo'&&['seo-technical','seo-images','seo-ecommerce','seo-schema','seo-hreflang'].includes(opts.skillId))return specialist(page,warnings,opts);
  return group==='blog'?articleReport(page,warnings,opts):pageReport(page,warnings,opts);
}

// Shared parsing contract for local report importers.
export {parseCSV,queryHeaders,alias as reportHeaders}
