import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { readFileSync, mkdtempSync, existsSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { localURL, ready } from '../launch.mjs'

const run = promisify(execFile)
const launch = fileURLToPath(new URL('../launch.mjs', import.meta.url))
const health = { name: 'xinghuo-gongfang', version: 4, edition: JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version }

async function listen(t, handler) {
  const server = createServer(handler)
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  t.after(() => server.close())
  return server.address().port
}

test('launcher only accepts numeric loopback ports', () => {
  assert.equal(localURL(), 'http://127.0.0.1:4330/')
  assert.equal(localURL('65535'), 'http://127.0.0.1:65535/')
  for (const port of ['0', '001', '1e3', '', ' -1', '65536', '80@elsewhere', '80/path']) {
    assert.throws(() => localURL(port), /GUILD_PORT/)
  }
})

test('launcher refuses unrelated, old or redirecting services', async t => {
  let redirected = false
  let mode
  const port = await listen(t, (req, res) => {
    if (req.url !== '/health') redirected = true
    if (mode === 'redirect') res.writeHead(302, { location: '/never' })
    res.end(JSON.stringify({ ...health, ...mode }))
  })
  const url = localURL(port)
  mode = { name: 'other' }
  await assert.rejects(ready(url), /无法确认/)
  mode = { edition: '4.0' }
  await assert.rejects(ready(url), /其他版本/)
  mode = { version: 3 }
  await assert.rejects(ready(url), /其他版本/)
  mode = 'redirect'
  await assert.rejects(ready(url), /无法确认/)
  assert.equal(redirected, false)
})

test('launcher reuses the right listener without creating a second data store', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'xinghuo-launch-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const port = await listen(t, (_, res) => res.end(JSON.stringify(health)))
  const env = { ...process.env, GUILD_DATA: join(dir, '未使用的存档'), GUILD_PORT: String(port) }
  const { stdout } = await run(process.execPath, [launch, '--no-open'], { env, cwd: dir, timeout: 8000 })
  assert.ok(stdout.includes(localURL(port)))
  assert.equal(existsSync(env.GUILD_DATA), false)
})

test('CLI and launcher recognize the entry script through a linked folder', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'xinghuo-linked-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const root = join(dir, 'linked project')
  symlinkSync(fileURLToPath(new URL('../', import.meta.url)), root, 'junction')
  const {stdout} = await run(process.execPath, [join(root, 'guild.mjs'), 'flows', '--json'], {cwd: dir})
  assert.equal(JSON.parse(stdout).workflows.search.name, 'SEO + GEO')
  const port = await listen(t, (_, res) => res.end(JSON.stringify(health)))
  const result = await run(process.execPath, [join(root, 'launch.mjs'), '--no-open'], {
    cwd: dir, env: {...process.env, GUILD_DATA: dir, GUILD_PORT: String(port)}, timeout: 8000,
  })
  assert.ok(result.stdout.includes(localURL(port)))
})
