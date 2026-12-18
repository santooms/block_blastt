import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {defaults,initialLayout} from '../src/tuning.js'

const text=file=>readFileSync(file,'utf8')
const main='android/app/src/main/'

test('Android staging bundles offline assets and production controls',()=>{
  execFileSync(process.execPath,['mobile/stage.mjs'])
  assert.match(text('www/index.html'),/<script[^>]+src=["'](?:\.\/)?app\.js["']/)
  const files=readdirSync('www',{recursive:true}).map(f=>f.replaceAll('\\','/'))
  for(const file of ['style.css','effects.css','manifest.webmanifest','art/video/intro.mp4',
    'art/video/intro transition.mp4',...Array.from(text('sw.js').matchAll(/'(art\/[^']+)'/g),m=>m[1])]){
    assert.ok(files.includes(file),file)
    assert.ok(readFileSync('www/'+file).equals(readFileSync(file)),file+' changed during staging')
  }
  assert.deepEqual(files.filter(f=>/playtest\.js|harness|fixtures|\.jks$|\.keystore$|title logo animation|sw\.js$/.test(f)),[])
  const bundle=text('www/app.js')
  assert.ok(bundle.includes('https://santooms.github.io/burst-grid-privacy/privacy.html'))
  assert.ok(bundle.includes('Burst Grid privacy policy'))
  assert.doesNotMatch(bundle,/Save JSON|Shard limit|["']F2["']|burst-grid-tuning\.json/)
  for(const token of ['--layout-scale','mapLogo',String(defaults.scenery),String(initialLayout.logo.y),
    'burst-grid.v1','burst-grid.levels.v1','backButton','ScorePoster']){
    assert.ok(bundle.includes(token),'missing '+token)
  }
})

test('Android application uses the approved ID and local content',()=>{
  const config=JSON.parse(text('capacitor.config.json'))
  assert.equal(config.appId,'com.santoodev.burstgrid')
  assert.equal(config.webDir,'www')
  assert.equal(config.server?.url,undefined)
  assert.deepEqual(config.server?.allowNavigation??[],[], 'External links should open outside the game')
  assert.match(text('android/app/build.gradle'),/applicationId\s*=?\s*["']com\.santoodev\.burstgrid["']/)
  assert.doesNotMatch(text(main+'AndroidManifest.xml'),/android\.permission\.(INTERNET|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE)/)
})

test('ScorePoster grants temporary read access only to scoped cache files',()=>{
  const paths=text(main+'res/xml/file_paths.xml')
  assert.match(paths,/<cache-path\b/)
  assert.doesNotMatch(paths,/<(?:external|root|files)-path|path="(?:\.|\/|\.\/)?"/)
  const java=main+'java/com/santoodev/burstgrid/'
  assert.match(text(java+'MainActivity.java'),/ScorePoster\.class/)
  const plugin=text(java+'ScorePoster.java')
  for(const token of ['image/png','ACTION_SEND','createChooser','FLAG_GRANT_READ_URI_PERMISSION','ACTION_CREATE_DOCUMENT']){
    assert.ok(plugin.includes(token),'missing '+token)
  }
})

test('Android launcher replaces Capacitor template resources',()=>{
  // Fingerprints of the original scaffold, independent of the chosen logo renderer.
  const templates=new Set([
    'bd24fd383253bf8d43f0a81f11c071d76d1d555114376dd647cd9fb38fa0a9da',
    'ab93096331e7cd8ec379f73f1e9adcaaa9ee1115c9f4ff10411a811fb9700174',
    '87cb2f2ffe992652bb4fa768c73719a37b5852ab17fbf8e170e888f7a42b0761'
  ])
  for(const suffix of ['','_round','_foreground']){
    const icon=readFileSync(main+'res/mipmap-xxxhdpi/ic_launcher'+suffix+'.png')
    assert.equal(icon.readUInt32BE(16),icon.readUInt32BE(20))
    assert.ok(!templates.has(createHash('sha256').update(icon).digest('hex')),suffix+' still uses template')
  }
})
