import test from 'node:test'
import assert from 'node:assert/strict'
import {LEVELS} from '../src/levels.js'
import {browserTest,skipIntro} from '../fixtures.js'

const button=(page,name)=>page.getByRole('button',{name,exact:true})
const hintKey='burst-grid.drag-hint.v1'
const stored=page=>page.evaluate(key=>localStorage.getItem(key),hintKey)

async function launch(t,{options={},strong=true,init=null,arg=null}={}){
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block',freshHints:true,...options})
  page.setDefaultTimeout(3000)
  if(strong) await page.addInitScript(()=>{
    for(const key of ['hardwareConcurrency','deviceMemory'])Object.defineProperty(navigator,key,{value:8})
  })
  if(init) await page.addInitScript(init,arg)
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  return {page,url}
}

async function freshEndless(t,opts={}){
  const {page,url}=await launch(t,opts)
  await page.goto(url)
  await skipIntro(page)
  await button(page,'Endless').click()
  return {page,url}
}

async function drag(page,slot,row,col){
  const box=await page.locator('[data-slot="'+slot+'"]').boundingBox()
  const board=await page.locator('#board').boundingBox()
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(board.x+(col+.5)*board.width/8,board.y+(row+.5)*board.height/8,{steps:4})
  await page.mouse.up()
}

const hintInfo=page=>page.locator('.drag-hint').evaluate(el=>({
  text:el.textContent,
  aria:el.getAttribute('aria-hidden'),
  pointer:getComputedStyle(el).pointerEvents,
  start:el.querySelectorAll('.drag-hint-start').length,
  targets:el.querySelectorAll('.drag-hint-target').length,
  path:el.querySelectorAll('.drag-hint-path').length,
  ghost:el.querySelectorAll('.drag-hint-ghost').length,
  finger:el.querySelectorAll('.drag-hint-finger').length,
  staticMode:el.classList.contains('static')
}))

const runningAnimations=page=>page.locator('.drag-hint').evaluate(el=>
  [el,...el.querySelectorAll('*')].reduce((count,node)=>count+node.getAnimations().length,0))

const press=page=>page.locator('#app').evaluate(el=>
  el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,isPrimary:true,button:0,pointerId:1,pointerType:'mouse'})))

test('fresh Endless shows the animated first-move hint once, then retires it on the first placement',async t=>{
  const {page,url}=await freshEndless(t)
  await page.clock.runFor(4000)
  assert.equal(await page.locator('.drag-hint').count(),0)
  await page.clock.runFor(1300)
  assert.equal(await page.locator('.drag-hint').count(),1)
  const info=await hintInfo(page)
  assert.deepEqual({...info,targets:info.targets>0},{
    text:'',aria:'true',pointer:'none',start:1,targets:true,path:1,ghost:1,finger:1,staticMode:false
  })
  assert.equal(await stored(page),'1')
  await press(page)
  assert.equal(await page.locator('.drag-hint').count(),0)
  await drag(page,0,3,3)
  const score=await page.evaluate(()=>JSON.parse(localStorage.getItem('burst-grid.v1')).score)
  assert.ok(score>0,'placement must commit')
  assert.equal(await stored(page),'done')
  await page.goto(url)
  await skipIntro(page)
  await button(page,'Endless').click()
  await page.clock.runFor(10000)
  assert.equal(await page.locator('.drag-hint').count(),0)
})

test('a fast first move never sees the hint and retires it for Endless and Levels',async t=>{
  const {page}=await freshEndless(t)
  await page.clock.runFor(1300)
  assert.equal(await page.locator('.drag-hint').count(),0)
  await drag(page,0,3,3)
  assert.equal(await page.locator('.drag-hint').count(),0)
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('burst-grid.v1')).score)>0)
  assert.equal(await stored(page),'done')
  await button(page,'Home').click()
  await button(page,'Levels').click()
  await button(page,'Play Level 1').click()
  await page.clock.runFor(10000)
  assert.equal(await page.locator('.drag-hint').count(),0)
  assert.equal(await stored(page),'done')
})

test('returning players skip the hint for saved best, passed levels or an already opened Endless',async t=>{
  {
    const state={version:1,board:Array(64).fill(0),tray:[1,2,3].map(color=>({shape:'dot',color})),
      score:0,best:50,streak:0,over:false,sound:true}
    const {page,url}=await launch(t,{
      init:data=>localStorage.setItem('burst-grid.v1',JSON.stringify(data)),arg:state
    })
    await page.goto(url)
    await skipIntro(page)
    await button(page,'Endless').click()
    await page.clock.runFor(10000)
    assert.equal(await page.locator('.drag-hint').count(),0)
    assert.equal(await stored(page),'done')
  }
  {
    const passed=Array(LEVELS.length).fill(false)
    passed[0]=true
    const levels={version:1,passed,active:null}
    const {page,url}=await launch(t,{
      init:data=>localStorage.setItem('burst-grid.levels.v1',JSON.stringify(data)),arg:levels
    })
    await page.goto(url)
    await skipIntro(page)
    await button(page,'Endless').click()
    await page.clock.runFor(10000)
    assert.equal(await page.locator('.drag-hint').count(),0)
    assert.equal(await stored(page),'done')
  }
  {
    const {page,url}=await launch(t,{
      init:()=>localStorage.setItem('burst-grid.endless-opened.v1','yes')
    })
    await page.goto(url)
    await skipIntro(page)
    await button(page,'Levels').click()
    await button(page,'Play Level 1').click()
    await page.clock.runFor(10000)
    assert.equal(await page.locator('.drag-hint').count(),0)
    assert.equal(await stored(page),'done')
  }
})

test('an ignored hint is shown at most twice and auto-cleans without a move',async t=>{
  const {page,url}=await freshEndless(t)
  await page.clock.runFor(5300)
  assert.equal(await page.locator('.drag-hint').count(),1)
  assert.equal(await stored(page),'1')
  await page.clock.runFor(1900)
  assert.equal(await page.locator('.drag-hint').count(),0)
  await page.goto(url)
  await skipIntro(page)
  await button(page,'Endless').click()
  await page.clock.runFor(4200)
  assert.equal(await page.locator('.drag-hint').count(),1)
  assert.equal(await stored(page),'done')
  await page.goto(url)
  await skipIntro(page)
  await button(page,'Endless').click()
  await page.clock.runFor(10000)
  assert.equal(await page.locator('.drag-hint').count(),0)
  assert.equal(await stored(page),'done')
})

test('reduced motion shows a static non-animated hint dismissed by any pointer press',async t=>{
  const {page,url}=await freshEndless(t,{options:{reducedMotion:'reduce'}})
  await page.clock.runFor(4200)
  assert.equal(await page.locator('.drag-hint.static').count(),1)
  const info=await hintInfo(page)
  assert.equal(info.text,'')
  assert.equal(info.start,1)
  assert.ok(info.targets>0)
  assert.equal(info.path,0)
  assert.equal(info.ghost,0)
  assert.equal(info.finger,0)
  assert.equal(await runningAnimations(page),0)
  await press(page)
  assert.equal(await page.locator('.drag-hint').count(),0)
})

test('weak devices show the static hint with no running animations',async t=>{
  const {page,url}=await launch(t,{strong:false,init:()=>{
    Object.defineProperty(navigator,'deviceMemory',{value:2})
    Object.defineProperty(navigator,'hardwareConcurrency',{value:8})
  }})
  await page.goto(url)
  await skipIntro(page)
  await button(page,'Endless').click()
  await page.clock.runFor(5300)
  assert.equal(await page.locator('.drag-hint.static').count(),1)
  const info=await hintInfo(page)
  assert.equal(info.text,'')
  assert.equal(info.start,1)
  assert.equal(info.ghost,0)
  assert.equal(info.finger,0)
  assert.equal(await runningAnimations(page),0)
})

test('Home to Match-3 persists the one-time gesture demo, cancels on Restart modal and stops after two sessions',async t=>{
  const {page,url}=await launch(t)
  const m3Stored=()=>page.evaluate(()=>localStorage.getItem('burst-grid.m3-hint.v1'))
  await page.goto(url)
  await skipIntro(page)
  await button(page,'Switch to Burst Match').click()
  await button(page,'Levels').click()
  await button(page,'Level 1').click()
  await page.clock.runFor(4000)
  assert.equal(await page.locator('.m3-hint').count(),0)
  await page.clock.runFor(1400)
  assert.equal(await page.locator('.m3-hint').count(),1)
  assert.equal(await page.locator('.m3-token').count(),64)
  assert.equal(await m3Stored(),'1')
  await button(page,'Restart').click()
  assert.equal(await page.locator('.shade').count(),1)
  assert.equal(await page.locator('.m3-hint').count(),0)
  await page.goto(url)
  await skipIntro(page)
  await button(page,'Switch to Burst Match').click()
  await button(page,'Levels').click()
  await button(page,'Level 1').click()
  await page.clock.runFor(5400)
  assert.equal(await page.locator('.m3-hint').count(),1)
  assert.equal(await m3Stored(),'done')
  await page.goto(url)
  await skipIntro(page)
  await button(page,'Switch to Burst Match').click()
  await button(page,'Levels').click()
  await button(page,'Level 1').click()
  await page.clock.runFor(10000)
  assert.equal(await page.locator('.m3-hint').count(),0)
  assert.equal(await m3Stored(),'done')
})
