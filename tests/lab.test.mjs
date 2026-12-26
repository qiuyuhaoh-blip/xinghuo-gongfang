import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, samples } from '../public/lab.mjs';

const metrics = report => Object.fromEntries(report.metrics.map(m => [m.label,m.value]));
const ads = text => analyze('ads',text);
const seo = text => analyze('seo',text);

test('four demonstration reports are clearly marked and deterministic', () => {
  for(const [key,text] of Object.entries(samples)){
    const group=key==='gsc'?'seo':key;
    const data=analyze(group,text);
    assert.deepEqual(data,analyze(group,text));
    assert.ok(data.title && data.markdown.startsWith('# '));
    assert.ok(data.metrics.every(m=>typeof m.label==='string'&&typeof m.value==='string'));
    assert.match(data.warnings.join(' '),/模拟/);
    assert.doesNotMatch(data.markdown,/\b(?:NaN|Infinity|undefined|null)\b/);
  }
});

test('rejects empty, oversized, binary, link-only or wrong-mode input', () => {
  assert.throws(()=>seo('  '), /粘贴/);
  assert.throws(()=>ads('https://example.org'), /不会访问/);
  assert.throws(()=>seo('abc\0'), /二进制/);
  assert.throws(()=>seo('x'.repeat(2_000_001)), /分段/);
  assert.throws(()=>ads(samples.gsc),/广告/);
  assert.throws(()=>seo(samples.ads),/广告/);
  assert.throws(()=>analyze('blog', samples.ads),/文章/);
  assert.throws(()=>analyze('bad', samples.ads),/请选择/);
  assert.throws(()=>analyze('blog','# 单独的标题'), /正文/);
});

test('SEO checks uppercase markup, JSON-LD graph, invalid JSON and relative links', () => {
  const r=analyze('seo',`<!DOCTYPE html><HTML><HEAD>
    <TITLE>A &amp; B</TITLE><meta content='one > two' NAME='description'>
    <meta content="noindex,follow" name=robots>
    <link href='https://shop.example/' rel="alternate canonical">
    <SCRIPT type='application/ld+json'>{"@graph":[{"@type":"Product"},{"@type":["WebPage","ItemList"]}]}</SCRIPT>
    <script type="application/ld+json">{bad}</script>
    <script>throw Error('<img src="x"><h1>fake</h1>')</script>
    </HEAD><body><h1>Lamp</h1><h3>Steps</h3>
    <!-- <img> --><img alt="detail" src="x"><img src=1><img alt="">
    <a href="/a">产品</a><a href="https://shop.example/2">b</a>
    <a href="//outside.test">c</a><a href="#detail">d</a>
    </body></HTML>`, {url:'https://shop.example/a',keyword:'Lamp'});
  assert.deepEqual(metrics(r),{'H1':'1','图片':'3','缺 alt':'1','链接':'4','可解析 JSON-LD':'1'});
  for(const pattern of [/Product/,/ItemList/,/无法解析/,/标题跳级/,/检测到 noindex/,/同源或相对 2，跨站 1/,/规范网址与目标网址不同/,/H1 有/,/复核 1 张空 alt/])assert.match(r.markdown,pattern);
  assert.doesNotMatch(r.markdown,/fake|<img/);
});

test('SEO source snippets, no network or external assertions',()=>{
  const r=seo('客户在找折叠桌。如何比较大小？');
  assert.match(r.markdown,/纯文本/);
  assert.match(r.markdown,/未访问网站/);
  assert.match(r.markdown,/可能由站点模板提供/);
  assert.doesNotMatch(r.markdown,/已收录|已通过官方/);
});

test('GSC computes weighted ratios and flags zero-click opportunities',()=>{
  const r=seo('\uFEFF"Top queries",Clicks,Impressions,CTR,Position\r\n"blue, large",10,100,10%,1\r\n"light ""blue""",0,900,0%,11\r\nTotal,10,1000,1%,10');
  assert.deepEqual(metrics(r),{'点击':'10','展示':'1,000','CTR':'1.00%','平均位置':'10'});
  assert.match(r.markdown,/light "blue"/);
  assert.match(r.markdown,/有 1 行，共 900 次展示/);
  assert.match(r.markdown,/跳过 1 行/);
});

test('GSC Chinese text, TSV, incomplete data, zero and ranking boundaries',()=>{
  const r=seo('热门网页\t点击次数\t展示次数\t平均排名\n/a\t0\t30\t3.2\n/b\t\t20\t—\n/c\t0\t0\t0');
  assert.deepEqual(metrics(r),{'点击':'未知','展示':'50','CTR':'未知','平均位置':'未知'});
  assert.match(r.markdown,/有 1 行缺少/);
  assert.match(r.markdown,/共 30 次展示/);
  assert.throws(()=>seo('Top queries,Clicks\na,1'),/展示/);
  assert.throws(()=>seo('Clicks,Impressions\n1,40'),/查询/);
});

test('blog inspects structural levels, links, evidence phrases and long paragraphs',()=>{
  const r=analyze('blog',`---
title: "Article"
description: test
---
# Main

Handmade paper includes free shipping.

### Comparison

[Choose a pair](/pairs)

### Comparison

${'读'.repeat(120)} 20% off.

![Photo](https://example.test/image.png)
`, {keyword:'notebooks'});
  const m=metrics(r);
  assert.equal(m['中日韩字'],'120');
  assert.equal(m['其他词'],'10');
  assert.equal(m['H2'],'0');
  assert.equal(m['待核线索'],'3');
  for(const pattern of [/标题跳级/,/重复标题/,/第 3 段/,/适用范围/,/未字面出现目标词/,/Article/,/同源或相对 1/,/缺 alt 0/])assert.match(r.markdown,pattern);
});

test('blog strips code and navigation, escapes pasted HTML in exported results',()=>{
  const r=analyze('blog','<nav>hidden</nav><h1>Safety</h1><p>文本 &lt;script&gt;X&lt;/script&gt;</p><footer>hidden</footer><script>run()</script>',{title:'<img onerror=bad>',goal:'[open](javascript:bad)'});
  assert.doesNotMatch(r.markdown,/hidden|<script>|<img|run\(\)|\[open\]/);
  const md=analyze('blog','# Example\n\nFirst line.\n\n```html\n<h1>hidden</h1>\n```');
  assert.equal(metrics(md)['其他词'],'2');
  assert.doesNotMatch(md.markdown,/hidden/);
});

test('Meta CSV uses link clicks, ratios of sums, and zero purchases as observed',()=>{
  const r=ads('Campaign name,Amount spent (USD),Impressions,Clicks (all),Link clicks,Landing page views,Adds to cart,Purchases,Purchases conversion value\nA,70,"1,000",50,30,22,5,2,200\nB,30,1000,50,10,6,3,0,0');
  assert.deepEqual(metrics(r),{'花费':'100 USD',CTR:'2.00%',CPC:'2.5',CPA:'50',ROAS:'2.00×'});
  assert.match(r.markdown,/落地页浏览　70\.00%/);
  assert.match(r.markdown,/合计花费 30/);
  assert.match(r.markdown,/平台归因、店铺订单和利润须分别/);
});

test('Chinese advertising columns and semicolon decimal notation',()=>{
  const r=ads('广告系列名称;花费金额（EUR）;展示次数;链接点击量;购买次数;购买转化价值\n春季;10,50;900;30;2;31,50');
  assert.deepEqual(metrics(r),{'花费':'10.5 EUR',CTR:'3.33%',CPC:'0.35',CPA:'5.25',ROAS:'3.00×'});
  const g=ads('Google Ads\n报告区间\nCampaign,Cost,Impr.,Clicks,Conversions,Conv. value,Currency code\nA,40,1000,20,2,80,GBP');
  assert.equal(metrics(g).CPA,'20');
  assert.match(g.markdown,/不能当作购买订单/);
});

test('blank conversions, zero denominators and result counts never fabricate a purchase',()=>{
  const r=ads('Campaign,Spend,Impressions,Clicks,Purchases,Results,Revenue\nA,20,0,0,,3,\nB,20,0,0,0,2,0');
  assert.deepEqual(metrics(r),{'花费':'40 币种未标明',CTR:'未知',CPC:'未知',CPA:'未知',ROAS:'未知'});
  assert.match(r.markdown,/有 1 行已花费/);
  const z=ads('Campaign,Cost,Results,Clicks,Revenue\nA,0,50,20,0');
  assert.equal(metrics(z).ROAS,'未知');
  assert.equal(metrics(z).CPA,'未知');
  assert.equal(metrics(z).CPC,'0');
});

test('groups by platform, currency and attribution, never adding incompatible conversions',()=>{
  const r=ads('Campaign,Platform,Currency,Attribution setting,Spend,Purchases,Revenue\nA,Meta,USD,7d,100,2,400\nB,Meta,JPY,7d,3100,4,8000\nC,Meta,USD,1d,10,1,70\nD,Google,USD,1d,15,1,60');
  assert.equal(metrics(r)['统计分组'],'4');
  assert(!Object.hasOwn(metrics(r),'花费'));
  assert.match(r.markdown,/USD · Meta · 7d/);
  assert.doesNotMatch(r.markdown,/3,225/);
  const symbols=ads('Campaign,Spend,Revenue\nA,$10,$20\nB,¥40,¥70\nC,€30,€10');
  assert.equal(metrics(symbols)['统计分组'],'3');
  assert.throws(()=>ads('Campaign,Spend (USD),Revenue (EUR)\nA,10,40'),/币种/);
  assert.throws(()=>ads('Campaign,Currency,Spend\nA,USD,€30'),/币种/);
});

test('advertising export rejects malformed CSV, missing numeric data and duplicate columns',()=>{
  for(const [text,reason] of [
    ['Campaign,Spend,Clicks\nA,1,200,40',/列数/],
    ['Campaign,Spend,Clicks\nA,"1,200,40',/引号/],
    ['Campaign,Spend,Spend\nA,20,40',/重复列名/],
    ['Campaign,Spend (USD),Spend (CNY)\nA,20,40',/多个花费/],
    ['Campaign,Spend,Clicks\nA,--,40',/有效花费/],
    ['Campaign,Spend,Clicks\nTotal,300,40',/没有可用/],
    ['Campaign,Clicks\nA,1',/花费列/],
    ['random non-table',/带表头/]
  ]) assert.throws(()=>ads(text),reason);
});

test('embedded newline and thousands separators are supported, duplicate rows called out',()=>{
  const r=ads('Campaign,Amount spent,Clicks,Currency\n"sample\ncampaign","1,200.75",40,USD\n"sample\ncampaign","1,200.75",40,USD');
  assert.equal(metrics(r)['花费'],'2,401.5 USD');
  assert.match(r.markdown,/sample campaign/);
  assert.match(r.markdown,/完全重复/);
});


test('multiline HTML headings and inline emphasis remain outside the article body',()=>{
  const r=analyze('blog','<h1>\n How to <em>choose</em>\n</h1><p>This is a regular article.</p>');
  assert.equal(metrics(r)['正文段落'],'1');
  assert.equal(metrics(r)['其他词'],'5');
  assert.match(r.markdown,/H1　How to choose/);
});
