import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {existsSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'

const button=(page,name)=>page.getByRole('button',{name,exact:true})
const controlled=page=>page.waitForFunction(()=>navigator.serviceWorker.controller!==null)

// Real service worker fixture: serves the app files and swaps sw.js between A and B.
async function switchableGame(t){
  const root=new URL('..',import.meta.url)
  const state={version:'a'}
  const allowed=/^(?:index\.html|(?:effects|style)\.css|sw\.js|src\/(?:match3\/)?[a-z]+\.js|src\/match3\/match3\.css|art\/(?:burst-grid|burst-match|burst-match-top|island-base|scenery|sky|poster|poster-match3|results|tiles)\.webp|art\/(?:match3-discs|burst-grid|endless|levels)\.png|art\/voice\/(?:good|great|amazing)\.wav|manifest\.webmanifest|art\/icons\/(?:logo|icon-192|apple-touch-icon)\.png)$/
  const server=await new Promise((resolve,reject)=>{
    const s=createServer(async(req,res)=>{
      try{
        const pathname=new URL(req.url,'http://localhost').pathname
        const file=pathname.replace(/^\/game\//,'')||'index.html'
        if(!pathname.startsWith('/game/') || !allowed.test(file)) throw Error()
        if(file==='sw.js'){
          const source=await readFile(new URL('sw.js',root),'utf8')
          const versioned=source.replace(/const cacheName=prefix\+'[^']+'/,`const cacheName=prefix+'v-test-${state.version}'`)
          if(versioned===source) throw Error('sw.js cacheName not found')
          res.setHeader('Content-Type','text/javascript; charset=utf-8')
          res.setHeader('Cache-Control','no-store')
          res.end(versioned)
          return
        }
        if(file==='art/poster.webp'){
          res.setHeader('Content-Type','image/webp')
          res.setHeader('Cache-Control','no-store')
          res.end('POSTER-'+state.version.toUpperCase())
          return
        }
        const data=await readFile(new URL(file,root))
        res.setHeader('Content-Type',({webmanifest:'application/manifest+json',webp:'image/webp',png:'image/png',wav:'audio/wav',html:'text/html',css:'text/css',js:'text/javascript'})[file.split('.').pop()]+'; charset=utf-8')
        res.setHeader('Cache-Control','no-store')
        res.end(data)
      }catch{res.writeHead(404).end()}
    }).once('error',reject).listen(0,'127.0.0.1',()=>resolve(s))
  })
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port+'/game/'
  const browser=await chromium.launch(existsSync(chromium.executablePath())?{}:{channel:'chrome'})
  t.after(()=>browser.close())
  const context=await browser.newContext({serviceWorkers:'allow'})
  await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort())
  await context.addInitScript(()=>{
    try { sessionStorage.setItem('loads',String((Number(sessionStorage.getItem('loads'))||0)+1)) } catch {}
  })
  const page=await context.newPage()
  return {page,context,url,state}
}

const cacheKey=(url,version)=>'burst-grid:'+url+':v-test-'+version
const poster=page=>page.evaluate(async()=>{
  const response=await fetch('art/poster.webp')
  return response.text()
})

async function stageUpdate(t){
  const fixture=await switchableGame(t)
  const {page,url,state}=fixture
  await page.goto(url)
  await skipIntro(page)
  await controlled(page)
  assert.equal(await page.locator('.update-offer').count(),0)
  await page.evaluate(async()=>{
    await caches.open('unrelated-app-v1')
    localStorage.setItem('burst-grid.test','saved')
  })
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('loads')),'1')
  assert.equal(await poster(page),'POSTER-A')
  state.version='b'
  await page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.getRegistration()
    await registration.update()
  })
  await page.locator('.update-offer').waitFor()
  await page.waitForFunction(()=>navigator.serviceWorker.getRegistration().then(reg=>!!reg?.waiting))
  return fixture
}

test('AC37 offers an update the player can ignore',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'block'})
  await page.goto(url)
  await skipIntro(page)
  await page.evaluate(()=>dispatchEvent(new Event('burst-update')))
  await page.evaluate(()=>dispatchEvent(new Event('burst-update')))
  const offer=page.locator('.update-offer')
  assert.equal(await offer.count(),1)
  assert.ok(await offer.isVisible())
  assert.match(await offer.innerText(),/New update available/)
  assert.ok(await button(page,'Update').isVisible())
  assert.ok(await button(page,'Later').isVisible())
  await button(page,'Later').click()
  assert.equal(await offer.count(),0)
  assert.ok(await button(page,'Endless').isVisible())
  assert.ok(await button(page,'Levels').isVisible())
})

test('AC37 Update reloads the page',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'block'})
  await page.goto(url)
  await skipIntro(page)
  await page.evaluate(()=>dispatchEvent(new Event('burst-update')))
  await Promise.all([page.waitForEvent('load'),button(page,'Update').click()])
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('navigation')[0].type),'reload')
})

test('AC37 the first install does not offer an update',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'allow'})
  await page.goto(url)
  await skipIntro(page)
  await controlled(page)
  assert.equal(await page.locator('.update-offer').count(),0)
})

test('AC37 waits for the main menu before offering an update',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'block'})
  await page.goto(url)
  await page.locator('#intro').waitFor()
  await page.evaluate(()=>dispatchEvent(new Event('burst-update')))
  assert.equal(await page.locator('.update-offer').count(),0)
  await skipIntro(page)
  const offer=page.locator('.update-offer')
  await offer.waitFor()
  assert.equal(await offer.count(),1)
  assert.ok(await button(page,'Endless').isVisible())
})

test('AC37 real service worker Later keeps the old worker and cache untouched',async t=>{
  const {page,context,url}=await stageUpdate(t)
  await button(page,'Later').click()
  assert.equal(await page.locator('.update-offer').count(),0)
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('loads')),'1')
  const state=await page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.getRegistration()
    return {
      waiting:!!registration.waiting,
      waitingState:registration.waiting?.state,
      controlled:!!navigator.serviceWorker.controller,
      keys:await caches.keys()
    }
  })
  assert.equal(state.waiting,true)
  assert.equal(state.waitingState,'installed')
  assert.equal(state.controlled,true)
  assert.ok(state.keys.includes(cacheKey(url,'a')),'old cache kept')
  assert.ok(state.keys.includes(cacheKey(url,'b')),'waiting cache kept')
  // The controlling worker still serves version A from its cache.
  assert.equal(await poster(page),'POSTER-A')
  await context.setOffline(true)
  assert.equal(await poster(page),'POSTER-A')
  await context.setOffline(false)
})

test('AC37 real service worker Update activates once, reloads once and cleans the old cache',async t=>{
  const {page,url}=await stageUpdate(t)
  await Promise.all([page.waitForEvent('load'),button(page,'Update').click()])
  await skipIntro(page)
  await controlled(page)
  await page.waitForFunction(marker=>caches.has(marker),cacheKey(url,'b'))
  const state=await page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.getRegistration()
    return {
      loads:sessionStorage.getItem('loads'),
      waiting:!!registration.waiting,
      controlled:!!navigator.serviceWorker.controller,
      keys:await caches.keys(),
      save:localStorage.getItem('burst-grid.test'),
      offer:document.querySelectorAll('.update-offer').length
    }
  })
  assert.equal(state.loads,'2','exactly one reload')
  assert.equal(state.waiting,false)
  assert.equal(state.controlled,true)
  assert.equal(state.offer,0)
  assert.ok(!state.keys.includes(cacheKey(url,'a')),'old cache deleted')
  assert.ok(state.keys.includes(cacheKey(url,'b')),'new cache kept')
  assert.ok(state.keys.includes('unrelated-app-v1'),'unrelated cache kept')
  assert.equal(state.save,'saved')
  assert.equal(await poster(page),'POSTER-B')
})

test('Web Check for update re-opens the offer after Later and reloads once to version B',async t=>{
  const {page,url}=await stageUpdate(t)
  await button(page,'Later').click()
  assert.equal(await page.locator('.update-offer').count(),0)
  await button(page,'Check for update').click()
  const offer=page.locator('.update-offer')
  await offer.waitFor()
  assert.equal(await offer.count(),1)
  await Promise.all([page.waitForEvent('load'),button(page,'Update').click()])
  await skipIntro(page)
  await controlled(page)
  await page.waitForFunction(marker=>caches.has(marker),cacheKey(url,'b'))
  const state=await page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.getRegistration()
    return {
      loads:sessionStorage.getItem('loads'),
      waiting:!!registration.waiting,
      controlled:!!navigator.serviceWorker.controller,
      offer:document.querySelectorAll('.update-offer').length
    }
  })
  assert.equal(state.loads,'2','exactly one reload')
  assert.equal(state.waiting,false)
  assert.equal(state.controlled,true)
  assert.equal(state.offer,0)
  assert.equal(await poster(page),'POSTER-B')
})

test('Web Check for update reports Up to date without offering an update',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'allow'})
  await page.goto(url)
  await skipIntro(page)
  await controlled(page)
  await button(page,'Check for update').click()
  const status=page.locator('.update-status')
  await status.waitFor({state:'visible'})
  assert.equal(await status.innerText(),'Up to date')
  assert.equal(await page.locator('.update-offer').count(),0)
})

test('Web Check for update shows Offline gracefully without crashing',async t=>{
  const {page,context,url}=await browserTest(t,{serviceWorkers:'allow'})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(url)
  await skipIntro(page)
  await controlled(page)
  await context.setOffline(true)
  await button(page,'Check for update').click()
  const status=page.locator('.update-status')
  await status.waitFor({state:'visible'})
  const text=await status.innerText()
  assert.ok(text==='Offline' || text==='Could not check','unexpected offline status: '+text)
  assert.equal(await page.locator('.update-offer').count(),0)
  assert.deepEqual(errors,[])
})

test('Web Check for update explains insecure contexts and missing service worker support',async t=>{
  const errors=[]
  const insecure=await browserTest(t,{serviceWorkers:'block'})
  insecure.page.on('pageerror',error=>errors.push(error.message))
  await insecure.context.addInitScript(()=>{
    Object.defineProperty(window,'isSecureContext',{configurable:true,value:false})
  })
  await insecure.page.goto(insecure.url)
  await skipIntro(insecure.page)
  await button(insecure.page,'Check for update').click()
  const insecureStatus=insecure.page.locator('.update-status')
  await insecureStatus.waitFor({state:'visible'})
  assert.equal(await insecureStatus.innerText(),'Updates need HTTPS')
  assert.equal(await insecure.page.locator('.update-offer').count(),0)

  const missing=await browserTest(t,{serviceWorkers:'block'})
  missing.page.on('pageerror',error=>errors.push(error.message))
  await missing.context.addInitScript(()=>{
    Object.defineProperty(window,'isSecureContext',{configurable:true,value:true})
    Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:undefined})
  })
  await missing.page.goto(missing.url)
  await skipIntro(missing.page)
  await button(missing.page,'Check for update').click()
  const missingStatus=missing.page.locator('.update-status')
  await missingStatus.waitFor({state:'visible'})
  assert.equal(await missingStatus.innerText(),'Updates unavailable')
  assert.equal(await missing.page.locator('.update-offer').count(),0)
  assert.deepEqual(errors,[])
})

test('Web Check for update is icon-only and clears the Home layout at six sizes',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'block',viewport:{width:320,height:533}})
  await page.goto(url)
  await skipIntro(page)
  const check=page.locator('.update-check')
  await check.waitFor({state:'visible'})
  for(const [width,height] of [[320,533],[360,640],[390,844],[500,500],[844,390],[1366,768]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    const info=await page.evaluate(()=>{
      const bounds=el=>{
        const r=el.getBoundingClientRect()
        return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}
      }
      const button=document.querySelector('.update-check')
      return {
        innerText:button.innerText.trim(),
        svg:!!button.querySelector('svg'),
        label:button.getAttribute('aria-label'),
        box:bounds(button),
        targets:['.menu-logo','.endless .mode-label','.levels .mode-label','.launch .top','.game-switch'].map(selector=>{
          const els=[...document.querySelectorAll(selector)]
          const el=els.find(node=>{
            const r=node.getBoundingClientRect()
            const css=getComputedStyle(node)
            return !node.hidden && r.width>0 && r.height>0 && css.visibility!=='hidden' && css.display!=='none'
          })??els[0]
          return {selector,box:el?bounds(el):null}
        })
      }
    })
    const at=width+'x'+height
    assert.equal(info.innerText,'',at+' should have no text')
    assert.ok(info.svg,at+' should show an SVG symbol')
    assert.equal(info.label,'Check for update',at+' accessible name')
    const b=info.box
    assert.ok(b.width>0 && b.height>0,at+' should be visible')
    assert.ok(b.left>=0 && b.top>=0 && b.right<=width+.5 && b.bottom<=height+.5,
      at+' stays inside viewport: '+JSON.stringify(b))
    for(const {selector,box} of info.targets){
      assert.ok(box,at+' missing '+selector)
      const overlap=Math.min(b.right,box.right)-Math.max(b.left,box.left)>0.01 &&
        Math.min(b.bottom,box.bottom)-Math.max(b.top,box.top)>0.01
      assert.equal(overlap,false,at+' update button overlaps '+selector+': '+JSON.stringify({b,box}))
    }
  }
})

test('Web-only update check is excluded from Android and desktop bundles',()=>{
  execFileSync(process.execPath,['mobile/stage.mjs'])
  execFileSync(process.execPath,['desktop/stage.mjs'])
  for(const file of ['www/app.js','desktop/dist/app.js']){
    const bundle=readFileSync(file,'utf8')
    for(const token of ['update-check','Updates need HTTPS']){
      assert.ok(!bundle.includes(token),file+' includes '+token)
    }
  }
})
