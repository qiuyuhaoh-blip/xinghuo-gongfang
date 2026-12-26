import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, existsSync} from 'node:fs'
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
})

test('the published bookshop report reproduces the UI and CLI sample', () => {
  const input = JSON.parse(read('examples/search.json'))
  assert.deepEqual(input, sampleInput('search'))
  const result = runWorkflow('search', input)
  assert.equal(read('examples/search-report.md'), result.markdown + '\n')
  assert.equal(result.facts.queries.zeroClick, 1)
  assert.equal(result.facts.queries.focus.impressions, 240)
  assert.equal(result.facts.page.issues.length, 4)
  const [group] = result.facts.citations.groups
  assert.deepEqual([group.cited, group.valid], [1, 2])
})

test('the three tutorial edits change the expected findings independently', () => {
  const input = sampleInput('search')
  const [description, directive] = blocks('docs/书店实战.md', 'html')[0].split('\n')
  const add = tag => runWorkflow('search', {...input, page: input.page.replace('</head>', tag + '</head>')})
  const revised = add(description)
  assert.equal(revised.facts.page.issues.length, 3)
  assert.equal(revised.facts.page.description, runWorkflow('search', input).facts.page.changes[0].after)
  const unmeasured = runWorkflow('search', {...input, observations: []})
  assert.equal(unmeasured.facts.citations.status, 'unmeasured')
  assert.equal(unmeasured.next.action, 'sample_answers')
  assert.equal(add(directive).next.action, 'check_indexing')
  assert.deepEqual(add(directive).facts.page.changes, [])
})

test('the manual CSV and AI guide JSON examples agree with the offline workflows', () => {
  const [gsc] = blocks('docs/搜索流程.md', 'csv')
  const queries = runWorkflow('queries', {gsc}).facts.queries
  assert.deepEqual([queries.zeroClick, queries.skipped, queries.focus.impressions], [1, 1, 240])
  const [receipt, input] = blocks('docs/AI操作.md', 'json').map(text => JSON.parse(text))
  const {workflow, sample, usesModel, status, next} = runWorkflow('search', sampleInput('search'))
  assert.deepEqual({workflow, sample, usesModel, status, next: {action: next.action}}, receipt)
  const group = () => runWorkflow('geo', input).facts.citations.groups[0]
  assert.deepEqual([group().cited, group().valid], [1, 1])
  input.observations[0].citations = []
  assert.deepEqual([group().cited, group().valid], [0, 1])
  delete input.observations[0].citations
  assert.equal(runWorkflow('geo', input).facts.citations.status, 'unmeasured')
})
