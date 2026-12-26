// Local HTTP and real temporary SQLite. Never invoke Codex, a platform, or live store data.
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as wait } from 'node:timers/promises'
import { makeApp } from '../server.mjs'

const makeJob = (overrides = {}) => ({
  nonce: randomUUID(), skillId: 'blog-write', kind: 'draft',
  fields: { title: '离线测试', brand: '示例品牌', market: '美国', goal: '写一个提纲', material: '仅供本地测试的样本' },
  ...overrides,
})

async function isolated(t, model = async () => { throw Error('本例不应启动模型') }) {
  const dir = mkdtempSync(join(tmpdir(), 'pixel-backend-test-'))
  let server, origin, session
  const stop = async () => {
    if (!server?.listening) return
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
  }
  t.after(async () => {
    await stop()
    rmSync(dir, { force: true, recursive: true })
  })
  const start = async () => {
    server = makeApp({ dir, model, buildLibrary: () => ({ index: { synthetic: true }, lookup: new Map() }) })
    const listening = once(server, 'listening')
    server.listen(0, '127.0.0.1')
    await listening
    origin = 'http://127.0.0.1:' + server.address().port
    const page = await fetch(origin + '/')
    assert.equal(page.status, 200)
    assert.match(page.headers.get('cache-control'), /no-store/)
    assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/)
    const html = await page.text()
    const tag = html.match(/<meta\b[^>]*\bname\s*=\s*["']?guild\b[^>]*>/i)?.[0]
    session = tag?.match(/\bcontent\s*=\s*["']?([0-9a-f]{48})\b/i)?.[1]
    assert.ok(session, 'The local UI must contain a bound session token')
    assert.ok(!html.includes('SESSION_KEY'))
  }
  const request = async (path, { input, headers = {}, expected = 200, raw } = {}) => {
    const post = input !== undefined || raw !== undefined
    const h = { 'x-guild': session, ...(post && { origin, 'content-type': 'application/json' }), ...headers }
    for (const key of Object.keys(h)) if (h[key] === undefined) delete h[key]
    const reply = await fetch(origin + path, { method: post ? 'POST' : 'GET', headers: h,
      body: post ? raw ?? JSON.stringify(input) : undefined })
    const data = await reply.json()
    assert.equal(reply.status, expected, path + ' returned ' + reply.status + ' instead of ' + expected)
    if (expected >= 400) assert.ok(data.error)
    return data
  }
  const api = {
    request, stop, start, key: () => session,
    boot: () => request('/api/boot'),
    jobs: () => request('/api/jobs'),
    job: id => request('/api/job?id=' + encodeURIComponent(id)),
    create: (input, expected = 200) => request('/api/jobs', { input, expected }),
    change: (id, action, expected = 200) => request('/api/change', { input: { id, action }, expected }),
  }
  await start()
  return api
}

test('local session, origin and JSON requirements protect job data', async t => {
  const api = await isolated(t)
  const input = makeJob()
  const { request } = api
  await request('/api/jobs', { headers: { 'x-guild': undefined }, expected: 403 })
  await request('/api/jobs', { input, headers: { 'x-guild': 'not-a-real-session' }, expected: 403 })
  await request('/api/jobs', { input, headers: { origin: 'https://example.invalid' }, expected: 403 })
  await request('/api/jobs', { input, headers: { origin: undefined }, expected: 404 })
  await request('/api/jobs', { input, headers: { 'content-type': 'text/plain' }, expected: 404 })
  await request('/api/jobs', { raw: '{bad json', expected: 400 })
  const boot = await api.boot()
  assert.deepEqual(boot.library, { synthetic: true })
  assert.equal(boot.catalog.length, 127)
  assert.ok(boot.catalog.every(s => !('source' in s)))
  assert.deepEqual(boot.jobs, [])
  await request('/api/article?id=absent', { expected: 400 })
  await request('/api/job?id=absent', { expected: 400 })
  await request('/api/not-a-route', { expected: 404 })
})

test('all 127 catalogue entries can build briefs and each installed manual can reach a mock model', async t => {
  let calls = 0, seen
  const api = await isolated(t, async (prompt, signal) => {
    calls++
    seen = { prompt, signal }
    return '离线模型样本'
  })
  const { catalog } = await api.boot()
  let installed = 0
  for (const skill of catalog) {
    const payload = makeJob({ skillId: skill.id, kind: 'brief' })
    const result = await api.create(payload)
    const brief = await api.job(result.id)
    assert.equal(brief.status, 'review', skill.id)
    assert.ok(brief.result.markdown.includes(skill.guide), skill.id)
    assert.ok(brief.result.markdown.includes(skill.id), skill.id)
    const submission = { ...payload, kind: 'codex', confirm: true, nonce: randomUUID() }
    if (!skill.available) {
      await api.create(submission, 400)
      continue
    }
    installed++
    const run = await api.create(submission)
    const returned = await api.job(run.id)
    assert.equal(returned.status, 'review', skill.id)
    assert.equal(returned.result.markdown, '离线模型样本')
    assert.equal(seen.signal.aborted, false)
    if(skill.sourceType==='builtin'){
      assert.ok(seen.prompt.includes('内置方法'),skill.id)
      assert.ok(seen.prompt.includes(skill.id),skill.id)
    }else if(skill.provider){
      assert.ok(seen.prompt.includes(skill.sourceType==='report'?'Semrush · '+skill.method:'name: '+skill.method),skill.id)
      assert.ok(seen.prompt.includes(skill.providerName))
      assert.ok(!seen.prompt.includes('connector_'))
    }else{
      assert.ok(seen.prompt.includes('name: ' + skill.id), 'missing instructions for ' + skill.id)
      assert.ok(seen.prompt.includes('name: ' + skill.group), 'missing hub for ' + skill.id)
    }
    assert.ok(seen.prompt.includes(skill.guide), skill.id)
    assert.ok(seen.prompt.includes(payload.fields.material), skill.id)
    assert.ok(seen.prompt.includes('不要发布'), skill.id)
  }
  assert.equal(catalog.length, 127)
  assert.equal(calls, installed)
  t.diagnostic('127 项简报，' + installed + ' 项内置方法、手册或报表方法经模拟模型完成。真实模型调用 0 次。')
})

test('edits, stale drafts, run, review, archive and restart preserve the same job', async t => {
  const api = await isolated(t)
  const draft = makeJob()
  const saved = await api.create(draft)
  assert.equal(saved.status, 'draft')
  assert.equal((await api.create(draft)).id, saved.id)
  await wait(4)
  const edit = makeJob({ draftId: saved.id, updated: saved.updated, fields: { ...draft.fields,
    title: '文章简报修订', stage: 2, route: 'journal', sample: true, material: '不出现在摘要中的测试材料' } })
  const edited = await api.create(edit)
  assert.equal(edited.id, saved.id)
  assert.equal((await api.create(edit)).updated, edited.updated)
  await api.create({ ...edit, nonce: randomUUID() }, 400)
  const payload = { ...edit, updated: edited.updated, kind: 'brief', nonce: randomUUID() }
  const run = await api.create(payload)
  assert.equal(run.id, saved.id)
  const result = await api.job(run.id)
  assert.equal(result.status, 'review')
  // Old create/edit requests can arrive after the draft has been promoted.
  // They must resolve to the existing job without recreating a stale draft.
  for (const late of [draft, edit]) {
    const replay = await api.create(late)
    assert.equal(replay.id, run.id)
    assert.equal(replay.status, 'review')
    assert.equal(replay.title, edited.title)
  }
  assert.ok(result.result.markdown.includes(edit.fields.material))
  assert.equal(result.fields.stage, 2)
  assert.equal(result.fields.route, 'journal')
  assert.equal((await api.create(payload)).id, run.id)
  await api.create({ ...payload, nonce: randomUUID() }, 400)
  const checked = await api.change(run.id, 'review')
  assert.equal(checked.status, 'done')
  assert.ok(checked.reviewed)
  await api.change(run.id, 'review', 400)
  assert.equal((await api.change(run.id, 'archive')).archived, 1)
  const summary = await api.jobs()
  assert.equal(summary.length, 1)
  assert.equal(summary[0].archived, 1)
  assert.equal(summary[0].sample, 1)
  assert.equal(summary[0].stage, 2)
  assert.ok(!JSON.stringify(summary).includes(edit.fields.material))
  assert.ok(!('nonce' in result))
  const old = api.key()
  await api.stop()
  await api.start()
  assert.ok(api.key() !== old)
  await api.request('/api/jobs', { headers: { 'x-guild': old }, expected: 403 })
  const restored = await api.job(run.id)
  assert.deepEqual(restored.result, result.result)
  assert.equal(restored.reviewed, checked.reviewed)
  assert.equal(restored.archived, 1)
  for (const late of [draft, edit, payload]) {
    const replay = await api.create(late)
    assert.equal(replay.id, run.id)
    assert.equal(replay.archived, 1)
    assert.equal(replay.status, 'done')
  }
  assert.equal((await api.change(run.id, 'restore')).archived, 0)
  const reopened = await api.change(run.id, 'reopen')
  assert.equal(reopened.status, 'review')
  assert.equal(reopened.reviewed, null)
  assert.equal((await api.jobs()).length, 1)
})

test('a restart marks interrupted work and does not accept stale completions', async t => {
  let pending
  const api = await isolated(t, async (_, signal) => new Promise(resolve => { pending = { signal, resolve } }))
  const available = (await api.boot()).catalog.find(s => s.available)
  if (!available) return t.skip('No local skill instructions installed')
  const payload = makeJob({ kind: 'codex', skillId: available.id, confirm: true })
  const before = await api.create(payload)
  assert.equal(before.status, 'running')
  await api.stop()
  assert.ok(pending.signal.aborted)
  await api.start()
  pending.resolve('old reply after shutdown')
  await wait(10)
  const after = await api.job(before.id)
  assert.equal(after.status, 'failed')
  assert.ok(after.error)
  assert.equal(after.result, null)
  assert.equal(after.fields.material, payload.fields.material)
  assert.equal((await api.create(payload)).id, before.id)
  assert.equal((await api.jobs()).length, 1)
})

test('duplicate requests, concurrency and cancellation cannot create or revive extra work', async t => {
  const pending = []
  const api = await isolated(t, async (prompt, signal) => new Promise(resolve => pending.push({ signal, resolve })))
  const available = (await api.boot()).catalog.find(s => s.available)
  if (!available) return t.skip('No local skill instructions installed')
  const first = makeJob({ kind: 'codex', skillId: available.id, confirm: true })
  const running = await api.create(first)
  assert.equal(running.status, 'running')
  assert.equal((await api.create(first)).id, running.id)
  assert.equal(pending.length, 1)
  await api.change(running.id, 'review', 400)
  await api.change(running.id, 'archive', 400)
  const second = await api.create({ ...first, nonce: randomUUID() })
  const third = await api.create({ ...first, nonce: randomUUID() })
  await api.create({ ...first, nonce: randomUUID() }, 400)
  assert.equal(pending.length, 3)
  assert.equal((await api.change(running.id, 'cancel')).status, 'cancelled')
  assert.equal(pending[0].signal.aborted, true)
  pending[0].resolve('已取消的迟到结果')
  pending[1].resolve('有效样本')
  pending[2].resolve('   ')
  await wait(5)
  const stopped = await api.job(running.id)
  assert.equal(stopped.status, 'cancelled')
  assert.equal(stopped.result, null)
  assert.equal(stopped.fields.material, first.fields.material)
  assert.equal((await api.job(second.id)).status, 'review')
  assert.equal((await api.job(third.id)).status, 'failed')
  assert.equal((await api.create(first)).status, 'cancelled')
  assert.equal(pending.length, 3)
  await api.change(running.id, 'cancel', 400)
})

test('invalid inputs and absent consent fail before work starts', async t => {
  let calls = 0
  const api = await isolated(t, async () => { calls++; return 'unexpected' })
  for (const invalid of [
    { skillId: 'unknown' }, { kind: 'publish' }, { nonce: 'short' }, { fields: { title: [] } },
    { fields: { goal: 'x'.repeat(4001) } }, { fields: { title: 'x\0y' } },
    { fields: { url: 'file:///private/example' } }, { fields: { url: 'https://test:test@example.invalid' } },
    { kind: 'codex', confirm: false }, { kind: 'codex', confirm: 'true' }, { kind: 'codex', confirm: true, fields: {} },
    { kind: 'codex', confirm: true, fields: { material: 'a'.repeat(85001) } },
    { kind: 'quick', fields: {} }, { kind: 'engine', skillId: 'ads-meta' }, { kind: 'math', skillId: 'seo' },
  ]) await api.create(makeJob(invalid), 400)
  await api.change('missing-job', 'review', 400)
  assert.equal(calls, 0)
  assert.deepEqual(await api.jobs(), [])
})
