import dns from 'node:dns'
import { lstatSync, readFileSync } from 'node:fs'
import https from 'node:https'
import { BlockList, isIP } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const data = fileURLToPath(new URL('./data/', import.meta.url))

export function csvRows(text) {
  const rows = []
  let cell = '', row = [], quoted = false
  const input = text.replace(/^\uFEFF/, '') + '\n'
  for (let i = 0; i < input.length; i++) {
    const c = input[i]
    if (c === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++ }
      else quoted = !quoted
    } else if (!quoted && c === ',') {
      row.push(cell)
      if (row.length > 300) throw Error('CSV 列数过多')
      cell = ''
    } else if (!quoted && (c === '\r' || c === '\n')) {
      row.push(cell)
      if (row.some(Boolean)) rows.push(row)
      if (rows.length > 25_001) throw Error('CSV 最多支持 25,000 行数据')
      cell = ''
      row = []
    } else cell += c
  }
  if (quoted) throw Error('CSV 引号不配对')
  return rows
}

const aliases = new Map([
  ['top queries', 'query'], ['queries', 'query'], ['热门查询', 'query'], ['热门搜索查询', 'query'], ['查询', 'query'],
  ['点击', 'clicks'], ['点击次数', 'clicks'], ['展示', 'impressions'], ['展示次数', 'impressions'],
  ['点击率', 'ctr'], ['平均点击率', 'ctr'], ['平均排名', 'position'], ['平均位置', 'position'], ['average position', 'position'],
  ['日期', 'date'], ['timezone', 'tz']
])

function table(text, required) {
  const [raw, ...rows] = csvRows(text)
  if (!rows.length) throw Error('缺少数据行')
  const names = raw.map(v => v.trim().toLowerCase()).map(name => aliases.get(name) || name)
  if (new Set(names).size !== names.length) throw Error('有重复列')
  const missing = required.filter(n => !names.includes(n))
  if (missing.length) throw Error('缺少列 ' + missing.join(', '))
  return rows.map((row, i) => {
    if (row.length !== names.length) throw Error('第 ' + (i + 2) + ' 行列数与表头不符')
    return Object.fromEntries(names.map((name, j) => [name, row[j].trim()]))
  })
}

function field(value, max, required = false) {
  if (value == null) value = ''
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw Error('字段缺失、类型不对或长度超出限制')
  return value.trim()
}

function reference(value) {
  const raw = field(value, 1600)
  if (!raw) return ''
  const url = URL.parse(raw)
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw Error('请使用完整且不带登录信息的 HTTP(S) 网址')
  return url.href
}

function articles(text) {
  const lookup = new Map()
  const rows = text.split(/\r?\n/).filter(line => line.trim())
  if (!rows.length) throw Error('没有文章')
  for (const line of rows) {
    const a = JSON.parse(line)
    const key = field(a.key, 150, true)
    if (lookup.has(key)) throw Error('文章 key 重复')
    if (a.tags != null && !Array.isArray(a.tags)) throw Error('tags 需要字符串数组')
    lookup.set(key, {
      key, title: field(a.title, 180, true), url: reference(a.url), summary: field(a.summary, 2000),
      tags: (a.tags || []).map(v => field(v, 120)), updatedAt: field(a.updatedAt, 80),
      seoTitle: field(a.seoTitle, 300), seoDescription: field(a.seoDescription, 2000),
      body: field(a.body, 2_990_000, true)
    })
  }
  return lookup
}

function targets(text) {
  return table(text, ['topic', 'keyword']).map(r => ({
    topic: field(r.topic, 180, true), intent: r.intent || '', keyword: field(r.keyword, 400, true),
    related: r.related || '', url: reference(r.url), evidence: r.evidence || '',
    action: field(r.action, 4000), metric: r.metric || '', range: field(r.range, 500)
  }))
}

function metric(value = '', kind = 'count') {
  if (/^(?:|—|-|未知|n\/a|null)$/i.test(value)) return null
  const percent = kind === 'ctr' && value.endsWith('%')
  const raw = percent ? value.slice(0, -1) : value
  const n = Number(raw) / (percent ? 100 : 1)
  if (!/^\d+(?:\.\d+)?$/.test(raw) || !Number.isFinite(n) || (kind === 'count' && !Number.isSafeInteger(n)) ||
      (kind === 'ctr' && n > 1) || (kind === 'position' && n <= 0))
    throw Error('请检查非负整数计数、正数排名或点击率格式（如 0.12 或 12%）')
  return n
}

const counts = r => ({ clicks: metric(r.clicks), impressions: metric(r.impressions) })

function queries(text) {
  return table(text, ['query', 'clicks', 'impressions']).map(r => ({
    query: field(r.query, 400, true), ...counts(r), position: metric(r.position, 'position'), ctr: metric(r.ctr, 'ctr')
  }))
}

function daily(text) {
  const rows = table(text, ['date', 'status', 'tz', 'clicks', 'impressions']).filter(r => r.status === 'complete')
  const dates = new Set()
  for (const { date, tz } of rows) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date || dates.has(date)) throw Error('完整日的日期无效或重复')
    if (!tz || tz !== rows[0].tz) throw Error('请提供一致的统计时区')
    dates.add(date)
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date)).slice(-28)
    .map(r => ({ date: r.date, ...counts(r), tz: r.tz }))
}

function metadata(text) {
  const m = JSON.parse(text)
  return { period: field(m.period, 500), importedAt: field(m.importedAt, 80), edition: field(m.edition, 80) }
}

// Each optional file is an independent snapshot. A broken file never commits a partial set of rows.
export function library(root = join(process.env.GUILD_DATA || data, 'library')) {
  const issues = []
  const read = (name, parse, fallback = []) => {
    try {
      if (!lstatSync(root).isDirectory()) throw Error('请使用普通资料目录')
      const path = join(root, name)
      const stat = lstatSync(path)
      if (!stat.isFile() || stat.size > 10_000_000) throw Error('仅支持 10 MB 以内的普通文件')
      const text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path))
      if (text.includes('\0')) throw Error('文件含无效字符')
      return parse(text)
    } catch (e) {
      if (e.code !== 'ENOENT') {
        const reason = e.code || e instanceof SyntaxError || e instanceof TypeError ? '请检查文件权限、UTF-8 编码和数据格式' : e.message
        issues.push(name + ' 未载入。' + reason + '。')
      }
      return fallback
    }
  }
  const lookup = read('articles.jsonl', articles, new Map())
  const meta = read('meta.json', metadata, {})
  const pageHost = configuredHost()
  if (process.env.GUILD_PAGE_HOST && !pageHost) issues.push('GUILD_PAGE_HOST 须为单一公开域名，网页读取已关闭。')
  const index = {
    articles: [...lookup.values()].map(({ key, title, summary, tags, url, updatedAt }) => ({ key, title, summary, tags, url, updatedAt })),
    targets: read('targets.csv', targets), queries: read('queries.csv', queries), daily: read('daily.csv', daily),
    edition: meta.edition || '未标版本', period: meta.period || '未注明日期范围', importedAt: meta.importedAt || '',
    pageHost, issues
  }
  return { index, lookup }
}

const escapeHTML = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export function articleSource(a) {
  const title = escapeHTML(a.seoTitle || a.title)
  const description = a.seoDescription ? '<meta name="description" content="' + escapeHTML(a.seoDescription) + '">' : ''
  return {
    title: a.title, url: a.url || '',
    material: '<html><head><title>' + title + '</title>' + description + '</head><body><article><h1>' + escapeHTML(a.title) +
      '</h1>\n' + a.body + '\n</article></body></html>',
    context: ['本地文章 ' + a.key, a.updatedAt, '根据文章字段拼装，未包含完整网页模板，非实时页面。'].filter(Boolean).join(' · ')
  }
}

// Web access is opt-in. Only a single configured hostname can be requested.
function configuredHost() {
  const host = (process.env.GUILD_PAGE_HOST || '').trim().toLowerCase()
  if (!host || host.length > 253 || !host.includes('.') || isIP(host) ||
      !host.split('.').every(s => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(s)) ||
      /\.(?:local|localhost|internal|home\.arpa|onion|invalid|test|\d+)$/.test(host)) return ''
  return URL.parse('https://' + host)?.hostname === host ? host : ''
}

export function pageURL(raw) {
  const host = configuredHost()
  if (!host) throw Error('网页读取未启用。请粘贴 HTML，或配置 GUILD_PAGE_HOST 后重启服务。')
  const u = URL.parse(raw)
  if (!u || u.protocol !== 'https:' || u.hostname !== host || u.port || u.username || u.password || u.search)
    throw Error('只支持指定域名的 HTTPS 网页，请移除登录信息、非标准端口和查询参数。')
  u.hash = ''
  return u
}

// Use the checked IPv4 address for the actual TLS socket. Never resolve the host a second time.
const restricted = new BlockList()
for (const [address, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]
]) restricted.addSubnet(address, prefix)

function publicLookup(host, options, done) {
  dns.lookup(host, { family: 4, all: true }, (err, rows) => {
    if (err || !rows?.length || rows.some(r => isIP(r.address) !== 4 || restricted.check(r.address)))
      return done(Error('域名未解析到可用的公开 IPv4 地址，请改为粘贴 HTML。'))
    if (options.all) return done(null, rows)
    done(null, rows[0].address, 4)
  })
}

export async function storePage(raw) {
  const u = pageURL(raw)
  const response = await new Promise((resolve, reject) => {
    https.get(u, {
      agent: false, family: 4, lookup: publicLookup, signal: AbortSignal.timeout(18_000),
      headers: { accept: 'text/html', 'user-agent': 'Xinghuo-Page-Check/1.0' }
    }, resolve).once('error', reject)
  })
  const status = response.statusCode
  if (status !== 200 || !/^text\/html(?:\s*;|$)/i.test(response.headers['content-type'] || '')) {
    response.destroy()
    throw Error('未取得 HTML，HTTP ' + status + '。不会跟随重定向，请粘贴最终页源码。')
  }
  const chunks = []
  let size = 0
  for await (const chunk of response) {
    size += chunk.length
    if (size > 3_000_000) throw Error('页面超过 3 MB，请仅粘贴需要检查的源码。')
    chunks.push(chunk)
  }
  const material = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
  return { url: u.href, material, context: '公开页面 HTML · HTTP 200 · ' + new Date().toISOString() + ' · 未执行前端脚本' }
}
