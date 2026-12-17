import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'
import {SHAPES} from '../src/catalog.js'
import {fresh,place} from '../src/engine.js'

test('AC26 both diagonal slopes at each length enter at 600 and score occupied cells only',()=>{
  const keys=Object.keys(SHAPES)
  function deals(total){
    const state={...fresh(()=>0),tray:[{shape:'dot',color:1},null,null],score:total-5,best:total-5}
    state.board.fill(2,24,32)
    state.board[27]=0
    const shapes=new Set()
    let seed=42
    const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
    for(let i=0;i<256;i++){
      const tray=place(state,0,0,0,rng).state.tray
      for(const p of tray)shapes.add(p.shape)
    }
    return shapes
  }
  const early=deals(599),full=deals(600)
  for(const length of [2,3])for(const rising of [false,true]){
    const offsets=Array.from({length},(_,r)=>[r,rising?length-1-r:r])
    const shape=keys.find(key=>JSON.stringify([...SHAPES[key]].sort())===JSON.stringify(offsets))
    assert.ok(shape,JSON.stringify(offsets))
    assert.ok(!early.has(shape)&&full.has(shape))
    const state=fresh(()=>0)
    state.tray[0]={shape,color:4}
    state.board[rising?0:1]=2
    const result=place(state,0,0,0,()=>0)
    assert.equal(result?.event.points,length*5)
    assert.deepEqual(result.event.cells.slice().sort((a,b)=>a-b),offsets.map(([r,c])=>8*r+c))
    assert.equal(result.state.board[rising?0:1],2)
  }
})

const endless='burst-grid.v1',levels='burst-grid.levels.v1'
const click=(page,name)=>page.getByRole('button',{name,exact:true}).click()
const read=(page,key)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
async function open(t,key,state){
  const {page,url}=await browserTest(t,{serviceWorkers:'block',viewport:{width:390,height:844}})
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.addInitScript(({key,state})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state))
    document.addEventListener('gotpointercapture',e=>{window.capture={target:e.target,id:e.pointerId}},true)
  },{key,state})
  await page.goto(url)
  await skipIntro(page)
  return page
}

async function drag(page,slot,x,y,reason){
  await page.locator('[data-slot="'+slot+'"]').hover()
  await page.mouse.down()
  assert.ok(await page.locator('.ghost').isVisible())
  const b=await page.locator('#board').boundingBox()
  await page.mouse.move(b.x+b.width*x/8,b.y+b.height*y/8,{steps:4})
  if(reason)await page.evaluate(type=>{
    const {target,id}=window.capture
    if(type==='lostpointercapture')target.releasePointerCapture(id)
    else target.dispatchEvent(new PointerEvent(type,{pointerId:id,bubbles:true,isPrimary:true,pointerType:'mouse'}))
  },reason)
  await page.mouse.up()
}

async function pending(page){
  await page.clock.runFor(2000)
  assert.equal(await page.getByRole('dialog').count(),0)
  assert.equal(await page.getByText('Out of moves').count(),0)
}

test('AC25 Endless ignores taps, off-board drops and interrupted drags across Home and reload',async t=>{
  const state={...fresh(()=>0),board:Array.from({length:64},(_,i)=>(i+(i>>3))%2),
    tray:['dot','box','big'].map((shape,i)=>({shape,color:i+1}))}
  const page=await open(t,endless,state)
  await click(page,'Endless')
  await drag(page,0,.5,.5)
  await pending(page)
  const before=await read(page,endless)
  assert.equal(before.score,5)
  await click(page,'Home')
  await page.reload()
  await skipIntro(page)
  await click(page,'Endless')
  await pending(page)
  await page.locator('[data-slot="1"]').click()
  await drag(page,1,4,-.5)
  for(const reason of ['pointercancel','lostpointercapture'])await drag(page,1,4,4,reason)
  await pending(page)
  assert.deepEqual(await read(page,endless),before)
  await drag(page,2,4,4)
  assert.ok(await page.getByText('Out of moves').isVisible())
  const after=await read(page,endless)
  assert.ok(after.over)
  for(const key of ['tray','score','board','streak'])assert.deepEqual(after[key],before[key])
  await page.reload()
  await skipIntro(page)
  await click(page,'Endless')
  assert.ok(await page.getByRole('dialog').isVisible())
  assert.equal(await page.getByText('Out of moves').count(),0)
})

test('AC25 blocked Level 2 resumes awaiting one attempt and keeps the prior pass',async t=>{
  const moves=[[0,0,2],[1,1,4],[2,0,5],[0,1,0],[1,3,0],[2,3,5],[0,4,2]]
  const passed=[true,...Array(14).fill(false)]
  const page=await open(t,levels,{version:1,passed,active:{id:2,layout:2,moves}})
  await click(page,'Levels')
  await click(page,'Resume')
  await drag(page,1,5.5,6)
  await pending(page)
  assert.deepEqual((await read(page,levels)).active?.moves,[...moves,[1,5,4]])
  await click(page,'Home')
  await page.reload()
  await skipIntro(page)
  await click(page,'Levels')
  assert.ok(await page.getByRole('button',{name:'Resume'}).isVisible())
  await click(page,'Resume')
  await pending(page)
  await drag(page,2,4,4)
  assert.ok(await page.getByText('Out of moves').isVisible())
  await page.clock.runFor(2000)
  assert.ok(await page.getByRole('button',{name:'Retry'}).isVisible())
  assert.deepEqual((await read(page,levels)).passed,[...passed,...Array(35).fill(false)])
})
