import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {workflowDirectory} from '../public/workflow-report.mjs'
test('offline, read-only and paid paths are discoverable by agents',()=>{
  const c=workflowDirectory().commands
  for(const id of ['track','gsc','shop','data','geo-collect']){
    assert.ok(c[id]?.entry,id)
    assert.equal(c[id].network,false)
    assert.ok(existsSync(c[id].entry))
  }
  assert.equal(c['geo-collect'].online.requiresConfirmation,true)
  for(const id of ['track','data','geo-collect']){
    const result=spawnSync(process.execPath,[c[id].entry,...c[id].demo],{encoding:'utf8'})
    assert.equal(result.status,0,result.stderr)
    assert.ok(JSON.parse(result.stdout))
  }
})
test('the Windows launcher is tracked and starts the same application as the Mac script',()=>{
  const {windows}=JSON.parse(readFileSync('runtime.json'))
  assert.deepEqual(windows,['start-windows.cmd'])
  assert.match(readFileSync(windows[0],'utf8'),/node launch\.mjs/)
})
