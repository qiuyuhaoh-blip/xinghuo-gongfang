import test from 'node:test';
import assert from 'node:assert/strict';
import { engineReport } from '../engine-report.mjs';
import { reportHTML } from '../public/markdown.mjs';

function page(overrides={}) {
  return JSON.stringify({
    summary:{checks_run:42,total:2,Critical:0,High:1,Medium:1,Low:0},
    facts:{title:'A | B <example>',h1:['Testing'],h1_count:1,canonical:'https://example.org/demo',images:{total:4,missing_alt:1,empty_alt:0},links:{total:8},jsonld_blocks:1,jsonld_invalid:0},
    findings:[
      {id:'images-missing-alt',severity:'Medium',evidence:'1 of 4 images: /a.jpg'},
      {id:'canonical-points-elsewhere',severity:'High',evidence:'canonical https://example.org/demo'}
    ],
    not_checked:[{id:'noindex-header',reason:'no response headers were supplied'}],
    ...overrides
  },null,2);
}

test('SEO surfaces original counts, translated issues, scope and intact evidence',()=>{
  const json=page();
  const {markdown,metrics}=engineReport('seo','本机 Claude SEO · HTML 源码检查。\n\n'+json);
  assert.deepEqual(metrics.map(m=>m.value),['42','2','0','1','1']);
  assert.ok(markdown.includes(json));
  assert.ok(markdown.indexOf('canonical 指向其他网址')<markdown.indexOf('图片缺少 alt'));
  assert.match(markdown,/未提供 HTTP 响应头/);
  assert.match(markdown,/\/a\.jpg/);
  const html=reportHTML(markdown);
  assert.match(html,/<td>A \| B &lt;example&gt;<\/td>/);
  assert.match(html,/<pre><code>/);
  assert.doesNotMatch(html,/<example>/);
});

test('SEO preserves unknown values and does not claim a wider pass',()=>{
  const r=engineReport('seo',page({summary:{total:0},facts:{},findings:[],not_checked:[]}));
  assert.equal(r.metrics[0].value,'未知');
  assert.equal(r.metrics[1].value,'0');
  assert.match(r.markdown,/已运行的检查没有返回问题/);
  assert.match(r.markdown,/canonical/);
  assert.doesNotMatch(r.markdown,/undefined|NaN/);
});

test('Blog pulls original score, category table and suggestions without changing the report',()=>{
  const raw=[
    '本机 Claude Blog 脚本检查','## Blog Quality Report: input.md','### Overall Score: 42/100 - Rewrite',
    '| Category | Score | Max |','|---|---|---|','| Content Quality | 10 | 30 |',
    '| E-E-A-T Signals | 0 | 15 |','### Issues','- [HIGH] Missing title in frontmatter',
    '- [HIGH] No internal links - add contextual internal links','### Content Info','- Headings: 4','- Internal links: 0',
    '~~~','<script>evil()</script>'
  ].join('\n');
  const {markdown,metrics}=engineReport('blog',raw);
  assert.deepEqual(metrics.map(m=>m.value),['42/100','4','0','未知','未知']);
  assert.ok(markdown.includes(raw));
  assert.match(markdown,/内容质量 \| 10 \| 30/);
  assert.match(markdown,/站内商品/);
  assert.match(markdown,/搜索摘要/);
  assert.match(markdown,/Blog Quality/);
  const html=reportHTML(markdown);
  assert.equal(html.match(/<pre>/g)?.length,1);
  assert.doesNotMatch(html,/<script>/);
});

test('invalid output is rejected instead of made-up findings or scores',()=>{
  assert.throws(()=>engineReport('seo','prefix\n\n{bad}'),/解析/);
  assert.throws(()=>engineReport('seo','{}'),/摘要/);
  assert.throws(()=>engineReport('blog','## Blog Quality Report'),/评分/);
  assert.throws(()=>engineReport('blog',''),/报告/);
  assert.throws(()=>engineReport('ads','report'),/原生检查/);
});
