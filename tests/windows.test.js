import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync} from 'node:fs'

const text=path=>readFileSync(path,'utf8')

test('Windows uses loopback for development and embedded assets for per-user installs',()=>{
  const {build,app,bundle}=JSON.parse(text('src-tauri/tauri.conf.json'))
  assert.equal(new URL(build.devUrl).hostname,'127.0.0.1')
  assert.equal(build.frontendDist,'../desktop/dist')
  assert.equal(app.windows[0].resizable,true)
  assert.ok(bundle.targets.includes('nsis'))
  assert.equal(bundle.windows.nsis.installMode,'currentUser')
  assert.ok(bundle.icon.some(file=>file.endsWith('.ico') && readFileSync('src-tauri/'+file).length>0))
})

test('Windows staging ships the shared game and only its offline runtime assets',()=>{
  execFileSync(process.execPath,['desktop/stage.mjs'])
  const dir='desktop/dist/'
  const assets=['style.css','effects.css','src/match3/match3.css','manifest.webmanifest','art/video/intro.mp4',
    'art/video/intro transition.mp4',...Array.from(text('sw.js').matchAll(/'(art\/[^']+)'/g),m=>m[1])]
  const files=readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>!f.isDirectory())
  assert.equal(files.length,assets.length+2,'unexpected files in production package')
  for(const file of assets) assert.ok(readFileSync(dir+file).equals(readFileSync(file)),file)
  assert.match(text(dir+'index.html'),/<script[^>]+src=["'](?:\.\/)?app\.js["']/)
  const js=text(dir+'app.js')
  for(const key of ['burst-grid.v1','burst-grid.levels.v1','burst-grid.music.v1','burst-grid.voice.v1','--layout-scale'])
    assert.ok(js.includes(key),key)
  assert.ok(!/["']F2["']|burst-grid-tuning\.json|Save JSON|127\.0\.0\.1:4187/.test(js),'developer controls in release')
})
