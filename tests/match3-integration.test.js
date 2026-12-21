import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'
import {shift,findGroups} from '../src/match3/engine.js'

const button=(page,name)=>page.getByRole('button',{name,exact:true})
const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height
const FAMILIES='fmsng'
const parseRows=rows=>rows.join('').split('').map(ch=>({family:FAMILIES.indexOf(ch.toLowerCase()),tier:ch===ch.toUpperCase()?2:1}))
const BOARD_A=['fmsnfmsn','snfmsnfm','fmsnfmsn','snmgnsfm','fmsnfmsn','snfmsnfm','fmsnfmsn','smnfsmnf']
const endlessSeed=(overrides={})=>({
  version:1,mode:'endless',board:parseRows(BOARD_A),score:0,best:0,moves:20,phase:'playing',newRecord:false,sound:true,...overrides
})
const savedMatch3=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('burst-match.v1')))
const savedMatch3Levels=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('burst-match.levels.v1')))
const levelActiveSeed=(levelId,target,weights,overrides={})=>({
  version:1,mode:'level',levelId,board:parseRows(BOARD_A),score:0,moves:5,target,weights,phase:'playing',secured:false,...overrides
})
const levelCampaignSeed=(overrides={})=>({
  version:1,passed:Array(50).fill(false),active:null,...overrides
})

async function open(t,options={}){
  const {viewport={width:390,height:844},seed=null,reducedMotion='no-preference'}=options
  const {page,url}=await browserTest(t,{viewport,serviceWorkers:'block',reducedMotion})
  page.setDefaultTimeout(2500)
  await page.clock.install({time:new Date('2025-01-01T12:00Z')})
  if(seed) await page.addInitScript(seed=>{
    for(const [key,value] of Object.entries(seed)){
      if(localStorage.getItem(key)===null) localStorage.setItem(key,typeof value==='string'?value:JSON.stringify(value))
    }
  },seed)
  await page.goto(url)
  await skipIntro(page)
  return {page,url}
}

async function startMatch3Endless(page,{expectBoard=true}={}){
  if(await page.locator('.launch').getAttribute('data-game')!=='match3'){
    await button(page,'Switch to Burst Match').click()
    await page.clock.runFor(300)
  }
  await button(page,'Endless').click()
  if(expectBoard) await page.locator('.m3-board').waitFor({state:'visible'})
}

async function centre(page,i){
  const box=await page.locator('.m3-board').boundingBox()
  return [box.x+(i%8+.5)*box.width/8,box.y+(Math.floor(i/8)+.5)*box.height/8]
}

async function dragCells(page,from,to){
  const a=await centre(page,from),b=await centre(page,to)
  await page.mouse.move(...a)
  await page.mouse.down()
  await page.mouse.move(...b,{steps:6})
  await page.mouse.up()
}

const installCyclicRandom=page=>page.evaluate(()=>{
  window.__realRandom=Math.random
  const values=[0.3,0.5,0.7]
  let i=0
  Math.random=()=>values[(i++)%values.length]
})
const restoreRealRandom=page=>page.evaluate(()=>{
  if(window.__realRandom){
    Math.random=window.__realRandom
    delete window.__realRandom
  }
})

test('AC41 Home switches between Burst Grid and Burst Match via edge button, swipe and keyboard across viewports',async t=>{
  const {page}=await open(t)
  const visibleBoxes=async selector=>{
    const boxes=await page.locator(selector).evaluateAll(els=>els.filter(el=>{
      const r=el.getBoundingClientRect()
      const css=getComputedStyle(el)
      return !el.hidden && r.width>0 && r.height>0 && css.visibility!=='hidden' && css.display!=='none'
    }).map(el=>{
      const r=el.getBoundingClientRect()
      return {x:r.x,y:r.y,width:r.width,height:r.height}
    }))
    assert.ok(boxes.length>0,'visible '+selector)
    return boxes
  }
  const noOverlap=async(box,selector,label)=>{
    for(const other of await visibleBoxes(selector)){
      assert.equal(overlap(box,other),false,label+' overlaps '+selector+' '+JSON.stringify({box,other}))
    }
  }
  async function checkViewport(width,height){
    const at=width+'x'+height
    await page.setViewportSize({width,height})
    await page.clock.runFor(300)
    for(const name of ['Endless','Levels']) assert.ok(await button(page,name).isVisible(),at+' '+name+' is visible')
    const endless=await button(page,'Endless').boundingBox()
    const levels=await button(page,'Levels').boundingBox()
    assert.ok(Math.abs(endless.height-levels.height)<1,at+' Endless and Levels keep equal halves')
    assert.ok(await button(page,'Home controls').isVisible(),at+' Home controls visible')
    await button(page,'Home controls').click()
    const names=['Sound on','Music on','Voice on','Coming soon']
    const boxes=[]
    for(const name of names){
      assert.ok(await button(page,name).isVisible(),at+' '+name+' is visible after opening Home controls')
      boxes.push(await button(page,name).boundingBox())
    }
    for(let i=0;i<boxes.length;i++){
      assert.ok(Math.abs(boxes[i].x-boxes[0].x)<1,at+' dropdown column aligned '+names[i])
      for(let j=i+1;j<boxes.length;j++){
        assert.equal(overlap(boxes[i],boxes[j]),false,at+' '+names[i]+' overlaps '+names[j])
      }
    }
    assert.equal(await button(page,'Coming soon').isDisabled(),true,at+' Coming soon is disabled')
    for(const selector of ['.endless .mode-label','.levels .mode-label','.menu-logo']){
      for(let i=0;i<boxes.length;i++) await noOverlap(boxes[i],selector,at+' '+names[i]+' dropdown')
    }
    await button(page,'Home controls').click()

    const forward=button(page,'Switch to Burst Match')
    assert.ok(await forward.isVisible(),at+' Switch to Burst Match visible')
    const forwardBox=await forward.boundingBox()
    assert.ok(forwardBox.width>=44 && forwardBox.height>=44,at+' Switch to Burst Match target >=44x44')
    assert.ok(forwardBox.x>=0 && forwardBox.y>=0 && forwardBox.x+forwardBox.width<=width && forwardBox.y+forwardBox.height<=height,
      at+' Switch to Burst Match inside viewport')
    assert.ok(forwardBox.x+forwardBox.width/2>width/2,at+' Switch to Burst Match sits on the right half')
    for(const selector of ['.endless .mode-label','.levels .mode-label','.menu-logo','.launch .top']){
      await noOverlap(forwardBox,selector,at+' Switch to Burst Match')
    }

    const sceneBefore=await page.locator('.menu-scene').boundingBox()
    await forward.click()
    await page.clock.runFor(300)
    assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3',at+' switches to Burst Match')
    assert.equal((await page.locator('.launch h1 span').innerText()).trim(),'Burst Match',at+' title switches to Burst Match')
    assert.equal(await page.locator('.menu-scene').count(),1,at+' keeps one menu scene')
    assert.deepEqual(await page.locator('.menu-scene').boundingBox(),sceneBefore,at+' menu scene stays stationary')
    assert.ok(await page.locator('.menu-scene .menu-scene-top').count()>0,at+' menu-scene-top inside menu-scene')

    const backButton=page.locator('button.game-switch[data-back]')
    assert.ok(await backButton.isVisible(),at+' Back to Burst Grid visible')
    assert.equal(await button(page,'Back to Burst Grid').isVisible(),true,at+' Back to Burst Grid accessible name')
    const backBox=await backButton.boundingBox()
    assert.ok(backBox.width>=44 && backBox.height>=44,at+' Back to Burst Grid target >=44x44')
    assert.ok(backBox.x>=0 && backBox.y>=0 && backBox.x+backBox.width<=width && backBox.y+backBox.height<=height,
      at+' Back to Burst Grid inside viewport')
    assert.ok(backBox.x+backBox.width/2<width/2,at+' Back to Burst Grid sits on the left half')
    for(const selector of ['.endless .mode-label','.levels .mode-label','.menu-logo','.launch .top']){
      await noOverlap(backBox,selector,at+' Back to Burst Grid')
    }

    await button(page,'Back to Burst Grid').click()
    await page.clock.runFor(300)
    assert.equal(await page.locator('.launch').getAttribute('data-game'),'burst',at+' returns to Burst Grid')
    assert.equal((await page.locator('.launch h1 span').innerText()).trim(),'Burst Grid',at+' title returns to Burst Grid')
  }
  for(const [width,height] of [[320,533],[360,646],[390,844],[768,768],[844,390],[1366,768]]){
    await checkViewport(width,height)
  }

  await page.setViewportSize({width:390,height:844})
  await page.clock.runFor(300)
  async function swipe(x1,y1,x2,y2,steps){
    await page.mouse.move(x1,y1)
    await page.mouse.down()
    for(let i=1;i<=steps;i++){
      await page.mouse.move(x1+(x2-x1)*i/steps,y1+(y2-y1)*i/steps)
      await page.clock.runFor(20)
    }
    await page.mouse.up()
    await page.clock.runFor(300)
  }
  const onHome=async()=>{
    assert.equal(await page.locator('#app.home').count(),1,'still on Home')
    assert.ok(await page.locator('.launch').isVisible(),'Home menu stays visible')
  }
  await swipe(320,280,120,285,8)
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3','left swipe switches to Burst Match')
  await onHome()
  await swipe(180,280,202,282,4)
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3','short drag does not switch Home side')
  await onHome()
  await swipe(80,620,290,624,8)
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'burst','right swipe switches back to Burst Grid')
  await onHome()

  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3','ArrowRight switches to Burst Match')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'burst','ArrowLeft switches to Burst Grid')
})

test('AC41 Burst Match Endless opens Match-3 Endless and Levels opens 50-island map, saves isolated',async t=>{
  const {page}=await open(t)
  const before=await page.evaluate(()=>[localStorage.getItem('burst-grid.v1'),localStorage.getItem('burst-grid.levels.v1')])
  await button(page,'Switch to Burst Match').click()
  await page.clock.runFor(300)

  assert.equal(await page.locator('.soon-pill').count(),0,'Coming soon pill is removed from Home')
  await button(page,'Home controls').click()
  assert.ok(await button(page,'Coming soon').isVisible(),'placeholder button remains in Home controls')
  assert.equal(await button(page,'Coming soon').isDisabled(),true,'placeholder button stays disabled')
  await button(page,'Home controls').click()

  await button(page,'Endless').click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  assert.equal(await page.locator('.soon-pill').count(),0,'Endless has no Coming soon pill')
  assert.equal(await page.locator('#app.game-screen .m3').getAttribute('data-mode'),'endless','Endless opens Match-3 endless mode')
  const title=page.locator('.m3-top strong.level-title')
  assert.equal(await title.innerText(),'ENDLESS')
  assert.ok(await title.isVisible())
  const hud=page.locator('.m3-hud')
  assert.equal((await hud.locator('.m3-stat-score .m3-stat-label').innerText()).trim(),'Score')
  assert.equal((await hud.locator('.m3-stat-best .m3-stat-label').innerText()).trim(),'Best')
  assert.equal((await hud.locator('.m3-moves-label').innerText()).trim(),'Moves')
  assert.equal((await hud.locator('.m3-score-num').innerText()).trim(),'0')
  assert.equal((await hud.locator('.m3-best-num').innerText()).trim(),'0')
  assert.equal(await hud.locator('.m3-moves').getAttribute('data-left'),'20')
  assert.equal(await page.locator('.m3-token').count(),64)
  const saved=await savedMatch3(page)
  assert.equal(saved.mode,'endless')
  assert.equal(saved.phase,'playing')
  assert.equal(saved.moves,20)
  assert.equal(saved.score,0)
  assert.equal(saved.best,0)
  assert.equal(saved.sound,true)
  assert.equal(saved.board.length,64)

  await button(page,'Home').click()
  await page.clock.runFor(300)
  assert.equal(await page.locator('#app.home').count(),1,'Home returns to Home')
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3','Home stays on the Burst Match side')
  assert.equal(await page.locator('.soon-pill').count(),0,'Coming soon pill stays removed after returning Home')
  assert.ok(await button(page,'Back to Burst Grid').isVisible(),'Back to Burst Grid visible after returning Home')

  await button(page,'Levels').click()
  await page.clock.runFor(300)
  assert.equal(await page.locator('#app.map').count(),1,'Burst Match Levels opens the map')
  assert.equal((await page.locator('h1 span').innerText()).trim(),'Burst Match')
  assert.equal(await page.locator('[data-m3-stage]').count(),50,'map shows 50 islands')
  assert.equal(await button(page,'Level 1').isEnabled(),true,'Level 1 is enabled')
  assert.equal(await button(page,'Level 1').evaluate(el=>el.classList.contains('selected')),true,'Level 1 is selected')
  assert.ok(await button(page,'Play Level 1').isVisible(),'Play Level 1 CTA is visible')
  const lockedCount=await page.locator('[data-m3-stage]:disabled').count()
  assert.equal(lockedCount,49,'Levels 2-50 are disabled/locked')
  const bossStages=await page.locator('[data-m3-stage][data-boss="true"]').evaluateAll(els=>els.map(el=>({
    stage:Number(el.dataset.m3Stage),
    hasCrown:Boolean(el.querySelector('.boss-crown svg'))
  })).sort((a,b)=>a.stage-b.stage))
  assert.deepEqual(bossStages,[10,20,30,40,50].map(stage=>({stage,hasCrown:true})),'5 boss islands at 10,20,30,40,50 with boss crowns')

  await button(page,'Level 1').click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  const levelTitle=page.locator('.m3-top strong.level-title')
  assert.equal(await levelTitle.innerText(),'LEVEL 1')
  assert.ok(await levelTitle.isVisible())
  assert.equal(overlap(await levelTitle.boundingBox(),await page.locator('.m3-tools').boundingBox()),false,'level title clears tools')
  const banner=page.locator('.shell-banner')
  assert.ok(await banner.isVisible(),'Burst Match banner is visible')
  const bannerImg=banner.locator('img')
  assert.equal(await bannerImg.getAttribute('alt'),'BURST MATCH')
  assert.ok((await bannerImg.getAttribute('src')??'').endsWith('art/burst-match.webp'))
  const bannerFit=await banner.evaluate(node=>{
    const img=node.querySelector('img'),pb=node.getBoundingClientRect(),cb=img.getBoundingClientRect()
    return {loaded:img.complete&&img.naturalWidth>0,fits:cb.left>=pb.left-1&&cb.right<=pb.right+1&&cb.top>=pb.top-1&&cb.bottom<=pb.bottom+1}
  })
  assert.deepEqual(bannerFit,{loaded:true,fits:true},'Burst Match banner logo loads and fits without clipping')
  assert.ok(await page.getByLabel('Match-3 board').isVisible())
  assert.equal(await page.locator('.m3-token').count(),64)
  const m3Box=await page.locator('.m3-board').boundingBox()
  assert.ok(Math.abs(m3Box.width-m3Box.height)<=1,'Match-3 board is square')
  await button(page,'Restart').click()
  assert.ok(await page.getByText('Restart?',{exact:true}).first().isVisible())
  await page.locator('.shade').getByRole('button',{name:'Restart',exact:true}).click()
  assert.equal(await page.locator('.m3-token').count(),64)
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'20')

  await button(page,'Home').click()
  await page.clock.runFor(300)
  assert.equal(await page.locator('#app.home').count(),1,'Home returns to Home')
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3','Home stays on the Burst Match side')
  assert.ok(await button(page,'Back to Burst Grid').isVisible(),'Back to Burst Grid visible after returning Home')
  const after=await page.evaluate(()=>[localStorage.getItem('burst-grid.v1'),localStorage.getItem('burst-grid.levels.v1')])
  assert.deepEqual(after,before,'Burst Match preview and Level 1 leave saves untouched')
  await button(page,'Back to Burst Grid').click()
  await page.clock.runFor(300)
  await button(page,'Endless').click()
  await page.locator('#board').waitFor({state:'visible'})
  assert.ok(await page.locator('#board').isVisible(),'Burst Grid Endless launches after switching back')
})

test('M3-13 1-move emphasis, safe reset, and 0-move numeric display hold inside the unified shell',async t=>{
  const {page}=await open(t)
  await button(page,'Switch to Burst Match').click()
  await button(page,'Levels').click()
  await button(page,'Level 1').click()
  assert.equal(await page.locator('#app.game-screen .m3-moves').getAttribute('data-left'),'20')
  const size=sel=>page.locator(sel).evaluate(e=>parseFloat(getComputedStyle(e).fontSize))
  const normal=await size('.m3-moves b')
  await page.locator('.m3-moves').evaluate(e=>e.setAttribute('data-left','1'))
  assert.ok(await size('.m3-moves b')>normal+1,'1-move emphasis is larger')
  await page.locator('.m3-moves').evaluate(e=>e.classList.add('safe'))
  assert.ok(Math.abs(await size('.m3-moves b')-normal)<=.5,'safe resets size')
  await page.locator('.m3-moves').evaluate(e=>{e.classList.remove('safe');e.setAttribute('data-left','0');e.querySelector('b').textContent='0'})
  assert.ok(Math.abs(await size('.m3-moves b')-normal)<=.5,'0 stays normal digit size')
  const r=await page.evaluate(()=>({b:document.querySelector('.m3-moves b').getBoundingClientRect().right,h:document.querySelector('.m3-moves').getBoundingClientRect().right}))
  assert.ok(r.b<=r.h+1,'0 is not clipped')
})

test('Production shell HUD keeps moves digits and +N prefix contained across desktop, short-rail and phone',async t=>{
  const {page}=await open(t)
  await button(page,'Switch to Burst Match').click()
  await button(page,'Levels').click()
  await button(page,'Level 1').click()
  await page.locator('#app.game-screen .m3-board').waitFor({state:'visible'})

  for(const [width,height] of [[1366,768],[844,390],[390,844]]){
    const at=width+'x'+height
    await page.setViewportSize({width,height})
    await page.clock.runFor(300)
    const m=await page.evaluate(()=>{
      const box=selector=>{
        const r=document.querySelector(selector).getBoundingClientRect()
        return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}
      }
      const plus=document.querySelector('#app.game-screen .m3-moves-plus')
      plus.innerHTML='<span class="m3-plus-sign">+</span>1'
      plus.style.opacity='1'
      const result={
        moves:box('#app.game-screen .m3-moves'),
        val:box('#app.game-screen .m3-moves-val'),
        hud:box('#app.game-screen .m3-hud'),
        divider:box('#app.game-screen .m3-divider'),
        b:box('#app.game-screen .m3-moves b'),
        plus:box('#app.game-screen .m3-moves-plus'),
        bFont:parseFloat(getComputedStyle(document.querySelector('#app.game-screen .m3-moves b')).fontSize),
        plusFont:parseFloat(getComputedStyle(plus).fontSize)
      }
      plus.innerHTML=''
      plus.style.opacity=''
      return result
    })
    for(const [name,r] of [['moves',m.moves],['moves-val',m.val]]){
      assert.ok(r.top>=m.hud.top-1,at+' '+name+' top '+r.top+' inside HUD top '+m.hud.top)
      assert.ok(r.bottom<=m.hud.bottom+1,at+' '+name+' bottom '+r.bottom+' inside HUD bottom '+m.hud.bottom)
      assert.ok(r.right<=m.hud.right+1,at+' '+name+' right '+r.right+' inside HUD right '+m.hud.right)
      assert.ok(r.left>=m.hud.left-1,at+' '+name+' left '+r.left+' inside HUD left '+m.hud.left)
    }
    assert.ok(m.plus.left>=m.divider.right,at+' prefix left '+m.plus.left+' stays right of divider '+m.divider.right)
    assert.ok(m.plusFont<m.bFont,at+' prefix font '+m.plusFont+' smaller than digits '+m.bFont)
    assert.ok(m.plus.height<m.b.height,at+' prefix height '+m.plus.height+' smaller than digits '+m.b.height)
  }
})

test('Match-3 Endless saves stay isolated from Burst Grid and resume after reload',async t=>{
  const {page}=await open(t)
  assert.equal(await page.evaluate(()=>localStorage.getItem('burst-match.v1')),null,'startup does not create Match-3 Endless save')
  const seed=endlessSeed({moves:2})
  await page.evaluate(state=>localStorage.setItem('burst-match.v1',JSON.stringify(state)),seed)
  await page.reload()
  await skipIntro(page)
  const burstBefore=await page.evaluate(()=>localStorage.getItem('burst-grid.v1'))
  await installCyclicRandom(page)
  await startMatch3Endless(page)
  await page.clock.runFor(1200)
  await dragCells(page,29,26)
  await page.clock.runFor(3000)
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'1')
  assert.equal((await page.locator('.m3-score-num').innerText()).trim(),'30')
  assert.equal((await page.locator('.m3-best-num').innerText()).trim(),'30')
  const saved=await savedMatch3(page)
  assert.equal(saved.phase,'playing')
  assert.equal(saved.score,30)
  assert.equal(saved.best,30)
  assert.equal(saved.moves,1)
  assert.equal(saved.newRecord,true)
  assert.equal(saved.sound,true)
  assert.equal(await page.evaluate(()=>localStorage.getItem('burst-grid.v1')),burstBefore,'Burst Grid save untouched by Match-3 Endless')
  await restoreRealRandom(page)
  await page.reload()
  await skipIntro(page)
  await startMatch3Endless(page)
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'1')
  assert.equal((await page.locator('.m3-score-num').innerText()).trim(),'30')
  assert.equal((await page.locator('.m3-best-num').innerText()).trim(),'30')
  const restored=await page.locator('.m3-token').evaluateAll(els=>els.map(el=>({
    cell:Number(el.dataset.cell),family:Number(el.dataset.family),tier:Number(el.dataset.tier)
  })).sort((a,b)=>a.cell-b.cell))
  assert.equal(restored.length,64)
  saved.board.forEach((cell,i)=>{
    assert.equal(restored[i].cell,i)
    assert.equal(restored[i].family,cell.family,'restored family '+i)
    assert.equal(restored[i].tier,cell.tier,'restored tier '+i)
  })
  assert.equal(await page.evaluate(()=>localStorage.getItem('burst-grid.v1')),burstBefore,'reload keeps Burst Grid save untouched')
})

test('Match-3 Endless mid-run Restart confirms, cancels and resets preserving best and sound',async t=>{
  const seed=endlessSeed({score:30,best:100,moves:7,sound:false})
  const {page}=await open(t,{seed:{'burst-match.v1':seed}})
  const burstBefore=await page.evaluate(()=>localStorage.getItem('burst-grid.v1'))
  await startMatch3Endless(page)
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'7')
  assert.equal((await page.locator('.m3-score-num').innerText()).trim(),'30')
  assert.equal((await page.locator('.m3-best-num').innerText()).trim(),'100')
  assert.ok(await button(page,'Sound off').isVisible(),'Endless uses its own sound setting')
  const before=await savedMatch3(page)
  assert.equal(before.sound,false)
  await button(page,'Restart').click()
  const shade=page.locator('.shade')
  assert.ok(await shade.isVisible())
  assert.equal((await shade.locator('h2').textContent()).trim(),'Restart?')
  await shade.getByRole('button',{name:'Cancel',exact:true}).click()
  assert.equal(await page.locator('.shade').count(),0)
  assert.equal(await page.locator('.m3').evaluate(el=>el.inert),false)
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'7')
  assert.equal((await page.locator('.m3-score-num').innerText()).trim(),'30')
  assert.deepEqual(await savedMatch3(page),before,'Cancel leaves run unchanged')

  await button(page,'Restart').click()
  await page.locator('.shade').getByRole('button',{name:'Restart',exact:true}).click()
  await page.clock.runFor(1500)
  assert.equal(await page.locator('.shade').count(),0)
  assert.equal(await page.locator('.m3').evaluate(el=>el.inert),false)
  assert.equal(await page.locator('.m3-token').count(),64)
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'20')
  assert.equal((await page.locator('.m3-score-num').innerText()).trim(),'0')
  assert.equal((await page.locator('.m3-best-num').innerText()).trim(),'100')
  assert.ok(await button(page,'Sound off').isVisible(),'Restart preserves Match-3 sound setting')
  const after=await savedMatch3(page)
  assert.equal(after.phase,'playing')
  assert.equal(after.moves,20)
  assert.equal(after.score,0)
  assert.equal(after.best,100)
  assert.equal(after.sound,false)
  assert.equal(after.newRecord,false)
  assert.equal(after.board.length,64)
  assert.equal(await page.evaluate(()=>localStorage.getItem('burst-grid.v1')),burstBefore,'Restart does not write Burst Grid save')
})

test('Match-3 Endless Game Over, Peek, PNG poster, restored loss and Home reset',async t=>{
  const seed=endlessSeed({moves:1})
  const {page}=await open(t,{seed:{'burst-match.v1':seed}})
  const burstBefore=await page.evaluate(()=>localStorage.getItem('burst-grid.v1'))
  await installCyclicRandom(page)
  await startMatch3Endless(page)
  await page.clock.runFor(1200)
  await dragCells(page,29,26)
  await page.clock.runFor(3000)

  const banner=page.locator('.well > .no-moves[role="status"]')
  assert.equal(await banner.count(),1,'Out of moves banner appears')
  assert.equal(await banner.textContent(),'Out of moves')
  assert.ok(await banner.boundingBox(),'Out of moves banner is laid out')
  const shade=page.locator('.shade.finish')
  assert.equal(await shade.count(),1,'Game Over shade exists')
  assert.equal(await shade.getAttribute('data-kind'),'match3')
  assert.equal((await shade.locator('h2').textContent()).trim(),'Game over')
  assert.equal(await shade.locator('.final-grid.m3-final-grid').count(),1)
  assert.equal(await shade.locator('.final-grid.m3-final-grid .m3-mini').count(),64)
  assert.equal(await shade.locator('.stats p').count(),2)
  assert.equal((await shade.locator('.stats p').nth(0).locator('span').textContent()).trim(),'Score')
  assert.match(await shade.locator('.stats p').nth(1).textContent(),/Best/)
  assert.equal((await shade.locator('.stats p').nth(1).locator('b').textContent()).trim(),'30')
  const savedLost=await savedMatch3(page)
  assert.equal(savedLost.phase,'lost')
  assert.equal(savedLost.moves,0)
  assert.equal(savedLost.score,30)
  assert.equal(savedLost.best,30)
  assert.equal(savedLost.newRecord,true)
  assert.equal(savedLost.sound,true)
  assert.equal(await page.evaluate(()=>localStorage.getItem('burst-grid.v1')),burstBefore)

  await page.evaluate(()=>{for(const a of document.querySelector('.shade').getAnimations())a.finish()})
  await page.clock.runFor(3000)
  assert.equal((await shade.locator('.stats p').nth(0).locator('b').textContent()).trim(),'30')
  assert.equal(await shade.locator('.stats .record').count(),1,'New best crown shows')
  assert.match(await shade.locator('.stats .record span').textContent(),/New best!/)
  assert.equal(await shade.locator('.stats .record svg').count(),1)

  const peek=shade.locator('.peek')
  await peek.click()
  assert.equal(await shade.evaluate(el=>el.classList.contains('peeking')),true)
  assert.equal(await peek.getAttribute('aria-pressed'),'true')
  assert.equal((await page.locator('.m3-moves b').textContent()).trim(),'0','Peek shows 0 moves')
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'0')
  assert.equal(await page.locator('.m3-moves.resolving').count(),0)
  await peek.click()
  assert.equal(await shade.evaluate(el=>el.classList.contains('peeking')),false)

  await page.evaluate(()=>{
    for(const name of ['share','canShare']) Object.defineProperty(navigator,name,{value:undefined,configurable:true})
    window.__posterBlobs=[]
    const real=URL.createObjectURL.bind(URL)
    URL.createObjectURL=blob=>{
      window.__posterBlobs.push({type:blob.type,size:blob.size})
      return real(blob)
    }
  })
  await button(page,'Share Score').click()
  const poster=page.locator('dialog.score-poster')
  await poster.waitFor({state:'visible',timeout:15000})
  const blobs=await page.evaluate(()=>window.__posterBlobs)
  assert.equal(blobs.length,1)
  assert.equal(blobs[0].type,'image/png')
  assert.ok(blobs[0].size>1000,'poster blob is a real PNG')
  await poster.getByRole('button',{name:'Close',exact:true}).click()
  await poster.waitFor({state:'detached'})

  await page.reload()
  await skipIntro(page)
  await startMatch3Endless(page,{expectBoard:false})
  const restoredShade=page.locator('.shade.finish')
  await restoredShade.waitFor({state:'visible'})
  assert.equal(await page.locator('.m3-board').isVisible(),false,'covered Game Over pauses and hides .m3 behind the finish screen')
  await page.clock.runFor(3000)
  assert.equal(await page.locator('.well > .no-moves').count(),0,'restored loss has no Out of moves banner')
  assert.equal(await page.locator('.m3-result').count(),0,'restored loss has no level-fail panel')
  assert.equal(await restoredShade.getAttribute('data-kind'),'match3')
  assert.equal(await restoredShade.locator('.final-grid.m3-final-grid .m3-mini').count(),64)
  assert.equal((await restoredShade.locator('.stats p').nth(0).locator('b').textContent()).trim(),'30')
  assert.equal((await restoredShade.locator('.stats p').nth(1).locator('b').textContent()).trim(),'30')
  assert.equal(await restoredShade.locator('.stats .record').count(),1)
  assert.match(await restoredShade.locator('.stats .record span').textContent(),/New best!/)
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'0')
  assert.equal((await page.locator('.m3-moves b').textContent()).trim(),'0')
  assert.equal(await page.evaluate(()=>localStorage.getItem('burst-grid.v1')),burstBefore)

  await restoredShade.getByRole('button',{name:'Home',exact:true}).click()
  await page.clock.runFor(300)
  assert.equal(await page.locator('#app.home').count(),1)
  assert.equal(await page.locator('.launch').getAttribute('data-game'),'match3')
  const fresh=await savedMatch3(page)
  assert.equal(fresh.phase,'playing')
  assert.equal(fresh.moves,20)
  assert.equal(fresh.score,0)
  assert.equal(fresh.best,30)
  assert.equal(fresh.sound,true)
  assert.equal(fresh.newRecord,false)
  assert.equal(fresh.board.length,64)
  assert.equal(await page.evaluate(()=>localStorage.getItem('burst-grid.v1')),burstBefore)
  await button(page,'Endless').click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  assert.equal(await page.locator('.shade').count(),0)
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'20')
  assert.equal((await page.locator('.m3-score-num').textContent()).trim(),'0')
  assert.equal((await page.locator('.m3-best-num').textContent()).trim(),'30')
})

test('Match-3 Endless HUD containment holds across five viewports with large score and +1 prefix',async t=>{
  const seed=endlessSeed({score:12450,best:12450,moves:20})
  const {page}=await open(t,{seed:{'burst-match.v1':seed}})
  await startMatch3Endless(page)
  await page.clock.runFor(300)
  for(const [width,height] of [[390,844],[844,390],[840,920],[768,1024],[1366,768]]){
    const at=width+'x'+height
    await page.setViewportSize({width,height})
    await page.clock.runFor(300)
    const m=await page.evaluate(()=>{
      const rect=selector=>{
        const r=document.querySelector(selector).getBoundingClientRect()
        return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}
      }
      const plus=document.querySelector('#app.game-screen .m3-moves-plus')
      plus.innerHTML='<span class="m3-plus-sign">+</span>1'
      plus.style.opacity='1'
      const selectors=['.m3-hud','.m3-endless-stats','.m3-stat-score','.m3-stat-best','.m3-stat-label','.m3-score-num','.m3-best-num','.m3-divider','.m3-moves','.m3-moves-label','.m3-moves-val','.m3-moves b','.m3-moves-plus']
      const hud=rect('#app.game-screen .m3-hud')
      const boxes=selectors.map(selector=>{
        const el=document.querySelector('#app.game-screen '+selector)
        const r=el.getBoundingClientRect()
        return {selector,box:{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}}
      })
      const clip=selectors.flatMap(selector=>[...document.querySelectorAll('#app.game-screen '+selector)].map(el=>({
        selector,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,text:el.textContent.trim()
      }))).filter(item=>item.scrollWidth>item.clientWidth+1)
      const outside=boxes.filter(item=>{
        const r=item.box
        return r.left<hud.left-1||r.right>hud.right+1||r.top<hud.top-1||r.bottom>hud.bottom+1
      }).map(item=>item.selector)
      const result={
        score:document.querySelector('#app.game-screen .m3-score-num').textContent.trim(),
        best:document.querySelector('#app.game-screen .m3-best-num').textContent.trim(),
        moves:document.querySelector('#app.game-screen .m3-moves b').textContent.trim(),
        divider:rect('#app.game-screen .m3-divider'),
        plus:rect('#app.game-screen .m3-moves-plus'),
        clip,outside,
        plusFont:parseFloat(getComputedStyle(plus).fontSize),
        bFont:parseFloat(getComputedStyle(document.querySelector('#app.game-screen .m3-moves b')).fontSize),
        bHeight:rect('#app.game-screen .m3-moves b').height
      }
      plus.innerHTML=''
      plus.style.opacity=''
      return result
    })
    assert.equal(m.score,'12,450',at+' score')
    assert.equal(m.best,'12,450',at+' best')
    assert.equal(m.moves,'20',at+' moves')
    assert.deepEqual(m.outside,[],at+' HUD elements outside .m3-hud')
    assert.deepEqual(m.clip,[],at+' clipped HUD text')
    assert.ok(m.plus.left>=m.divider.right,at+' +1 prefix left '+m.plus.left+' stays right of divider '+m.divider.right)
    assert.ok(m.plusFont<m.bFont,at+' prefix font '+m.plusFont+' smaller than digits '+m.bFont)
    assert.ok(m.plus.height<m.bHeight,at+' prefix height '+m.plus.height+' smaller than digits '+m.bHeight)
  }
})

test('Match-3 module files and Burst Match Home assets are served and precached',async t=>{
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block'})
  for(const [file,type] of [
    ['src/match3/match3.css','text/css'],
    ['src/match3/levels.js','text/javascript'],
    ['art/burst-match.webp','image/webp'],
    ['art/burst-match-top.webp','image/webp'],
    ['art/poster-match3.webp','image/webp']
  ]){
    const res=await page.request.get(url+file)
    assert.equal(res.status(),200,file)
    assert.ok((res.headers()['content-type']??'').startsWith(type),file+' content-type '+res.headers()['content-type'])
  }
  const sw=await (await page.request.get(url+'sw.js')).text()
  for(const entry of ["'src/match3/match3.css'","'match3/index'","'match3/engine'","'match3/view'","'match3/audio'","'match3/levels'","'art/burst-match.webp'","'art/burst-match-top.webp'","'art/poster-match3.webp'"]) assert.ok(sw.includes(entry),entry)
})

async function openMatch3LevelsMap(page){
  if(await page.locator('.launch').getAttribute('data-game')!=='match3'){
    await button(page,'Switch to Burst Match').click()
    await page.clock.runFor(300)
  }
  await button(page,'Levels').click()
  await page.clock.runFor(300)
  await page.locator('#app.map').waitFor({state:'visible'})
}

function findNonGoldMove(board){
  for(let from=0;from<64;from++){
    const r=Math.floor(from/8),c=from%8
    for(let c2=0;c2<8;c2++){
      if(c2===c) continue
      const to=r*8+c2
      const moved=shift(board,from,to)
      const groups=moved?findGroups(moved):[]
      if(groups.length>0 && groups.every(g=>g.family!==4)) return [from,to]
    }
    for(let r2=0;r2<8;r2++){
      if(r2===r) continue
      const to=r2*8+c
      const moved=shift(board,from,to)
      const groups=moved?findGroups(moved):[]
      if(groups.length>0 && groups.every(g=>g.family!==4)) return [from,to]
    }
  }
  return null
}

test('Match-3 Campaign mid-level Resume persists active board and keeps 4 storage keys isolated',async t=>{
  const {page}=await open(t)
  const keysBefore=await page.evaluate(()=>[
    localStorage.getItem('burst-grid.v1'),
    localStorage.getItem('burst-grid.levels.v1'),
    localStorage.getItem('burst-match.v1'),
    localStorage.getItem('burst-match.levels.v1')
  ])
  assert.deepEqual(keysBefore,[null,null,null,null],'startup writes no saves')

  await openMatch3LevelsMap(page)
  await button(page,'Level 1').click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  await page.clock.runFor(1200)

  const board=await page.locator('.m3-token').evaluateAll(els=>els.map(el=>({
    cell:Number(el.dataset.cell),family:Number(el.dataset.family),tier:Number(el.dataset.tier)
  })).sort((a,b)=>a.cell-b.cell))
  const move=findNonGoldMove(board)
  assert.ok(move,'found a deterministic non-gold valid move on Level 1')

  await installCyclicRandom(page)
  await dragCells(page,move[0],move[1])
  await page.clock.runFor(3500)
  await restoreRealRandom(page)

  const saved=await savedMatch3Levels(page)
  assert.ok(saved && saved.active,'burst-match.levels.v1 saved active run')
  assert.equal(saved.active.levelId,1)
  assert.ok(saved.active.score>0,'active score > 0')
  assert.equal(saved.active.moves,19,'active moves === 19')
  const otherKeys=await page.evaluate(()=>[
    localStorage.getItem('burst-grid.v1'),
    localStorage.getItem('burst-grid.levels.v1'),
    localStorage.getItem('burst-match.v1')
  ])
  assert.deepEqual(otherKeys,[null,null,null],'other 3 storage keys stay untouched')

  await button(page,'Home').click()
  await page.clock.runFor(300)
  await button(page,'Levels').click()
  await page.clock.runFor(300)
  assert.ok(await button(page,'Resume').isVisible(),'Resume button shown on Match-3 map')

  await page.reload()
  await skipIntro(page)
  await openMatch3LevelsMap(page)
  await button(page,'Resume').click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'19','resumed moves === 19')
  assert.equal((await page.locator('.m3-score').innerText()).trim(),saved.active.score+' / 600','resumed score matches')
  const restored=await page.locator('.m3-token').evaluateAll(els=>els.map(el=>({
    cell:Number(el.dataset.cell),family:Number(el.dataset.family),tier:Number(el.dataset.tier)
  })).sort((a,b)=>a.cell-b.cell))
  assert.equal(restored.length,64)
  saved.active.board.forEach((cell,i)=>{
    assert.equal(restored[i].family,cell.family,'restored family '+i)
    assert.equal(restored[i].tier,cell.tier,'restored tier '+i)
  })
})

test('Match-3 Campaign Win unlocks next level, Next opens Level 2, and map shows checkmark',async t=>{
  const seed=levelCampaignSeed({
    active:levelActiveSeed(1,600,[22,22,22,22,12],{score:580,moves:5})
  })
  const {page}=await open(t,{seed:{'burst-match.levels.v1':seed}})
  await openMatch3LevelsMap(page)
  await button(page,'Resume').click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  await page.clock.runFor(1200)

  await installCyclicRandom(page)
  await dragCells(page,29,26)
  await page.clock.runFor(4500)
  await restoreRealRandom(page)

  const panel=page.locator('.m3-result')
  await panel.waitFor({state:'visible'})
  assert.equal((await panel.locator('h2').textContent()).trim(),'LEVEL PASSED!')
  assert.equal(await panel.getByRole('button',{name:'Next',exact:true}).isEnabled(),true,'Next is enabled')
  assert.ok(await panel.getByRole('button',{name:'Replay',exact:true}).isVisible(),'Replay visible')
  assert.ok(await panel.getByRole('button',{name:'Map',exact:true}).isVisible(),'Map visible')
  assert.ok(await panel.getByRole('button',{name:'Home',exact:true}).isVisible(),'Home visible')

  const saved=await savedMatch3Levels(page)
  assert.equal(saved.passed[0],true,'passed[0] === true')
  assert.equal(saved.active,null,'active === null after win')

  await panel.getByRole('button',{name:'Next',exact:true}).click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  assert.equal((await page.locator('.m3-top strong.level-title').innerText()).trim(),'LEVEL 2')
  assert.equal((await page.locator('.m3-score').innerText()).trim(),'0 / 950')
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'20')

  await button(page,'Home').click()
  await page.clock.runFor(300)
  await button(page,'Levels').click()
  await page.clock.runFor(300)
  assert.equal(await page.locator('[data-m3-stage="1"] svg').count(),1,'Level 1 shows checkmark svg')
  assert.equal(await button(page,'Level 2').isEnabled(),true,'Level 2 is unlocked')
})

test('Match-3 Campaign failed replay never revokes a pass and Map returns to 50-island map',async t=>{
  const passed=Array(50).fill(false)
  passed[0]=true
  const seed=levelCampaignSeed({
    passed,
    active:levelActiveSeed(1,600,[22,22,22,22,12],{score:0,moves:1})
  })
  const {page}=await open(t,{seed:{'burst-match.levels.v1':seed}})
  await openMatch3LevelsMap(page)
  await button(page,'Resume').click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  await page.clock.runFor(1200)

  await installCyclicRandom(page)
  await dragCells(page,29,26)
  await page.clock.runFor(5500)
  await restoreRealRandom(page)

  const panel=page.locator('.m3-result')
  await panel.waitFor({state:'visible'})
  assert.equal((await panel.locator('h2').textContent()).trim(),'LEVEL FAILED')
  assert.ok(await panel.getByRole('button',{name:'Retry',exact:true}).isVisible(),'Retry visible')
  assert.ok(await panel.getByRole('button',{name:'Map',exact:true}).isVisible(),'Map visible')
  assert.ok(await panel.getByRole('button',{name:'Home',exact:true}).isVisible(),'Home visible')

  const saved=await savedMatch3Levels(page)
  assert.equal(saved.passed[0],true,'passed[0] remains true after failed replay')
  assert.equal(saved.active,null,'active === null after loss')

  await panel.getByRole('button',{name:'Map',exact:true}).click()
  await page.clock.runFor(300)
  assert.equal(await page.locator('#app.map').count(),1,'Map returns to map screen')
  assert.equal(await page.locator('[data-m3-stage]').count(),50,'Map shows 50 Burst Match islands')
})

test('Match-3 Campaign Level 50 Finale shows CAMPAIGN COMPLETE! with no Next button',async t=>{
  const passed=Array.from({length:50},(_,i)=>i<49)
  const seed=levelCampaignSeed({
    passed,
    active:levelActiveSeed(50,2780,[22.5,22.5,22.5,22.5,10],{score:2760,moves:5})
  })
  const {page}=await open(t,{seed:{'burst-match.levels.v1':seed}})
  await openMatch3LevelsMap(page)
  await button(page,'Resume').click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  await page.clock.runFor(1200)

  await installCyclicRandom(page)
  await dragCells(page,29,26)
  await page.clock.runFor(4500)
  await restoreRealRandom(page)

  const panel=page.locator('.m3-result')
  await panel.waitFor({state:'visible'})
  assert.equal((await panel.locator('h2').textContent()).trim(),'CAMPAIGN COMPLETE!')
  assert.equal(await panel.locator('[data-m3="next"]').count(),0,'no Next button on finale')
  assert.ok(await panel.getByRole('button',{name:'Replay',exact:true}).isVisible(),'Replay visible')
  assert.ok(await panel.getByRole('button',{name:'Map',exact:true}).isVisible(),'Map visible')
  assert.ok(await panel.getByRole('button',{name:'Home',exact:true}).isVisible(),'Home visible')

  const saved=await savedMatch3Levels(page)
  assert.equal(saved.passed[49],true,'passed[49] === true')
  assert.equal(saved.active,null,'active === null after finale win')
})
