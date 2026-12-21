import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {browserTest,skipIntro} from '../fixtures.js'

const button=(page,name)=>page.getByRole('button',{name,exact:true})
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('burst-grid.v1')))
const score='.stats p:first-child b'
const crown='.stats p:first-child svg'

async function launch(t,mode='Endless',over=true,deviceMemory=8){
  const {page,url}=await browserTest(t,{serviceWorkers:'block',viewport:{width:1280,height:900}})
  page.setDefaultTimeout(3000)
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  await page.addInitScript(({over,deviceMemory})=>{
    Object.defineProperty(navigator,'hardwareConcurrency',{value:8})
    Object.defineProperty(navigator,'deviceMemory',{value:deviceMemory})
    const board=Array.from({length:64},(_,i)=>(i+Math.floor(i/8))%2)
    const tray=[over?null:{shape:'dot',color:2},{shape:'box',color:1},null]
    if(!localStorage.getItem('burst-grid.v1')) localStorage.setItem('burst-grid.v1',JSON.stringify({
      version:1,board,tray,score:1299,best:over?2345:1299,streak:0,sound:true,over
    }))
    window.shares=0
    Object.defineProperty(navigator,'canShare',{value:()=>true})
    Object.defineProperty(navigator,'share',{value:async()=>window.shares++})
  },{over,deviceMemory})
  await page.goto(url)
  await skipIntro(page)
  await button(page,mode).click()
  return page
}

test('map opens without the two mode tabs',async t=>{
  const page=await launch(t,'Levels')
  assert.ok(await button(page,'Level 1').isVisible())
  for(const name of ['Endless','Levels']) assert.equal(await button(page,name).count(),0)
})

test('mouse flick continues scrolling after release and settles',async t=>{
  const page=await launch(t,'Levels')
  const map=page.locator('.islands')
  const top=()=>map.evaluate(e=>e.scrollTop)
  const before=await top()
  const {x,y}=await map.boundingBox()
  await page.mouse.move(x+16,y+70)
  await page.mouse.down()
  for(let i=1;i<=6;i++){
    await page.clock.runFor(16)
    await page.mouse.move(x+16,y+70+18*i)
  }
  await page.mouse.up()
  const released=await top()
  assert.ok(released<before-70)
  await page.clock.runFor(120)
  assert.ok(await top()<released-5,'momentum should continue toward later levels')
  await page.clock.runFor(3000)
  const settled=await top()
  await page.clock.runFor(300)
  assert.equal(await top(),settled)
  assert.equal(await page.locator('#board').count(),0)
})

test('desktop downloads a real PNG in one click even with Web Share available',async t=>{
  const page=await launch(t)
  assert.ok(await button(page,'Share Score').isVisible())
  assert.equal(await button(page,'Share high score').count(),0)
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:15000}),button(page,'Share Score').click()])
  assert.match(download.suggestedFilename(),/\.png$/i)
  const file=await readFile(await download.path())
  assert.deepEqual([...file.subarray(0,8)],[137,80,78,71,13,10,26,10])
  assert.equal(await page.evaluate(()=>window.shares),0)
  assert.ok(await page.getByRole('dialog').isVisible())
})

test('Home dismisses a restored loss and the next Endless run starts fresh with best retained',async t=>{
  const page=await launch(t)
  assert.ok(await page.getByRole('dialog').isVisible())
  assert.equal(await page.locator(crown).count(),0)
  const previous=await saved(page)
  await button(page.getByRole('dialog'),'Home').click()
  await button(page,'Endless').click()
  assert.equal(await page.getByRole('dialog').count(),0)
  assert.equal(await page.locator('#score').textContent(),'0')
  const fresh=await saved(page)
  assert.equal(fresh.best,previous.best)
  assert.equal(fresh.over,false)
  assert.equal(fresh.score,0)
  assert.ok(fresh.board.every(v=>v===0) && fresh.tray.every(Boolean))
})

test('record loss counts from zero, lands on final score with a scale impact and shows a crown',async t=>{
  const page=await launch(t,'Endless',false)
  await page.locator('[data-slot="0"]').hover()
  await page.mouse.down()
  const b=await page.locator('#board').boundingBox()
  await page.mouse.move(b.x+b.width/16,b.y+b.height/16,{steps:4})
  await page.mouse.up()
  // AC32: the dot blocks the board, so the run ends without another drag.
  const run=await saved(page)
  assert.ok(run.over && run.score===run.best && run.score>1299)
  assert.equal(await page.locator(score).textContent(),'0')
  await page.evaluate(({selector,total})=>{
    const el=document.querySelector(selector)
    window.values=[]
    window.impact=false
    function sample(){
      const value=Number(el.textContent.replaceAll(',',''))
      values.push(value)
      const animations=[...el.getAnimations(),...el.parentElement.getAnimations()]
      if(value===total && animations.some(a=>a.effect.getKeyframes().some(k=>k.scale||k.transform?.includes('scale')))) window.impact=true
      requestAnimationFrame(sample)
    }
    sample()
    for(const a of document.querySelector('.shade').getAnimations()) a.finish()
  },{selector:score,total:run.score})
  await page.clock.runFor(4000)
  const {values,impact}=await page.evaluate(()=>({values,impact}))
  assert.ok(values.some(v=>v>0 && v<run.score))
  assert.equal(values.at(-1),run.score)
  assert.ok(impact,'final score should visibly slam into place')
  assert.ok(await page.locator(crown).isVisible())
})

test('Endless record plays finite entrance passes and settles after pagehide and pageshow',async t=>{
  const page=await launch(t,'Endless',false)
  await page.locator('[data-slot="0"]').hover()
  await page.mouse.down()
  const b=await page.locator('#board').boundingBox()
  await page.mouse.move(b.x+b.width/16,b.y+b.height/16,{steps:4})
  await page.mouse.up()
  // AC32: the dot blocks the board, so the run ends without another drag.
  const run=await saved(page)
  assert.ok(run.over && run.score===run.best)
  // Finish the out-of-moves hold reveal so celebrate() starts its entrance.
  await page.evaluate(()=>{for(const a of document.querySelector('.shade').getAnimations()) a.finish()})
  await page.clock.runFor(50)
  const expected=['prize-rays','prize-burst','trophy-lift','trophy-shine','final-polish']
  const entrance=await page.evaluate(()=>document.querySelector('.finish')
    .getAnimations({subtree:true})
    .map(a=>({name:a.animationName,iterations:a.effect.getTiming().iterations,playState:a.playState})))
  for(const name of expected){
    const pass=entrance.find(a=>a.name===name)
    assert.ok(pass,`${name} missing from ${entrance.map(a=>a.name)}`)
    assert.equal(pass.iterations,1,`${name} must run once`)
    assert.equal(pass.playState,'running',`${name} should start automatically`)
  }
  assert.ok(entrance.every(a=>a.iterations!==Infinity),'results entrance must not loop')
  // Finish the finite entrance passes; no animation inside results may loop.
  await page.evaluate(()=>{
    for(const a of document.querySelector('.finish').getAnimations({subtree:true})) a.finish()
  })
  await page.clock.runFor(4000)
  const motion=()=>page.evaluate(()=>{
    const animations=document.querySelector('.finish').getAnimations({subtree:true})
    const infinite=animations.filter(a=>a.effect.getTiming().iterations===Infinity)
    return {
      infinite:infinite.map(a=>a.animationName),
      runningInfinite:infinite.filter(a=>a.playState==='running').map(a=>a.animationName),
      running:animations.filter(a=>a.playState==='running').map(a=>a.animationName)
    }
  })
  async function check(stage){
    assert.equal(Number((await page.locator(score).textContent()).replaceAll(',','')),run.score,stage)
    assert.equal(await page.locator(crown).count(),1,stage)
    const {infinite,runningInfinite}=await motion()
    assert.deepEqual(infinite,[],`${stage}: looping animations should stay absent`)
    assert.deepEqual(runningInfinite,[],`${stage}: no infinite animation should be running`)
  }
  await check('before hide')
  assert.equal(await page.locator('.play').evaluate(e=>getComputedStyle(e).display),'none')
  assert.equal(await page.evaluate(()=>document.querySelector('.play').getAnimations({subtree:true}).filter(a=>a.playState==='running' && a.effect.getTiming().iterations===Infinity).length),0)
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  assert.equal(await page.locator('.finish .coin').count(),0)
  await check('after pagehide')
  assert.deepEqual((await motion()).running,[],'settled results should rest completely')
  assert.deepEqual(await page.locator('.finish h2').evaluate(el=>[
    getComputedStyle(el).animationName,getComputedStyle(el,'::after').animationName
  ]),['none','none'],'settled trophy and shine must rest')
  const glints=await page.locator('.final-grid .gem:not(.c0)').evaluateAll(gems=>gems.map(el=>{
    const style=getComputedStyle(el,'::after')
    return {animation:style.animationName,opacity:style.opacity}
  }))
  assert.ok(glints.length>0,'results grid should contain occupied gems')
  assert.ok(glints.every(glint=>glint.animation==='none'),'settled tile glints must rest')
  assert.ok(glints.every(glint=>glint.opacity==='0'),'settled tile glints must not leave a visible stripe')
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
  await page.clock.runFor(50)
  await check('after pageshow')
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')))
  await check('after resize')
})
test('restart dialog pauses the current orbit and Cancel resumes the same pass',async t=>{
  const page=await launch(t,'Endless',false)
  const orbit=await page.locator('.well').evaluateHandle(el=>el.getAnimations({subtree:true}).find(a=>a.animationName==='orbit'))
  const state=()=>page.evaluate(a=>[a.playState,a.effect.getTiming().iterations],orbit)
  assert.deepEqual(await state(),['running',1])
  await button(page,'Restart').click()
  assert.ok(await page.getByRole('dialog').isVisible())
  assert.deepEqual(await state(),['paused',1])
  await button(page.getByRole('dialog'),'Cancel').click()
  assert.deepEqual(await state(),['running',1])
})

test('weak-device Game Over shows the final record immediately with no particles',async t=>{
  const page=await launch(t,'Endless',false,2)
  await page.locator('[data-slot="0"]').hover()
  await page.mouse.down()
  const b=await page.locator('#board').boundingBox()
  await page.mouse.move(b.x+b.width/16,b.y+b.height/16,{steps:4})
  await page.mouse.up()
  const run=await saved(page)
  assert.ok(run.over && run.score===run.best)
  const finish=page.locator('.finish.still')
  await finish.evaluate(async el=>{
    const reveal=el.getAnimations()[0]
    reveal.finish()
    await reveal.finished
  })
  assert.equal(Number((await page.locator(score).textContent()).replaceAll(',','')),run.score)
  assert.ok(await page.locator(crown).isVisible())
  assert.equal(await page.locator('.coin').count(),0)
  assert.deepEqual(await finish.evaluate(el=>{
    const dialog=el.querySelector('[role=dialog]')
    return [el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length,
      getComputedStyle(dialog,'::before').content,getComputedStyle(dialog,'::after').content]
  }),[0,'none','none'])
})
