import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'

const button=(page,name)=>page.getByRole('button',{name,exact:true})
const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height

async function open(t){
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block'})
  page.setDefaultTimeout(2500)
  await page.clock.install({time:new Date('2025-01-01T12:00Z')})
  await page.goto(url)
  await skipIntro(page)
  return {page,url}
}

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

test('AC41 Burst Match Levels opens 5-island map, Level 1 launches with BURST MATCH banner, Endless shows Coming soon, saves untouched',async t=>{
  const {page}=await open(t)
  const before=await page.evaluate(()=>[localStorage.getItem('burst-grid.v1'),localStorage.getItem('burst-grid.levels.v1')])
  await button(page,'Switch to Burst Match').click()
  await page.clock.runFor(300)

  await button(page,'Endless').click()
  await page.clock.runFor(100)
  assert.equal(await page.locator('#app.home').count(),1,'Endless stays on Home from Burst Match')
  const pill=page.locator('.soon-pill')
  assert.ok(await pill.isVisible(),'Coming soon pill is visible')
  assert.equal((await pill.innerText()).trim(),'Coming soon')
  await page.clock.runFor(2200)
  assert.equal(await pill.isVisible(),false,'Coming soon pill hides again')

  await button(page,'Levels').click()
  await page.clock.runFor(300)
  assert.equal(await page.locator('#app.map').count(),1,'Burst Match Levels opens the map')
  assert.equal((await page.locator('h1 span').innerText()).trim(),'Burst Match')
  assert.equal(await page.locator('.island').count(),5,'map shows five islands')
  assert.equal(await button(page,'Level 1').isEnabled(),true,'Level 1 is enabled')
  for(const n of [2,3,4,5]){
    assert.equal(await button(page,'Level '+n).isDisabled(),true,'Level '+n+' is disabled')
  }

  await button(page,'Level 1').click()
  await page.locator('.m3-board').waitFor({state:'visible'})
  const title=page.locator('.m3-top strong.level-title')
  assert.equal(await title.innerText(),'LEVEL 1')
  assert.ok(await title.isVisible())
  assert.equal(overlap(await title.boundingBox(),await page.locator('.m3-tools').boundingBox()),false,'level title clears tools')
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

test('M3-13 1-move emphasis, safe reset, and Resolving… label size hold inside the unified shell',async t=>{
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
  await page.locator('.m3-moves').evaluate(e=>{e.classList.remove('safe');e.setAttribute('data-left','0');e.classList.add('resolving');e.querySelector('b').textContent='Resolving\u2026'})
  const label=await size('.m3-moves-label')
  assert.ok(Math.abs(await size('.m3-moves b')-label)<=.5,'Resolving matches label size')
  const r=await page.evaluate(()=>({b:document.querySelector('.m3-moves b').getBoundingClientRect().right,h:document.querySelector('.m3-moves').getBoundingClientRect().right}))
  assert.ok(r.b<=r.h+1,'Resolving is not clipped')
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

test('Match-3 module files and Burst Match Home assets are served and precached',async t=>{
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block'})
  for(const [file,type] of [
    ['src/match3/match3.css','text/css'],
    ['src/match3/levels.js','text/javascript'],
    ['art/burst-match.webp','image/webp'],
    ['art/burst-match-top.webp','image/webp']
  ]){
    const res=await page.request.get(url+file)
    assert.equal(res.status(),200,file)
    assert.ok((res.headers()['content-type']??'').startsWith(type),file+' content-type '+res.headers()['content-type'])
  }
  const sw=await (await page.request.get(url+'sw.js')).text()
  for(const entry of ["'src/match3/match3.css'","'match3/index'","'match3/engine'","'match3/view'","'match3/audio'","'match3/levels'","'art/burst-match.webp'","'art/burst-match-top.webp'"]) assert.ok(sw.includes(entry),entry)
})
