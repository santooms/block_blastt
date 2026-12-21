import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest} from '../fixtures.js'
import {MATCH3_LEVELS} from '../src/match3/levels.js'

// Letters: f flame 0, m moon 1, s star 2, n note 3, g gold 4. Uppercase = tier 2.
const FAMILIES='fmsng'
function parse(rows){
  return rows.join('').split('').map(ch=>({family:FAMILIES.indexOf(ch.toLowerCase()),tier:ch===ch.toUpperCase()?2:1}))
}
const A=['fmsnfmsn','snfmsnfm','fmsnfmsn','snmgnsfm','fmsnfmsn','snfmsnfm','fmsnfmsn','smnfsmnf']

async function open(t,reduced=false){
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},reducedMotion:reduced?'reduce':'no-preference'})
  page.setDefaultTimeout(2500)
  await page.clock.install({time:new Date('2025-01-01T12:00Z')})
  await page.goto(url+'harness.html')
  await page.evaluate(()=>new Promise(done=>{
    let loading=2
    for(const href of ['./style.css','./src/match3/match3.css']){
      const link=document.createElement('link')
      link.rel='stylesheet'; link.href=href; link.onload=()=>--loading||done()
      document.head.append(link)
    }
    const box=document.createElement('div')
    box.id='m3host'; box.style.cssText='width:390px;height:700px;container-type:size'
    document.body.append(box)
  }))
  return page
}

async function mount(page,{rows=null,extra={},values=[],seed=11,reduced=false,still=false,shineValues=null,shineSeed=17,level=null,isFinal=false,onNext=false,onMap=false,hint=false}={}){
  await page.evaluate(async ({rows,extra,values,seed,reduced,still,shineValues,shineSeed,level,isFinal,onNext,onMap,hint})=>{
    const {mountMatch3}=await import('./src/match3/view.js')
    const FAMILIES='fmsng'
    const parse=rows=>rows.join('').split('').map(ch=>({family:FAMILIES.indexOf(ch.toLowerCase()),tier:ch===ch.toUpperCase()?2:1}))
    function lcg(seed){
      return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
    }
    function scripted(values,seed=11){
      let i=0
      const rest=lcg(seed)
      return ()=>i<values.length?values[i++]:rest()
    }
    window.cues=[]
    window.waveArgs=[]
    window.praiseArgs=[]
    window.nextCalls=0
    window.mapCalls=0
    const audio=new Proxy({},{get:(_,name)=>(...args)=>{window.cues.push(name);if(name==='m3Wave')window.waveArgs.push(args);if(name==='praise')window.praiseArgs.push(args[0])}})
    const state=rows?{version:1,board:parse(rows),score:0,moves:20,target:600,phase:'playing',secured:false,...extra}:undefined
    const shineRng=shineValues?scripted(shineValues,shineSeed):lcg(shineSeed)
    const options={audio,sound:true,rng:scripted(values,seed),reducedMotion:reduced,still,shineRng,state,level,isFinal}
    if(hint) options.hint={shouldShow:()=>true,markShown:()=>{},markDone:()=>{}}
    if(onNext) options.onNext=()=>{window.nextCalls++}
    if(onMap) options.onMap=()=>{window.mapCalls++}
    window.view=mountMatch3(document.querySelector('#m3host'),options)
  },{rows,extra,values,seed,reduced,still,shineValues,shineSeed,level,isFinal,onNext,onMap,hint})
}

async function centre(page,i){
  const box=await page.locator('.m3-board').boundingBox()
  return [box.x+(i%8+.5)*box.width/8,box.y+(Math.floor(i/8)+.5)*box.height/8]
}

async function drag(page,from,to){
  const a=await centre(page,from)
  const b=await centre(page,to)
  await page.mouse.move(...a)
  await page.mouse.down()
  await page.mouse.move(...b,{steps:6})
  await page.mouse.up()
  await page.clock.runFor(3000)
}

const left=page=>page.locator('.m3-moves').getAttribute('data-left')
const score=async page=>(await page.locator('.m3-score').textContent()).trim()
const cues=page=>page.evaluate(()=>window.cues)

async function expectFamilies(page,rows){
  const board=parse(rows)
  for(let i=0;i<64;i++){
    const family=await page.locator('.m3-token[data-cell="'+i+'"]').getAttribute('data-family')
    assert.equal(Number(family),board[i].family,'cell '+i)
  }
}

test('M3 view deals the injected seed into 64 tokens with a readable HUD',async t=>{
  const page=await open(t)
  await mount(page,{rows:null,values:[],seed:5})
  assert.equal(await page.locator('.m3-token').count(),64)
  const board=page.locator('.m3-board')
  assert.equal(await board.getAttribute('aria-label'),'Match-3 board')
  assert.equal(await board.getAttribute('tabindex'),'0')
  assert.equal(await left(page),'20')
  assert.equal(await score(page),'0 / 600')
  const expected=await page.evaluate(async()=>{
    const {fresh}=await import('./src/match3/engine.js')
    function lcg(seed){
      return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
    }
    return fresh(lcg(5)).board
  })
  for(let i=0;i<64;i++){
    const token=page.locator('.m3-token[data-cell="'+i+'"]')
    assert.equal(Number(await token.getAttribute('data-family')),expected[i].family,'cell '+i+' family')
    assert.equal(Number(await token.getAttribute('data-tier')),expected[i].tier,'cell '+i+' tier')
  }
})

test('Fresh deals rise bottom up, pause and replay without delaying input',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page)
  const poses=()=>page.evaluate(()=>[0,56].map(i=>{
    const el=document.querySelector(`.m3-token[data-cell="${i}"]`)
    return [el.style.opacity,el.style.transform]
  }))
  await page.clock.runFor(100)
  const early=await poses()
  assert.equal(early[0][0],'0')
  assert.equal(early[1][0],'1')
  assert.ok(Number(early[1][1].split('scale(')[1].split(')')[0])>1)
  await page.evaluate(()=>window.view.pause())
  await page.clock.runFor(1200)
  assert.deepEqual(await poses(),early)
  await page.evaluate(()=>window.view.resume())
  await page.clock.runFor(1100)
  assert.deepEqual(await poses(),[['',''],['','']])
  await page.evaluate(()=>window.view.restart())
  assert.equal((await poses())[0][0],'0')
  await page.mouse.move(...await centre(page,0))
  await page.mouse.down()
  assert.deepEqual(await poses(),[['',''],['','']])
  assert.equal(await page.locator('.m3-token.held').count(),1)
  await page.mouse.up()
})

test('M3-14 uses the painted sheet, static fill and shared edge lights',async t=>{
  const page=await open(t)
  await mount(page,{rows:['FMSNfmsn',...A.slice(1)]})
  const lighting=()=>page.evaluate(()=>{
    const css=(selector,pseudo)=>getComputedStyle(document.querySelector(selector),pseudo)
    const gloss=i=>css(`[data-cell="${i}"] .m3-gloss`,'::before')
    return {
      fill:css('.m3-fill').animationName,
      frame:css('.m3-frame.well','::before').animationName,
      gloss:gloss(0).animationName,
      shine:document.querySelectorAll('.m3-token.shine').length
    }
  })
  const sheet=await page.evaluate(async()=>{
    const positions=Array.from({length:9},(_,i)=>{
      const cell=i===8?27:i
      const style=getComputedStyle(document.querySelector(`.m3-token[data-cell="${cell}"]`))
      return [style.backgroundPositionX,style.backgroundPositionY,style.backgroundSize,style.backgroundImage]
    })
    const img=new Image()
    img.src=new URL('./art/match3-discs.png',location.href).href
    await img.decode()
    return {width:img.naturalWidth,height:img.naturalHeight,positions,url:img.src}
  })
  assert.deepEqual([sheet.width,sheet.height],[640,256])
  const expected=[['0%','100%'],['25%','100%'],['50%','100%'],['75%','100%'],
    ['0%','0%'],['25%','0%'],['50%','0%'],['75%','0%'],['100%','0%']]
  assert.deepEqual(sheet.positions,expected.map(pos=>[...pos,'500% 200%',`url("${sheet.url}")`]))
  assert.deepEqual(await lighting(),{fill:'none',frame:'edge-run',gloss:'none',shine:0})
  await page.mouse.move(...await centre(page,0))
  assert.equal(await page.locator('.m3-token.lit .m3-gloss').count(),1)
  assert.equal(await page.locator('.m3-col').isVisible(),true)
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.deepEqual(await lighting(),{fill:'none',frame:'none',gloss:'none',shine:0})
})

test('M3-03 M3-04 a valid drag spends one move and scores',async t=>{
  const page=await open(t)
  await mount(page,{rows:A,extra:{},values:[0.95,0.3,0.7],seed:11})
  await drag(page,29,26)
  assert.equal(await left(page),'19')
  assert.equal(await score(page),'30 / 600')
  assert.equal(await page.locator('.m3-token[data-cell="18"]').getAttribute('data-family'),'4')
  const played=await cues(page)
  assert.ok(played.includes('m3Pickup'))
  assert.ok(played.includes('m3Wave'))
  assert.ok(!played.includes('m3Pop'))
})

test('M3-03 a nonmatching drop snaps back with the Burst Grid return sound and costs nothing',async t=>{
  const page=await open(t)
  await mount(page,{rows:A})
  await drag(page,29,28)
  assert.equal(await left(page),'20')
  assert.equal(await score(page),'0 / 600')
  await expectFamilies(page,A)
  assert.ok((await cues(page)).includes('returnPiece'))
  assert.ok(!(await cues(page)).includes('m3Thud'))
})

test('M3-02 a tap is free and silent',async t=>{
  const page=await open(t)
  await mount(page,{rows:A})
  const [x,y]=await centre(page,29)
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20')
  await expectFamilies(page,A)
  assert.ok(!(await cues(page)).includes('m3Thud'))
})

test('M3-03 a drop outside the board is free and silent',async t=>{
  const page=await open(t)
  await mount(page,{rows:A})
  const [x,y]=await centre(page,29)
  const box=await page.locator('.m3-board').boundingBox()
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x,box.y-60,{steps:6})
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20')
  await expectFamilies(page,A)
  assert.ok(!(await cues(page)).includes('m3Thud'))
  assert.ok(!(await cues(page)).includes('returnPiece'))
})

test('M3-01 the live deal plays the shared intro and a press cancels it',async t=>{
  const page=await open(t)
  // Hold the clock so the 1,100 ms deal is still running when the press lands.
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:null,values:[],seed:5})
  assert.deepEqual(await cues(page),['intro'])
  const [x,y]=await centre(page,29)
  await page.mouse.move(x,y)
  await page.mouse.down()
  const played=await cues(page)
  assert.ok(played.indexOf('cancelIntro')>0)
  assert.ok(played.indexOf('cancelIntro')<played.indexOf('m3Pickup'))
  await page.mouse.up()
})

test('M3-01 reduced motion deals without the intro',async t=>{
  const page=await open(t,true)
  await mount(page,{rows:null,values:[],seed:5,reduced:true})
  assert.ok(!(await cues(page)).includes('intro'))
})

test('M3-01 an injected board renders without the intro',async t=>{
  const page=await open(t)
  await mount(page,{rows:A})
  assert.ok(!(await cues(page)).includes('intro'))
})

test('M3-18 each wave shows a Burst Grid praise label that clears itself',async t=>{
  const page=await open(t)
  await mount(page,{rows:A,extra:{},values:[0.95,0.3,0.7],seed:11})
  const a=await centre(page,29)
  const b=await centre(page,26)
  await page.mouse.move(...a)
  await page.mouse.down()
  await page.mouse.move(...b,{steps:6})
  await page.mouse.up()
  await page.clock.runFor(200)
  const label=page.locator('.m3-frame .burst-layer .burst-label.burst-praise')
  assert.equal(await label.count(),1)
  const text=await label.textContent()
  assert.ok(['Good!','Great!','Amazing!'].includes(text),text)
  assert.equal(await label.getAttribute('data-face'),text)
  await page.clock.runFor(3000)
  assert.equal(await label.count(),0)
})

test('M3-18 reduced motion shows no praise label',async t=>{
  const page=await open(t,true)
  await mount(page,{rows:A,extra:{},values:[0.95,0.3,0.7],seed:11,reduced:true})
  const a=await centre(page,29)
  const b=await centre(page,26)
  await page.mouse.move(...a)
  await page.mouse.down()
  await page.mouse.move(...b,{steps:6})
  await page.mouse.up()
  await page.clock.runFor(100)
  assert.equal(await page.locator('.burst-praise').count(),0)
  assert.ok((await cues(page)).includes('m3Wave'))
})

test('M3 keyboard picks up, moves and releases from cell 0',async t=>{
  const page=await open(t)
  await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11})
  await page.locator('.m3-board').focus()
  for(let i=0;i<3;i++) await page.keyboard.press('ArrowDown')
  for(let i=0;i<5;i++) await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  for(let i=0;i<3;i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await page.clock.runFor(3000)
  assert.equal(await left(page),'19')
  assert.equal(await score(page),'30 / 600')
})

test('M3 8x8 keyboard ArrowDown stops at row 7 and bottom row 56..63 stays inside the board',async t=>{
  const page=await open(t)
  const rows=['fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm','fmsnfmsn','mmsmnfsn']
  await mount(page,{rows,values:[0.95,0.3,0.7],seed:11})
  const board=await page.locator('.m3-board').boundingBox()
  for(const i of [56,63]){
    const box=await page.locator('.m3-token[data-cell="'+i+'"]').boundingBox()
    assert.ok(box.y>=board.y-1&&box.y+box.height<=board.y+board.height+1,'cell '+i+' inside the board')
    assert.ok(Math.abs(box.y+box.height/2-(board.y+board.height*15/16))<=2,'cell '+i+' sits in row 7')
  }
  await page.locator('.m3-board').focus()
  for(let i=0;i<10;i++) await page.keyboard.press('ArrowDown')
  for(let i=0;i<2;i++) await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await page.clock.runFor(3000)
  assert.equal(await left(page),'19')
  assert.equal(await score(page),'30 / 600')
})

test('M3-08 shared banner precedes LEVEL FAILED with Retry and Home only',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A,extra:{moves:1},values:[0.95,0.3,0.7],seed:11})
  await page.mouse.move(...await centre(page,29))
  await page.mouse.down()
  await page.mouse.move(...await centre(page,26),{steps:6})
  await page.mouse.up()
  const banner=page.locator('.m3-frame > .no-moves[role="status"]')
  const panel=page.locator('.m3-panel')
  const sounds=async()=> (await cues(page)).filter(name=>['fail','almost','m3Fail'].includes(name))
  await page.clock.runFor(1900)
  assert.equal(await score(page),'30 / 600')
  assert.equal(await banner.textContent(),'Out of moves')
  assert.ok(await banner.isVisible())
  assert.equal(await banner.evaluate(el=>getComputedStyle(el).opacity),'1')
  assert.equal(await banner.evaluate(el=>el.getAnimations().find(a=>!a.animationName).effect.getTiming().duration),1100)
  assert.equal(await panel.count(),0)
  assert.deepEqual(await sounds(),['fail'])
  const elapsed=await banner.evaluate(el=>el.getAnimations().find(a=>!a.animationName).currentTime)
  await page.clock.runFor(Math.ceil(1100-elapsed)+48)
  assert.equal(await banner.count(),0)
  assert.equal(await page.locator('.shade.m3-result:not(.presented)[inert]').count(),1)
  assert.deepEqual(await sounds(),['fail'])
  await page.clock.runFor(160)
  assert.deepEqual(await sounds(),['fail','almost'])
  const heading=page.locator('.shade.presented[data-outcome="lost"] .m3-panel h2')
  assert.equal(await heading.textContent(),'LEVEL FAILED')
  // CSS animations run on the document timeline, independently of page.clock.
  const visible=await heading.evaluate(el=>{
    const entrance=el.getAnimations().find(a=>a.animationName==='miss')
    if(!getComputedStyle(el).animationName.split(', ').includes('miss'))return false
    entrance?.finish()
    const box=el.getBoundingClientRect()
    return box.width>0&&box.height>0&&box.top>=0&&box.bottom<=innerHeight&&
      el.checkVisibility({opacityProperty:true,visibilityProperty:true})&&
      getComputedStyle(el).opacity==='1'&&getComputedStyle(el.closest('.shade')).opacity==='1'
  })
  assert.ok(visible,'LEVEL FAILED must be visible after the miss animation')
  assert.ok(await panel.isVisible())
  assert.equal((await panel.textContent()).replace(/\s+/g,''),'LEVELFAILEDRetryHome')
  assert.deepEqual(await panel.locator('.action').allTextContents(),['Retry','Home'])
  assert.equal(await panel.locator('.action.alt[data-action="home"]').textContent(),'Home')
  const retry=panel.locator('.action:not(.alt)[data-m3="replay"]')
  assert.equal(await retry.textContent(),'Retry')
  assert.ok(await retry.isEnabled())
  await retry.click()
  await page.clock.runFor(1000)
  assert.equal(await panel.count(),0)
  assert.equal(await page.locator('.m3-board').evaluate(el=>el.inert),false)
  assert.equal(await left(page),'20')
  assert.equal(await score(page),'0 / 600')
})

test('M3-08 reduced motion keeps the banner static, pauses and respects mute',async t=>{
  const page=await open(t,true)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A,extra:{moves:1},values:[0.95,0.3,0.7],reduced:true})
  await page.evaluate(()=>window.view.setSound(false))
  await page.mouse.move(...await centre(page,29))
  await page.mouse.down()
  await page.mouse.move(...await centre(page,26))
  await page.mouse.up()
  await page.clock.runFor(200)
  const banner=page.locator('.no-moves')
  assert.equal(await banner.evaluate(el=>getComputedStyle(el).scale),'none')
  await page.evaluate(()=>window.view.pause())
  await page.clock.runFor(1500)
  assert.ok(await banner.isVisible())
  assert.equal(await page.locator('.m3-panel').count(),0)
  await page.evaluate(()=>window.view.resume())
  await page.clock.runFor(1100)
  assert.equal(await banner.count(),0)
  assert.equal(await page.locator('.shade.presented .m3-panel h2').textContent(),'LEVEL FAILED')
  assert.deepEqual(await cues(page),[])
})

test('M3-11 winning shows LEVEL PASSED! without numbers and with Replay, disabled Next and Home',async t=>{
  const page=await open(t)
  await mount(page,{rows:A,extra:{score:580,moves:5},values:[0.95,0.3,0.7],seed:11})
  await drag(page,29,26)
  const panel=page.locator('.shade.presented[data-outcome="won"] .m3-panel[role="dialog"]')
  assert.ok(await panel.isVisible())
  assert.equal(await panel.locator('h2').textContent(),'LEVEL PASSED!')
  assert.deepEqual(await panel.locator('.action').allTextContents(),['Replay','Next','Home'])
  assert.equal(await panel.locator('.action.alt').textContent(),'Home')
  assert.equal((await panel.textContent()).replace(/\s+/g,''),'LEVELPASSED!ReplayNextHome')
  assert.equal(await score(page),'610 / 600')
  assert.equal(await page.locator('.m3-play').evaluate(el=>el.inert),true)
  const replay=page.getByRole('button',{name:'Replay',exact:true})
  assert.equal(await replay.isEnabled(),true)
  assert.equal(await page.getByRole('button',{name:'Next',exact:true}).isDisabled(),true)
  assert.ok((await page.locator('.m3-panel [data-action="home"]').count())>0)
  await replay.click()
  await page.clock.runFor(1000)
  assert.equal(await panel.count(),0)
  assert.equal(await page.locator('.m3-play').evaluate(el=>el.inert),false)
  assert.equal(await left(page),'20')
  assert.equal(await score(page),'0 / 600')
})

test('M3-16 larger flights follow the rolling fill after the board unlocks',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A,extra:{score:300},values:[0.95,0.3,0.7]})
  await page.mouse.move(...await centre(page,29))
  await page.mouse.down()
  await page.mouse.move(...await centre(page,26))
  await page.mouse.up()
  const flights=page.locator('.m3-score-flight')
  await page.clock.runFor(600)
  assert.equal(await flights.count(),3)
  assert.ok(await flights.first().evaluate(el=>el.offsetWidth>el.parentElement.offsetWidth*.07))
  await page.mouse.move(...await centre(page,0))
  await page.mouse.down()
  assert.equal(await page.locator('.m3-token.held').count(),1)
  await page.mouse.up()
  const landing=()=>flights.first().evaluate(el=>{
    const box=el.getBoundingClientRect()
    const track=document.querySelector('.m3-track').getBoundingClientRect()
    const points=parseInt(document.querySelector('.m3-score').textContent,10)
    const edge=track.left+track.width*points/600
    return {points,miss:Math.abs(box.left+box.width/2-edge),dy:Math.abs(box.top+box.height/2-track.top-track.height/2)}
  })
  await page.clock.runFor(440)
  const first=await landing()
  await page.clock.runFor(48)
  const second=await landing()
  assert.ok(second.points>first.points)
  for(const pos of [first,second]) assert.ok(pos.miss<1&&pos.dy<1,JSON.stringify(pos))
  await page.clock.runFor(400)
  assert.equal(await flights.count(),0)
  assert.equal(await score(page),'330 / 600')
  assert.equal(await left(page),'19')
})

test('M3-17 reduced motion still credits the reward',async t=>{
  const page=await open(t,true)
  await mount(page,{reduced:true})
  await page.evaluate(()=>window.view.restart())
  assert.equal(await page.locator('.m3-token').evaluateAll(els=>els.every(el=>!el.style.transform&&!el.style.opacity)),true)
  await page.evaluate(()=>window.view.dispose())
  await mount(page,{rows:A,values:[0.95,0.3,0.7],reduced:true})
  await page.mouse.move(...await centre(page,29))
  await page.mouse.down()
  await page.mouse.move(...await centre(page,26),{steps:6})
  await page.mouse.up()
  await page.clock.runFor(200)
  assert.equal(await page.locator('.m3-fly').count(),0)
  await page.clock.runFor(2800)
  assert.equal(await score(page),'30 / 600')
  assert.equal(await left(page),'19')
})

test('Reduced motion credits both waves on the HUD',async t=>{
  const page=await open(t,true)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A,seed:11,reduced:true})
  await drag(page,29,26)
  assert.equal(await score(page),'60 / 600')
})

test('Release cell overrides the last preview before popping',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A})
  const held=await page.locator('.m3-token[data-cell="29"]').elementHandle()
  await page.mouse.move(...await centre(page,29))
  await page.mouse.down()
  await page.mouse.move(...await centre(page,28))
  const [clientX,clientY]=await centre(page,26)
  await page.locator('.m3-board').dispatchEvent('pointerup',{pointerId:1,clientX,clientY})
  assert.equal(await held.getAttribute('data-cell'),'26')
  await page.mouse.up()
})

test('Hover plays instantly once per new cell and resumes after cancel',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A})
  const ticks=async()=>(await cues(page)).filter(c=>c==='m3Hover').length
  const a=await centre(page,29)
  await page.mouse.move(...a)
  const first=await ticks()
  await page.mouse.move(a[0]+2,a[1])
  const same=await ticks()
  await page.mouse.move(...await centre(page,28))
  const next=await ticks()
  await page.mouse.move(...a)
  await page.mouse.down()
  await page.mouse.up()
  await page.mouse.move(a[0]+1,a[1])
  assert.deepEqual([first,same,next,await page.locator('.m3-row').isVisible()],[1,1,2,true])
})

test('Restart clears a pending snapback',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A})
  await page.mouse.move(...await centre(page,29))
  await page.mouse.down()
  await page.mouse.move(...await centre(page,28))
  await page.mouse.up()
  assert.equal(await page.locator('.m3-board.returning').count(),1)
  await page.evaluate(()=>window.view.restart())
  await page.clock.runFor(200)
  assert.equal(await page.locator('.m3-board.returning').count(),0)
})

test('Pausing silences the mode adapter and preserves mute on resume',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  const calls=await page.evaluate(async()=>{
    const {openMatch3}=await import('./src/match3/index.js')
    const calls=[]
    let enabled
    let seed=11
    const mode=openMatch3(document.querySelector('#m3host'),{
      rng:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32),
      createAudio:()=>({setSound:on=>{enabled=on},dispose(){}})
    })
    mode.pause()
    calls.push(enabled)
    mode.resume()
    calls.push(enabled)
    mode.setSound(false)
    mode.pause()
    calls.push(enabled)
    mode.resume()
    calls.push(enabled)
    mode.dispose()
    return calls
  })
  assert.deepEqual(calls,[false,true,false,false])
})

test('Only the second wave clears the warning and reveals the check',async t=>{
  const page=await open(t,true)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A,seed:11,reduced:true,extra:{score:550,moves:3}})
  await page.mouse.move(...await centre(page,29))
  await page.mouse.down()
  await page.mouse.move(...await centre(page,26))
  await page.mouse.up()
  const flags=()=>page.evaluate(()=>[
    window.cues.includes('m3Chord'),
    !document.querySelector('.m3-check').hidden,
    document.querySelector('.m3-moves').classList.contains('safe')
  ])
  await page.clock.runFor(160)
  assert.deepEqual(await flags(),[false,false,false])
  await page.clock.runFor(80)
  assert.deepEqual(await flags(),[true,true,true])
})

test('M3 passes seven distinct cells for a five-by-three T',async t=>{
  const page=await open(t)
  await mount(page,{rows:['mmsmmsfg','fnnsfngf','fmffmffs','mnmsfsms','sfgffsmn','nnsnsfgn','gffmfmfm','smnfsmnf']})
  await drag(page,12,20)
  assert.deepEqual(await page.evaluate(()=>window.waveArgs[0]),[0,1,[0],true,[],7])
})

test('quick flick swaps with the adjacent cell only',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11})
  const token=await page.locator('.m3-token[data-cell="29"]').elementHandle()
  const [x,y]=await centre(page,29)
  const box=await page.locator('.m3-board').boundingBox()
  const cw=box.width/8
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+cw*.6,y,{steps:2})
  await page.mouse.up()
  assert.equal(await token.getAttribute('data-cell'),'30')
  await page.clock.runFor(3000)
  assert.equal(await left(page),'19')
})

test('quick flick to a nonmatching neighbour snaps back with returnPiece',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A})
  const [x,y]=await centre(page,29)
  const box=await page.locator('.m3-board').boundingBox()
  const cw=box.width/8
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x-cw*.6,y,{steps:2})
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20')
  await expectFamilies(page,A)
  assert.ok((await cues(page)).includes('returnPiece'))
})

test('slow short drag is not a flick',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A})
  const [x,y]=await centre(page,29)
  const box=await page.locator('.m3-board').boundingBox()
  const cw=box.width/8
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+cw*.4,y,{steps:2})
  await page.clock.runFor(400)
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20')
  assert.ok(!(await cues(page)).includes('returnPiece'))
})

test('flick at the board edge is free and silent',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A})
  const [x,y]=await centre(page,0)
  const box=await page.locator('.m3-board').boundingBox()
  const cw=box.width/8
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x-cw*.6,y,{steps:2})
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20')
  await expectFamilies(page,A)
  assert.ok(!(await cues(page)).includes('returnPiece'))
})

test('lift-off jitter keeps the last glowing preview',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11})
  const [x,y]=await centre(page,29)
  const box=await page.locator('.m3-board').boundingBox()
  const ch=box.height/8
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.clock.runFor(400)
  const [tx,ty]=await centre(page,26)
  await page.mouse.move(tx,ty+ch*.4,{steps:6})
  await page.locator('.m3-board').dispatchEvent('pointerup',{pointerId:1,clientX:tx,clientY:ty+ch*.68})
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'19')
  assert.equal(await score(page),'30 / 600')
})

test('jitter beyond 0.3 cell still cancels',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11})
  const [x,y]=await centre(page,29)
  const box=await page.locator('.m3-board').boundingBox()
  const ch=box.height/8
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.clock.runFor(400)
  const [tx,ty]=await centre(page,26)
  await page.mouse.move(tx,ty+ch*.4,{steps:6})
  await page.locator('.m3-board').dispatchEvent('pointerup',{pointerId:1,clientX:tx,clientY:ty+ch*.8})
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20')
  await expectFamilies(page,A)
})


test('M3-13 moves number is white at 7+, yellow at 6-4, red at 3-0',async t=>{
  const page=await open(t)
  const colour=()=>page.evaluate(()=>getComputedStyle(document.querySelector('.m3-moves b')).color)
  const want={20:'rgb(255, 255, 255)',7:'rgb(255, 255, 255)',6:'rgb(255, 210, 58)',4:'rgb(255, 210, 58)',3:'rgb(255, 83, 103)',1:'rgb(255, 83, 103)'}
  let first=true
  for(const n of [20,7,6,4,3,1]){
    if(!first) await page.evaluate(()=>window.view.dispose())
    first=false
    await mount(page,{rows:A,extra:{moves:n}})
    assert.equal(await colour(),want[n],`moves ${n}`)
  }
  assert.equal(await page.locator('.m3-moves-label').isVisible(),true)
  assert.equal(await page.locator('.m3-moves-label').textContent(),'Moves')
})

test('M3-13 moves box has no frame, glow or pulse',async t=>{
  const page=await open(t)
  await mount(page,{rows:A,extra:{moves:2}})
  const style=await page.evaluate(()=>{
    const s=getComputedStyle(document.querySelector('.m3-moves'))
    return {outline:s.outlineStyle,shadow:s.boxShadow,border:s.borderTopStyle,animation:s.animationName}
  })
  assert.deepEqual(style,{outline:'none',shadow:'none',border:'none',animation:'none'})
})

test('M3-12 HUD has a gold divider between the bar and Moves',async t=>{
  const page=await open(t)
  await mount(page,{rows:A})
  const r=await page.evaluate(()=>{
    const box=s=>document.querySelector(s)?.getBoundingClientRect()
    return {track:box('.m3-track'),divider:box('.m3-divider'),moves:box('.m3-moves')}
  })
  assert.ok(r.divider,'divider exists')
  assert.ok(r.divider.left>=r.track.right)
  assert.ok(r.divider.right<=r.moves.left)
  assert.ok(Math.abs((r.track.top+r.track.bottom)/2-(r.moves.top+r.moves.bottom)/2)<=2)
})

test('S2c random periodic shine is bounded, pausable, still-safe and independent of gameplay rng',async t=>{
  const page=await open(t)
  const shineState=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.m3-token.shine')).map(el=>({
    family:el.dataset.family,
    lag:el.style.getPropertyValue('--shine-lag'),
    delay:getComputedStyle(el.querySelector('.m3-gloss'),'::before').animationDelay,
    animation:getComputedStyle(el.querySelector('.m3-gloss'),'::before').animationName
  })))
  const boardHash=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.m3-token'))
    .sort((a,b)=>Number(a.dataset.cell)-Number(b.dataset.cell))
    .map(el=>el.dataset.cell+':'+el.dataset.family+':'+el.dataset.tier).join('|'))

  // At rest there is no running gloss animation; after 8100 ms one staggered wave of up to three non-hourglass discs runs.
  await mount(page,{rows:A,seed:11,shineSeed:17})
  assert.equal((await shineState()).length,0)
  await page.clock.runFor(8100)
  const wave=await shineState()
  assert.ok(wave.length>=1&&wave.length<=3,'expected 1-3 shining tokens, got '+wave.length)
  assert.ok(wave.every(item=>item.family!=='4'),'hourglass must never shine')
  assert.ok(wave.every(item=>item.animation==='m3-shine'),JSON.stringify(wave))
  const asMs=value=>(value.endsWith('ms')?parseFloat(value):parseFloat(value)*1000)
  const lags=wave.map(item=>parseInt(item.lag)).sort((a,b)=>a-b)
  assert.deepEqual(lags,[0,100,200].slice(0,wave.length))
  assert.deepEqual(wave.map(item=>asMs(item.delay)).sort((a,b)=>a-b),lags)

  // Pause clears the active wave and produces none while paused; resume re-arms the calm schedule.
  await page.evaluate(()=>window.view.pause())
  assert.equal((await shineState()).length,0)
  assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('.m3-token')).every(el=>!el.style.getPropertyValue('--shine-lag'))),true)
  await page.clock.runFor(10000)
  assert.equal((await shineState()).length,0)
  await page.evaluate(()=>window.view.resume())
  await page.clock.runFor(8100)
  const resumed=await shineState()
  assert.ok(resumed.length>=1&&resumed.length<=3,'resume must re-arm shine')

  // Tapping a disc (no match) must not permanently kill the periodic shine.
  const [tapX,tapY]=await centre(page,29)
  await page.mouse.move(tapX,tapY)
  await page.mouse.down()
  await page.mouse.up()
  assert.equal((await shineState()).length,0)
  await page.clock.runFor(8100)
  const afterTap=await shineState()
  assert.ok(afterTap.length>=1&&afterTap.length<=3,'tap must re-arm shine')
  await page.evaluate(()=>window.view.dispose())

  // Weak devices suppress shine entirely.
  await mount(page,{rows:A,seed:11,shineSeed:23,still:true})
  assert.equal(await page.locator('#m3host.still').count(),1)
  await page.clock.runFor(10000)
  assert.equal((await shineState()).length,0)
  await page.evaluate(()=>window.view.dispose())

  // Reduced motion suppresses shine entirely.
  await mount(page,{rows:A,seed:11,shineSeed:29,reduced:true})
  await page.clock.runFor(10000)
  assert.equal((await shineState()).length,0)
  await page.evaluate(()=>window.view.dispose())

  // Gameplay rng is untouched by shine ticks: fresh deals match, and a move matches.
  await mount(page,{rows:null,values:[],seed:5,shineSeed:3})
  await page.clock.runFor(8100)
  const freshTicked=await boardHash()
  await page.evaluate(()=>window.view.dispose())
  await mount(page,{rows:null,values:[],seed:5,shineSeed:777})
  await page.clock.runFor(1500)
  const freshCalm=await boardHash()
  assert.equal(freshTicked,freshCalm)
  await page.evaluate(()=>window.view.dispose())

  await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11,shineSeed:5})
  await page.clock.runFor(8100)
  await drag(page,29,26)
  const movedTicked=await boardHash()
  const movedHud=await page.evaluate(()=>({left:document.querySelector('.m3-moves').dataset.left,score:document.querySelector('.m3-score').textContent}))
  await page.evaluate(()=>window.view.dispose())
  await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11,shineSeed:5555})
  await drag(page,29,26)
  const movedCalm=await boardHash()
  const movedHudCalm=await page.evaluate(()=>({left:document.querySelector('.m3-moves').dataset.left,score:document.querySelector('.m3-score').textContent}))
  assert.equal(movedTicked,movedCalm)
  assert.deepEqual(movedHud,movedHudCalm)
  assert.deepEqual(movedHud,{left:'19',score:'30 / 600'})
})

const V=['sgnmsfnn','gsfmffnm','fngffggn','fssnmsnm','nnsngfms','fmffmmfm','fgsnmnsm','smnfsmnf']
const INT=['mnsfsmgm','sgnmsfnn','gsfmffnm','fngffggn','fssnmsnm','nnsngfms','fmffmmfm','smnfsmnf']
const BOTH=['mffnsmns','snmsffnm','sffnmnsm','mnsfnmsn','sgmnsmns','mnsmnsmn','fgmnsmns','smnfsmnf']

async function touchEvent(page,type,x,y,pointerId=7){
  await page.evaluate(({type,x,y,pointerId})=>{
    const board=document.querySelector('.m3-board')
    if(!board._origCapture){
      board._origCapture=board.setPointerCapture.bind(board)
      board.setPointerCapture=id=>{try{board._origCapture(id)}catch{}}
    }
    board.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId,pointerType:'touch',button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y}))
  },{type,x,y,pointerId})
}

test('M3-02 flick overshoot 19->11->3 and skipped-sample 19->3 recover cell 11 for mouse and touch',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:V,values:[0.95,0.5,0.3],seed:11})
  const check=await page.evaluate(async rows=>{
    const {release}=await import('./src/match3/engine.js')
    const F='fmsng'
    const board=rows.join('').split('').map(ch=>({family:F.indexOf(ch.toLowerCase()),tier:ch===ch.toUpperCase()?2:1}))
    const st=()=>({version:1,board:board.map(d=>({...d})),score:0,moves:20,target:600,phase:'playing',secured:false})
    let seed=11
    const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
    return {r11:release(st(),19,11,rng).valid,r3:release(st(),19,3,rng).valid}
  },V)
  assert.deepEqual(check,{r11:true,r3:false})

  const cases=[
    {mode:'mouse',via11:true,ms:100},
    {mode:'mouse',via11:false,ms:100},
    {mode:'mouse',via11:false,ms:230},
    {mode:'touch',via11:true,ms:100},
    {mode:'touch',via11:false,ms:230}
  ]
  for(const c of cases){
    await page.evaluate(()=>window.view.dispose())
    await mount(page,{rows:V,values:[0.95,0.5,0.3],seed:11})
    const p19=await centre(page,19)
    const p11=await centre(page,11)
    const p3=await centre(page,3)
    if(c.mode==='mouse'){
      await page.mouse.move(...p19)
      await page.mouse.down()
      if(c.via11){
        await page.clock.runFor(Math.floor(c.ms/2))
        await page.mouse.move(...p11)
        await page.clock.runFor(c.ms-Math.floor(c.ms/2))
      }else{
        await page.clock.runFor(c.ms)
      }
      await page.mouse.move(...p3)
      assert.equal(await page.locator('.m3-token.valid').count(),4,`preview valid count (${JSON.stringify(c)})`)
      await page.mouse.up()
    }else{
      await touchEvent(page,'pointerdown',...p19)
      if(c.via11){
        await page.clock.runFor(Math.floor(c.ms/2))
        await touchEvent(page,'pointermove',...p11)
        await page.clock.runFor(c.ms-Math.floor(c.ms/2))
      }else{
        await page.clock.runFor(c.ms)
      }
      await touchEvent(page,'pointermove',...p3)
      assert.equal(await page.locator('.m3-token.valid').count(),4,`preview valid count (${JSON.stringify(c)})`)
      await touchEvent(page,'pointerup',...p3)
    }
    await page.clock.runFor(3000)
    assert.equal(await left(page),'19',JSON.stringify(c))
    assert.equal(await score(page),'40 / 600',JSON.stringify(c))
    assert.equal(await page.locator('.m3-token[data-cell="11"]').getAttribute('data-family'),'0',JSON.stringify(c))
    assert.equal(await page.locator('.m3-token[data-cell="11"]').getAttribute('data-tier'),'2',JSON.stringify(c))
    assert.ok(!(await cues(page)).includes('returnPiece'),JSON.stringify(c))
  }
})

test('M3-02 overshoot preview expires at 231 ms while stationary and slow release returns',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  for(const mode of ['mouse','touch']){
    if(mode==='touch') await page.evaluate(()=>window.view.dispose())
    await mount(page,{rows:V,values:[0.95,0.5,0.3],seed:11})
    const p19=await centre(page,19)
    const p3=await centre(page,3)
    if(mode==='mouse'){
      await page.mouse.move(...p19)
      await page.mouse.down()
      await page.clock.runFor(100)
      await page.mouse.move(...p3)
    }else{
      await touchEvent(page,'pointerdown',...p19)
      await page.clock.runFor(100)
      await touchEvent(page,'pointermove',...p3)
    }
    assert.equal(await page.locator('.m3-token.valid').count(),4,mode+' preview at 100 ms')
    await page.clock.runFor(131)
    assert.equal(await page.locator('.m3-token.valid').count(),0,mode+' preview cleared at 231 ms')
    if(mode==='mouse') await page.mouse.up()
    else await touchEvent(page,'pointerup',...p3)
    await page.clock.runFor(3000)
    assert.equal(await left(page),'20',mode)
    await expectFamilies(page,V)
    assert.ok((await cues(page)).includes('returnPiece'),mode)
  }
})

test('M3-02 axial distance boundaries 1.49/1.51 and 2.49/2.51 on interior fixture',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  const cases=[
    {along:1.49,commit:true},
    {along:1.51,commit:true},
    {along:2.49,commit:true},
    {along:2.51,commit:false}
  ]
  for(const c of cases){
    if(c!==cases[0]) await page.evaluate(()=>window.view.dispose())
    await mount(page,{rows:INT,values:[0.95,0.5,0.3],seed:11})
    const [ox,oy]=await centre(page,27)
    const box=await page.locator('.m3-board').boundingBox()
    const ch=box.height/8
    await touchEvent(page,'pointerdown',ox,oy)
    await page.clock.runFor(100)
    await touchEvent(page,'pointermove',ox,oy-ch*c.along)
    await touchEvent(page,'pointerup',ox,oy-ch*c.along)
    await page.clock.runFor(3000)
    if(c.commit){
      assert.equal(await left(page),'19',`along ${c.along}`)
      assert.ok(!(await cues(page)).includes('returnPiece'),`along ${c.along}`)
    }else{
      assert.equal(await left(page),'20',`along ${c.along}`)
      await expectFamilies(page,INT)
      assert.ok((await cues(page)).includes('returnPiece'),`along ${c.along}`)
    }
  }
})

test('M3-02 valid 2nd cell wins over valid 1st cell and 6-cell corridor slide commits',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:BOTH,values:[0.3,0.5,0.7],seed:11})
  const held27=await page.locator('.m3-token[data-cell="27"]').elementHandle()
  const p27=await centre(page,27)
  const p19=await centre(page,19)
  const p11=await centre(page,11)
  await page.mouse.move(...p27)
  await page.mouse.down()
  await page.clock.runFor(50)
  await page.mouse.move(...p19)
  await page.clock.runFor(50)
  await page.mouse.move(...p11)
  await page.mouse.up()
  assert.equal(await held27.getAttribute('data-cell'),'11')
  await page.clock.runFor(3000)
  assert.equal(await left(page),'19')
  assert.ok(!(await cues(page)).includes('returnPiece'))

  await page.evaluate(()=>window.view.dispose())
  await mount(page,{rows:BOTH,values:[0.3,0.5,0.7],seed:11})
  const held48=await page.locator('.m3-token[data-cell="48"]').elementHandle()
  const p48=await centre(page,48)
  const p0=await centre(page,0)
  await page.mouse.move(...p48)
  await page.mouse.down()
  await page.clock.runFor(200)
  await page.mouse.move(...p0,{steps:6})
  await page.mouse.up()
  assert.equal(await held48.getAttribute('data-cell'),'0')
  await page.clock.runFor(3000)
  assert.equal(await left(page),'19')
  assert.ok(!(await cues(page)).includes('returnPiece'))
})

test('M3-02 cancellation, corner-tap, 17px/18px, outside-board, reversal, lane-switch and jitter guards',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))

  // Corner tap inside origin (< 18 px actual travel even though > 18 px from cell centre)
  await mount(page,{rows:A})
  let box=await page.locator('.m3-board').boundingBox()
  let cw=box.width/8,ch=box.height/8
  const [ox29,oy29]=await centre(page,29)
  await page.mouse.move(ox29+cw*0.45,oy29+ch*0.45)
  await page.mouse.down()
  await page.clock.runFor(50)
  await page.mouse.move(ox29+cw*0.45-4,oy29+ch*0.45)
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20','corner tap free')
  assert.ok(!(await cues(page)).includes('returnPiece'),'corner tap silent')

  // Inside-origin 17 px (silent cancel) vs 18 px (flicks adjacent 30)
  const startX=ox29-cw*0.45
  for(const [dx,commits] of [[17,false],[18,true]]){
    await page.evaluate(()=>window.view.dispose())
    await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11})
    await touchEvent(page,'pointerdown',startX,oy29)
    await page.clock.runFor(100)
    await touchEvent(page,'pointermove',startX+dx,oy29)
    await touchEvent(page,'pointerup',startX+dx,oy29)
    await page.clock.runFor(3000)
    assert.equal(await left(page),commits?'19':'20',`inside-origin ${dx}px`)
    assert.ok(!(await cues(page)).includes('returnPiece'),`inside-origin ${dx}px silent`)
  }

  // Outside-board release within 0.3 cell of a glowing edge preview cancels silently (D2)
  await page.evaluate(()=>window.view.dispose())
  await mount(page,{rows:BOTH,values:[0.95,0.95,0.95],seed:11})
  box=await page.locator('.m3-board').boundingBox()
  cw=box.width/8; ch=box.height/8
  const p48=await centre(page,48)
  const [x0]=await centre(page,0)
  await page.mouse.move(...p48)
  await page.mouse.down()
  await page.clock.runFor(400)
  await page.mouse.move(x0,box.y+ch*0.1,{steps:4})
  assert.ok((await page.locator('.m3-token.valid').count())>=3,'edge preview glowing')
  await page.locator('.m3-board').dispatchEvent('pointerup',{pointerId:1,clientX:x0,clientY:box.y-ch*0.1})
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20','outside-board cancels')
  assert.ok(!(await cues(page)).includes('returnPiece'),'outside-board silent')
  await expectFamilies(page,BOTH)

  // Reversal back to origin (19->11->19->3) clears overshoot recovery
  await page.evaluate(()=>window.view.dispose())
  await mount(page,{rows:V,values:[0.95,0.5,0.3],seed:11})
  const p19=await centre(page,19),p11=await centre(page,11),p18=await centre(page,18),p3=await centre(page,3)
  await touchEvent(page,'pointerdown',...p19)
  await page.clock.runFor(40)
  await touchEvent(page,'pointermove',...p11)
  await page.clock.runFor(40)
  await touchEvent(page,'pointermove',...p19)
  await page.clock.runFor(40)
  await touchEvent(page,'pointermove',...p3)
  assert.equal(await page.locator('.m3-token.valid').count(),0,'reversal clears assist')
  await touchEvent(page,'pointerup',...p3)
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20','reversal no commit')
  assert.ok((await cues(page)).includes('returnPiece'),'reversal returns')

  // Lane switch (19->18->3) clears overshoot recovery
  await page.evaluate(()=>window.view.dispose())
  await mount(page,{rows:V,values:[0.95,0.5,0.3],seed:11})
  await touchEvent(page,'pointerdown',...p19)
  await page.clock.runFor(50)
  await touchEvent(page,'pointermove',...p18)
  await page.clock.runFor(50)
  await touchEvent(page,'pointermove',...p3)
  assert.equal(await page.locator('.m3-token.valid').count(),0,'lane switch clears assist')
  await touchEvent(page,'pointerup',...p3)
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20','lane switch no commit')
  assert.ok((await cues(page)).includes('returnPiece'),'lane switch returns')

  // Lift-off jitter boundary: 0.30 commits, 0.31 cancels silently, intervening invalid move clears jitter
  const [tx,ty]=await centre(page,26)
  for(const [dy,intervene,commits] of [[0.30,false,true],[0.31,false,false],[0.15,true,false]]){
    await page.evaluate(()=>window.view.dispose())
    await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11})
    await page.mouse.move(ox29,oy29)
    await page.mouse.down()
    await page.clock.runFor(400)
    await page.mouse.move(tx,ty+ch*0.4,{steps:4})
    if(intervene) await page.mouse.move(tx,ty+ch*(0.4+dy))
    await page.locator('.m3-board').dispatchEvent('pointerup',{pointerId:1,clientX:tx,clientY:ty+ch*(0.4+dy)})
    await page.mouse.up()
    await page.clock.runFor(3000)
    assert.equal(await left(page),commits?'19':'20',`jitter dy=${dy} intervene=${intervene}`)
    if(!commits) assert.ok(!(await cues(page)).includes('returnPiece'),`jitter silent dy=${dy} intervene=${intervene}`)
  }
})

test('M3-18 praise audio fires exact tiers including reduced motion and restart stops praise',async t=>{
  // 1) Reduced motion: wave 0 single group -> 'good', no visual label, restart -> stopPraise
  const page=await open(t,true)
  await mount(page,{rows:A,extra:{},values:[0.95,0.3,0.7],seed:11,reduced:true})
  await drag(page,29,26)
  assert.deepEqual(await page.evaluate(()=>window.praiseArgs),['good'],'reducedMotion wave 0 single group fires good')
  assert.equal(await page.locator('.burst-praise').count(),0,'reducedMotion hides visual praise label')
  await page.evaluate(()=>window.view.restart())
  assert.ok((await cues(page)).includes('stopPraise'),'restart calls stopPraise')
  await page.evaluate(()=>window.view.dispose())

  // 2) Wave 0 with 2 simultaneous groups -> 'great'
  const page2=await open(t,true)
  const twoGroup=[
    'nmsnfmsn',
    'snfmsnfm',
    'fmsmfmsn',
    'ffmfnsfm',
    'smsmfmsn',
    'mnfmsnfm',
    'fmsnfmsn',
    'smnfsmnf'
  ]
  await mount(page2,{rows:twoGroup,values:[0.99],seed:11,reduced:true})
  await drag(page2,26,27)
  assert.equal((await page2.evaluate(()=>window.praiseArgs))[0],'great','wave 0 double group -> great')
  await page2.evaluate(()=>window.view.dispose())

  // 3) 4-wave cascade -> ['good','great','great','amazing']
  const clean4=[
    'fmsnfmsn',
    'snfmsnfm',
    'fmsnfmsn',
    'snfmfnsm',
    'msfsnfms',
    'fnmnsnnm',
    'nffmmssn',
    'smnfsmnf'
  ]
  await mount(page2,{rows:clean4,values:[0.99],seed:11,reduced:true})
  await drag(page2,40,48)
  const tiers=await page2.evaluate(()=>window.praiseArgs)
  assert.deepEqual(tiers.slice(0,4),['good','great','great','amazing'],'4-wave cascade tiers')
})

// One deterministic board where dragging the gold hourglass at 48 onto 49 makes a
// single three-hourglass match with no cascade (verified against the engine).
const GOLD=['mfnmfnsf','fnmnfgmm','ssfssmfs','msmfnnsg','ngsfgnfm','fgmmsfss','gmnsnmfm','nfnnssfm']
const GOLD_VALUES=[0.05,0.25,0.05]

async function dragNow(page,from,to){
  const a=await centre(page,from)
  const b=await centre(page,to)
  await page.mouse.move(...a)
  await page.mouse.down()
  await page.mouse.move(...b,{steps:6})
  await page.mouse.up()
}

const movesState=page=>page.evaluate(()=>{
  const box=document.querySelector('.m3-moves')
  const b=box.querySelector('b')
  const plus=box.querySelector('.m3-moves-plus')
  const glint=box.querySelector('.m3-moves-glint')
  const sign=plus.querySelector('.m3-plus-sign')
  const hud=getComputedStyle(box)
  return {
    left:box.dataset.left,
    text:b.textContent,
    color:getComputedStyle(b).color,
    inline:b.style.cssText,
    animation:hud.animationName,
    shadow:hud.boxShadow,
    plusOpacity:Number(getComputedStyle(plus).opacity),
    plusText:plus.textContent,
    plusFont:parseFloat(getComputedStyle(plus).fontSize),
    signFont:sign?parseFloat(getComputedStyle(sign).fontSize):0,
    glintOpacity:Number(getComputedStyle(glint).opacity),
    bonus:(window.cues||[]).filter(name=>name==='m3Bonus').length
  }
})

const greenish=colour=>{
  const [r,g,b]=colour.match(/\d+/g).map(Number)
  return g>r+40&&g>b
}

test('Moves relay 3 -> 4 hourglass refund runs red to green to yellow with a bigger +1, glint and bloom',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:GOLD,extra:{moves:4},values:GOLD_VALUES,seed:11})
  await dragNow(page,48,49)

  // Spent move lands red with the still, frameless moves box.
  await page.clock.runFor(100)
  const spent=await movesState(page)
  assert.equal(spent.left,'3')
  assert.equal(spent.text,'3')
  assert.equal(spent.color,'rgb(255, 83, 103)')
  assert.equal(spent.animation,'none','moves box must stay animation-free')
  assert.equal(spent.shadow,'none','moves box must stay frameless')
  assert.equal(spent.bonus,0)

  // Relay swap and prism bloom peak.
  await page.clock.runFor(630)
  const peak=await movesState(page)
  assert.equal(peak.left,'4')
  assert.equal(peak.text,'4')
  assert.ok(peak.plusOpacity>0.5,'prefix visible at peak, got '+peak.plusOpacity)
  assert.equal(peak.plusText,'+1')
  assert.ok(peak.signFont>peak.plusFont,`plus sign ${peak.signFont}px must beat the prefix ${peak.plusFont}px`)
  assert.ok(greenish(peak.color),'digits green-dominant at peak, got '+peak.color)
  assert.ok(peak.glintOpacity>0.1,'glint visible at peak, got '+peak.glintOpacity)
  assert.equal(peak.bonus,1,'exactly one m3Bonus cue')

  // Settles to the resting yellow with every inline override cleared.
  await page.clock.runFor(570)
  const settled=await movesState(page)
  assert.equal(settled.left,'4')
  assert.equal(settled.text,'4')
  assert.equal(settled.color,'rgb(255, 210, 58)')
  assert.equal(settled.plusOpacity,0)
  assert.equal(settled.inline,'')
  assert.equal(settled.bonus,1)
})

test('Moves relay 6 -> 7 hourglass refund runs yellow to green to white',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:GOLD,extra:{moves:7},values:GOLD_VALUES,seed:11})
  await dragNow(page,48,49)

  await page.clock.runFor(100)
  const spent=await movesState(page)
  assert.equal(spent.left,'6')
  assert.equal(spent.color,'rgb(255, 210, 58)')

  await page.clock.runFor(630)
  const peak=await movesState(page)
  assert.equal(peak.left,'7')
  assert.ok(greenish(peak.color),'digits green-dominant at peak, got '+peak.color)
  assert.equal(peak.plusText,'+1')

  await page.clock.runFor(570)
  const settled=await movesState(page)
  assert.equal(settled.left,'7')
  assert.equal(settled.color,'rgb(255, 255, 255)')
  assert.equal(settled.plusOpacity,0)
})

test('Moves relay last-move save shows red 0 until the hourglass lands, then green 1 settles red',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:GOLD,extra:{moves:1},values:GOLD_VALUES,seed:11})
  await dragNow(page,48,49)

  await page.clock.runFor(100)
  const pending=await movesState(page)
  assert.equal(pending.left,'0')
  assert.equal(pending.text,'0')
  assert.equal(pending.color,'rgb(255, 83, 103)')
  assert.equal(pending.plusOpacity,0,'prefix stays hidden while the hourglass flies')
  assert.equal(pending.bonus,0)

  await page.clock.runFor(630)
  const saved=await movesState(page)
  assert.equal(saved.left,'1')
  assert.equal(saved.text,'1')
  assert.equal(saved.plusText,'+1')
  assert.ok(saved.plusOpacity>0.5,'prefix visible after the save, got '+saved.plusOpacity)
  assert.ok(greenish(saved.color),'digits green-dominant after the save, got '+saved.color)
  assert.equal(saved.bonus,1)

  await page.clock.runFor(570)
  const rest=await movesState(page)
  assert.equal(rest.left,'1')
  assert.equal(rest.text,'1')
  assert.equal(rest.color,'rgb(255, 83, 103)')
})

test('Moves relay keeps the +N prefix clear of the gold divider and digits at 360px',async t=>{
  const page=await open(t)
  await page.evaluate(()=>{
    const box=document.querySelector('#m3host')
    box.style.width='360px'
    box.style.height='640px'
  })
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:GOLD,extra:{moves:20},values:GOLD_VALUES,seed:11})
  await dragNow(page,48,49)
  await page.clock.runFor(730)
  const r=await page.evaluate(()=>{
    const rect=selector=>{
      const box=document.querySelector(selector).getBoundingClientRect()
      return {left:box.left,right:box.right}
    }
    return {
      divider:rect('.m3-divider'),
      plus:rect('.m3-moves-plus'),
      digits:rect('.m3-moves b'),
      moves:rect('.m3-moves'),
      left:document.querySelector('.m3-moves').dataset.left,
      text:document.querySelector('.m3-moves b').textContent
    }
  })
  assert.equal(r.left,'20')
  assert.equal(r.text,'20')
  assert.ok(r.plus.left>=r.divider.right-0.5,`prefix left ${r.plus.left} overlaps divider right ${r.divider.right}`)
  assert.ok(r.plus.right<=r.digits.left+2,`prefix right ${r.plus.right} clips digits left ${r.digits.left}`)
  assert.ok(r.digits.right<=r.moves.right+1,`digits right ${r.digits.right} clips the moves box ${r.moves.right}`)
})

test('Moves relay reduced motion credits the hourglass at once with a static green +1',async t=>{
  const page=await open(t,true)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:GOLD,extra:{moves:4},values:GOLD_VALUES,seed:11,reduced:true})
  await dragNow(page,48,49)

  await page.clock.runFor(20)
  assert.equal(await page.locator('.m3-fly').count(),0,'reduced motion skips the flight')
  const credited=await movesState(page)
  assert.equal(credited.left,'4')
  assert.equal(credited.plusText,'+1')
  assert.ok(credited.plusOpacity>0.5,'static prefix shown, got '+credited.plusOpacity)
  assert.ok(greenish(credited.color),'static green highlight, got '+credited.color)

  await page.clock.runFor(400)
  const settled=await movesState(page)
  assert.equal(settled.left,'4')
  assert.equal(settled.color,'rgb(255, 210, 58)')
  assert.equal(settled.plusOpacity,0)
  assert.equal(settled.inline,'')
})

test('Moves relay restart mid-refund clears the prefix, glint and inline styles with no late bump',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:GOLD,extra:{moves:4},values:GOLD_VALUES,seed:11})
  await dragNow(page,48,49)

  await page.clock.runFor(700)
  const mid=await movesState(page)
  assert.ok(mid.plusOpacity>0,'prefix is mid-flight before the restart')
  assert.ok(mid.inline!=='','digits carry inline styles mid-flight')

  await page.evaluate(()=>window.view.restart())
  await page.clock.runFor(600)
  const reset=await movesState(page)
  assert.equal(reset.left,'20')
  assert.equal(reset.plusText,'')
  assert.equal(reset.plusOpacity,0)
  assert.equal(reset.glintOpacity,0)
  assert.equal(reset.inline,'')

  await page.clock.runFor(900)
  assert.equal((await movesState(page)).left,'20','no delayed +1 bump after restart')
})

test('Moves relay frame hitch on 0 -> 1 last-move save still commits the refund and settles red',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:GOLD,extra:{moves:1},values:GOLD_VALUES,seed:11})
  await dragNow(page,48,49)

  // Start the refund, then jump past the rest of its 440 ms motion in one frame.
  await page.clock.runFor(650)
  await page.clock.fastForward(500)
  await page.clock.runFor(16)
  const saved=await movesState(page)
  assert.equal(saved.left,'1')
  assert.equal(saved.text,'1')
  assert.ok(!saved.text.includes('Resolving'),'refund must not strand Resolving…')
  assert.equal(saved.bonus,1,'refund commits exactly once')
  assert.equal(saved.color,'rgb(255, 83, 103)')
  assert.equal(saved.plusOpacity,0)
  assert.equal(saved.inline,'')
})

test('Moves relay reduced motion multi-wave refunds keep the later +1 until its own timer',async t=>{
  const page=await open(t,true)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:GOLD,extra:{moves:4},values:[0.99,0.99,0.99,0.99],seed:11,reduced:true})
  await dragNow(page,48,49)

  await page.clock.runFor(20)
  const first=await movesState(page)
  assert.equal(first.left,'4')
  assert.equal(first.plusText,'+1')
  assert.equal(first.bonus,1)

  // Wave 1 refunds 120 ms later and replaces Wave 0's static +1 state.
  await page.clock.runFor(140)
  const second=await movesState(page)
  assert.equal(second.left,'5')
  assert.equal(second.plusText,'+1')
  assert.equal(second.bonus,2)
  assert.ok(second.plusOpacity>0.5,'second static prefix visible, got '+second.plusOpacity)
  assert.ok(greenish(second.color),'second static green highlight, got '+second.color)

  // Past Wave 0's 280 ms timer, Wave 1's +1 stays until its own timer.
  await page.clock.runFor(150)
  const held=await movesState(page)
  assert.equal(held.left,'5')
  assert.equal(held.plusText,'+1')
  assert.equal(held.bonus,2)
  assert.ok(held.plusOpacity>0.5,'later wave prefix not cleared early, got '+held.plusOpacity)
  assert.ok(greenish(held.color),'later wave highlight not cleared early, got '+held.color)

  await page.clock.runFor(180)
  const settled=await movesState(page)
  assert.equal(settled.left,'5')
  assert.equal(settled.color,'rgb(255, 210, 58)')
  assert.equal(settled.plusOpacity,0)
  assert.equal(settled.inline,'')
})

const CROWN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18L19 6l-5 4-2-6-2 6-5-4z"/></svg>'

async function mountEndless(page,{rows=A,extra={},values=[],seed=11,reduced=false,still=false,shineValues=null,shineSeed=17,crownSvg='',hint=false}={}){
  await page.evaluate(async ({rows,extra,values,seed,reduced,still,shineValues,shineSeed,crownSvg,hint})=>{
    const {mountMatch3}=await import('./src/match3/view.js')
    const FAMILIES='fmsng'
    const parse=rows=>rows.join('').split('').map(ch=>({family:FAMILIES.indexOf(ch.toLowerCase()),tier:ch===ch.toUpperCase()?2:1}))
    function lcg(seed){
      return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
    }
    function scripted(values,seed=11){
      let i=0
      const rest=lcg(seed)
      return ()=>i<values.length?values[i++]:rest()
    }
    window.cues=[]
    window.waveArgs=[]
    window.praiseArgs=[]
    window.commits=[]
    window.lostCalls=[]
    const audio=new Proxy({},{get:(_,name)=>(...args)=>{window.cues.push(name);if(name==='m3Wave')window.waveArgs.push(args);if(name==='praise')window.praiseArgs.push(args[0])}})
    const state={version:1,mode:'endless',board:parse(rows),score:0,best:0,moves:20,phase:'playing',newRecord:false,...extra}
    const hintObj=hint?{shouldShow:()=>true,markShown:()=>{},markDone:()=>{}}:null
    const shineRng=shineValues?scripted(shineValues,shineSeed):lcg(shineSeed)
    window.view=mountMatch3(document.querySelector('#m3host'),{
      audio,sound:true,rng:scripted(values,seed),reducedMotion:reduced,still,shineRng,state,
      mode:'endless',crownSvg,hint:hintObj,
      onCommit:(next,result)=>window.commits.push({state:next,result}),
      onLost:next=>window.lostCalls.push(next)
    })
  },{rows,extra,values,seed,reduced,still,shineValues,shineSeed,crownSvg,hint})
}

test('Endless view renders Score, Best and Moves without the level track and clears its mode on dispose',async t=>{
  const page=await open(t)
  await mountEndless(page,{rows:A,extra:{score:120,best:450,moves:12},crownSvg:CROWN})
  assert.equal(await page.locator('#m3host').getAttribute('data-mode'),'endless')
  assert.equal(await page.locator('.m3-endless-stats').count(),1)
  assert.equal(await page.locator('.m3-stat').count(),2)
  assert.equal(await page.locator('.m3-stat-score .m3-stat-label').textContent(),'Score')
  const bestLabel=page.locator('.m3-stat-best .m3-stat-label')
  assert.equal((await bestLabel.textContent()).trim(),'Best')
  assert.equal(await bestLabel.locator('svg').count(),1)
  assert.equal(await page.locator('.m3-score-num').textContent(),'120')
  assert.equal(await page.locator('.m3-best-num').textContent(),'450')
  assert.equal(await page.locator('.m3-moves b').textContent(),'12')
  assert.equal(await left(page),'12')
  assert.equal(await page.locator('.m3-track').count(),0)
  assert.equal(await page.locator('.m3-check').count(),0)
  assert.equal(await page.locator('.m3-score').count(),0)
  assert.equal(await page.locator('.m3-fill').count(),0)

  await page.evaluate(()=>window.view.dispose())
  assert.equal(await page.locator('#m3host').getAttribute('data-mode'),null)
  assert.equal(await page.locator('.m3-play').count(),0)
})

test('Endless onCommit fires synchronously before effects with the committed state',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mountEndless(page,{rows:A,values:[0.95,0.3,0.7],seed:11})
  await dragNow(page,29,26)
  const immediate=await page.evaluate(()=>({
    commits:window.commits.map(c=>({
      state:{mode:c.state.mode,score:c.state.score,best:c.state.best,moves:c.state.moves,phase:c.state.phase,newRecord:c.state.newRecord},
      points:c.result.waves[0].points,
      waves:c.result.waves.length,
      valid:c.result.valid,
      shuffled:c.result.shuffled
    })),
    flights:document.querySelectorAll('.m3-fly').length,
    awards:document.querySelectorAll('.m3-award').length,
    score:document.querySelector('.m3-score-num').textContent,
    best:document.querySelector('.m3-best-num').textContent,
    moves:document.querySelector('.m3-moves b').textContent
  }))
  assert.equal(immediate.commits.length,1)
  assert.deepEqual(immediate.commits[0],{
    state:{mode:'endless',score:30,best:30,moves:19,phase:'playing',newRecord:true},
    points:30,waves:1,valid:true,shuffled:false
  })
  assert.equal(immediate.flights,0)
  assert.equal(immediate.awards,0)
  assert.equal(immediate.score,'0')
  assert.equal(immediate.best,'0')
  assert.equal(immediate.moves,'19')

  await page.clock.runFor(300)
  assert.ok(await page.locator('.m3-fly').count()>0,'effects appear after the synchronous commit')
  assert.equal(await page.evaluate(()=>window.commits.length),1)
  await page.clock.runFor(2000)
  assert.equal(await page.locator('.m3-score-num').textContent(),'30')
  assert.equal(await page.locator('.m3-best-num').textContent(),'30')
  assert.equal(await page.locator('.m3-moves b').textContent(),'19')
})

test('Endless score flights land centered on the live Score number',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mountEndless(page,{rows:A,extra:{score:300,best:300},values:[0.95,0.3,0.7],seed:11})
  await dragNow(page,29,26)
  const flights=page.locator('.m3-score-flight')
  await page.clock.runFor(600)
  assert.equal(await flights.count(),3)
  assert.ok(await flights.first().evaluate(el=>el.offsetWidth>el.parentElement.offsetWidth*.07))
  const landing=()=>flights.first().evaluate(el=>{
    const box=el.getBoundingClientRect()
    const target=document.querySelector('.m3-score-num').getBoundingClientRect()
    return {
      score:document.querySelector('.m3-score-num').textContent,
      missX:Math.abs(box.left+box.width/2-(target.left+target.width/2)),
      missY:Math.abs(box.top+box.height/2-(target.top+target.height/2))
    }
  })
  await page.clock.runFor(440)
  const first=await landing()
  await page.clock.runFor(48)
  const second=await landing()
  const value=text=>Number(text.replace(/,/g,''))
  assert.ok(value(second.score)>value(first.score),`${first.score} -> ${second.score}`)
  for(const pos of [first,second]) assert.ok(pos.missX<1&&pos.missY<1,JSON.stringify(pos))
  await page.clock.runFor(400)
  assert.equal(await flights.count(),0)
  assert.equal(await page.locator('.m3-score-num').textContent(),'330')
  assert.equal(await page.locator('.m3-best-num').textContent(),'330')
  assert.equal(await left(page),'19')
})

test('Endless Best updates live while rolling, glows once beaten and keeps the record',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mountEndless(page,{rows:A,extra:{score:280,best:300},values:[0.95,0.3,0.7],seed:11,crownSvg:CROWN})
  await dragNow(page,29,26)
  await page.clock.runFor(900)
  const snap=()=>page.evaluate(()=>({
    score:document.querySelector('.m3-score-num').textContent,
    best:document.querySelector('.m3-best-num').textContent,
    glow:document.querySelector('.m3-stat-best').classList.contains('m3-crown-glow')
  }))
  const samples=[await snap()]
  assert.deepEqual(samples[0],{score:'280',best:'300',glow:false})
  for(let i=0;i<120;i++){
    await page.clock.runFor(16)
    const current=await snap()
    samples.push(current)
    if(current.score==='310'&&current.best==='310') break
  }
  const value=text=>Number(text.replace(/,/g,''))
  const parsed=samples.map(s=>({...s,score:value(s.score),best:value(s.best)}))
  const pre=parsed.filter(s=>s.score<=300)
  assert.ok(pre.some(s=>s.score>280&&s.score<300),'score should roll between the old score and the best')
  assert.ok(pre.every(s=>s.best===300&&!s.glow),'Best stays at 300 without glow until strictly beaten')
  assert.ok(parsed.some(s=>s.score>300&&s.best===s.score&&s.glow),'Best updates and glows after crossing 300')
  for(const s of parsed) assert.equal(s.best,Math.max(300,s.score),JSON.stringify(s))
  const last=parsed[parsed.length-1]
  assert.deepEqual(last,{score:310,best:310,glow:true})
  assert.equal(await page.locator('.m3-stat-best .m3-stat-label svg').count(),1)
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.m3-stat-best .m3-stat-label svg')).animationName),'m3-crown-pop')
})

test('Endless reduced motion updates Best without the crown glow',async t=>{
  const page=await open(t,true)
  await mountEndless(page,{rows:A,extra:{score:280,best:300},values:[0.95,0.3,0.7],seed:11,reduced:true,crownSvg:CROWN})
  await drag(page,29,26)
  assert.equal(await page.locator('.m3-score-num').textContent(),'310')
  assert.equal(await page.locator('.m3-best-num').textContent(),'310')
  assert.equal(await page.locator('.m3-stat-best.m3-crown-glow').count(),0)
  assert.equal(await page.evaluate(()=>window.commits.length),1)
})

test('Endless large Score and Best fit their stats and refit is callable',async t=>{
  const page=await open(t)
  await mountEndless(page,{rows:A,extra:{score:12450,best:12450,moves:12}})
  const fits=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.m3-stat')).map(stat=>{
    const num=stat.querySelector('.m3-score-num,.m3-best-num')
    const r=stat.getBoundingClientRect()
    const nr=num.getBoundingClientRect()
    return {
      text:num.textContent,
      statOverflow:stat.scrollWidth-stat.clientWidth,
      numOverflow:num.scrollWidth-num.clientWidth,
      inside:nr.left>=r.left-.5&&nr.right<=r.right+.5&&nr.top>=r.top-.5&&nr.bottom<=r.bottom+.5,
      font:parseFloat(getComputedStyle(num).fontSize)
    }
  }))
  const before=await fits()
  assert.deepEqual(before.map(s=>s.text),['12,450','12,450'])
  for(const s of before){
    assert.ok(s.statOverflow<=1,JSON.stringify(s))
    assert.ok(s.numOverflow<=1,JSON.stringify(s))
    assert.ok(s.inside,JSON.stringify(s))
    assert.ok(s.font>=10,JSON.stringify(s))
  }
  assert.equal(await page.evaluate(()=>typeof window.view.refit),'function')
  assert.equal(await page.evaluate(()=>{window.view.refit();return true}),true)
  await page.evaluate(()=>{
    const box=document.querySelector('#m3host')
    box.style.width='240px'
    box.style.height='520px'
    window.dispatchEvent(new Event('resize'))
    window.view.refit()
  })
  const after=await fits()
  for(const s of after){
    assert.ok(s.statOverflow<=1,JSON.stringify(s))
    assert.ok(s.numOverflow<=1,JSON.stringify(s))
    assert.ok(s.inside,JSON.stringify(s))
  }
})

test('Endless live loss calls onLost once without a result panel or banner',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mountEndless(page,{rows:A,extra:{moves:1},values:[0.95,0.3,0.7],seed:11})
  await dragNow(page,29,26)
  assert.equal(await page.evaluate(()=>window.commits.length),1)
  assert.equal(await page.evaluate(()=>window.commits[0].state.phase),'lost')
  assert.equal(await page.evaluate(()=>window.lostCalls.length),0)
  await page.clock.runFor(500)
  const mid=await page.evaluate(()=>({
    lost:window.lostCalls.length,
    left:document.querySelector('.m3-moves').dataset.left,
    text:document.querySelector('.m3-moves b').textContent
  }))
  assert.deepEqual(mid,{lost:0,left:'0',text:'0'})
  await page.clock.runFor(3000)
  const done=await page.evaluate(()=>({
    lost:window.lostCalls.map(s=>({score:s.score,best:s.best,moves:s.moves,phase:s.phase,newRecord:s.newRecord})),
    panels:document.querySelectorAll('.m3-result,.m3-panel,.no-moves').length,
    left:document.querySelector('.m3-moves').dataset.left,
    text:document.querySelector('.m3-moves b').textContent,
    resolving:document.querySelector('.m3-moves').classList.contains('resolving'),
    playInert:document.querySelector('.m3-play').inert,
    boardInert:document.querySelector('.m3-board').inert
  }))
  assert.equal(done.lost.length,1)
  assert.deepEqual(done.lost[0],{score:30,best:30,moves:0,phase:'lost',newRecord:true})
  assert.equal(done.panels,0)
  assert.equal(done.left,'0')
  assert.equal(done.text,'0')
  assert.equal(done.resolving,false)
  assert.equal(done.playInert,true)
  assert.equal(done.boardInert,true)
  await page.clock.runFor(5000)
  const later=await page.evaluate(()=>({
    lost:window.lostCalls.length,
    panels:document.querySelectorAll('.m3-result,.m3-panel,.no-moves').length
  }))
  assert.deepEqual(later,{lost:1,panels:0})
})

test('Endless restored lost state is inert with no deal, hint or result panel',async t=>{
  const page=await open(t)
  await mountEndless(page,{rows:A,extra:{score:120,best:300,moves:0,phase:'lost'},hint:true})
  const initial=await page.evaluate(()=>({
    tokens:document.querySelectorAll('.m3-token').length,
    inline:Array.from(document.querySelectorAll('.m3-token')).every(el=>!el.style.transform&&!el.style.opacity),
    cues:window.cues.slice(),
    score:document.querySelector('.m3-score-num').textContent,
    best:document.querySelector('.m3-best-num').textContent,
    moves:document.querySelector('.m3-moves b').textContent,
    left:document.querySelector('.m3-moves').dataset.left,
    resolving:document.querySelector('.m3-moves').classList.contains('resolving'),
    panels:document.querySelectorAll('.m3-result,.m3-panel,.no-moves').length,
    playInert:document.querySelector('.m3-play').inert,
    boardInert:document.querySelector('.m3-board').inert
  }))
  assert.equal(initial.tokens,64)
  assert.equal(initial.inline,true)
  assert.equal(initial.cues.includes('intro'),false)
  assert.equal(initial.score,'120')
  assert.equal(initial.best,'300')
  assert.equal(initial.moves,'0')
  assert.equal(initial.left,'0')
  assert.equal(initial.resolving,false)
  assert.equal(initial.panels,0)
  assert.equal(initial.playInert,true)
  assert.equal(initial.boardInert,true)

  await page.clock.runFor(4500)
  assert.equal(await page.locator('.m3-hint').count(),0)
  const hash=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.m3-token'))
    .sort((a,b)=>Number(a.dataset.cell)-Number(b.dataset.cell))
    .map(el=>el.dataset.cell+':'+el.dataset.family+':'+el.dataset.tier).join('|'))
  const before=await hash()
  await drag(page,29,26)
  const after=await page.evaluate(()=>({
    hash:Array.from(document.querySelectorAll('.m3-token'))
      .sort((a,b)=>Number(a.dataset.cell)-Number(b.dataset.cell))
      .map(el=>el.dataset.cell+':'+el.dataset.family+':'+el.dataset.tier).join('|'),
    score:document.querySelector('.m3-score-num').textContent,
    best:document.querySelector('.m3-best-num').textContent,
    moves:document.querySelector('.m3-moves b').textContent,
    commits:window.commits.length,
    lost:window.lostCalls.length,
    hint:document.querySelectorAll('.m3-hint').length
  }))
  assert.equal(after.hash,before)
  assert.equal(after.score,'120')
  assert.equal(after.best,'300')
  assert.equal(after.moves,'0')
  assert.equal(after.commits,0)
  assert.equal(after.lost,0)
  assert.equal(after.hint,0)
})

test('openMatch3 forwards endless mode, state, crown, callbacks, restart and refit',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await page.evaluate(async crownSvg=>{
    const {openMatch3}=await import('./src/match3/index.js')
    const F='fmsng'
    const rows=['fmsnfmsn','snfmsnfm','fmsnfmsn','snmgnsfm','fmsnfmsn','snfmsnfm','fmsnfmsn','smnfsmnf']
    const parse=()=>rows.join('').split('').map(ch=>({family:F.indexOf(ch.toLowerCase()),tier:ch===ch.toUpperCase()?2:1}))
    const state={version:1,mode:'endless',board:parse(),score:40,best:300,moves:7,phase:'playing',newRecord:false}
    const seq=[0.95,0.3,0.7]
    let i=0,seed=11
    const rng=()=>i<seq.length?seq[i++]:((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
    window.commits=[];window.lostCalls=[];window.calls=[]
    window.mode=openMatch3(document.querySelector('#m3host'),{
      mode:'endless',state,crownSvg,rng,
      createAudio:()=>({
        setSound:on=>window.calls.push('sound:'+on),
        setVoice:on=>window.calls.push('voice:'+on),
        stopPraise:()=>window.calls.push('stopPraise'),
        dispose:()=>window.calls.push('dispose')
      }),
      onCommit:(next,result)=>window.commits.push({
        state:{score:next.score,best:next.best,moves:next.moves,phase:next.phase,newRecord:next.newRecord},
        points:result.waves[0].points
      }),
      onLost:next=>window.lostCalls.push({score:next.score,moves:next.moves,phase:next.phase})
    })
    window.parse=parse
  },CROWN)
  const initial=await page.evaluate(()=>({
    mode:document.querySelector('#m3host').dataset.mode,
    crown:document.querySelectorAll('.m3-stat-best .m3-stat-label svg').length,
    score:document.querySelector('.m3-score-num').textContent,
    best:document.querySelector('.m3-best-num').textContent,
    moves:document.querySelector('.m3-moves b').textContent,
    refit:typeof window.mode.refit
  }))
  assert.deepEqual(initial,{mode:'endless',crown:1,score:'40',best:'300',moves:'7',refit:'function'})
  assert.equal(await page.evaluate(()=>{window.mode.refit();return true}),true)

  await dragNow(page,29,26)
  const committed=await page.evaluate(()=>({
    commits:window.commits,
    flights:document.querySelectorAll('.m3-fly').length,
    awards:document.querySelectorAll('.m3-award').length
  }))
  assert.equal(committed.commits.length,1)
  assert.deepEqual(committed.commits[0],{
    state:{score:70,best:300,moves:6,phase:'playing',newRecord:false},
    points:30
  })
  assert.equal(committed.flights,0)
  assert.equal(committed.awards,0)
  await page.clock.runFor(3000)
  const played=await page.evaluate(()=>({
    score:document.querySelector('.m3-score-num').textContent,
    best:document.querySelector('.m3-best-num').textContent,
    moves:document.querySelector('.m3-moves b').textContent
  }))
  assert.deepEqual(played,{score:'70',best:'300',moves:'6'})

  const restarted=await page.evaluate(()=>{
    window.mode.restart({version:1,mode:'endless',board:window.parse(),score:88,best:300,moves:5,phase:'playing',newRecord:false})
    return {
      score:document.querySelector('.m3-score-num').textContent,
      best:document.querySelector('.m3-best-num').textContent,
      moves:document.querySelector('.m3-moves b').textContent
    }
  })
  assert.deepEqual(restarted,{score:'88',best:'300',moves:'5'})
  await page.clock.runFor(1500)
  const disposed=await page.evaluate(()=>{
    window.mode.dispose()
    return {
      mode:document.querySelector('#m3host').getAttribute('data-mode'),
      plays:document.querySelectorAll('.m3-play').length,
      disposed:window.calls.includes('dispose')
    }
  })
  assert.deepEqual(disposed,{mode:null,plays:0,disposed:true})

  // A second mount checks live onLost forwarding through the adapter.
  await page.evaluate(async()=>{
    const {openMatch3}=await import('./src/match3/index.js')
    const F='fmsng'
    const rows=['fmsnfmsn','snfmsnfm','fmsnfmsn','snmgnsfm','fmsnfmsn','snfmsnfm','fmsnfmsn','smnfsmnf']
    const board=rows.join('').split('').map(ch=>({family:F.indexOf(ch.toLowerCase()),tier:ch===ch.toUpperCase()?2:1}))
    const seq=[0.95,0.3,0.7]
    let i=0
    const rng=()=>seq[i++]??0.3
    window.lostCalls=[]
    window.mode=openMatch3(document.querySelector('#m3host'),{
      mode:'endless',state:{version:1,mode:'endless',board,score:0,best:0,moves:1,phase:'playing',newRecord:false},rng,
      createAudio:()=>({setSound(){},setVoice(){},dispose(){}}),
      onLost:next=>window.lostCalls.push({score:next.score,moves:next.moves,phase:next.phase})
    })
  })
  await dragNow(page,29,26)
  await page.clock.runFor(3000)
  assert.deepEqual(await page.evaluate(()=>window.lostCalls),[{score:30,moves:0,phase:'lost'}])
  await page.evaluate(()=>window.mode.dispose())
})

// Four-hourglass vertical match reached by dragging cell 29 onto 26.
const GOLD4=['fmsnfmsn','snfmsnfm','fmgnfmsn','snmsngfm','fmgnfmsn','sngmsnfm','fmsnfmsn','snfmsnfm']

test('4-match hourglass scales to +2 on the board popup and Moves relay for a net +1 move',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:GOLD4,extra:{moves:20},values:[0.3,0.7,0.0],seed:11})
  await dragNow(page,29,26)
  await page.clock.runFor(100)
  const early=await page.evaluate(()=>({
    awards:Array.from(document.querySelectorAll('.m3-award')).map(el=>el.textContent),
    left:document.querySelector('.m3-moves').dataset.left,
    moves:document.querySelector('.m3-moves b').textContent
  }))
  assert.deepEqual(early,{awards:['+2'],left:'19',moves:'19'})

  await page.clock.runFor(630)
  const peak=await movesState(page)
  assert.equal(peak.left,'21')
  assert.equal(peak.text,'21')
  assert.equal(peak.plusText,'+2')
  assert.ok(peak.plusOpacity>0.5,'+2 prefix visible at peak, got '+peak.plusOpacity)
  assert.ok(greenish(peak.color),'digits green-dominant at peak, got '+peak.color)
  const awards=await page.locator('.m3-award').allTextContents()
  assert.ok(awards.includes('+2'))
  assert.ok(!awards.includes('+1'))
})

test('level results enable Next and Map callbacks and final level shows CAMPAIGN COMPLETE! without Next',async t=>{
  const page=await open(t)
  const level1={...MATCH3_LEVELS[0],weights:[...MATCH3_LEVELS[0].weights]}
  const level50={...MATCH3_LEVELS[49],weights:[...MATCH3_LEVELS[49].weights]}
  await mount(page,{rows:A,extra:{score:580,moves:5},values:[0.95,0.3,0.7],seed:11,level:level1,onNext:true,onMap:true})
  await drag(page,29,26)
  const panel=page.locator('.shade.presented[data-outcome="won"] .m3-panel')
  assert.ok(await panel.isVisible())
  assert.equal(await panel.locator('h2').textContent(),'LEVEL PASSED!')
  assert.deepEqual(await panel.locator('.action').allTextContents(),['Replay','Next','Map','Home'])
  const nextBtn=panel.locator('[data-m3="next"]')
  const mapBtn=panel.locator('[data-m3="map"]')
  assert.equal(await nextBtn.isEnabled(),true)
  assert.equal(await mapBtn.isVisible(),true)
  await nextBtn.click()
  assert.equal(await page.evaluate(()=>window.nextCalls),1)
  await page.evaluate(()=>{
    const button=document.querySelector('[data-m3="next"]')
    button.click()
    button.click()
  })
  assert.equal(await page.evaluate(()=>window.nextCalls),1)
  await mapBtn.click()
  assert.equal(await page.evaluate(()=>window.mapCalls),1)
  await page.evaluate(()=>document.querySelector('[data-m3="map"]').click())
  assert.equal(await page.evaluate(()=>window.mapCalls),1)

  await panel.locator('[data-m3="replay"]').click()
  await page.clock.runFor(1200)
  assert.equal(await page.locator('.m3-panel').count(),0)
  assert.equal(await left(page),'20')
  assert.equal(await score(page),'0 / 600')

  await page.evaluate(()=>window.view.dispose())
  await mount(page,{rows:A,extra:{score:2750,moves:5,target:2780},values:[0.95,0.3,0.7],seed:11,level:level50,isFinal:true,onNext:true,onMap:true})
  await drag(page,29,26)
  const finalPanel=page.locator('.shade.presented[data-outcome="complete"] .m3-panel')
  assert.ok(await finalPanel.isVisible())
  assert.equal(await finalPanel.locator('h2').textContent(),'CAMPAIGN COMPLETE!')
  assert.deepEqual(await finalPanel.locator('.action').allTextContents(),['Replay','Map','Home'])
  assert.equal(await finalPanel.locator('[data-m3="next"]').count(),0)
  assert.equal(await finalPanel.locator('[data-m3="map"]').isVisible(),true)
  await finalPanel.locator('[data-m3="map"]').click()
  assert.equal(await page.evaluate(()=>window.mapCalls),1)
})

test('still deals reveal all tokens immediately and schedule the idle hint',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{still:true,hint:true})
  const tokens=page.locator('.m3-token')
  assert.equal(await tokens.count(),64)
  assert.ok(await tokens.evaluateAll(nodes=>nodes.every(el=>el.style.transform==='' && el.style.opacity==='')))
  assert.ok(!(await cues(page)).includes('intro'))
  assert.equal(await page.locator('.m3-hint').count(),0)
  await page.clock.runFor(4016)
  assert.equal(await page.locator('.m3-hint').count(),1)
})

test('normal deals skip plateau writes and retain the late bounce',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page)
  await page.clock.runFor(600)
  const token=page.locator('.m3-token[data-cell="0"]')
  const plateau=await token.evaluate(el=>{
    window.dealWrites={transform:0,opacity:0}
    for(const property of Object.keys(window.dealWrites)){
      Object.defineProperty(el.style,property,{
        configurable:true,
        get(){return this.getPropertyValue(property)},
        set(value){window.dealWrites[property]++;this.setProperty(property,value)}
      })
    }
    return el.style.transform
  })
  await page.clock.runFor(32)
  assert.deepEqual(await page.evaluate(()=>window.dealWrites),{transform:0,opacity:0})
  await page.clock.runFor(168)
  assert.notEqual(await token.evaluate(el=>el.style.transform),plateau)
  const writes=await page.evaluate(()=>window.dealWrites)
  assert.ok(writes.transform>0)
  assert.equal(writes.opacity,0)
  await page.clock.runFor(320)
  assert.ok(await page.locator('.m3-token').evaluateAll(nodes=>
    nodes.every(el=>el.style.transform==='' && el.style.opacity==='')))
})
