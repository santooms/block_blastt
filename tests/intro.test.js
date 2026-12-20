import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest} from '../fixtures.js'

async function setup(t){
  const {page,url}=await browserTest(t,{hasTouch:true,serviceWorkers:'block'})
  await page.addInitScript(()=>{
    window.loops=0
    const Context=window.AudioContext
    window.AudioContext=class extends Context {
      constructor(...args){
        super(...args)
        window.launchContext=this
      }
    }
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.loop) window.loops++
      return start.apply(this,args)
    }
  })
  return {page,url,button:page.locator('#intro'),home:page.locator('#app.home:not([inert])')}
}

test('automatic inline playback and one stage per rapid tap',async t=>{
  const {page,url,button,home}=await setup(t)
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.querySelector('#intro video')?.currentTime>0)
  assert.equal(await button.locator('span').isHidden(),true)
  assert.equal(await button.getAttribute('aria-label'),'Skip intro')
  assert.deepEqual(await button.locator('video').evaluateAll(v=>v.map(x=>
    x.playsInline && x.poster.startsWith('data:image/'))),[true,true])
  await button.tap()
  assert.equal(await button.getAttribute('aria-label'),'Skip transition')
  assert.equal(await home.count(),0)
  assert.equal(await page.evaluate(()=>Boolean(window.launchContext)),true)
  assert.equal(await button.locator('video:last-of-type').evaluate(v=>v.muted),false)
  assert.equal(await page.evaluate(()=>loops),0)
  await button.tap()
  await home.waitFor()
  assert.equal(await button.count(),0)
  assert.equal(await page.evaluate(()=>loops),1)
})

test('natural endings reveal transition then silent web Home until interaction',async t=>{
  const {page,url,button,home}=await setup(t)
  await page.goto(url)
  for(const selector of ['video:first-child','video:last-of-type']){
    const clip=button.locator(selector)
    await page.waitForFunction(s=>{
      const v=document.querySelector('#intro '+s)
      return v && !v.paused && v.currentTime>0 && Number.isFinite(v.duration)
    },selector)
    assert.equal(await clip.evaluate(v=>v.muted),true)
    if(selector==='video:last-of-type') await button.locator('video:first-child').waitFor({state:'hidden'})
    await clip.evaluate(v=>{v.currentTime=v.duration-.1})
  }
  await home.waitFor()
  assert.equal(await page.evaluate(()=>loops),0)
  await page.getByRole('button',{name:'Levels',exact:true}).tap()
  assert.equal(await page.evaluate(()=>loops),1)
})

for(const file of ['intro.mp4','intro%20transition.mp4']){
  test(file+' failure immediately opens Home',async t=>{
    const {page,url,button,home}=await setup(t)
    await page.clock.install({time:new Date('2026-01-01T00:00Z')})
    await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
    await page.route('**/video/'+file,route=>route.abort())
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await home.waitFor()
    assert.equal(await button.count(),0)
    assert.equal(await page.evaluate(()=>loops),0)
  })
}

test('five foreground seconds without progress bypass both clips',async t=>{
  const {page,url,button,home}=await setup(t)
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  await page.route('**/video/intro.mp4',()=>{})
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  await page.clock.runFor(6000)
  assert.equal(await button.count(),1)
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
  await page.clock.runFor(4999)
  assert.equal(await button.count(),1)
  await page.clock.runFor(1)
  assert.equal(await home.count(),1)
  assert.equal(await button.count(),0)
})

test('slow menu art keeps the cover until the bounded reveal',async t=>{
  const {page,url,button,home}=await setup(t)
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  await page.route('**/art/scenery.webp',()=>{})
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await button.tap()
  await button.tap()
  await page.clock.runFor(499)
  assert.equal(await page.locator('#app.home[inert]').count(),1)
  assert.equal(await button.count(),1)
  assert.equal(await page.evaluate(()=>loops),0)
  await page.clock.runFor(1)
  assert.equal(await home.count(),1)
  assert.equal(await page.evaluate(()=>loops),1)
})

test('a skip followed by a natural end starts one loop unless master muted',async t=>{
  const {page,url,button,home}=await setup(t)
  for(const muted of [false,true]){
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await button.tap()
    const clip=button.locator('video:last-of-type')
    await page.waitForFunction(()=>document.querySelector('#intro video:last-of-type')?.currentTime>0)
    await clip.evaluate(v=>{v.currentTime=v.duration-.1})
    await home.waitFor()
    assert.equal(await page.evaluate(()=>loops),muted?0:1)
    if(!muted){
      const controls=page.getByRole('button',{name:'Home controls',exact:true})
      if(await controls.isVisible()) await controls.tap()
      await page.getByRole('button',{name:'Sound on',exact:true}).tap()
    }
  }
})

test('the tall transition shows sharp scenery without cropping the video',async t=>{
  const {page,url,button}=await setup(t)
  for(const [width,height] of [[390,844],[412,915],[360,640],[844,390]]){
    await page.setViewportSize({width,height})
    await page.goto(url,{waitUntil:'domcontentloaded'})
    const developer=button.locator('video:first-child')
    const transition=button.locator('video:last-of-type')
    const dark=await developer.evaluate(el=>{
      const css=getComputedStyle(el)
      return [css.backgroundColor,css.maskImage,css.zIndex]
    })
    assert.deepEqual(dark,['rgb(0, 5, 32)','none','1'])
    await button.tap()
    await developer.waitFor({state:'hidden'})
    const view=await transition.evaluate(el=>{
      const css=getComputedStyle(el)
      const art=getComputedStyle(el.parentElement,'::before')
      const {x,y,width,height}=el.getBoundingClientRect()
      return {x,y,width,height,fit:css.objectFit,mask:css.maskImage,bg:css.backgroundColor,
        source:art.backgroundImage,size:art.backgroundSize,position:art.backgroundPosition,
        filter:art.filter,artWidth:parseFloat(art.width),playing:!el.paused}
    })
    assert.equal(view.fit,'contain')
    assert.equal(view.playing,true)
    assert.ok(Math.abs(view.width-width)<.1 && Math.abs(view.x)<.1)
    if(height*9>width*16){
      assert.match(view.source,/art\/scenery\.webp/)
      assert.equal(view.size,'cover')
      assert.equal(view.position,'50% 50%')
      assert.equal(view.filter,'none')
      assert.ok(Math.abs(view.artWidth-width*1.075)<.1)
      assert.equal(view.bg,'rgba(0, 0, 0, 0)')
      assert.match(view.mask,/linear-gradient/)
      assert.ok(Math.abs(view.height-width*16/9)<.1)
      assert.ok(view.y>0 && view.y+view.height<height)
      assert.ok(Math.abs(view.y+view.height/2-height/2-width/9)<.1)
    } else {
      assert.equal(view.mask,'none')
      assert.equal(view.bg,'rgb(0, 5, 32)')
      assert.ok(Math.abs(view.height-height)<.1 && Math.abs(view.y)<.1)
    }
  }
})
