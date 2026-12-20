import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {extname,resolve,sep} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {defaults,initialLayout} from '../src/tuning.js'
import {gitVersion} from '../scripts/version.mjs'

const text=file=>readFileSync(file,'utf8')
const main='android/app/src/main/'
const privacyUrl='https://santooms.github.io/burst-grid-privacy/privacy.html'

// Trigger the Capacitor backButton event exactly like the native Android shell.
async function back(page){
  await page.evaluate(async()=>{
    const app=window.Capacitor?.Plugins?.App
    if(!app) throw Error('Capacitor App plugin is not registered')
    await app.notifyListeners('backButton',null)
  })
  await page.clock.runFor(300)
}

function stageServer(dir){
  const root=resolve(dir)
  const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
    '.webp':'image/webp','.png':'image/png','.mp4':'video/mp4','.wav':'audio/wav','.webmanifest':'application/manifest+json'}
  return new Promise((ready,reject)=>{
    const server=createServer(async(req,res)=>{
      try{
        const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
        const file=resolve(root,path.replace(/^\/+/,'')||'index.html')
        if(file!==root && !file.startsWith(root+sep)) throw Error()
        const data=await readFile(file)
        res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream')
        res.end(data)
      }catch{res.writeHead(404).end()}
    }).once('error',reject).listen(0,'127.0.0.1',()=>ready(server))
  })
}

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
  assert.ok(bundle.includes(privacyUrl))
  assert.ok(bundle.includes('Burst Grid privacy policy'))
  for(const token of ['privacy-link','privacy-dialog','privacy-online','Open online policy']){
    assert.ok(bundle.includes(token),'missing '+token)
  }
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

test('Android Home privacy button opens one offline-first dialog and clears the menu at phone sizes',async t=>{
  execFileSync(process.execPath,['mobile/stage.mjs'])
  const server=await stageServer('www')
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port+'/'
  const browser=await chromium.launch(existsSync(chromium.executablePath())?{}:{channel:'chrome'})
  t.after(()=>browser.close())
  const context=await browser.newContext({viewport:{width:360,height:640},deviceScaleFactor:2,
    isMobile:true,hasTouch:true,serviceWorkers:'block'})
  const external=[]
  await context.route('**/*',route=>{
    if(route.request().url().startsWith(url)) return route.continue()
    external.push(route.request().url())
    return route.abort()
  })
  const page=await context.newPage()
  page.setDefaultTimeout(6000)
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  const version=gitVersion().name
  const home=async()=>{
    await page.goto(url)
    await page.clock.runFor(6000)
    await page.locator('.privacy-link').waitFor({state:'visible'})
  }
  const dialogs=page.locator('dialog.privacy-dialog')
  const openDialogs=page.locator('dialog.privacy-dialog[open]')
  const online=dialogs.locator('.privacy-online')

  await home()
  assert.equal(await page.locator('.privacy-link').evaluate(el=>el.tagName),'BUTTON')
  assert.equal(await page.locator('.privacy-link').getAttribute('type'),'button')
  assert.equal(await page.locator('.privacy-link').innerText(),'Privacy')

  await page.locator('.privacy-link').tap()
  assert.equal(await openDialogs.count(),1)
  assert.equal(await dialogs.count(),1)
  assert.equal(page.url(),url)
  assert.equal(await dialogs.locator('.privacy-version').innerText(),'Version '+version)
  assert.equal(await dialogs.locator('h2').innerText(),'Burst Grid privacy policy')
  assert.equal(await dialogs.evaluate(el=>el.scrollTop),0)
  assert.equal(await online.getAttribute('href'),privacyUrl)
  assert.equal(await online.getAttribute('rel'),'noreferrer')
  assert.equal(await online.innerText(),'Open online policy')
  assert.equal(await online.evaluate(el=>el.classList.contains('offline')),false)
  assert.equal(await online.getAttribute('aria-disabled'),null)
  await page.locator('.privacy-link').evaluate(el=>{el.click();el.click()})
  assert.equal(await openDialogs.count(),1)
  assert.equal(await dialogs.count(),1)
  assert.deepEqual(external,[])
  assert.equal(page.url(),url)

  await dialogs.getByRole('button',{name:'Close',exact:true}).tap()
  await dialogs.waitFor({state:'detached'})
  assert.equal(await dialogs.count(),0)

  await page.locator('.privacy-link').tap()
  assert.equal(await openDialogs.count(),1)
  await page.evaluate(()=>{
    window.__holdNav=event=>{if(event.target.closest?.('.privacy-online')) event.preventDefault()}
    document.addEventListener('click',window.__holdNav,true)
  })
  assert.equal(await page.evaluate(()=>navigator.onLine),true)
  await online.tap()
  await dialogs.waitFor({state:'detached'})
  assert.equal(await openDialogs.count(),0)
  assert.equal(page.url(),url)
  assert.deepEqual(external,[])
  await page.evaluate(()=>document.removeEventListener('click',window.__holdNav,true))

  await context.setOffline(true)
  await page.waitForFunction(()=>navigator.onLine===false)
  await page.locator('.privacy-link').tap()
  assert.equal(await openDialogs.count(),1)
  assert.equal(await online.innerText(),'Offline copy')
  assert.equal(await online.getAttribute('aria-disabled'),'true')
  assert.equal(await online.evaluate(el=>el.classList.contains('offline')),true)
  assert.equal(await online.getAttribute('href'),privacyUrl)
  await page.evaluate(()=>{
    window.__offlineClick=null
    document.addEventListener('click',event=>{
      if(event.target.closest?.('.privacy-online')) window.__offlineClick=event.defaultPrevented
    },false)
  })
  await online.dispatchEvent('click')
  assert.equal(await page.evaluate(()=>window.__offlineClick),true)
  assert.equal(await openDialogs.count(),1)
  assert.equal(page.url(),url)
  assert.deepEqual(external,[])
  await dialogs.getByRole('button',{name:'Close',exact:true}).tap()
  await dialogs.waitFor({state:'detached'})
  await context.setOffline(false)
  await page.waitForFunction(()=>navigator.onLine===true)

  await page.locator('.privacy-link').tap()
  assert.equal(await openDialogs.count(),1)
  await context.setOffline(true)
  await page.waitForFunction(()=>navigator.onLine===false)
  await page.evaluate(()=>{
    window.__onlineClick=null
    document.addEventListener('click',event=>{
      if(event.target.closest?.('.privacy-online')) window.__onlineClick=event.defaultPrevented
    },false)
  })
  await online.dispatchEvent('click')
  assert.equal(await page.evaluate(()=>window.__onlineClick),true)
  assert.equal(await openDialogs.count(),1)
  assert.equal(await online.innerText(),'Offline copy')
  assert.equal(await online.getAttribute('aria-disabled'),'true')
  assert.equal(await online.evaluate(el=>el.classList.contains('offline')),true)
  await dialogs.getByRole('button',{name:'Close',exact:true}).tap()
  await dialogs.waitFor({state:'detached'})
  await context.setOffline(false)
  await page.waitForFunction(()=>navigator.onLine===true)

  for(const [width,height] of [[320,533],[320,568],[360,640],[385,640],[400,680],[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    await home()
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('.mode-label')]
      .map(image=>image.decode().catch(()=>{}))))
    const measure=()=>page.evaluate(()=>{
      const box=el=>{const r=el.getBoundingClientRect()
        return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}}
      const visible=el=>{
        const r=el.getBoundingClientRect(),css=getComputedStyle(el)
        return !el.hidden && r.width>0 && r.height>0 && css.visibility!=='hidden' && css.display!=='none'
      }
      const link=box(document.querySelector('.privacy-link'))
      const obstacles=[...document.querySelectorAll('.launch h1,.mode-label,.launch .top,.game-switch')]
        .filter(visible)
        .map(el=>({name:el.className||el.tagName.toLowerCase(),box:box(el)}))
      const overlaps=obstacles.filter(({box:b})=>link.left<b.right && link.right>b.left &&
        link.top<b.bottom && link.bottom>b.top).map(({name})=>name)
      return {width:innerWidth,height:innerHeight,link,obstacles,overlaps,
        labels:[...document.querySelectorAll('.mode-label')].length,
        inside:link.left>=0 && link.top>=0 && link.right<=innerWidth && link.bottom<=innerHeight}
    })
    const check=async side=>{
      const layout=await measure()
      assert.equal(layout.width,width)
      assert.equal(layout.height,height)
      assert.equal(layout.labels,2)
      assert.equal(layout.obstacles.length,5,side+' obstacles at '+width+'x'+height)
      assert.ok(layout.inside,'privacy button outside viewport at '+width+'x'+height+' '+side+' '+JSON.stringify(layout.link))
      assert.ok(layout.link.height>=44,'privacy button touch target at '+width+'x'+height+' '+side+' '+JSON.stringify(layout.link))
      assert.deepEqual(layout.overlaps,[],'privacy button overlaps Home controls at '+width+'x'+height+' '+side)
    }
    assert.equal(await page.locator('.launch').getAttribute('data-game'),'burst','Burst Grid side at '+width+'x'+height)
    await check('Burst Grid')
    await page.getByRole('button',{name:'Switch to Burst Match',exact:true}).tap()
    await page.clock.runFor(300)
    assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3','Burst Match side at '+width+'x'+height)
    await check('Burst Match')
    await page.getByRole('button',{name:'Back to Burst Grid',exact:true}).tap()
    await page.clock.runFor(300)
    assert.equal(await page.locator('.launch').getAttribute('data-game'),'burst','Burst Grid restored at '+width+'x'+height)
    assert.equal(page.url(),url)
  }

  await page.setViewportSize({width:390,height:844})
  await home()
  await page.getByRole('button',{name:'Switch to Burst Match',exact:true}).tap()
  await page.clock.runFor(300)
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3','Burst Match Home before Android Back')
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await back(page)
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'burst','Android Back flips Burst Match Home to Burst Grid')
  assert.deepEqual(errors,[],'Android Back flipped side instead of calling exitApp')
  assert.equal(page.url(),url)
  assert.deepEqual(external,[])
})
