import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, closeSync, mkdirSync, openSync, existsSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))

const edition = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version

export function localURL(port = '4330') {
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) {
    throw Error('请将 GUILD_PORT 设为 1 到 65535 之间的端口号。')
  }
  return 'http://127.0.0.1:' + port + '/'
}

// A silent, foreign or redirecting listener is never a signal to launch or open it.
export async function ready(url) {
  let health
  try {
    const response = await fetch(url + 'health', {
      redirect: 'manual', signal: AbortSignal.timeout(1500),
    })
    if (response.status === 200) health = await response.json()
    else await response.body?.cancel()
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false
  }
  if (health?.name !== 'xinghuo-gongfang') {
    throw Object.assign(Error('无法确认端口 ' + new URL(url).port + ' 上的服务。请检查端口占用，或更换 GUILD_PORT。'),{code:'OTHER_LISTENER'})
  }
  if (health.version !== 4 || health.edition !== edition) {
    throw Error('该端口上已有其他版本的星火工坊。请先停止旧服务，或更换 GUILD_PORT。')
  }
  return true
}

// Only fall back for a foreign listener on a default port. A different
// product edition may own the same store, so it must be stopped first.
export async function selectPort(explicit,probe=ready){
  const urls=explicit===undefined?[4330,4331,4332,4333,4334].map(n=>localURL(String(n))):[localURL(explicit)]
  for(const url of urls){
    try{return {url,reuse:await probe(url)}}
    catch(error){if(error.code!=='OTHER_LISTENER'||url===urls.at(-1))throw error}
  }
}

async function start(url, dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const log = join(dir, 'launcher.log')
  const fd = openSync(log, 'a', 0o600)
  let child
  try {
    child = spawn(process.execPath, [join(root, 'server.mjs')], {
      cwd: root, detached: true, stdio: ['ignore', fd, fd],
      env: { ...process.env, GUILD_DATA: dir, GUILD_PORT: new URL(url).port || '80' },
    })
  } finally {
    closeSync(fd)
  }
  let failed = false
  child.once('error', () => { failed = true })
  child.unref()
  for (let i = 0; i < 60; i++) {
    await wait(150)
    if (await ready(url)) return
    if (failed || child.exitCode !== null || child.signalCode) break
  }
  throw Error('未能启动星火工坊，请检查日志 ' + log)
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.umask(0o077)
    const {url,reuse} = await selectPort(process.env.GUILD_PORT)
    const dir = process.env.GUILD_DATA ? resolve(process.env.GUILD_DATA) : join(root, 'data')
    if (!reuse) await start(url, dir)
    console.log('星火工坊已就绪 ' + url + '　关闭此终端窗口不会停止工作台。')
    if(process.platform==='win32'&&!process.argv.includes('--no-open'))execFileSync('rundll32.exe',['url.dll,FileProtocolHandler',url+'#workflow'])
    if (process.platform === 'darwin' && !process.argv.includes('--no-open')) {
      execFileSync('/usr/bin/open', [url + '#workflow'])
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
