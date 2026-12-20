import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'
import {fresh,place} from '../src/engine.js'
import {LEVELS} from '../src/levels.js'
import {SHAPES} from '../src/catalog.js'
import {solution} from './solutions.js'

const endless='burst-grid.v1',levels='burst-grid.levels.v1'
const checker=()=>Array.from({length:64},(_,i)=>(i+(i>>3))%2)
const click=(page,name)=>page.getByRole('button',{name,exact:true}).click()

function blockedEndless(){
  const base=fresh(()=>0)
  return {
    ...base,
    board:checker(),
    tray:[{shape:'dot',color:1},null,null],
    score:0,best:0
  }
}
async function open(t,key,state,options={}){
  const fixture=await browserTest(t,{
    serviceWorkers:'block',viewport:{width:390,height:844},...options
  })
  const {page,url}=fixture
  page.setDefaultTimeout(3000)
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.addInitScript(({key,state})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state))
    document.addEventListener('gotpointercapture',e=>{window.capture={target:e.target,id:e.pointerId}},true)
  },{key,state})
  await page.goto(url)
  await skipIntro(page)
  return {page,url}
}
async function dragCell(page,slot,row,col){
  const slotBox=await page.locator('[data-slot="'+slot+'"]').boundingBox()
  await page.mouse.move(slotBox.x+slotBox.width/2,slotBox.y+slotBox.height/2)
  await page.mouse.down()
  assert.ok(await page.locator('.ghost').isVisible())
  const board=await page.locator('#board').boundingBox()
  await page.mouse.move(board.x+board.width*(col+.5)/8,board.y+board.height*(row+.5)/8,{steps:4})
  await page.mouse.up()
}
async function drag(page,slot,x,y,reason){
  await page.locator('[data-slot="'+slot+'"]').hover()
  await page.mouse.down()
  assert.ok(await page.locator('.ghost').isVisible())
  const board=await page.locator('#board').boundingBox()
  await page.mouse.move(board.x+board.width*x/8,board.y+board.height*y/8,{steps:4})
  if(reason)await page.evaluate(type=>{
    const {target,id}=window.capture
    if(type==='lostpointercapture')target.releasePointerCapture(id)
    else target.dispatchEvent(new PointerEvent(type,{pointerId:id,bubbles:true,isPrimary:true,pointerType:'mouse'}))
  },reason)
  await page.mouse.up()
}
async function placeMove(page,id,moves,index){
  const [slot,row,col]=moves[index]
  const level=LEVELS[id-1]
  const shape=SHAPES[level.trays[Math.floor(index/3)%level.trays.length][slot].shape]
  const w=Math.max(...shape.map(p=>p[1]))+1, h=Math.max(...shape.map(p=>p[0]))+1
  const box=await page.locator('[data-slot="'+slot+'"]').boundingBox()
  const board=await page.locator('#board').boundingBox()
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(board.x+(col+w/2)*board.width/8,board.y+(row+h/2)*board.height/8,{steps:4})
  await page.mouse.up()
}

test('AC32 Peek toggles a blocked Endless result to show the final board and tray',async t=>{
  const {page}=await open(t,endless,blockedEndless())
  await click(page,'Endless')
  await dragCell(page,0,0,0)
  await page.clock.runFor(2500+1100+115+200)
  // Web Animations follow the real timeline, not page.clock.
  await page.evaluate(()=>{for(const a of document.querySelector('.shade').getAnimations())a.finish()})
  const peek=page.getByRole('button',{name:'Peek at board',exact:true})
  assert.ok(await peek.isVisible(),'Peek at board must be visible on Game over')
  assert.equal(await peek.getAttribute('aria-pressed'),'false')
  await peek.click()
  assert.ok(await page.locator('.shade').evaluate(el=>el.classList.contains('peeking')))
  assert.equal(await peek.getAttribute('aria-pressed'),'true')
  assert.equal(await page.getByRole('button',{name:'Play again',exact:true}).isVisible(),false)
  assert.ok(await page.locator('#board').isVisible())
  assert.ok(await page.locator('.tray').isVisible())
  await peek.click()
  assert.equal(await page.locator('.shade').evaluate(el=>el.classList.contains('peeking')),false)
  assert.equal(await peek.getAttribute('aria-pressed'),'false')
  assert.ok(await page.getByRole('button',{name:'Play again',exact:true}).isVisible())
})

test('AC32 Peek toggles Level failed to show the board while hiding Retry',async t=>{
  const moves=[[0,0,2],[1,1,4],[2,0,5],[0,1,0],[1,3,0],[2,3,5],[0,4,2]]
  const passed=[true,...Array(14).fill(false)]
  const {page}=await open(t,levels,{
    version:1,passed,active:{id:2,layout:2,moves}
  })
  await click(page,'Levels')
  await click(page,'Resume')
  await drag(page,1,5.5,6)
  await page.clock.runFor(2500+1100+115+200)
  // Web Animations follow the real timeline, not page.clock.
  await page.evaluate(()=>{for(const a of document.querySelector('.shade').getAnimations())a.finish()})
  const peek=page.getByRole('button',{name:'Peek at board',exact:true})
  assert.ok(await peek.isVisible(),'Peek at board must be visible on Level failed')
  await peek.click()
  assert.equal(await page.getByRole('button',{name:'Retry',exact:true}).isVisible(),false)
  assert.ok(await page.locator('#board').isVisible())
  await peek.click()
  assert.ok(await page.getByRole('button',{name:'Retry',exact:true}).isVisible())
})

test('AC32 a won level shows Peek at board and toggling it hides then restores Next level',async t=>{
  const {page}=await open(t,levels,{
    version:1,passed:Array(50).fill(false),active:null
  })
  await click(page,'Levels')
  await click(page,'Level 1')
  const witness=solution(LEVELS[0])
  for(let i=0;i<witness.length;i++){
    await placeMove(page,1,witness,i)
    await page.clock.runFor(900)
  }
  const next=page.getByRole('button',{name:'Next level',exact:true})
  assert.ok(await next.isVisible())
  const peek=page.getByRole('button',{name:'Peek at board',exact:true})
  assert.ok(await peek.isVisible(),'Peek at board must be visible on Level passed')
  // Web Animations follow the real timeline, not page.clock.
  await page.evaluate(()=>{for(const a of document.querySelector('.shade').getAnimations())a.finish()})
  await peek.click()
  assert.equal(await next.isVisible(),false)
  assert.ok(await page.locator('#board').isVisible())
  await peek.click()
  assert.ok(await next.isVisible())
})
