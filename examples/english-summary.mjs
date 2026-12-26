// An example English reader for the offline "search" result. No server or model needed.
import {readFileSync} from 'node:fs'
import {stripVTControlCharacters} from 'node:util'
import {runWorkflow} from '../public/workflow.mjs'

const nextStep = {
  check_indexing: 'Check indexing intent, response headers and the canonical URL before editing.',
  verify_claim: 'Compare the disputed statement with the source before changing the page.',
  sample_answers: 'Check the passage. Collect answers to the same question to measure citations.',
  review: 'Review the evidence and any proposed edits. Keep the previous version for comparison.'
}
const print = line => console.log(stripVTControlCharacters(line))

function summarize(result) {
  const {queries, page, answer, citations} = result.facts
  print(result.sample ? 'Xinghuo Gongfang | Fictional example' : 'Xinghuo Gongfang | Local check')
  print('Offline summary. No website changes or AI requests.')
  const row = queries?.focus
  if (row) print('Query "' + row.query + '" — ' + row.impressions + ' impressions, ' + row.clicks + ' clicks.')
  else print('No matching query with usable data.')
  if (queries?.skipped) print('Incomplete or invalid query rows skipped — ' + queries.skipped)
  if (page) {
    print('Page checks to review — ' + page.issues.length)
    if (page.gate) print('Indexing check — ' + page.gate)
    if (result.next.action === 'review') {
      for (const edit of page.changes) print('Candidate ' + edit.field + ' — ' + edit.after)
    }
  }
  const source = answer?.source
  if (source) print('Check paragraph ' + source.paragraph + ' against the question — ' + source.excerpt)
  if (citations?.valid) {
    for (const g of citations.groups) {
      print([g.engine, g.date, g.region, g.mode].join(' | '))
      print('Answers citing the target page — ' + g.cited + '/' + g.valid)
      if (g.mentioned != null) print('Answers mentioning the name — ' + g.mentioned + '/' + g.valid)
      print('Manual labels — ' + g.correct + ' correct, ' + g.incorrect + ' incorrect, ' + g.unverified + ' unverified.')
    }
  } else print('Citations — unmeasured.')
  if (citations?.incomplete) print('Incomplete answers excluded — ' + citations.incomplete)
  if (result.status === 'waiting') {
    print('Supply the following fields and run again — ' + result.next.fields.join(', '))
    process.exitCode = 3
  } else print(nextStep[result.next.action] ?? 'Check the full result before proceeding.')
}

try {
  if (process.argv.length > 3) throw Error()
  const file = process.argv[2] ?? new URL('./search.en.json', import.meta.url)
  const input = JSON.parse(readFileSync(file, 'utf8'))
  summarize(runWorkflow('search', input))
} catch {
  console.error('Expected one readable UTF-8 input JSON file for the search workflow. See docs/en/agents.md.')
  process.exitCode = 1
}
