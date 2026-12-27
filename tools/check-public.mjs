// Inspect the Git index so an unstaged edit cannot hide a sensitive staged file.
// Do not print matched text or persist a private vocabulary in the repository.
import {execFileSync} from 'node:child_process'
import {existsSync, readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {stripVTControlCharacters} from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
if (!existsSync(new URL('../.git', import.meta.url))) throw Error('Run this check from a Git checkout.')
const git = (...args) => execFileSync('git', args, {cwd: root, maxBuffer: 16 * 1024 * 1024})
const entries = git('ls-files', '--stage', '-z').toString().split('\0').filter(Boolean)
const allowedData = new Set(['articles.jsonl', 'queries.csv', 'daily.csv', 'targets.csv'].map(f => 'examples/library/' + f))
const sampleEmail = /^(?:test@example\.invalid|p@example\.org|private@example\.com|pass@bookshop\.example|password@example\.org)$/
const privateFiles = /(^|\/)(?:data|qa|reports?|outputs?|downloads|backups?|node_modules|dist|[^/]+\.app)\/|(^|\/)\.env[^/]*$|\.(?:db(?:-wal|-shm)?|sqlite[^/]*|log|pem|p12|pfx|key|xlsx?|tsv|csv|jsonl|zip|dmg|numbers|tar|gz|(?:input|result|comparison)(?: \(\d+\))?\.json)$|^(?:pair|before|after|batch[^/]*)\.json$|^(?:search|seo|geo|queries)(?: \(\d+\))?\.md$/i
const rules = [
  ['personal path', /(?:\/(?:Users|Volumes)\/|\/home\/[\w.-]+\/|[a-z]:\\Users\\|\/(?:private\/)?var\/folders\/)/i],
  ['store hostname', /[a-z0-9-]+\.myshopify\.com\b/i],
  ['credential', /(?:gh[pousr]_|github_pat_|sk-(?:proj-)?|shp(?:at|ca|pa|ss)_|xox[baprs]-|AIza|ya29\.)[\w-]{18,}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:AKIA|ASIA)[A-Z0-9]{16}/],
  ['credential in URL', /[?&](?:token|api_key|access_token|signature|secret)=[\w-]{8,}/i]
]
const normalize = s => s.normalize('NFKC').replace(/[\u200b-\u200d\ufeff\u2060]/g, '').toLowerCase()
const args = process.argv.slice(2)
if (args.length && (args.length !== 1 || args[0] !== '--terms-stdin')) throw Error('Optional flag: --terms-stdin')
const terms = args.length ? normalize(readFileSync(0, 'utf8')).split(/\r?\n/).map(s => s.trim()).filter(Boolean) : []
if (args.length && !terms.length) throw Error('Provide one private term per line on stdin.')

// The documentation uses plain screenshots. Flag extra PNG metadata and trailing bytes for manual review.
function plainScreenshot(bytes) {
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return false
  let pos = 8
  while (pos + 12 <= bytes.length) {
    const kind = bytes.toString('latin1', pos + 4, pos + 8)
    if (!['IHDR', 'IDAT', 'IEND'].includes(kind)) return false
    pos += 12 + bytes.readUInt32BE(pos)
    if (kind === 'IEND') return pos === bytes.length
  }
  return false
}

let count = 0
function flag(index, issue) {
  console.error('Git index entry ' + (index + 1) + ' — ' + issue)
  count++
}
for (const [i, row] of entries.entries()) {
  const tab = row.indexOf('\t')
  const [mode, hash, stage] = row.slice(0, tab).split(' ')
  const name = row.slice(tab + 1)
  if (!['100644', '100755'].includes(mode) || stage !== '0') {
    flag(i, 'unexpected file type or unresolved merge')
    continue
  }
  if ((privateFiles.test(name) || /(^|\/)(?:(?:google-desktop|client_secret|credentials|[^/]+\.tracking|tracking-summary|search-summary|weekly)[^/]*|review(?:\.example)?|geo\.(?:tasks|observations)|observations|sample-geo)(?: \(\d+\))?\.(?:json|txt)$/i.test(name)) && !allowedData.has(name)) flag(i, 'local data or export')
  if (Number(git('cat-file', '-s', hash)) > 8 * 1024 * 1024) {
    flag(i, 'large file requires review')
    continue
  }
  const bytes = git('cat-file', 'blob', hash)
  let text = name
  if (name.endsWith('.png')) {
    if (!name.startsWith('docs/images/') || !plainScreenshot(bytes)) flag(i, 'review image and metadata')
  } else {
    if (bytes.includes(0)) flag(i, 'unexpected binary')
    text += '\n' + bytes.toString('utf8')
  }
  text = stripVTControlCharacters(text).normalize('NFKC')
  for (const [label, pattern] of rules) if (pattern.test(text)) flag(i, label)
  for (const [email] of text.matchAll(/[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi)) {
    if (name.startsWith('tests/') && sampleEmail.test(email)) continue
    flag(i, 'email address')
    break
  }
  if (terms.length) {
    const value = normalize(text)
    if (terms.some(term => value.includes(term))) flag(i, 'private term')
  }
}
if (count) {
  console.error('Review flagged entries locally in git ls-files order before publishing.')
  process.exitCode = 1
} else console.log('Public-file checks passed for ' + entries.length + ' indexed files. Review screenshots and data manually.')
