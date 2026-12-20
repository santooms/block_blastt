import {LEVELS} from '../src/levels.js'
import {SHAPES} from '../src/catalog.js'
import {startLevel,playLevel} from '../src/engine.js'
import {solution} from './solutions.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'

const endless='burst-grid.v1', levels='burst-grid.levels.v1'
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const click=(page,name)=>button(page,name).click()
const saved=(page,key=endless)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
const state=()=>({version:1,board:Array(64).fill(0),tray:[1,2,3].map(color=>({shape:'dot',color})),
  score:0,best:18650,streak:0,over:false,sound:true})

async function launch(t,run,init){
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block'})
  page.setDefaultTimeout(2500)
  await page.clock.install({time:new Date('2025-01-01T12:00Z')})
  if(init) await page.addInitScript(init)
  if(run) await page.addInitScript(({key,run})=>{
    if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(run))
  },{key:endless,run})
  await page.goto(url)
  await skipIntro(page)
  assert.ok(await button(page,'Endless').isVisible(),'browser entry launches menu')
  return page
}

async function drag(page,slot,row,col,release=true){
  const box=await page.locator('[data-slot="'+slot+'"]').boundingBox()
  const board=await page.locator('#board').boundingBox()
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(board.x+(col+.5)*board.width/8,board.y+(row+.5)*board.height/8,{steps:4})
  if(release) await page.mouse.up()
}

// Drop a level piece so its top-left lands exactly on [row,col].
async function place(page,id,moves,index,release=true){
  const [slot,row,col]=moves[index]
  const level=LEVELS[id-1]
  const shape=SHAPES[level.trays[Math.floor(index/3)%level.trays.length][slot].shape]
  const w=Math.max(...shape.map(p=>p[1]))+1, h=Math.max(...shape.map(p=>p[0]))+1
  const box=await page.locator('[data-slot="'+slot+'"]').boundingBox()
  const board=await page.locator('#board').boundingBox()
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(board.x+(col+w/2)*board.width/8,board.y+(row+h/2)*board.height/8,{steps:4})
  if(release) await page.mouse.up()
}

async function background(page){
  await page.evaluate(()=>{
    for(const event of ['pagehide','pagehide','pageshow','pageshow'])
      window.dispatchEvent(new PageTransitionEvent(event))
  })
}

test('AC2/4/10/16/19/20 interrupted drags and reload retain only committed moves',async t=>{
  const run=state()
  run.board.fill(4,0,7)
  const page=await launch(t,run)
  await click(page,'Endless')
  assert.ok(!await button(page,'Share Score').isVisible())
  // AC30 would assist an overlapping drop to a free neighbour; keep the off-board one.
  await drag(page,0,-1,0)
  await page.evaluate(()=>document.addEventListener('gotpointercapture',event=>{
    window.capture={target:event.target,id:event.pointerId}
  },true))
  for(const reason of ['pointercancel','lostpointercapture','hide','home','rotate']){
    await drag(page,0,0,7,false)
    if(reason==='hide') await background(page)
    else if(reason==='home') await button(page,'Home').press('Enter')
    else if(reason==='rotate') {
      await page.setViewportSize({width:844,height:390})
      await page.clock.runFor(64)
    } else await page.evaluate(type=>{
      const {target,id}=window.capture
      if(type==='lostpointercapture') target.releasePointerCapture(id)
      else target.dispatchEvent(new PointerEvent(type,{pointerId:id,bubbles:true,isPrimary:true,pointerType:'mouse'}))
    },reason)
    await page.mouse.up()
    if(reason==='home') await click(page,'Endless')
    assert.deepEqual(await saved(page),run,reason)
  }
  await drag(page,0,0,7)
  await drag(page,1,7,7)
  run.board.fill(0)
  run.board[63]=2
  run.score=60
  run.tray[0]=run.tray[1]=null
  assert.deepEqual(await saved(page),run)
  await page.clock.runFor(900)
  assert.equal(await page.locator('#score').innerText(),'60')
  await click(page,'Sound on')
  run.sound=false
  await page.reload()
  await skipIntro(page)
  await click(page,'Endless')
  assert.ok(await button(page,'Sound off').isVisible())
  assert.equal(await page.locator('#score').innerText(),'60')
  assert.deepEqual(await saved(page),run)
})

test('AC13–15/19/20 map, replay validation, mode isolation, resume and unlock',async t=>{
  const run=state()
  run.score=71
  const page=await launch(t,run,()=>{
    if(!sessionStorage.initialized){
      localStorage.setItem('burst-grid.levels.v1',JSON.stringify({
        version:1,passed:[true,...Array(14).fill(false)],active:{id:2,moves:[[0,7,7]]}
      }))
      sessionStorage.initialized='yes'
    } else if(sessionStorage.reset){
      localStorage.removeItem('burst-grid.levels.v1')
      sessionStorage.removeItem('reset')
    }
  })
  await click(page,'Levels')
  assert.ok(!await button(page,'Resume').isVisible())
  assert.ok(await button(page,'Level 2').isEnabled())
  assert.ok(await button(page,'Level 15').isDisabled())
  await click(page,'Home')
  await page.evaluate(()=>{sessionStorage.reset='yes'})
  await page.reload()
  await skipIntro(page)
  await click(page,'Levels')
  assert.ok(await button(page,'Level 2').isDisabled())
  await click(page,'Level 1')
  assert.ok(await page.locator('#line-progress').isVisible())
  // Replay the first layout 4 witness for level 1 across background and resume.
  const witness=solution(LEVELS[0])
  await place(page,1,witness,0)
  await place(page,1,witness,1,false)
  await background(page)
  await page.mouse.up()
  assert.deepEqual((await saved(page,levels)).active,{id:1,layout:4,moves:[witness[0]]})
  await click(page,'Sound on')
  await click(page,'Home')
  await click(page,'Endless')
  assert.ok(await button(page,'Sound off').isVisible())
  assert.equal(await page.locator('#score').innerText(),'71')
  await page.reload()
  await skipIntro(page)
  await click(page,'Levels')
  await click(page,'Resume')
  for(let i=1;i<witness.length;i++){
    await place(page,1,witness,i)
    assert.deepEqual((await saved(page,levels)).active?.moves??witness.slice(0,i+1),witness.slice(0,i+1))
    await page.clock.runFor(900)
  }
  assert.match(await page.locator('#line-progress').textContent(),/^\d+ \/ 2$/)
  assert.ok(await button(page,'Next level').isVisible())
  assert.ok(await button(page,'Retry').isVisible())
  assert.ok(!await button(page,'Share Score').isVisible())
  assert.equal((await saved(page,levels)).passed[0],true)
  await click(page,'Map')
  assert.ok(await button(page,'Level 2').isEnabled())
  assert.deepEqual(await saved(page),{...run,sound:false})
})

test('AC12 phone PNG uses only the latest score, cancellation and fallback preserve results',async t=>{
  const run=state()
  run.score=1234
  run.board=run.board.map((_,i)=>(i+Math.floor(i/8))%2)
  run.tray=[null,null,{shape:'box',color:3}]
  run.over=true
  const page=await launch(t,run,()=>{
    window.calls=[]
    window.labels=[]
    const proto=CanvasRenderingContext2D.prototype
    const original=proto.fillText
    proto.fillText=function(text,x,y,...args){
      labels.push([String(text),this.getTransform().transformPoint({x,y}).y])
      return original.call(this,text,x,y,...args)
    }
    Object.defineProperty(navigator,'canShare',{value:()=>true})
    Object.defineProperty(navigator,'share',{value:async data=>{
      calls.push(data.files[0])
      throw new DOMException('Unavailable',calls.length===1?'AbortError':'NotAllowedError')
    }})
  })
  const downloads=[]
  page.on('download',d=>downloads.push(d))
  await click(page,'Endless')
  assert.equal(await page.evaluate(()=>calls.length),0)
  assert.doesNotMatch(await page.locator('#app').innerText(),/think you can beat/i)
  assert.ok(await button(page,'Share Score').isVisible(),'phone results must offer Share Score')
  await click(page,'Share Score')
  await page.waitForFunction(()=>calls.length===1)
  const {type,width,height,labels}=await page.evaluate(async()=>{
    const image=await createImageBitmap(calls[0])
    return {type:calls[0].type,width:image.width,height:image.height,labels:window.labels}
  })
  assert.equal(type,'image/png')
  assert.deepEqual([width,height],[1024,1536])
  const text=labels.map(([s])=>s).join(' ')
  assert.match(text,/FINAL SCORE/)
  assert.doesNotMatch(text,/best|18,650|18650/i)
  const score=labels.find(([s])=>s==='1,234')
  const challenge=labels.find(([s])=>s==='Think you can beat 1,234?')
  assert.ok(score && challenge && score[1]<challenge[1] && challenge[1]<height,text)
  assert.equal(downloads.length,0)
  assert.ok(!await button(page,'Save image').isVisible())
  await click(page,'Share Score')
  const poster=page.getByRole('dialog',{name:'Share score image'})
  const image=poster.locator('img')
  await image.evaluate(el=>el.decode())
  assert.deepEqual(await image.evaluate(el=>[el.naturalWidth,el.naturalHeight]),[width,height])
  assert.equal(downloads.length,0)
  const download=page.waitForEvent('download',{timeout:15000})
  await button(page,'Save image').click()
  assert.equal((await download).suggestedFilename(),'burst-grid.png')
  await button(page,'Close').click()
  assert.equal(downloads.length,1)
  assert.equal(await page.evaluate(()=>calls.length),2)
  assert.ok(await button(page,'Share Score').isVisible())
  assert.deepEqual(await saved(page),run)
  await click(page,'Play again')
  const fresh=await saved(page)
  assert.equal(fresh.best,18650)
  assert.equal(fresh.score,0)
  assert.equal(fresh.over,false)
  assert.ok(fresh.board.every(x=>x===0))
})

test('AC12 unsupported native sharing opens the poster without downloading',async t=>{
  const run={...state(),over:true,tray:[null,{shape:'box',color:3},null],
    board:Array.from({length:64},(_,i)=>(i+(i>>3))%2)}
  const page=await launch(t,run,()=>Object.defineProperty(navigator,'share',{value:undefined}))
  await click(page,'Endless')
  const downloads=[]
  page.on('download',file=>downloads.push(file))
  await click(page,'Share Score')
  await page.locator('.score-poster img').evaluate(img=>img.decode())
  assert.ok(await button(page,'Save image').isVisible())
  await click(page,'Close')
  assert.equal(downloads.length,0)
  assert.ok(await button(page,'Share Score').isEnabled())
  assert.deepEqual(await saved(page),run)
})

test('AC10/18 unavailable browser services keep the run playable in memory',async t=>{
  const page=await launch(t,null,()=>{
    Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}})
    for(const name of ['AudioContext','webkitAudioContext']) Object.defineProperty(window,name,{value:undefined})
    Object.defineProperty(navigator,'share',{value:undefined})
    Object.defineProperty(navigator,'serviceWorker',{value:undefined})
    Math.random=()=>0
  })
  await click(page,'Endless')
  await drag(page,0,3,3)
  const score=Number(await page.locator('#score').innerText())
  assert.ok(score>0)
  await click(page,'Home')
  await click(page,'Endless')
  assert.equal(Number(await page.locator('#score').innerText()),score)
})

for(const id of [15,50])test('AC14/15 resume and finish campaign stage '+id,async t=>{
  assert.equal(LEVELS.length,50)
  let run=startLevel(id)
  let last
  for(const move of solution(LEVELS[id-1])){
    const next=playLevel(run,...move)
    assert.ok(next)
    if(next.run.status==='won'){
      last=move
      break
    }
    run=next.run
  }
  assert.ok(last)
  const passed=Array.from({length:id},(_,i)=>i<id-1)
  const {page,url}=await browserTest(t,{serviceWorkers:'block',reducedMotion:'reduce'})
  const active=id<=15?{id,moves:run.moves,layout:4}:{id,moves:run.moves}
  await page.addInitScript(data=>localStorage.setItem('burst-grid.levels.v1',JSON.stringify(data)),
    {version:1,passed,active})
  await page.goto(url)
  await skipIntro(page)
  await click(page,'Levels')
  assert.equal(await page.locator('[data-stage]').count(),50)
  assert.ok(await button(page,'Resume').isVisible())
  await click(page,'Resume')
  assert.equal(await page.locator('.level-title').textContent(),'Level '+id)
  const [slot,row,col]=last
  const cells=SHAPES[run.tray[slot].shape]
  const center=axis=>Math.max(...cells.map(c=>c[axis]))/2
  await drag(page,slot,row+center(0),col+center(1))
  const progress=await saved(page,levels)
  assert.equal(progress.active,null)
  assert.deepEqual(progress.passed,Array.from({length:50},(_,i)=>i<id))
  assert.equal(await page.locator('.shade h2').textContent(),id===50?'Campaign complete!':'Level passed!')
  assert.equal(await button(page,'Next level').count(),id===50?0:1)
  if(id===15){
    await click(page,'Next level')
    assert.equal(await page.locator('.level-title').textContent(),'Level 16')
  }
})


test('Level 1 keeps a separate dimmer through the win reveal',async t=>{
  const moves=solution(LEVELS[0])
  let run=startLevel(1)
  let last
  for(const move of moves){
    const next=playLevel(run,...move)
    assert.ok(next)
    if(next.run.status==='won'){
      last=move
      break
    }
    run=next.run
  }
  assert.ok(last)
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'no-preference'})
  await page.clock.install({time:new Date('2025-01-01T12:00Z')})
  await page.addInitScript(({key,moves,runLayout,count})=>localStorage.setItem(key,JSON.stringify({
    version:1,passed:Array(count).fill(false),active:{id:1,layout:runLayout,moves}
  })),{key:levels,runLayout:3,count:LEVELS.length,moves:run.moves})
  await page.goto(url)
  await skipIntro(page)
  await click(page,'Levels')
  await click(page,'Resume')
  const [slot,row,col]=last
  const cells=SHAPES[run.tray[slot].shape]
  const center=axis=>Math.max(...cells.map(c=>c[axis]))/2
  await drag(page,slot,row+center(0),col+center(1))
  const shade=page.locator('.shade[data-outcome=won]')
  assert.equal(await shade.locator('h2').textContent(),'Level passed!')
  const states=await shade.evaluate(async el=>{
    const sample=()=>{
      const dim=getComputedStyle(el,'::before')
      return {
        content:dim.content,position:dim.position,inset:dim.inset,
        z:dim.zIndex,pointer:dim.pointerEvents,layer:dim.transform!=='none',
        gradient:dim.backgroundImage.startsWith('radial-gradient('),
        single:getComputedStyle(el).backgroundImage==='none'
      }
    }
    const before=sample()
    for(const animation of el.getAnimations()) animation.finish()
    await Promise.resolve()
    return [before,sample(),el.classList.contains('presented')]
  })
  const expected={content:'""',position:'absolute',inset:'0px',z:'-2',pointer:'none',
    layer:true,gradient:true,single:true}
  assert.deepEqual(states,[expected,expected,true])
})

test('The final level keeps a separate dimmer through the completion reveal',async t=>{
  const moves=solution(LEVELS[LEVELS.length-1])
  let run=startLevel(LEVELS.length)
  let last
  for(const move of moves){
    const next=playLevel(run,...move)
    assert.ok(next)
    if(next.run.status==='won'){
      last=move
      break
    }
    run=next.run
  }
  assert.ok(last)
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'no-preference'})
  await page.clock.install({time:new Date('2025-01-01T12:00Z')})
  await page.addInitScript(({key,moves,count})=>localStorage.setItem(key,JSON.stringify({
    version:1,passed:Array(count).fill(true).map((v,i)=>i<count-1),active:{id:count,moves}
  })),{key:levels,count:LEVELS.length,moves:run.moves})
  await page.goto(url)
  await skipIntro(page)
  await click(page,'Levels')
  await click(page,'Resume')
  const [slot,row,col]=last
  const cells=SHAPES[run.tray[slot].shape]
  const center=axis=>Math.max(...cells.map(c=>c[axis]))/2
  await drag(page,slot,row+center(0),col+center(1))
  const shade=page.locator('.shade[data-outcome=complete]')
  assert.equal(await shade.locator('h2').textContent(),'Campaign complete!')
  const states=await shade.evaluate(async el=>{
    const sample=()=>{
      const dim=getComputedStyle(el,'::before')
      return {
        content:dim.content,position:dim.position,inset:dim.inset,
        z:dim.zIndex,pointer:dim.pointerEvents,layer:dim.transform!=='none',
        gradient:dim.backgroundImage.startsWith('radial-gradient('),
        single:getComputedStyle(el).backgroundImage==='none'
      }
    }
    const before=sample()
    for(const animation of el.getAnimations()) animation.finish()
    await Promise.resolve()
    return [before,sample(),el.classList.contains('presented')]
  })
  const expected={content:'""',position:'absolute',inset:'0px',z:'-2',pointer:'none',
    layer:true,gradient:true,single:true}
  assert.deepEqual(states,[expected,expected,true])
})
