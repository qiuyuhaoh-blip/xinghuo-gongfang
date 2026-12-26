import test from 'node:test'
import assert from 'node:assert/strict'
import dns from 'node:dns'
import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import https from 'node:https'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { articleSource, csvRows, library, pageURL, storePage } from '../sources.mjs'

const example = fileURLToPath(new URL('../examples/library/', import.meta.url))
const article = {
  key: 'lamp', title: '灯 & "书" <样例>', body: '<p>LOCAL_BODY</p>',
  url: 'https://bookshop.example/guides/lamp', seoTitle: 'A & B <preview>',
  seoDescription: 'Check "width" & <height>', hiddenField: 'PRIVATE_FIELD'
}

function env(t, key, value) {
  const old = process.env[key]
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
  t.after(() => {
    if (old === undefined) delete process.env[key]
    else process.env[key] = old
  })
}

function fixture(t) {
  env(t, 'GUILD_PAGE_HOST', undefined)
  const root = mkdtempSync(join(tmpdir(), 'xinghuo-sources-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const write = (name, content) => {
    const path = join(root, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
  return { root, write }
}

test('CSV handles UTF-8 BOM, CRLF, escaped quotes, multiline values and trailing blanks', () => {
  assert.deepEqual(csvRows('\uFEFF"主题","说明","地址"\r\n"阅读灯","size, ""fit""\ncheck","/pages/size"\r\n\r\n第二行,123,'), [
    ['主题', '说明', '地址'], ['阅读灯', 'size, "fit"\ncheck', '/pages/size'], ['第二行', '123', '']
  ])
  assert.deepEqual(csvRows(''), [])
  assert.throws(() => csvRows('a,b\n"open,123'), /引号/)
})

test('empty library is normal and GUILD_DATA never imports files from its parent or siblings', t => {
  const { root, write } = fixture(t)
  env(t, 'GUILD_DATA', join(root, 'profile'))
  write('articles.jsonl', JSON.stringify(article))
  write('profile/queries.csv', 'query,clicks,impressions\nprivate,2,10')
  const { index, lookup } = library()
  assert.equal(lookup.size, 0)
  for (const key of ['articles', 'targets', 'queries', 'daily', 'issues']) assert.deepEqual(index[key], [])
  write('profile/library/articles.jsonl', JSON.stringify(article))
  assert.deepEqual(library().index.articles.map(row => row.key), ['lamp'])
})

test('included sample files work together without a private account or a network connection', t => {
  env(t, 'GUILD_PAGE_HOST', undefined)
  const { index, lookup } = library(example)
  assert.deepEqual(index.issues, [])
  assert.equal(index.pageHost, '')
  assert.equal(index.targets[0].url, lookup.get('reading-lamp').url)
  assert.equal(index.queries.length, 3)
  assert.equal(index.queries[1].ctr, 0.0375)
  assert.equal(index.queries[2].clicks, null)
  assert.equal(index.daily.length, 3)
  assert.match(index.period, /模拟/)
  assert.match(index.edition, /模拟/)
})

test('articles return a minimal index and selected source, without other fields', t => {
  const { root, write } = fixture(t)
  write('articles.jsonl', '\uFEFF' + JSON.stringify(article) + '\r\n')
  const { index, lookup } = library(root)
  assert.deepEqual(index.issues, [])
  assert.doesNotMatch(JSON.stringify(index), /LOCAL_BODY|PRIVATE_FIELD|seoDescription/)
  const loaded = articleSource(lookup.get('lamp'))
  assert.equal(loaded.title, article.title)
  assert.equal(loaded.url, article.url)
  assert.match(loaded.material, /<title>A &amp; B &lt;preview&gt;<\/title>/)
  assert.match(loaded.material, /content="Check &quot;width&quot; &amp; &lt;height&gt;"/)
  assert.match(loaded.material, /<h1>灯 &amp; &quot;书&quot; &lt;样例&gt;<\/h1>/)
  assert.ok(loaded.material.includes(article.body))
  assert.doesNotMatch(loaded.material, /PRIVATE_FIELD/)
  assert.match(loaded.context, /非实时/)
  const basic = articleSource({ title: '示例', body: '<p>测试</p>', key: 'a' })
  assert.doesNotMatch(basic.material + basic.context, /undefined|null|lang="en"/)
})

test('CSV bind by field name, ignore unrelated columns and distinguish unknown from zero', t => {
  const { root, write } = fixture(t)
  write('queries.csv', '点击次数,热门查询,展示次数,平均排名,点击率,extra\n0,"a,b",10,3.5,0%,PRIVATE\n,other,12,—,,PRIVATE')
  write('targets.csv', 'keyword,topic,evidence,extra\nlamp,阅读灯,"A, B",PRIVATE')
  const { index } = library(root)
  assert.deepEqual(index.issues, [])
  assert.deepEqual(index.queries, [
    { query: 'a,b', clicks: 0, impressions: 10, ctr: 0, position: 3.5 },
    { query: 'other', clicks: null, impressions: 12, ctr: null, position: null }
  ])
  assert.equal(index.targets[0].evidence, 'A, B')
  assert.doesNotMatch(JSON.stringify(index), /PRIVATE/)
})

test('daily records retain only the latest 28 complete days in order and guard against double counting', t => {
  const { root, write } = fixture(t)
  const header = 'date,clicks,impressions,status,tz\n'
  const rows = Array.from({ length: 30 }, (_, i) =>
    '2026-01-' + String(i + 1).padStart(2, '0') + ',0,,complete,UTC').reverse()
  write('daily.csv', header + rows.join('\n') + '\n2026-01-31,7,14,partial,UTC')
  const { daily } = library(root).index
  assert.equal(daily.length, 28)
  assert.equal(daily[0].date, '2026-01-03')
  assert.deepEqual(daily.at(-1), { date: '2026-01-30', clicks: 0, impressions: null, tz: 'UTC' })
  for (const bad of [rows[0], '2026-02-30,0,1,complete,UTC', '2026-01-31,0,1,complete,Asia/Shanghai']) {
    write('daily.csv', header + rows[0] + '\n' + bad)
    assert.deepEqual(library(root).index.daily, [])
    assert.equal(library(root).index.issues.length, 1)
  }
})

test('an invalid row rejects that file atomically and diagnostics omit input values and filesystem paths', t => {
  const { root, write } = fixture(t)
  write('targets.csv', 'topic,keyword\nexample,reading')
  write('queries.csv', 'query,clicks,impressions\na,2,4\nb,-1,90')
  write('meta.json', '{PRIVATE')
  for (const invalid of [JSON.stringify(article), '{"key":"other"}', 'PRIVATE', '{"key":"b","title":"b","body":"x","url":"https://user:private@example.com"}']) {
    write('articles.jsonl', JSON.stringify(article) + '\n' + invalid)
    const { index, lookup } = library(root)
    assert.deepEqual(index.articles, [])
    assert.equal(lookup.size, 0)
    assert.equal(index.targets.length, 1)
    assert.deepEqual(index.queries, [])
    assert.equal(index.issues.length, 3)
    assert.doesNotMatch(index.issues.join(' '), /PRIVATE|private|xinghuo-sources-/)
  }
})

test('rejects malformed file types and symbolic links without reading their contents', t => {
  const { root, write } = fixture(t)
  write('offline.jsonl', JSON.stringify(article))
  symlinkSync(join(root, 'offline.jsonl'), join(root, 'articles.jsonl'))
  write('queries.csv', Buffer.from([0xff, 0xfe, 0xff]))
  write('targets.csv', 'topic,keyword\n')
  const { index } = library(root)
  assert.deepEqual(index.articles, [])
  assert.equal(index.issues.length, 3)
})

test('page reads are opt-in and restricted to the single configured hostname', async t => {
  env(t, 'GUILD_PAGE_HOST', undefined)
  const origin = 'https://bookshop.example'
  t.mock.method(https, 'get', () => { throw Error('Unexpected HTTPS call') })
  await assert.rejects(storePage(origin), /未启用/)
  for (const host of ['127.0.0.1', '::1', 'localhost', 'bookshop.example:443', 'a,b', 'example.local', origin, 'service.0x1']) {
    process.env.GUILD_PAGE_HOST = host
    assert.throws(() => pageURL(origin), /未启用/)
  }
  process.env.GUILD_PAGE_HOST = 'BookShop.Example'
  assert.equal(pageURL(origin + '/guides/lamp#why').href, origin + '/guides/lamp')
  for (const bad of [
    'not a URL', 'http://bookshop.example/', 'https://bookshop.example.other/', 'https://other.example',
    'https://user:pass@bookshop.example/', 'https://bookshop.example:8443/', origin + '/guide?token=abc'
  ]) await assert.rejects(storePage(bad), /指定域名/)
  assert.equal(https.get.mock.callCount(), 0)
})

// Stub the TLS transport and DNS resolver. No real requests or host lookups are made.
function mockHTTPS(t, { addresses = ['8.8.8.8'], status = 200, type = 'text/html', body = '<h1>Fixture</h1>' } = {}) {
  env(t, 'GUILD_PAGE_HOST', 'bookshop.example')
  t.mock.method(dns, 'lookup', (host, opts, done) => {
    assert.equal(host, 'bookshop.example')
    assert.equal(opts.family, 4)
    done(null, addresses.map(address => ({ address, family: 4 })))
  })
  return t.mock.method(https, 'get', (url, options, respond) => {
    const req = new EventEmitter()
    assert.equal(options.agent, false)
    assert.equal(options.headers.accept, 'text/html')
    assert.equal(options.headers.cookie, undefined)
    queueMicrotask(() => options.lookup(url.hostname, {}, (err, address) => {
      if (err) return req.emit('error', err)
      assert.equal(address, addresses[0])
      const stream = Readable.from([Buffer.from(body)])
      stream.statusCode = status
      stream.headers = { 'content-type': type, location: 'https://other.example/' }
      respond(stream)
    }))
    return req
  })
}

test('a public address supplies a bounded static HTML snapshot', async t => {
  const get = mockHTTPS(t, { type: 'text/html; charset=UTF-8' })
  const result = await storePage('https://bookshop.example/guide#intro')
  assert.equal(result.url, 'https://bookshop.example/guide')
  assert.equal(result.material, '<h1>Fixture</h1>')
  assert.match(result.context, /HTTP 200/)
  assert.equal(get.mock.callCount(), 1)
})

for (const address of ['127.0.0.1', '10.1.2.3', '192.168.1.1', '169.254.169.254', '172.20.1.2', '100.64.0.1', '::1']) {
  test('mixed DNS result containing a restricted address is refused ' + address, async t => {
    mockHTTPS(t, { addresses: ['8.8.8.8', address] })
    await assert.rejects(storePage('https://bookshop.example/'), /公开 IPv4/)
  })
}

for (const [options, expected] of [
  [{ status: 302 }, /302/], [{ status: 404 }, /404/], [{ type: 'application/json' }, /HTML/],
  [{ body: Buffer.alloc(3_000_001) }, /3 MB/]
]) {
  test('refuses redirects, failed responses, wrong types or excess size ' + expected, async t => {
    const get = mockHTTPS(t, options)
    await assert.rejects(storePage('https://bookshop.example/'), expected)
    assert.equal(get.mock.callCount(), 1)
  })
}
