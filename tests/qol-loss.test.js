import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'
import {fresh,place} from '../src/engine.js'

const endless='burst-grid.v1',levels='burst-grid.levels.v1'
const checker=()=>Array.from({length:64},(_,i)=>(i+(i>>3))%2)
const click=(page,name)=>page.getByRole('button',{name,exact:true}).click()
const read=(page,key)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
const banner=page=>page.getByText('Out of moves',{exact:true})
// Web Animations follow the real timeline, not page.clock. Check that the
// banner is scheduled to appear 1.5 s after the drop and play for 1.1 s.
async function scheduled(page){
  const timings=await banner(page).evaluate(el=>el.getAnimations().map(a=>a.effect.getTiming()))
  return timings.some(t=>Number(t.delay)===1500&&Number(t.duration)===1100)
}
async function shown(locator){
  if(!await locator.count())return false
  return locator.first().evaluate(el=>{
    if(!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false
    for(let node=el;node;node=node.parentElement){
      const style=getComputedStyle(node)
      if(style.visibility==='hidden'||Number(style.opacity)===0)return false
    }
    return true
  })
}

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

test('AC32 blocked Endless freezes now, pauses 1.5s, banners 1.1s and then reveals results',async t=>{
  const initial=blockedEndless()
  const nodeResult=place(initial,0,0,0,()=>0)
  assert.ok(nodeResult,'dot should place into an isolated checker hole')
  assert.deepEqual(nodeResult.event.rows,[])
  assert.deepEqual(nodeResult.event.cols,[])
  assert.equal(nodeResult.state.over,true)
  const {page}=await open(t,endless,initial)
  await click(page,'Endless')
  await dragCell(page,0,0,0)
  const immediate=await read(page,endless)
  assert.equal(immediate.over,true,'loss must be persisted immediately')
  assert.equal(Object.hasOwn(immediate,'pending'),false,'new saves never write pending')
  assert.equal(immediate.tray.filter(Boolean).length,3)
  for(let i=0;i<3;i++)
    assert.ok(await page.locator('[data-slot="'+i+'"] .piece').isVisible(),'remaining tray piece '+i)
  const slot=await page.locator('[data-slot="0"]').boundingBox()
  await page.mouse.move(slot.x+slot.width/2,slot.y+slot.height/2)
  await page.mouse.down()
  assert.equal(await page.locator('.ghost').count(),0,'blocked tray piece must not lift')
  await page.mouse.up()
  await page.clock.runFor(1400)
  assert.equal(await shown(banner(page)),false,'banner must wait 1.5s')
  assert.equal(await shown(page.getByRole('dialog')),false,'results must wait for the banner')
  await page.clock.runFor(200)
  assert.equal(await banner(page).count(),1)
  assert.ok(await scheduled(page),'banner must start at 1.5 s and last 1.1 s')
  await page.clock.runFor(1500+1100+115+100-1600)
  assert.equal(await page.getByRole('dialog').count(),1)
  assert.ok(await page.getByRole('dialog').isVisible())
})

test('AC32 reduced motion keeps the 1.5s blocked pause before the banner',async t=>{
  const initial=blockedEndless()
  const {page}=await open(t,endless,initial,{reducedMotion:'reduce'})
  await click(page,'Endless')
  await dragCell(page,0,0,0)
  await page.clock.runFor(1400)
  assert.equal(await shown(banner(page)),false)
  await page.clock.runFor(200)
  assert.equal(await banner(page).count(),1)
  assert.ok(await scheduled(page),'banner must start at 1.5 s and last 1.1 s')
})

test('AC32 blocked Level 2 pauses, opens failure and clears active while keeping passes',async t=>{
  const moves=[[0,0,2],[1,1,4],[2,0,5],[0,1,0],[1,3,0],[2,3,5],[0,4,2]]
  const passed=[true,...Array(14).fill(false)]
  const {page}=await open(t,levels,{
    version:1,passed,active:{id:2,layout:2,moves}
  })
  await click(page,'Levels')
  await click(page,'Resume')
  await drag(page,1,5.5,6)
  await page.clock.runFor(1400)
  assert.equal(await shown(banner(page)),false)
  await page.clock.runFor(200)
  assert.ok(await scheduled(page),'banner must start at 1.5 s and last 1.1 s')
  await page.clock.runFor(1500)
  assert.ok(await page.getByRole('button',{name:'Retry',exact:true}).isVisible())
  const saved=await read(page,levels)
  assert.equal(saved.active,null)
  assert.deepEqual(saved.passed,Array.from({length:50},(_,i)=>i===0))
  assert.equal(saved.active?.moves?.some(move=>move[0]===1&&move[1]===5&&move[2]===4),undefined)
})

test('AC32 legacy pending Endless save opens results directly without the banner',async t=>{
  const state={
    version:1,board:checker(),
    tray:[{shape:'box',color:2},{shape:'big',color:3},null],
    score:120,best:500,streak:0,over:false,pending:true,sound:true
  }
  const {page}=await open(t,endless,state)
  await click(page,'Endless')
  assert.equal(await page.getByRole('dialog').count(),1)
  assert.ok(await shown(page.getByRole('dialog')))
  assert.equal(await banner(page).count(),0)
  await page.clock.runFor(1600)
  assert.equal(await banner(page).count(),0)
  await page.clock.runFor(1400)
  assert.equal(await banner(page).count(),0)
  assert.ok(await shown(page.getByRole('dialog')))
  const saved=await read(page,endless)
  assert.equal(saved.over,true)
  assert.equal(Object.hasOwn(saved,'pending'),false)
})

test('AC32 legacy pending blocked level clears active and keeps stage one pass',async t=>{
  const moves=[
    [0,0,2],[1,1,4],[2,0,5],[0,1,0],[1,3,0],[2,3,5],[0,4,2],[1,5,4]
  ]
  const {page}=await open(t,levels,{
    version:1,passed:[true,...Array(14).fill(false)],
    active:{id:2,layout:2,moves,pending:true}
  })
  await page.getByRole('button',{name:'Levels',exact:true}).click()
  assert.ok(await page.locator('.islands').isVisible(),'Levels should show the map')
  assert.equal(await page.getByRole('button',{name:'Resume',exact:true}).count(),0)
  const saved=await read(page,levels)
  assert.equal(saved.active,null)
  assert.deepEqual(saved.passed,Array.from({length:50},(_,i)=>i===0))
})

test('AC32 inconsistent pending Endless save starts a fresh playable run',async t=>{
  const base=fresh(()=>0)
  const state={
    ...base,
    board:Array(64).fill(0),
    tray:[{shape:'pair',color:1},null,null],
    score:123,best:999,streak:0,over:false,pending:true,sound:true
  }
  const {page}=await open(t,endless,state)
  await click(page,'Endless')
  const saved=await read(page,endless)
  assert.equal(saved.score,0)
  assert.equal(saved.board.length,64)
  assert.ok(saved.board.every(cell=>cell===0))
  assert.equal(saved.over,false)
  assert.equal(Object.hasOwn(saved,'pending'),false)
  assert.equal(await page.getByRole('dialog').count(),0)
  assert.equal(await banner(page).count(),0)
  await page.clock.runFor(2000)
  assert.equal(await page.getByRole('dialog').count(),0)
  assert.equal(await banner(page).count(),0)
})

test('AC32 unknown active layout is discarded on the map without losing passes',async t=>{
  let page
  try{
    ({page}=await open(t,levels,{
      version:1,passed:[true,...Array(14).fill(false)],
      active:{id:1,layout:9,moves:[]}
    }))
  }catch(error){
    assert.fail('unknown layout blocked launch: '+error.message)
  }
  const levelsButton=page.getByRole('button',{name:'Levels',exact:true})
  assert.equal(await levelsButton.count(),1,'menu should still render')
  await levelsButton.click()
  assert.equal(await page.getByRole('button',{name:'Resume',exact:true}).count(),0)
  const saved=await read(page,levels)
  assert.equal(saved.active,null)
  assert.deepEqual(saved.passed,Array.from({length:50},(_,i)=>i===0))
})
