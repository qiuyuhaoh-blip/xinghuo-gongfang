import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {posix as path} from 'node:path'
const root=new URL('../',import.meta.url)
const read=f=>readFileSync(new URL(f,root),'utf8')
test('one explicit runtime manifest closes all static dependencies and excludes local material',()=>{
  const {browser,server}=JSON.parse(read('runtime.json'))
  const files=['runtime.json',...server,...browser.map(f=>'public/'+f)]
  assert.equal(new Set(files).size,files.length)
  for(const file of files){
    assert.ok(!/(?:^|\/)\.{1,2}\/|(?:^|\/)(?:dist|data|tests|examples|node_modules)\/|^\//.test(file),file)
    assert.ok(existsSync(new URL(file,root)),file)
    if(!file.endsWith('.mjs'))continue
    for(const [,ref] of read(file).matchAll(/(?:from\s*|import\s*(?:\(\s*)?)['"](\.[^'"]+)['"]/g)){
      const dep=path.normalize(path.join(path.dirname(file),ref))
      assert.ok(files.includes(dep),file+' -> '+dep)
    }
  }
  assert.ok(!browser.includes('batch.mjs'))
  for(const name of browser.filter(s=>s.endsWith('.mjs')))assert.doesNotMatch(read('public/'+name),/from ['"]node:/)
  for(const [,asset] of read('public/index.html').matchAll(/(?:href|src)="\/([^"]+)"/g))assert.ok(browser.includes(asset))
})
