import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {browserTest,skipIntro} from '../fixtures.js'

const evidence=process.env.BURST_EVIDENCE
const animated=(page,selector)=>page.locator(selector).evaluateAll(nodes=>nodes.length>0 && nodes.every(
  el=>el.getAnimations({subtree:true}).some(a=>a.playState==='running' && a.effect.getTiming().iterations===Infinity)
))

for(const [device,width,height] of [['desktop',1366,768],['touch',390,844],['landscape',844,390]]){
  test(device+' scene lighting, moving route and dialog motion',async t=>{
    const {page,url}=await browserTest(t,{viewport:{width,height},hasTouch:device!=='desktop',serviceWorkers:'block'})
    await page.clock.install({time:new Date('2026-01-01T00:00Z')})
    await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
    const activate=name=>page.getByRole('button',{name,exact:true})[device==='desktop'?'click':'tap']()
    const capture=async name=>{
      if(evidence) await page.screenshot({path:join(evidence,device+'-'+name+'.png')})
    }
    await page.addInitScript(()=>{
      for(const key of ['hardwareConcurrency','deviceMemory'])Object.defineProperty(navigator,key,{value:8})
    })
    await page.goto(url)
    await skipIntro(page)
    const modes=await page.locator('.mode').evaluateAll(nodes=>nodes.every(el=>
      el.getAnimations({subtree:true}).some(a=>a.animationName==='home-flare' && a.effect.getTiming().iterations===1)))
    await capture('menu')
    await page.emulateMedia({reducedMotion:'reduce'})
    assert.equal(await animated(page,'.mode'),false)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await activate('Levels')
    await page.locator('.trail.visible').first().waitFor({state:'attached'})
    const route=await page.locator('.trail').evaluateAll(nodes=>nodes.every(el=>{
      const waves=el.getAnimations({subtree:true})
      return el.classList.contains('visible')
        ? waves.length===3 && waves.every(a=>a.effect.getTiming().duration===1150 && a.effect.getTiming().iterations===1)
        : waves.length===0
    }))
    const action=await page.locator('.map .action').evaluate(el=>el.getAnimations({subtree:true})
      .some(a=>a.animationName==='map-sheen' && a.effect.getTiming().iterations===1))
    assert.ok(await page.locator('.map').evaluate(el=>el.getAnimations({subtree:true})
      .every(a=>a.effect.getTiming().iterations===1)))
    await capture('map')
    await settleMap(page)
    await page.emulateMedia({reducedMotion:'reduce'})
    assert.equal(await page.locator('.map').evaluate(el=>el.getAnimations({subtree:true}).length),0)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await activate('Play Level 1')
    await capture('level')
    await activate('Restart')
    const dialog=await page.locator('[role=dialog]').evaluate(el=>el.getAnimations({subtree:true})
      .some(a=>!a.effect.target.closest('button') && a.playState==='running'))
    await page.clock.runFor(750)
    await capture('restart')
    await activate('Cancel')
    assert.deepEqual({modes,route,action,dialog},{modes:true,route:true,action:true,dialog:true})
  })
}

test('level win has its own animated reveal and reachable next stage',async t=>{
  const {page,url}=await browserTest(t,{viewport:{width:844,height:390},serviceWorkers:'block'})
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  await page.addInitScript(()=>localStorage.setItem('burst-grid.levels.v1',JSON.stringify({
    version:1,passed:Array(15).fill(false),active:{id:1,moves:[[0,7,0],[1,6,0],[2,6,3]]}
  })))
  await page.goto(url)
  await skipIntro(page)
  await page.getByRole('button',{name:'Levels',exact:true}).click()
  await page.getByRole('button',{name:'Resume'}).click()
  await page.locator('[data-slot="0"]').hover()
  await page.mouse.down()
  const b=await page.locator('#board').boundingBox()
  await page.mouse.move(b.x+7*b.width/8,b.y+7*b.height/8)
  await page.mouse.up()
  await page.clock.runFor(1500)
  const next=page.getByRole('button',{name:'Next level'})
  assert.ok(await next.isVisible())
  await page.locator('.shade.presented').waitFor()
  // Finite board passes are paused behind the dialog and cannot finish here.
  assert.ok(await page.locator('.play').evaluate(el=>el.getAnimations({subtree:true})
    .filter(a=>a.animationName).every(a=>a.playState==='paused')))
  const panel=page.locator('[role=dialog]')
  const entrance=await panel.evaluate(el=>el.getAnimations({subtree:true})
    .filter(a=>a.playState==='running' && !a.effect.target.closest('button'))
    .map(a=>({name:a.animationName,iterations:a.effect.getTiming().iterations})))
  for(const name of ['title-lift','title-halo','prize-rays','prize-burst']){
    const pass=entrance.find(a=>a.name===name)
    assert.ok(pass,`${name} missing from ${entrance.map(a=>a.name)}`)
    assert.equal(pass.iterations,1,`${name} must run once`)
  }
  assert.ok(entrance.every(a=>a.iterations===1),'win entrance must be finite')
  await page.locator('.shade.presented').evaluate(el=>Promise.all(el.getAnimations({subtree:true})
    .filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))))
  if(evidence) await page.screenshot({path:join(evidence,'victory.png')})
  const settled=await page.locator('.shade').evaluate(el=>{
    const animations=el.getAnimations({subtree:true})
    return {
      runningInfinite:animations.filter(a=>a.playState==='running' && a.effect.getTiming().iterations===Infinity)
        .map(a=>a.animationName),
      filtered:animations.filter(a=>['glory','spectrum'].includes(a.animationName) ||
        a.effect.getKeyframes().some(k=>k.filter && k.filter!=='none')).map(a=>a.animationName)
    }
  })
  assert.deepEqual(settled.runningInfinite,[],'win dialog must settle without looping')
  assert.deepEqual(settled.filtered,[],'win dialog must not run filter animations like glory or spectrum')
  await next.click()
  assert.equal(await page.locator('.level-title').textContent(),'Level 2')
})

const settleMap=page=>page.locator('.map').evaluate(el=>{
  for(const a of el.getAnimations({subtree:true}))a.finish()
})
const runningMap=page=>page.locator('.map').evaluate(el=>el.getAnimations({subtree:true})
  .filter(a=>a.playState==='running').map(a=>a.animationName))

test('two adjacent routes replay on island entry, focus and touch, then rest until reentry',async t=>{
  const {page,url,context}=await browserTest(t,{viewport:{width:390,height:844},hasTouch:true})
  await page.addInitScript(()=>{
    for(const key of ['deviceMemory','hardwareConcurrency'])Object.defineProperty(navigator,key,{value:undefined})
    localStorage.setItem('burst-grid.levels.v1',JSON.stringify({
      version:1,passed:[true,...Array(14).fill(false)],active:null
    }))
  })
  await page.goto(url)
  await skipIntro(page)
  await page.getByRole('button',{name:'Levels',exact:true}).click()
  const stage=page.locator('[data-stage="2"]')
  const outgoing=page.locator('.stage:has([data-stage="2"]) .trail.visible')
  await outgoing.waitFor({state:'attached'})
  await settleMap(page)
  assert.deepEqual(await runningMap(page),[])
  async function checkReplay(){
    const active=await runningMap(page)
    assert.equal(active.filter(name=>name?.startsWith('route-')).length,6)
    assert.ok(active.includes('ignite') && active.includes('crystal-shower') && active.includes('magic-ring'))
    await settleMap(page)
  }
  await page.locator('.island:has([data-stage="3"])').hover()
  const locked=await runningMap(page)
  assert.equal(locked.filter(name=>name?.startsWith('route-')).length,6)
  assert.ok(!locked.includes('ignite'))
  await settleMap(page)
  await stage.hover()
  await checkReplay()
  await page.mouse.move(1,1)
  await stage.hover()
  await checkReplay()
  await page.mouse.move(1,1)
  await page.locator('.map header button').last().focus()
  await page.keyboard.press('Tab')
  assert.ok(await stage.evaluate(el=>el.matches(':focus-visible')))
  await checkReplay()
  const session=await context.newCDPSession(page)
  const b=await stage.boundingBox()
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
  await checkReplay()
  await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  const map=page.locator('.islands')
  await map.evaluate(el=>el.scrollTop=0)
  await outgoing.waitFor({state:'detached'})
  await map.evaluate(el=>el.scrollTop=el.scrollHeight)
  await outgoing.waitFor({state:'attached'})
  assert.equal(await outgoing.evaluate(el=>el.getAnimations({subtree:true}).length),3)
  await settleMap(page)
  await map.evaluate(el=>new Promise(resolve=>{
    el.scrollTop-=1
    requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))
  }))
  assert.equal(await outgoing.evaluate(el=>el.getAnimations({subtree:true}).length),0)
})

for(const [key,value] of [['deviceMemory',2],['hardwareConcurrency',4],['reducedMotion','reduce']]){
  test('static map for '+key,async t=>{
    const {page,url}=await browserTest(t,{hasTouch:true})
    if(key==='reducedMotion')await page.emulateMedia({reducedMotion:value})
    else await page.addInitScript(([key,value])=>{
      Object.defineProperty(navigator,key,{value})
    },[key,value])
    await page.goto(url)
    await skipIntro(page)
    await page.getByRole('button',{name:'Levels',exact:true}).tap()
    const stage=page.locator('[data-stage="1"]')
    await stage.hover()
    await stage.focus()
    await stage.dispatchEvent('pointerdown',{pointerType:'touch',isPrimary:true,button:0})
    assert.deepEqual(await runningMap(page),[])
    assert.equal(await page.locator('.island.lit').count(),0)
  })
}
test('Home skips occluded stars and weak devices keep it static',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'block'})
  await page.addInitScript(()=>{
    for(const key of ['hardwareConcurrency','deviceMemory'])Object.defineProperty(navigator,key,{value:8})
  })
  await page.goto(url)
  await skipIntro(page)
  assert.equal(await page.locator('.home .sky').count(),1)
  assert.equal(await page.locator('.home .sky b').count(),0,'Home stars are fully occluded and must not be rendered')
  assert.equal(await page.locator('.home .wind').count(),1)
  assert.equal(await page.locator('.home .wind i').count(),10)
  const home=page.locator('#app.home')
  async function checkEntrance(){
    const passes=await home.evaluate(el=>el.getAnimations({subtree:true})
      .filter(a=>a.playState==='running' && /^home-(mist|mote|flare)$/.test(a.animationName))
      .map(a=>[a.animationName,a.effect.getTiming().iterations]))
    assert.deepEqual(passes.sort(),[
      ...Array.from({length:2},()=>['home-flare',1]),
      ['home-mist',1],
      ...Array.from({length:10},()=>['home-mote',1])
    ])
    const runningInfinite=await home.evaluate(el=>{
      const animations=el.getAnimations({subtree:true})
      for(const a of animations) if(a.effect.getTiming().iterations!==Infinity) a.finish()
      return el.getAnimations({subtree:true})
        .filter(a=>a.playState==='running' && a.effect.getTiming().iterations===Infinity)
        .map(a=>a.animationName)
    })
    assert.deepEqual(runningInfinite,[])
  }
  await checkEntrance()
  await page.locator('.game-switch').click()
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3')
  await checkEntrance()
  const weak=await browserTest(t,{serviceWorkers:'block'})
  await weak.page.addInitScript(()=>{
    Object.defineProperty(navigator,'deviceMemory',{value:2})
    Object.defineProperty(navigator,'hardwareConcurrency',{value:8})
  })
  await weak.page.goto(weak.url)
  await skipIntro(weak.page)
  assert.equal(await weak.page.locator('#app.home.still').count(),1)
  assert.equal(await weak.page.locator('.home .sky b').count(),0)
  assert.equal(await weak.page.locator('.home .wind').count(),0,'weak Home skips mist and sparkles')
  assert.equal(await weak.page.locator('.menu-logo source').count(),0,'weak Home uses the static PNG logo')
  assert.equal(await weak.page.locator('.menu-logo img').count(),1)
  assert.deepEqual(await weak.page.locator('.mode').evaluateAll(nodes=>
    nodes.map(el=>getComputedStyle(el,'::after').display)),['none','none'])
  assert.equal(await weak.page.locator('#app.home').evaluate(el=>
    el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0,'weak Home runs no animations')
  await weak.page.getByRole('button',{name:'Levels',exact:true}).click()
  await weak.page.getByRole('button',{name:'Play Level 1'}).click()
  assert.equal(await weak.page.locator('.burst-opening').count(),0)
  await weak.page.getByRole('button',{name:'Restart',exact:true}).click()
  const dialog=weak.page.locator('.shade.still [role=dialog]')
  assert.deepEqual(await dialog.evaluate(el=>[
    el.getAnimations({subtree:true}).length,
    getComputedStyle(el,'::before').content,
    getComputedStyle(el,'::after').content
  ]),[0,'none','none'])
})

test('restart and level dialogs settle with zero infinite animations',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'block',viewport:{width:1280,height:900}})
  await page.addInitScript(()=>{
    for(const key of ['hardwareConcurrency','deviceMemory'])Object.defineProperty(navigator,key,{value:8})
  })
  await page.goto(url)
  await skipIntro(page)
  await page.getByRole('button',{name:'Levels',exact:true}).click()
  await page.getByRole('button',{name:'Play Level 1'}).click()
  await page.getByRole('button',{name:'Restart',exact:true}).click()
  assert.ok(await page.getByRole('dialog').isVisible())
  const shade=page.locator('.shade')
  const entrance=await shade.evaluate(el=>el.getAnimations({subtree:true})
    .filter(a=>a.playState==='running')
    .map(a=>({name:a.animationName,iterations:a.effect.getTiming().iterations})))
  for(const name of ['title-lift','title-halo','prize-rays','prize-burst']){
    const pass=entrance.find(a=>a.name===name)
    assert.ok(pass,`${name} missing from ${entrance.map(a=>a.name)}`)
    assert.equal(pass.iterations,1,`${name} must run once`)
  }
  assert.ok(!entrance.some(a=>a.name==='glory'),'title lift must not use the filter-based glory')
  assert.ok(entrance.every(a=>a.iterations===1),'restart entrance must be finite')
  await shade.evaluate(el=>{
    for(const a of el.getAnimations({subtree:true})) a.finish()
  })
  await page.locator('.shade.rested').waitFor()
  assert.equal(await page.getByRole('dialog').evaluate(el=>getComputedStyle(el,'::after').content),'none')
  const settled=await shade.evaluate(el=>{
    const animations=el.getAnimations({subtree:true})
    return {
      infinite:animations.filter(a=>a.effect.getTiming().iterations===Infinity).map(a=>a.animationName),
      runningInfinite:animations.filter(a=>a.playState==='running' && a.effect.getTiming().iterations===Infinity)
        .map(a=>a.animationName),
      filtered:animations.filter(a=>['glory','spectrum'].includes(a.animationName) ||
        a.effect.getKeyframes().some(k=>k.filter && k.filter!=='none')).map(a=>a.animationName)
    }
  })
  assert.deepEqual(settled,{infinite:[],runningInfinite:[],filtered:[]})
})

test('island replay leaves the wrapper transparent',async t=>{
  const {page,url}=await browserTest(t,{viewport:{width:1280,height:900}})
  await page.addInitScript(()=>{
    for(const k of ['deviceMemory','hardwareConcurrency'])Object.defineProperty(navigator,k,{value:undefined})
  })
  await page.goto(url)
  await skipIntro(page)
  await page.getByRole('button',{name:'Levels',exact:true}).click()
  const island=page.locator('.island:has(button.selected)')
  await page.mouse.move(1,1)
  await island.hover()
  assert.deepEqual(await island.evaluate(el=>{
    const animations=el.getAnimations({subtree:true})
    for(const a of animations){a.pause();a.currentTime=720}
    const s=getComputedStyle(el)
    return [animations.some(a=>a.animationName==='magic-ring'),
      animations.some(a=>a.animationName==='crystal-shower'),s.backgroundColor,s.boxShadow]
  }),[true,true,'rgba(0, 0, 0, 0)','none'])
})

test('Home voice toggle persists independently, dropdown dismisses cleanly and never overlaps',async t=>{
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block'})
  const button=name=>page.getByRole('button',{name,exact:true})
  const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height
  await page.goto(url)
  await skipIntro(page)

  // Toggle Voice on -> off, verify independence from Sound and Music, and persistence across reload
  await button('Home controls').click()
  assert.equal(await button('Home controls').getAttribute('aria-expanded'),'true')
  assert.ok(await button('Voice on').isVisible())
  await button('Voice on').click()
  assert.ok(await button('Voice off').isVisible())
  assert.equal(await page.evaluate(()=>localStorage.getItem('burst-grid.voice.v1')),'off')
  assert.ok(await button('Sound on').isVisible(),'Sound unaffected by Voice toggle')
  assert.ok(await button('Music on').isVisible(),'Music unaffected by Voice toggle')

  // Outside click closes dropdown (top-left margin outside nav and .top)
  await page.mouse.click(4,4)
  assert.equal(await button('Home controls').getAttribute('aria-expanded'),'false')
  assert.equal(await button('Voice off').isVisible(),false)

  // Escape closes dropdown and restores focus to Home controls
  await button('Home controls').click()
  assert.equal(await button('Home controls').getAttribute('aria-expanded'),'true')
  await page.keyboard.press('Escape')
  assert.equal(await button('Home controls').getAttribute('aria-expanded'),'false')
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-action')),'menu-tools')

  // Persistence across reload
  await page.reload()
  await skipIntro(page)
  await button('Home controls').click()
  assert.ok(await button('Voice off').isVisible())
  await button('Voice off').click()
  assert.ok(await button('Voice on').isVisible())
  assert.equal(await page.evaluate(()=>localStorage.getItem('burst-grid.voice.v1')),'on')
  await button('Home controls').click()

  // Zero overlap across portrait, square, and landscape viewports
  for(const [width,height] of [[320,533],[500,500],[640,360],[844,390],[1366,768]]){
    await page.setViewportSize({width,height})
    assert.ok(await button('Home controls').isVisible(),`${width}x${height} Home controls visible`)
    assert.equal(await button('Voice on').isVisible(),false,`${width}x${height} collapsed before click`)
    await button('Home controls').click()
    const items=['Sound on','Music on','Voice on','Coming soon']
    const boxes=[]
    for(const name of items){
      const box=await button(name).boundingBox()
      assert.ok(box && box.width>0 && box.height>0,`${width}x${height} ${name} visible`)
      assert.ok(box.x>=0 && box.x+box.width<=width && box.y>=0 && box.y+box.height<=height,`${width}x${height} ${name} inside viewport`)
      boxes.push({name,box})
    }
    const logoBox=await page.locator('.menu-logo').boundingBox()
    for(let i=0;i<boxes.length;i++){
      assert.equal(overlap(boxes[i].box,logoBox),false,`${width}x${height} ${boxes[i].name} overlaps logo`)
      assert.ok(Math.abs(boxes[i].box.x-boxes[0].box.x)<1,`${width}x${height} dropdown column aligned ${boxes[i].name}`)
      for(let j=i+1;j<boxes.length;j++){
        assert.equal(overlap(boxes[i].box,boxes[j].box),false,`${width}x${height} ${boxes[i].name} overlaps ${boxes[j].name}`)
      }
    }
    await button('Home controls').click()
    assert.equal(await button('Voice on').isVisible(),false,`${width}x${height} collapsed after close`)
  }
})
