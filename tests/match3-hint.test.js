import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {browserTest} from '../fixtures.js'

const A=['fmsnfmsn','snfmsnfm','fmsnfmsn','snmgnsfm','fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm']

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

async function mount(page,{rows=null,values=[],seed=11,reduced=false,still=false,useHint=true,hintValue=null}={}){
  await page.evaluate(async ({rows,values,seed,reduced,still,useHint,hintValue})=>{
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
    const audio=new Proxy({},{get:()=>()=>{}})
    const state=rows?{version:1,board:parse(rows),score:0,moves:20,target:600,phase:'playing',secured:false}:undefined
    let hint=null
    if(useHint){
      let val=hintValue
      let shown=false
      hint={
        read(){return val},
        shouldShow(){return !shown && val!=='done'},
        markShown(){shown=true;if(val!=='done') val=val==='1'?'done':'1'},
        markDone(){shown=true;val='done'}
      }
    }
    window.hintStore=hint
    const host=document.querySelector('#m3host')
    window.view?.dispose()
    host.replaceChildren()
    window.view=mountMatch3(host,{audio,sound:true,rng:scripted(values,seed),reducedMotion:reduced,still,shineRng:lcg(17),hint,state})
  },{rows,values,seed,reduced,still,useHint,hintValue})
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

test('AC39 / M3-15 fresh deal timing, visual contract, and auto-removal',async t=>{
  const page=await open(t)
  await mount(page,{rows:null,seed:5})
  await page.clock.runFor(4000)
  assert.equal(await page.locator('.m3-hint').count(),0)

  await page.clock.runFor(1400)
  assert.equal(await page.locator('.m3-hint').count(),1)
  assert.equal(await page.locator('.m3-token').count(),64)
  const info=await page.evaluate(()=>{
    const el=document.querySelector('.m3-hint')
    return {
      text:el.textContent.trim(),
      ariaHidden:el.getAttribute('aria-hidden'),
      pointerEvents:getComputedStyle(el).pointerEvents,
      from:el.dataset.from,
      to:el.dataset.to,
      movers:el.querySelectorAll('.m3-hint-mover').length,
      stored:window.hintStore.read()
    }
  })
  assert.deepEqual(info,{
    text:'',
    ariaHidden:'true',
    pointerEvents:'none',
    from:'27',
    to:'28',
    movers:1,
    stored:'1'
  })

  await page.clock.runFor(1900)
  assert.equal(await page.locator('.m3-hint').count(),0)
})

test('AC39 / M3-15 cancels on press during deal, cancelHint, pause, and resize',async t=>{
  const page=await open(t)
  await page.clock.pauseAt(new Date('2025-01-01T12:01Z'))
  await mount(page,{rows:null,seed:5})
  const [x,y]=await centre(page,0)
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.up()
  await page.clock.runFor(10000)
  assert.equal(await page.locator('.m3-hint').count(),0)

  await mount(page,{rows:null,seed:5})
  await page.clock.runFor(5400)
  assert.equal(await page.locator('.m3-hint').count(),1)
  await page.evaluate(()=>window.view.cancelHint())
  assert.equal(await page.locator('.m3-hint').count(),0)

  await mount(page,{rows:null,seed:5})
  await page.clock.runFor(5400)
  assert.equal(await page.locator('.m3-hint').count(),1)
  await page.evaluate(()=>window.view.pause())
  assert.equal(await page.locator('.m3-hint').count(),0)

  await mount(page,{rows:null,seed:5})
  await page.clock.runFor(5400)
  assert.equal(await page.locator('.m3-hint').count(),1)
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')))
  assert.equal(await page.locator('.m3-hint').count(),0)
})

test('AC39 / M3-15 2-session cap, first-valid-move retirement, and RNG invariance',async t=>{
  const page=await open(t)
  await mount(page,{rows:null,seed:5,hintValue:null})
  await page.clock.runFor(5400)
  assert.equal(await page.locator('.m3-hint').count(),1)
  const afterSession1=await page.evaluate(()=>window.hintStore.read())
  assert.equal(afterSession1,'1')
  await page.evaluate(()=>window.view.dispose())

  await mount(page,{rows:null,seed:5,hintValue:afterSession1})
  await page.clock.runFor(5400)
  assert.equal(await page.locator('.m3-hint').count(),1)
  const afterSession2=await page.evaluate(()=>window.hintStore.read())
  assert.equal(afterSession2,'done')
  await page.evaluate(()=>window.view.dispose())

  await mount(page,{rows:null,seed:5,hintValue:afterSession2})
  await page.clock.runFor(10000)
  assert.equal(await page.locator('.m3-hint').count(),0)
  await page.evaluate(()=>window.view.dispose())

  const snapshot=()=>page.evaluate(()=>({
    left:document.querySelector('.m3-moves').getAttribute('data-left'),
    score:document.querySelector('.m3-score').textContent.trim(),
    board:Array.from({length:64},(_,i)=>{
      const el=document.querySelector(`.m3-token[data-cell="${i}"]`)
      return `${el.dataset.family}:${el.dataset.tier}`
    })
  }))

  await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11,useHint:true,hintValue:null})
  await drag(page,29,26)
  assert.equal(await page.evaluate(()=>window.hintStore.read()),'done')
  const withHint=await snapshot()
  assert.equal(withHint.left,'19')
  assert.equal(withHint.score,'30 / 600')

  await mount(page,{rows:A,values:[0.95,0.3,0.7],seed:11,useHint:false})
  await drag(page,29,26)
  const withoutHint=await snapshot()
  assert.deepEqual(withHint,withoutHint)
})

test('AC39 / M3-15 reduced motion and weak device show static outlines with zero animations',async t=>{
  const pageReduced=await open(t,true)
  await mount(pageReduced,{rows:null,seed:5,reduced:true})
  await pageReduced.clock.runFor(4200)
  assert.equal(await pageReduced.locator('.m3-hint.static').count(),1)
  const reducedInfo=await pageReduced.evaluate(()=>{
    const el=document.querySelector('.m3-hint.static')
    const nodes=[el,...el.querySelectorAll('*')]
    return {
      text:el.textContent.trim(),
      movers:el.querySelectorAll('.m3-hint-mover').length,
      animations:nodes.reduce((n,node)=>n+node.getAnimations().length,0)
    }
  })
  assert.deepEqual(reducedInfo,{text:'',movers:0,animations:0})
  const [rx,ry]=await centre(pageReduced,0)
  await pageReduced.mouse.move(rx,ry)
  await pageReduced.mouse.down()
  assert.equal(await pageReduced.locator('.m3-hint').count(),0)
  await pageReduced.mouse.up()

  const pageStill=await open(t,false)
  await mount(pageStill,{rows:null,seed:5,still:true})
  await pageStill.clock.runFor(5400)
  assert.equal(await pageStill.locator('.m3-hint.static').count(),1)
  const stillInfo=await pageStill.evaluate(()=>{
    const el=document.querySelector('.m3-hint.static')
    const nodes=[el,...el.querySelectorAll('*')]
    return {
      text:el.textContent.trim(),
      movers:el.querySelectorAll('.m3-hint-mover').length,
      animations:nodes.reduce((n,node)=>n+node.getAnimations().length,0)
    }
  })
  assert.deepEqual(stillInfo,{text:'',movers:0,animations:0})
})

test('Match-3 architecture invariant: zero imports from outside src/match3/',()=>{
  for(const rel of ['src/match3/index.js','src/match3/view.js','src/match3/engine.js','src/match3/audio.js']){
    const src=readFileSync(new URL('../'+rel,import.meta.url),'utf8')
    assert.ok(!/\b(?:import|export)\b[^;\n]*['"]\.\.\//.test(src),`${rel} must not import from ../`)
    assert.ok(!/import\s*\(\s*['"]\.\.\//.test(src),`${rel} must not dynamically import from ../`)
  }
})
