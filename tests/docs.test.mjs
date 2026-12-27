import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {runWorkflow, sampleInput} from '../public/workflow.mjs'

const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n')
const blocks = (file, language) => [...read(file).matchAll(/^```(\w+)\n([\s\S]*?)^```$/gm)]
  .filter(([, lang]) => lang === language).map(([, , text]) => text.trim())

test('local links and images reachable from the project homepage exist', () => {
  const pages = new Set(['README.md'])
  for (const page of pages) {
    const text = read(page).replace(/^```[\s\S]*?^```$/gm, '')
    for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^https?:|^#/.test(link)) continue
      const target = new URL(link, new URL(page, root))
      assert.ok(target.href.startsWith(root.href), page + ' → ' + link)
      assert.ok(existsSync(target), page + ' → ' + link)
      if (target.pathname.endsWith('.md')) pages.add(decodeURIComponent(target.href.slice(root.href.length)))
    }
  }
  assert.ok(pages.has('docs/README.md'))
  assert.ok(pages.has('docs/en/README.md'))
  for (const path of pages) {
    const body = read(path).replace(/^---\n[\s\S]*?\n---\n\n/, '')
    const toggle = body.match(/^(?:\*\*简体中文\*\* · \[English\]\(([^)]+)\)|\[简体中文\]\(([^)]+)\) · \*\*English\*\*)\n\n# /)
    assert.ok(toggle, 'Missing language link on ' + path)
    const current = new URL(path, root)
    const opposite = new URL(toggle[1] || toggle[2], current)
    assert.notEqual(current.href, opposite.href)
    const other = read(opposite).replace(/^---\n[\s\S]*?\n---\n\n/, '')
    const reverse = other.split('\n')[0].match(/\[([^\]]+)\]\(([^)]+)\)/)
    assert.equal(reverse?.[1], toggle[1] ? '简体中文' : 'English', path)
    assert.equal(new URL(reverse[2], opposite).href, current.href, path)
  }
})

test('the published bookshop report reproduces the UI and CLI sample', () => {
  const input = JSON.parse(read('examples/search.json'))
  assert.deepEqual(input, sampleInput('search'))
  const result = runWorkflow('search', input)
  const switcher = '**简体中文** · [English](search-report.en.md)\n\n'
  assert.equal(read('examples/search-report.md'), switcher + result.markdown + '\n')
  assert.equal(result.facts.queries.zeroClick, 1)
  assert.equal(result.facts.queries.focus.impressions, 240)
  assert.equal(result.facts.page.issues.length, 4)
  const [group] = result.facts.citations.groups
  assert.deepEqual([group.cited, group.valid], [1, 2])
})

test('the three tutorial edits change the expected findings independently', () => {
  const input = sampleInput('search')
  assert.deepEqual(blocks('docs/en/bookshop.md', 'html'), blocks('docs/书店实战.md', 'html'))
  const [description, directive] = blocks('docs/书店实战.md', 'html')[0].split('\n')
  const add = tag => runWorkflow('search', {...input, page: input.page.replace('</head>', tag + '</head>')})
  const revised = add(description)
  assert.equal(revised.facts.page.issues.length, 3)
  assert.equal(revised.facts.page.description, runWorkflow('search', input).facts.page.changes[0].after)
  const unmeasured = runWorkflow('search', {...input, observations: []})
  assert.equal(unmeasured.facts.citations.status, 'unmeasured')
  assert.equal(unmeasured.next.action, 'query_snippet')
  assert.equal(unmeasured.actions[0].id, unmeasured.next.action)
  assert.equal(unmeasured.facts.citations.valid, null)
  assert.equal(add(directive).next.action, 'check_indexing')
  assert.deepEqual(add(directive).facts.page.changes, [])
})

for (const [manual, guide] of [['搜索流程', 'AI操作'], ['en/search', 'en/agents']]) {
  test('CSV and AI guide JSON examples work offline in ' + manual, () => {
    const [gsc] = blocks('docs/' + manual + '.md', 'csv')
    const queries = runWorkflow('queries', {gsc}).facts.queries
    assert.deepEqual([queries.zeroClick, queries.skipped, queries.focus.impressions], [1, 1, 240])
    const [receipt, input] = blocks('docs/' + guide + '.md', 'json').map(text => JSON.parse(text))
    const {workflow, sample, usesModel, status, next} = runWorkflow('search', sampleInput('search'))
    assert.deepEqual({workflow, sample, usesModel, status, next: {action: next.action}}, receipt)
    const group = () => runWorkflow('geo', input).facts.citations.groups[0]
    assert.deepEqual([group().cited, group().valid], [1, 1])
    input.observations[0].citations = []
    assert.deepEqual([group().cited, group().valid], [0, 1])
    delete input.observations[0].citations
    assert.equal(runWorkflow('geo', input).facts.citations.status, 'unmeasured')
  })
}

test('the English example is reproducible and matches the introductory figures', () => {
  const result = runWorkflow('search', JSON.parse(read('examples/search.en.json')))
  assert.equal(result.sample, true)
  assert.equal(result.usesModel, false)
  assert.equal(result.facts.queries.focus.clicks, 0)
  assert.equal(result.facts.queries.focus.impressions, 240)
  assert.equal(result.facts.page.issues.length, 4)
  assert.deepEqual(result.facts.citations.groups.map(g => [g.cited, g.valid]), [[1, 2]])
  const output = execFileSync(process.execPath, [fileURLToPath(new URL('examples/english-summary.mjs', root))], {encoding:'utf8'})
  for (const line of blocks('README.en.md', 'text')[0].split('\n')) assert.ok(output.includes(line), line)
  assert.ok(output.includes(result.facts.page.changes[0].after))
})
