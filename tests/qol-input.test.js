import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'
import {SHAPES} from '../src/catalog.js'

const endless='burst-grid.v1'

function gameState({shape='pair',color=2,board=Array(64).fill(0),tray,score=0,best=0,extra={}}={}){
  return {
    version:1,board,tray:tray??[{shape,color},{shape:'box',color:3},null],
    score,best,streak:0,over:false,sound:true,...extra
  }
}
function size(shape){
  const cells=SHAPES[shape]
  return {
    w:Math.max(...cells.map(([,c])=>c))+1,
    h:Math.max(...cells.map(([r])=>r))+1
  }
}
const read=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),endless)

async function open(t,state,{viewport={width:390,height:844},touch=false,...options}={}){
  const fixture=await browserTest(t,{
    serviceWorkers:'block',viewport,
    ...(touch?{hasTouch:true,isMobile:true}:{}),...options
  })
  const {page,url,context}=fixture
  page.setDefaultTimeout(3000)
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.addInitScript(({key,state})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state))
    document.addEventListener('gotpointercapture',e=>{window.capture={target:e.target,id:e.pointerId}},true)
  },{key:endless,state})
  await page.goto(url)
  await skipIntro(page)
  return {page,url,context}
}
async function enterEndless(page,touch=false){
  const button=page.getByRole('button',{name:'Endless',exact:true})
  if(touch)await button.tap()
  else await button.click()
  await page.locator('#board').waitFor({state:'visible'})
}
async function metrics(page){
  return page.evaluate(()=>{
    const board=document.querySelector('#board').getBoundingClientRect()
    return {
      left:board.left,top:board.top,width:board.width,height:board.height,
      right:board.right,bottom:board.bottom,unit:board.width/8,innerHeight:window.innerHeight
    }
  })
}
function mousePoint(board,shape,cy,cx){
  const {w,h}=size(shape)
  return {
    x:board.left+(cx+w/2)*board.unit,
    y:board.top+(cy+h/2)*board.unit
  }
}
async function grab(page,slot){
  const box=await page.locator('[data-slot="'+slot+'"]').boundingBox()
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  assert.equal(await page.locator('.ghost').count(),1,'ghost should appear on pickup')
  assert.ok(await page.locator('.ghost').isVisible())
}
async function dragTo(page,slot,shape,cy,cx,{steps=4,release=true}={}){
  await grab(page,slot)
  const board=await metrics(page)
  const point=mousePoint(board,shape,cy,cx)
  await page.mouse.move(point.x,point.y,{steps})
  if(release)await page.mouse.up()
  return {board,point}
}
function continuousUnits(board,shape,point){
  const {w,h}=size(shape)
  return {
    y:(point.y-h*board.unit/2-board.top)/board.unit,
    x:(point.x-w*board.unit/2-board.left)/board.unit
  }
}

test('AC30 exact legal snap commits the rounded anchor',async t=>{
  const initial=gameState({
    shape:'pair',color:2,
    tray:[{shape:'pair',color:2},{shape:'box',color:3},null]
  })
  const {page}=await open(t,initial)
  await enterEndless(page)
  await dragTo(page,'0','pair',3.1,2.2)
  const saved=await read(page)
  const expected=Array(64).fill(0)
  expected[3*8+2]=2
  expected[3*8+3]=2
  assert.deepEqual(saved.board,expected)
  assert.equal(saved.tray[0],null)
  assert.equal(saved.score,10)
})

test('AC30 assist resolves a rounded anchor that overlaps nearby cells',async t=>{
  const board=Array(64).fill(0)
  board[3*8+2]=1
  const initial=gameState({
    shape:'pair',color:2,board,
    tray:[{shape:'pair',color:2},{shape:'box',color:3},null]
  })
  const {page}=await open(t,initial)
  await enterEndless(page)
  await grab(page,'0')
  const m=await metrics(page)
  const point=mousePoint(m,'pair',3.1,2.3)
  await page.mouse.move(point.x,point.y,{steps:4})
  const tiles=await page.evaluate(()=>[...document.querySelectorAll('.projection > div')]
    .filter(el=>el.querySelector('.gem'))
    .map(el=>{
      const css=getComputedStyle(el)
      return [Number(css.gridRowStart),Number(css.gridColumnStart)]
    })
    .sort((a,b)=>a[0]-b[0]||a[1]-b[1]))
  assert.deepEqual(tiles,[[4,4],[4,5]])
  await page.mouse.up()
  const saved=await read(page)
  const expected=Array(64).fill(0)
  expected[3*8+2]=1
  expected[3*8+3]=2
  expected[3*8+4]=2
  assert.deepEqual(saved.board,expected)
  assert.equal(saved.score,10)
})

test('AC30 assist never reaches past its 1.25 cell radius',async t=>{
  const board=Array(64).fill(0)
  board[4*8+4]=1
  const initial=gameState({
    shape:'box',color:2,board,
    tray:[{shape:'box',color:2},null,null]
  })
  const {page}=await open(t,initial)
  await enterEndless(page)
  await dragTo(page,'0','box',3.4,3.4)
  const saved=await read(page)
  assert.deepEqual(saved.board,initial.board)
  assert.deepEqual(saved.tray,initial.tray)
  assert.equal(saved.score,0)
})

test('AC30 assist never prefers an anchor because it would clear lines',async t=>{
  const board=Array(64).fill(0)
  for(let c=0;c<8;c++)if(c!==4&&c!==5)board[5*8+c]=1
  board[4*8+6]=3
  const initial=gameState({
    shape:'pair',color:2,board,
    tray:[{shape:'pair',color:2},{shape:'box',color:3},null]
  })
  const {page}=await open(t,initial)
  await enterEndless(page)
  await dragTo(page,'0','pair',4.4,4.6)
  const saved=await read(page)
  const expected=board.slice()
  expected[4*8+4]=2
  expected[4*8+5]=2
  assert.deepEqual(saved.board,expected)
  assert.equal(saved.board[5*8+4],0)
  assert.equal(saved.board[5*8+5],0)
  assert.equal(saved.score,10)
  assert.equal(saved.tray[0],null)
})

test('AC30 exact distance ties choose the lowest row and column',async t=>{
  const board=Array(64).fill(0)
  board[4*8+5]=1
  const initial=gameState({
    shape:'pair',color:2,board,
    tray:[{shape:'pair',color:2},{shape:'box',color:3},null]
  })
  const {page}=await open(t,initial)
  await enterEndless(page)
  const m=await metrics(page)
  const point=mousePoint(m,'pair',3.5,3.5)
  const continuous=continuousUnits(m,'pair',point)
  const squared=(row,col)=>(continuous.y-row)**2+(continuous.x-col)**2
  const d1=squared(3,3),d2=squared(3,4),d3=squared(4,3)
  assert.ok(Math.abs(d1-d2)<1e-9,`tie distances ${d1} vs ${d2}`)
  assert.ok(Math.abs(d1-d3)<1e-9,`tie distances ${d1} vs ${d3}`)
  // Jump straight to the tied sample so no earlier preview target wins the tie.
  await dragTo(page,'0','pair',3.5,3.5,{steps:1})
  const saved=await read(page)
  const expected=board.slice()
  expected[3*8+3]=2
  expected[3*8+4]=2
  assert.deepEqual(saved.board,expected)
  assert.equal(saved.score,10)
})

test('AC30 release keeps the previous preview target through small jitter',async t=>{
  const initial=gameState({
    shape:'pair',color:2,
    tray:[{shape:'pair',color:2},{shape:'box',color:3},null]
  })
  const {page}=await open(t,initial)
  await enterEndless(page)
  await grab(page,'0')
  const m=await metrics(page)
  const previous=mousePoint(m,'pair',3.1,2.45)
  const release=mousePoint(m,'pair',3.1,2.55)
  await page.mouse.move(previous.x,previous.y,{steps:4})
  await page.evaluate(({x,y})=>{
    const {target,id}=window.capture
    target.dispatchEvent(new PointerEvent('pointerup',{
      pointerId:id,bubbles:true,isPrimary:true,pointerType:'mouse',
      clientX:x,clientY:y,button:0,buttons:0
    }))
  },{x:release.x,y:release.y})
  await page.mouse.up()
  const saved=await read(page)
  const expected=Array(64).fill(0)
  expected[3*8+2]=2
  expected[3*8+3]=2
  assert.deepEqual(saved.board,expected)
  assert.equal(saved.score,10)
  assert.equal(saved.tray[0],null)
})

test('AC30 a fast flick resolves assist on release and commits once',async t=>{
  const board=Array(64).fill(0)
  board[3*8+2]=1
  const initial=gameState({
    shape:'pair',color:2,board,
    tray:[{shape:'pair',color:2},{shape:'box',color:3},null]
  })
  const {page}=await open(t,initial)
  await enterEndless(page)
  await grab(page,'0')
  const m=await metrics(page)
  const point=mousePoint(m,'pair',3.1,2.3)
  await page.mouse.move(point.x,point.y,{steps:1})
  await page.mouse.up()
  const saved=await read(page)
  const expected=Array(64).fill(0)
  expected[3*8+2]=1
  expected[3*8+3]=2
  expected[3*8+4]=2
  assert.deepEqual(saved.board,expected)
  assert.equal(saved.score,10)
  assert.equal(saved.tray[0],null)
  assert.deepEqual(saved.tray[1],initial.tray[1])
})

test('AC30 release outside the board and pointer cancellation commit nothing',async t=>{
  const initial=gameState({
    shape:'pair',color:2,
    tray:[{shape:'pair',color:2},{shape:'box',color:3},null]
  })
  const {page}=await open(t,initial)
  await enterEndless(page)
  await grab(page,'0')
  let m=await metrics(page)
  let point=mousePoint(m,'pair',3.1,2.2)
  await page.mouse.move(point.x,point.y,{steps:4})
  await page.mouse.move(m.left+m.width/2,m.bottom+20,{steps:2})
  await page.mouse.up()
  let saved=await read(page)
  assert.deepEqual(saved.board,Array(64).fill(0))
  assert.deepEqual(saved.tray,initial.tray)
  assert.equal(saved.score,0)

  await grab(page,'0')
  m=await metrics(page)
  point=mousePoint(m,'pair',3.1,2.2)
  await page.mouse.move(point.x,point.y,{steps:4})
  await page.evaluate(()=>{
    const {target,id}=window.capture
    target.dispatchEvent(new PointerEvent('pointercancel',{
      pointerId:id,bubbles:true,isPrimary:true,pointerType:'mouse'
    }))
  })
  await page.mouse.up()
  saved=await read(page)
  assert.deepEqual(saved.board,Array(64).fill(0))
  assert.deepEqual(saved.tray,initial.tray)
  assert.equal(saved.score,0)
})

test('AC31 touch lift is centered, full-size, gap-limited and has no grow animation',async t=>{
  for(const viewport of [{width:390,height:844},{width:360,height:640}]){
    const initial=gameState({shape:'bar',color:2,tray:[{shape:'bar',color:2},null,null]})
    const {page,context}=await open(t,initial,{viewport,touch:true})
    await enterEndless(page,true)
    const m=await metrics(page)
    const slot=await page.locator('[data-slot="0"]').boundingBox()
    const session=await context.newCDPSession(page)
    const fingerX=m.left+m.width/2
    const fingerY=m.top+m.height*.25
    await session.send('Input.dispatchTouchEvent',{
      type:'touchStart',touchPoints:[{x:slot.x+slot.width/2,y:slot.y+slot.height/2,id:1}]
    })
    await session.send('Input.dispatchTouchEvent',{
      type:'touchMove',touchPoints:[{x:fingerX,y:fingerY,id:1}]
    })
    const ghost=page.locator('.ghost')
    assert.equal(await ghost.count(),1)
    const box=await ghost.boundingBox()
    assert.ok(box,'ghost should have a box')
    assert.ok(Math.abs(box.x+box.width/2-fingerX)<=1,
      `center off by ${box.x+box.width/2-fingerX} at ${viewport.width}x${viewport.height}`)
    const gap=Math.min(Math.min(84,Math.max(48,1.5*m.unit)),Math.max(0,m.innerHeight-m.bottom-26))
    assert.ok(Math.abs((fingerY-(box.y+box.height))-gap)<=1.5,
      `gap ${fingerY-(box.y+box.height)} expected ${gap} at ${viewport.width}x${viewport.height}`)
    assert.ok(Math.abs(box.width-3*m.unit)<=1,
      `ghost width ${box.width} expected ${3*m.unit}`)
    const forbidden=await ghost.evaluate(el=>el.getAnimations()
      .flatMap(animation=>animation.effect.getKeyframes())
      .flatMap(frame=>['scale','transform','width'].filter(prop=>Object.hasOwn(frame,prop))))
    assert.deepEqual(forbidden,[],'ghost should not grow in')
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await context.close()
  }
})

test('AC31 lift geometry reaches row eight on short phones',async t=>{
  for(const viewport of [{width:360,height:640},{width:320,height:568}]){
    const initial=gameState({shape:'pair',color:2,tray:[{shape:'pair',color:2},null,null]})
    const {page,context}=await open(t,initial,{viewport,touch:true})
    await enterEndless(page,true)
    const m=await metrics(page)
    const slot=await page.locator('[data-slot="0"]').boundingBox()
    const session=await context.newCDPSession(page)
    const gap=Math.min(Math.min(84,Math.max(48,1.5*m.unit)),Math.max(0,m.innerHeight-m.bottom-26))
    const fingerX=m.left+m.unit
    const fingerY=m.bottom+gap
    assert.ok(fingerY<=m.innerHeight,'finger should stay in the viewport')
    await session.send('Input.dispatchTouchEvent',{
      type:'touchStart',touchPoints:[{x:slot.x+slot.width/2,y:slot.y+slot.height/2,id:1}]
    })
    await session.send('Input.dispatchTouchEvent',{
      type:'touchMove',touchPoints:[{x:fingerX,y:fingerY,id:1}]
    })
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    const saved=await read(page)
    const expected=Array(64).fill(0)
    expected[7*8]=2
    expected[7*8+1]=2
    assert.deepEqual(saved.board,expected)
    assert.equal(saved.score,10)
    await context.close()
  }
})

test('AC31 touch placements require more than three pixels of travel',async t=>{
  const initial=gameState({shape:'pair',color:2,tray:[{shape:'pair',color:2},null,null]})
  const {page,context}=await open(t,initial,{viewport:{width:360,height:640},touch:true})
  await enterEndless(page,true)
  const slot=await page.locator('[data-slot="0"]').boundingBox()
  const session=await context.newCDPSession(page)
  const startX=slot.x+slot.width/2
  const startY=slot.y+8
  const touch=async(type,x,y)=>session.send('Input.dispatchTouchEvent',{
    type,...(type==='touchEnd'?{touchPoints:[]}:{touchPoints:[{x,y,id:1}]})
  })
  await touch('touchStart',startX,startY)
  await touch('touchEnd')
  let saved=await read(page)
  assert.deepEqual(saved.board,Array(64).fill(0))
  assert.deepEqual(saved.tray,initial.tray)
  assert.equal(saved.score,0)

  await touch('touchStart',startX,startY)
  await touch('touchMove',startX+2,startY)
  await touch('touchEnd')
  saved=await read(page)
  assert.deepEqual(saved.board,Array(64).fill(0))
  assert.deepEqual(saved.tray,initial.tray)
  assert.equal(saved.score,0)
})
