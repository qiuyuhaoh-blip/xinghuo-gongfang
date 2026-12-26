import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getCatalog } from '../catalog.mjs'
import { capabilities, codexText, instructions, promptFor } from '../runner.mjs'

function fixture(t) {
  const skillsDir = mkdtempSync(join(tmpdir(), 'pixel-catalog-'))
  t.after(() => rmSync(skillsDir, { recursive: true, force: true }))
  return {
    skillsDir,
    inspect: id => getCatalog({ skillsDir }).find(item => item.id === id),
    put(id, name = id, body = '# Scope', text) {
      const root = join(skillsDir, id)
      mkdirSync(root, { recursive: true })
      writeFileSync(join(root, 'SKILL.md'), text ?? `---\nname: ${name}\ndescription: example\n---\n${body}\n`)
    },
  }
}

test('all methods work without external handbooks or connector configuration', () => {
  const all = getCatalog({ skillsDir: '', pluginCache: '' })
  assert.equal(all.filter(card => card.sourceType === 'builtin').length, 119)
  assert.equal(all.filter(card => card.sourceType === 'report').length, 8)
  assert.equal(all.length, 127)
  assert.equal(all.filter(s=>!s.provider).length,101)
  for (const [group, count] of Object.entries({ seo: 61, blog: 32, ads: 34 })) {
    const rows = all.filter(item => item.group === group)
    assert.equal(rows.length, count)
    assert.equal(rows[0].id, group)
    for (const row of rows) {
      assert.match(row.id, /^(seo|blog|ads)(-[a-z]+)*$/)
      assert.equal(row.id.split('-')[0], group)
      if(row.provider){
        assert.equal(row.group,'seo')
        assert.ok(row.method && row.providerName && row.stamp)
      }else{
        assert.equal(row.repo, 'https://github.com/AgriciDaniel/claude-' + group)
      }
      assert.equal(typeof row.needs, 'string')
      assert.equal(row.available, true)
      assert.equal(row.source, '')
      const prompt = promptFor(row, {title: row.title, brand: '示例', market: '中文', material: '样本'}, all)
      for (const value of [row.guide, row.output, row.input, row.id]) assert.ok(prompt.includes(value), row.id)
      if (row.sourceType === 'builtin') assert.match(prompt, /星火工坊内置方法/)
      for (const key of ['title', 'description', 'input', 'output', 'guide']) {
        assert.match(row[key], /[\u4e00-\u9fff]/, row.id + ' ' + key)
      }
    }
  }
  for (const key of ['id', 'title', 'description', 'guide']) {
    assert.equal(new Set(all.map(item => item[key])).size, all.length, 'duplicate ' + key)
  }
  assert.equal(all.some(item => item.id === 'jev'), false)
})

test('missing, mismatched and incomplete manuals fall back to the built-in method', t => {
  const f = fixture(t)
  f.put('ads-meta')
  assert.deepEqual(f.inspect('ads-meta').missing, ['ads'])
  f.put('ads')
  assert.equal(f.inspect('ads-meta').sourceType, 'manual')
  f.put('ads-meta', 'ads-google')
  assert.deepEqual(f.inspect('ads-meta').missing, ['ads-meta'])
  f.put('ads-meta', 'ads-meta', '')
  assert.equal(f.inspect('ads-meta').sourceType, 'builtin')
  f.put('ads-meta', 'ads-meta', '', 'description: no front matter')
  assert.equal(f.inspect('ads-meta').sourceType, 'builtin')
  f.put('ads-other')
  assert.equal(f.inspect('ads-other'), undefined)
})

test('linked SEO folders and CRLF front matter are supported without exposing an unrelated executable', t => {
  const f = fixture(t)
  f.put('seo')
  f.put('example', '', '', '\uFEFF---\r\nname: "seo-page"\r\ndescription: a valid example\r\n---\r\nBody')
  symlinkSync(join(f.skillsDir, 'example'), join(f.skillsDir, 'seo-page'), 'dir')
  const skill = f.inspect('seo-page')
  assert.equal(skill.sourceType, 'manual')
  assert.match(instructions(skill, getCatalog({skillsDir:f.skillsDir})), /Body/)
  assert.equal(skill.invokeId, 'seo-page')
  assert.equal(skill.internal, false)
  assert.equal(f.inspect('example'), undefined)
})

test('the chart capability stays behind the editorial workflow', t => {
  const f = fixture(t)
  f.put('blog')
  f.put('blog-chart')
  assert.deepEqual(f.inspect('blog-chart').missing, ['blog-write'])
  f.put('blog-write')
  const chart = f.inspect('blog-chart')
  assert.equal(chart.sourceType, 'manual')
  assert.equal(chart.internal, true)
  assert.equal(chart.invokeId, 'blog-write')
  assert.match(chart.guide, /blog-rewrite/)
})

test('instructions are returned independently from external account or API readiness', t => {
  const f = fixture(t)
  f.put('seo')
  f.put('seo-dataforseo')
  const data = f.inspect('seo-dataforseo')
  assert.equal(data.available, true)
  assert.match(data.needs, /DataForSEO/)
  assert.match(f.inspect('ads-launch').guide, /禁止创建平台草稿/)
  assert.match(f.inspect('ads-math').guide, /分母为零/)
  assert.match(f.inspect('blog-decay').guide, /缺行不按零/)
  const snapshot = getCatalog({ skillsDir: f.skillsDir })
  snapshot[0].guide = 'overwritten'
  assert.notEqual(f.inspect('seo').guide, 'overwritten')
})

test('only explicitly selected manuals and their own reference material enter the prompt', t => {
  const f = fixture(t)
  f.put('seo','seo','VALID_HUB')
  f.put('seo-page','seo-page','VALID_PAGE')
  f.put('seo-geo','seo-geo','UNRELATED_GEO')
  const refs = join(f.skillsDir, 'seo', 'references')
  mkdirSync(refs)
  writeFileSync(join(refs, 'quality-gates.md'), 'PAGE_REFERENCE')
  writeFileSync(join(refs, 'unrelated.md'), 'UNRELATED_REFERENCE')
  const catalog = getCatalog({skillsDir: f.skillsDir})
  const page = catalog.find(c => c.id === 'seo-page')
  const text = instructions(page, catalog)
  assert.match(text, /VALID_HUB[\s\S]*VALID_PAGE[\s\S]*PAGE_REFERENCE/)
  assert.doesNotMatch(text, /UNRELATED/)
  const technical = catalog.find(c => c.id === 'seo-technical')
  assert.equal(technical.sourceType,'builtin')
  assert.doesNotMatch(instructions(technical, catalog), /VALID_HUB|UNRELATED/)
  f.put('seo-page','other','UNRELATED_REPLACEMENT')
  assert.throws(() => instructions(page, catalog), /已变化/)
})

test('explicit Codex path is checked and the isolated subprocess uses only stdin and selected environment', {skip:process.platform==='win32'}, async t => {
  const {skillsDir} = fixture(t)
  const path = join(skillsDir, 'fake codex')
  const previous = process.env.GUILD_CODEX_BIN
  const marker = process.env.GUILD_TEST_SECRET
  t.after(() => {
    if (previous === undefined) delete process.env.GUILD_CODEX_BIN
    else process.env.GUILD_CODEX_BIN = previous
    if (marker === undefined) delete process.env.GUILD_TEST_SECRET
    else process.env.GUILD_TEST_SECRET = marker
  })
  process.env.GUILD_CODEX_BIN = path
  process.env.GUILD_TEST_SECRET = 'private'
  assert.equal(capabilities().codex, false)
  await assert.rejects(codexText('fixture'),/GUILD_CODEX_BIN/)
  writeFileSync(path, `#!/usr/bin/env node
const {readFileSync}=require('node:fs')
const args=process.argv.slice(2)
if (process.env.GUILD_TEST_SECRET || args.includes('fixture') || readFileSync(0,'utf8')!=='fixture') process.exit(1)
if (!args.includes('read-only') || !args.includes('--ignore-user-config') || !args.includes('--ephemeral')) process.exit(1)
if (!args.includes('--output-schema') || !readFileSync(args[args.indexOf('--output-schema')+1],'utf8').includes('object')) process.exit(1)
console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'mock response'}}))
console.log(JSON.stringify({type:'turn.completed'}))
`, {mode:0o700})
  assert.equal(capabilities().codex, true)
  assert.equal(await codexText('fixture', undefined, {schema:{type:'object'}}), 'mock response')
})
