import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {buildOffline, offlineHTML} from '../tools/build-offline.mjs'

const source = fileURLToPath(new URL('../tools/build-offline.mjs', import.meta.url))
const manifest = JSON.parse(readFileSync(new URL('../runtime.json', import.meta.url), 'utf8'))

test('the offline entry embeds a closed graph of browser modules, with no server shell or session', () => {
  const html = offlineHTML()
  const {imports} = JSON.parse(html.match(/<script type="importmap">([^<]+)<\/script>/)[1])
  assert.ok(imports['xh/workflow-ui.mjs'])
  assert.ok(imports['xh/workflow.mjs'])
  assert.ok(imports['xh/i18n.mjs'])
  for (const key of ['app.mjs', 'batch.mjs', 'server.mjs']) assert.ok(!imports['xh/' + key])
  for (const [key, uri] of Object.entries(imports)) {
    assert.ok(key.startsWith('xh/') && manifest.browser.includes(key.slice(3)), key)
    assert.match(uri, /^data:text\/javascript;base64,[A-Za-z0-9+/]+=*$/)
    const code = Buffer.from(uri.split(',')[1], 'base64').toString('utf8')
    for (const [,ref] of code.matchAll(/^[ \t]*(?:import|export)\s*(?:[^\x22\x27]*\bfrom\s*)?['"]([^'"]+)['"]/gm)) {
      assert.ok(Object.hasOwn(imports, ref), key + ' -> ' + ref)
    }
  }
  assert.doesNotMatch(html, /SESSION_KEY|<meta name="guild"|<script[^>]+\ssrc=|<(?:img|a|link)\s[^>]*(?:src|href)="(?!data:)/)
  assert.match(html, /<style>[\s\S]+<\/style>/)
  assert.match(html, /data:image\/svg\+xml;base64,/)
  assert.match(html, /offline:true/)
  assert.match(html, /motion:false/)
})

test('the offline CSP denies network, framing and form submission and trusts only bundled inline scripts', () => {
  const html = offlineHTML()
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1]
  for (const directive of ['default-src', 'connect-src', 'frame-src', 'form-action', 'base-uri', 'worker-src']) {
    assert.ok(policy.includes(directive + " 'none'"), directive)
  }
  const scripts = Array.from(html.matchAll(/<script type="(?:importmap|module)">([\s\S]*?)<\/script>/g))
  assert.equal(scripts.length, 2)
  const hashes = scripts.map(([,code]) => "'sha256-" + createHash('sha256').update(code).digest('base64') + "'")
  assert.equal(policy.match(/script-src ([^;]*)/)[1], [...hashes, 'data:'].join(' '))
})

test('CLI produces a repeatable standalone bundle from any working directory and protects unrelated files', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'xinghuo-offline-'))
  t.after(() => rmSync(cwd, {recursive:true, force:true}))
  const output = join(cwd, 'nested', 'demo.html')
  execFileSync(process.execPath, [source, 'nested/demo.html'], {cwd})
  const first = readFileSync(output, 'utf8')
  assert.equal(first, offlineHTML())
  assert.equal(buildOffline(output), output)
  assert.equal(readFileSync(output, 'utf8'), first)
  writeFileSync(output, '<p>Existing document</p>')
  assert.throws(() => buildOffline(output), /unrelated file/)
  assert.equal(readFileSync(output, 'utf8'), '<p>Existing document</p>')
  assert.throws(() => buildOffline(join(cwd, 'demo.mjs')), /HTML output/)
})
