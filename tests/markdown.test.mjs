import test from 'node:test';
import assert from 'node:assert/strict';
import {reportHTML} from '../public/markdown.mjs';
import {samples, analyze} from '../public/lab.mjs';

test('headings, nested lists, quotations, emphasis and paragraphs',()=>{
  const out=reportHTML('# 概览\r\n\r\n> **搜索**\r\n> 第二行\r\n\r\n1. 检查 *标题*\r\n   - 找到 `H1`\r\n2. 导出\r\n\r\n第一段\n第二行\n\n## 复核');
  assert.match(out,/<h1>概览<\/h1>/);
  assert.match(out,/<blockquote><p><strong>搜索<\/strong><br>第二行<\/p><\/blockquote>/);
  assert.match(out,/<ol><li>检查 <em>标题<\/em><ul><li>找到 <code>H1<\/code><\/li><\/ul><\/li><li>导出<\/li><\/ol>/);
  assert.match(out,/<p>第一段<br>第二行<\/p>/);
  assert.match(out,/<h2>复核<\/h2>/);
  assert.equal(reportHTML(null),'');
});

test('fences and inline code keep raw syntax inert, even when unclosed',()=>{
  const html=reportHTML('```html" autofocus onfocus="x\n<img src="x" onerror="x"> **hi**\n```\n\n`<em>`\n\n~~~\n<script>document.title="bad"</script>');
  assert.match(html,/<pre><code>&lt;img src=&quot;x&quot; onerror=&quot;x&quot;&gt; \*\*hi\*\*<\/code><\/pre>/);
  assert.match(html,/<code>&lt;em&gt;<\/code>/);
  assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/<(?:img|script)|autofocus|<strong>/i);
});

test('only explicit HTTP(S) hyperlinks may create anchors',()=>{
  const html=reportHTML('[站点](https://example.org/a?x=1&y=2) [本地](http://localhost:9000) <https://example.org/foo> ![alt](https://example.org/file.png) [bad](javascript:alert(1)) [x](//evil.example) [data](data:text/html,evil) [file](file:///tmp/x) [creds](https://u:p@example.org/)');
  assert.equal(html.match(/<a /g)?.length,3);
  assert.equal(html.match(/target="_blank" rel="noopener noreferrer"/g)?.length,3);
  assert.match(html,/href="https:\/\/example.org\/a\?x=1&amp;y=2"/);
  assert.doesNotMatch(html,/<img|file\.png|javascript:|data:text|file:|evil\.example|u:p@/);
});

test('raw HTML and entity payloads stay text, never active markup',()=>{
  const payloads=[
    '<svg/onload=alert(1)> <script>alert(1)</script> <iframe src="//bad">',
    '## <a href="javascript:doIt()">click</a>',
    '![<b>bad</b>](data:image/svg+xml,foo)',
    '[<img src=x>](https://example.org/"onmouseover="oops)',
    '[x](javascript&#58;alert) &#60;img src=x onerror=go&#62;',
    '[x](https://example.org/foo&#34;onclick=evil)',
    '| <script>alert | title |\n|---|---|\n| <image> | foo |'
  ];
  for(const s of payloads) {
    const html=reportHTML(s);
    assert.doesNotMatch(html,/<(?:script|img|image|iframe|object|svg|style|form|embed|a href="javascript:)\b/i);
    for(const m of html.matchAll(/<a [^>]+>/g))
      assert.match(m[0],/^<a href="https?:\/\/[^"]+" target="_blank" rel="noopener noreferrer">$/);
  }
});

test('tables with or without border pipes, escaped pipe, code and wide cells',()=>{
  const html=reportHTML('名称 | 判断\n:--- | ---:\nA\\|B | `x|y`\n\n| X | Y |\n|---|---|\n| a | '+('长'.repeat(1000))+' |');
  assert.equal(html.match(/<div class="table-scroll">/g).length,2);
  assert.match(html,/<td>A\|B<\/td><td><code>x\|y<\/code><\/td>/);
  assert.equal(html.match(/<td>/g).length,4);
});

test('all local report samples render tables and preserve table dimensions',()=>{
  for(const [key,text] of Object.entries(samples)){
    const out=reportHTML(analyze(key==='gsc'?'seo':key,text).markdown);
    assert.match(out,/<div class="table-scroll"><table>/);
    for(const m of out.matchAll(/<table>([\s\S]*?)<\/table>/g)){
      const n=m[1].match(/<th>/g).length;
      const rows=[...m[1].matchAll(/<tr>(<td>.*?)<\/tr>/g)];
      assert(rows.length);
      for(const row of rows)assert.equal(row[1].match(/<td>/g).length,n);
    }
    if(key==='seo')assert.match(out,/desk \| 模拟店铺/);
  }
});
