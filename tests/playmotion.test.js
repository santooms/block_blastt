import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {browserTest,skipIntro} from '../fixtures.js'
import {startLevel,playLevel} from '../src/engine.js'
import {SHAPES} from '../src/catalog.js'

// Level 1 data changes with campaign layouts. Find a non-clearing first move
// and a second move that clears exactly one line, as [slot,row,col,shape].
function levelOnePlan(){
  const run=startLevel(1)
  const lines=e=>e.rows.length+e.cols.length
  for(const s of [0,1,2])for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const a=playLevel(run,s,r,c)
    if(!a||lines(a.event))continue
    for(const s2 of [0,1,2])for(let r2=0;r2<8;r2++)for(let c2=0;c2<8;c2++){
      const b=playLevel(a.run,s2,r2,c2)
      if(b&&lines(b.event)===1)return [[s,r,c,run.tray[s].shape],[s2,r2,c2,a.run.tray[s2].shape]]
    }
  }
  throw new Error('level 1 has no two-move single clear')
}
// The mouse centers the piece, so aim at the middle of its footprint.
function aim(b,[,row,col,shape]){
  const cells=SHAPES[shape]
  const w=Math.max(...cells.map(p=>p[1]))+1, h=Math.max(...cells.map(p=>p[0]))+1
  return [b.x+(col+w/2)*b.width/8,b.y+(row+h/2)*b.height/8]
}

const evidence=process.env.BURST_EVIDENCE
const moving=(page,selector)=>page.locator(selector).evaluateAll(nodes=>nodes.some(el=>
  el.getAnimations({subtree:true}).some(a=>a.playState==='running' && !a.effect.target.closest('.gem,#overlay'))))

async function start(t,options={},memory=8,cores=8){
  const {page,url}=await browserTest(t,{viewport:{width:1366,height:768},serviceWorkers:'block',...options})
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  await page.addInitScript(([memory,cores])=>{
    Object.defineProperty(navigator,'deviceMemory',{value:memory})
    Object.defineProperty(navigator,'hardwareConcurrency',{value:cores})
  },[memory,cores])
  await page.goto(url)
  await skipIntro(page)
  return page
}

async function settle(page,selector='.play'){
  await page.locator(selector).evaluate(el=>{
    for(const a of el.getAnimations({subtree:true})){
      if(a.effect.getTiming().iterations!==1) throw Error(a.animationName+' repeats')
      a.finish()
    }
  })
  assert.deepEqual(await page.locator(selector).evaluate(el=>
    el.getAnimations({subtree:true}).map(a=>a.animationName)),[])
}

async function pass(page,names){
  const running=await page.locator('.play').evaluate(el=>el.getAnimations({subtree:true})
    .filter(a=>a.playState==='running').map(a=>{
      if(a.effect.getTiming().iterations!==1) throw Error(a.animationName+' repeats')
      if(a.animationName==='orbit' && (a.effect.getTiming().delay!==0 || a.effect.getTiming().duration!==7200))
        throw Error('Each light must travel a full lap')
      if(a.animationName) for(const frame of a.effect.getKeyframes()){
        for(const key of Object.keys(frame)){
          if(!['offset','computedOffset','easing','composite','opacity','transform'].includes(key))
            throw Error(a.animationName+' animates '+key)
        }
      }
      return a.animationName
    }))
  for(const name of names) assert.ok(running.includes(name),name+' missing from '+running)
  assert.equal(running.filter(name=>name==='orbit').length,2)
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
  await pass(page,['deal-in','polish','prize-light','prize-flash','prize-spark','score-slide'])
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
    el.getAnimations({subtree:true}).filter(a=>['next-segment','next-glow'].includes(a.animationName) &&
      a.playState==='running' && a.effect.getTiming().duration===1650 &&
      a.effect.getTiming().iterations===1 && a.effect.getKeyframes().some(k=>
        k.opacity===(a.animationName==='next-segment'?'0':'1')))
      .map(a=>a.effect.pseudoElement).sort())
  assert.deepEqual(await pulse(),['::after','::before'])
  await pass(page,['gauge-sheen','next-segment','next-glow','polish'])
  await settle(page)
  const b=await page.locator('#board').boundingBox()
  const plan=levelOnePlan()
  await page.locator('[data-slot="'+plan[0][0]+'"]').hover()
  assert.ok(await page.locator('.tray').evaluate(el=>el.getAnimations({subtree:true})
    .some(a=>a.animationName==='pickup-rays' && a.effect.getTiming().duration===1250)))
  await settle(page,'.tray')
  await page.mouse.down()
  await page.mouse.move(...aim(b,plan[0]))
  await page.mouse.up()
  await pass(page,['gauge-sheen','next-segment','next-glow','polish'])
  assert.deepEqual(await pulse(),['::after','::before'])
  await page.locator('[data-slot="'+plan[1][0]+'"]').hover()
  await page.mouse.down()
  const [x,y]=aim(b,plan[1])
  await page.mouse.move(x,y)
  assert.equal(await page.locator('.projection .lit').count(),8)
  const sweep=await moving(page,'.projection')
  if(evidence) await page.screenshot({path:join(evidence,'line-preview.png')})
  await pass(page,['charged-line','aim-pulse'])
  await settle(page,'.projection')
  await page.mouse.move(x+1,y)
  assert.equal(await moving(page,'.projection'),false)
  assert.ok(await page.locator('.projection .lit').evaluateAll(cells=>cells.length===8 &&
    cells.every(c=>getComputedStyle(c).boxShadow!=='none') &&
    cells.some(c=>c.firstChild && getComputedStyle(c,'::after').boxShadow!=='none')))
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
    const unit=b.width/8
    const viewport=await page.evaluate(()=>innerHeight)
    const gap=Math.min(Math.min(84,Math.max(48,1.5*unit)),Math.max(0,viewport-(b.y+b.height)-26))
    await touch('touchMove',b.x+b.width*7.5/8,b.y+(row+1)*unit+gap)
    await touch('touchEnd')
  }
  await play()
  await settle(page)
  await session.send('Animation.enable')
  await session.send('Animation.setPlaybackRate',{playbackRate:0})
  await page.clock.runFor(await page.evaluate(()=> (16-performance.now()%16)%16))
  await drop(0,0)
  await page.clock.runFor(96)
  const pixels=()=>page.locator('.burst-layer canvas').evaluate(c=>c.toDataURL())
  const frozen=await pixels()
  await page.clock.runFor(16)
  assert.ok(frozen===await pixels(),'first clear holds its effect for a beat')
  await pass(page,['polish','prize-spark'])
  const first=await page.locator('.well').evaluateHandle(el=>el.getAnimations({subtree:true}).find(a=>a.animationName==='orbit'))
  await drop(1,1)
  await pass(page,['polish','prize-spark'])
  assert.equal(await page.evaluate(a=>a.playState,first),'idle')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('burst-grid.v1')).score),160)
  assert.equal(await page.locator('.burst-combo').textContent(),'COMBO ×2')
  await page.clock.runFor(190)
  if(evidence){
    await page.locator('.burst-layer').evaluate(el=>{
      for(const a of el.getAnimations({subtree:true})) a.currentTime=190
    })
    await page.screenshot({path:join(evidence,'combo.png')})
  }
  await drop(2,3)
  await pass(page,['deal-in','polish','prize-spark'])
  assert.deepEqual(await page.evaluate(()=>pulses),[18,28,8])
  assert.equal(await page.locator('.well').evaluate(el=>el.getAnimations().some(a=>a.id==='clear-kick')),false)
  assert.ok(await page.locator('#board .gem').evaluateAll(tiles=>tiles.some(el=>el.getAnimations().some(a=>a.effect.getTiming().duration===155))))
  await page.clock.runFor(500)
  assert.equal(await page.locator('.burst-layer > *').count(),0)
  await page.clock.runFor(3000)
  await pass(page,['score-slide'])
  assert.equal(await page.locator('#score i').evaluate(el=>el.getAnimations({subtree:true}).length),1)
  await settle(page)
  await session.send('Animation.setPlaybackRate',{playbackRate:1})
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

for(const [memory,cores,motion] of [[2,8,'no-preference'],[8,4,'no-preference'],[8,8,'reduce']]){
  test('static play and held decoration at '+[memory,cores,motion],async t=>{
    const page=await start(t,{reducedMotion:motion},memory,cores)
    const still=async()=>assert.deepEqual(await page.locator('.play').evaluate(el=>
      el.getAnimations({subtree:true}).filter(a=>a.animationName).map(a=>a.animationName)),[])
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    await click('Endless')
    await still()
    await page.locator('[data-slot="0"]').hover()
    await page.mouse.down()
    await page.locator('#board').hover()
    await page.mouse.up()
    await page.clock.runFor(1500)
    assert.ok(Number(await page.locator('#score').textContent())>0)
    await still()
    await click('Home')
    await click('Levels')
    await click('Play Level 1')
    await still()
    const b=await page.locator('#board').boundingBox()
    const plan=levelOnePlan()
    for(const i of [0,1]){
      await page.locator('[data-slot="'+plan[i][0]+'"]').hover()
      await still()
      await page.mouse.down()
      await page.mouse.move(...aim(b,plan[i]))
      if(i) assert.equal(await page.locator('.projection .lit').count(),8)
      await still()
      await page.mouse.up()
      await still()
    }
    assert.equal(await page.locator('#line-progress').textContent(),'1 / 2')
  })
}
