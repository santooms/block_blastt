import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {browserTest,skipIntro} from '../fixtures.js'

const evidence=process.env.BURST_EVIDENCE
const moving=(page,selector)=>page.locator(selector).evaluateAll(nodes=>nodes.some(el=>
  el.getAnimations({subtree:true}).some(a=>a.playState==='running' && !a.effect.target.closest('.gem,#overlay'))))

async function start(t,options={}){
  const {page,url}=await browserTest(t,{viewport:{width:1366,height:768},serviceWorkers:'block',...options})
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  await page.goto(url)
  await skipIntro(page)
  return page
}

test('fresh deal, board edge and crown move independently of gem polish on a phone',async t=>{
  const page=await start(t,{viewport:{width:360,height:640},hasTouch:true})
  await page.getByRole('button',{name:'Endless',exact:true}).tap()
  const state=async()=>({
    board:await moving(page,'.well'),
    tray:await moving(page,'.tray'),
    crown:await moving(page,'small')
  })
  const fresh=await state()
  await page.clock.runFor(850)
  if(evidence) await page.screenshot({path:join(evidence,'phone-endless.png')})
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.deepEqual(await state(),{board:false,tray:false,crown:false})
  assert.deepEqual(fresh,{board:true,tray:true,crown:true})
})

test('snapped line preview and progress have independent motion without committing a drag',async t=>{
  const page=await start(t)
  await page.getByRole('button',{name:'Levels',exact:true}).click()
  await page.getByRole('button',{name:'Play Level 1'}).click()
  const meter=await moving(page,'.progress')
  const pulse=()=>page.locator('.meter').evaluate(el=>
    el.getAnimations({subtree:true}).filter(a=>a.animationName==='next-segment' &&
      a.playState==='running' && a.effect.getTiming().duration===1650 &&
      a.effect.getTiming().iterations===Infinity && a.effect.getKeyframes().some(k=>k.opacity==='0'))
      .map(a=>a.effect.pseudoElement).sort())
  assert.deepEqual(await pulse(),['::after','::before'])
  const b=await page.locator('#board').boundingBox()
  await page.locator('[data-slot="0"]').hover()
  await page.mouse.down()
  await page.mouse.move(b.x+b.width/8,b.y+7*b.height/8)
  await page.mouse.up()
  await page.locator('[data-slot="1"]').hover()
  await page.mouse.down()
  await page.mouse.move(b.x+3*b.width/8,b.y+7*b.height/8)
  assert.equal(await page.locator('.projection .lit').count(),8)
  const sweep=await moving(page,'.projection')
  if(evidence) await page.screenshot({path:join(evidence,'line-preview.png')})
  await page.mouse.move(0,0)
  await page.mouse.up()
  assert.equal(await page.locator('.projection > div').count(),0)
  assert.equal(await page.locator('#line-progress').textContent(),'0 / 2')
  assert.deepEqual({meter,sweep},{meter:true,sweep:true})
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.deepEqual(await pulse(),[])
})

test('touch feedback commits during hit stop, cancels shake and respects motion and sound',async t=>{
  const page=await start(t,{viewport:{width:360,height:646},hasTouch:true,isMobile:true,deviceScaleFactor:3})
  await page.addInitScript(()=>{
    window.pulses=[]
    navigator.vibrate=ms=>pulses.push(ms)
    localStorage.setItem('burst-grid.v1',JSON.stringify({
      version:1,board:Array.from({length:64},(_,i)=>i<16 && i%8<7?2:0),
      score:0,best:0,streak:0,sound:true,over:false,tray:[1,2,3].map(color=>({color,shape:'dot'}))
    }))
  })
  const session=await page.context().newCDPSession(page)
  const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y}]})
  const play=async()=>{
    await page.reload()
    await skipIntro(page)
    await page.locator('.mode.endless').tap()
    await page.clock.runFor(850)
  }
  async function drop(slot,row){
    const s=await page.locator('[data-slot="'+slot+'"]').boundingBox()
    await touch('touchStart',s.x+s.width/2,s.y+s.height/2)
    const b=await page.locator('#board').boundingBox()
    await touch('touchMove',b.x+b.width*7.5/8,b.y+(row+1)*b.width/8+22)
    await touch('touchEnd')
  }
  await play()
  await drop(0,0)
  await page.clock.runFor(96)
  const pixels=()=>page.locator('.burst-layer canvas').evaluate(c=>c.toDataURL())
  const frozen=await pixels()
  await page.clock.runFor(16)
  assert.ok(frozen===await pixels(),'first clear holds its effect for a beat')
  await drop(1,1)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('burst-grid.v1')).score),160)
  assert.equal(await page.locator('.burst-combo').textContent(),'COMBO ×2')
  await page.clock.runFor(190)
  if(evidence)await page.screenshot({path:join(evidence,'combo.png')})
  await drop(2,3)
  assert.deepEqual(await page.evaluate(()=>pulses),[18,28,8])
  assert.equal(await page.locator('.well').evaluate(el=>el.getAnimations().some(a=>a.id==='clear-kick')),false)
  assert.ok(await page.locator('#board .gem').evaluateAll(tiles=>tiles.some(el=>el.getAnimations().some(a=>a.effect.getTiming().duration===155))))
  await page.clock.runFor(500)
  assert.equal(await page.locator('.burst-layer > *').count(),0)
  await play()
  await page.getByRole('button',{name:'Sound on'}).tap()
  await drop(0,0)
  assert.deepEqual(await page.evaluate(()=>pulses),[])
  await page.emulateMedia({reducedMotion:'reduce'})
  await play()
  await drop(0,0)
  assert.deepEqual(await page.evaluate(()=>pulses),[])
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('burst-grid.v1')).score),55)
})
