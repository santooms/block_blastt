import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest} from '../fixtures.js'

// Letters: f flame 0, m moon 1, s star 2, n note 3, g gold 4. Uppercase = tier 2.
const FAMILIES='fmsng'
function parse(rows){
  return rows.join('').split('').map(ch=>({family:FAMILIES.indexOf(ch.toLowerCase()),tier:ch===ch.toUpperCase()?2:1}))
}
const A=['fmsnfmsn','snfmsnfm','fmsnfmsn','snmgnsfm','fmsnfmsn','snfmsnfm','fmsnfmsn']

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

async function mount(page,{rows=null,extra={},values=[],seed=11,reduced=false}={}){
  await page.evaluate(async ({rows,extra,values,seed,reduced})=>{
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
    const audio=new Proxy({},{get:(_,name)=>(...args)=>{window.cues.push(name)}})
    const state=rows?{version:1,board:parse(rows),score:0,moves:20,target:600,phase:'playing',secured:false,...extra}:undefined
    window.view=mountMatch3(document.querySelector('#m3host'),{audio,sound:true,rng:scripted(values,seed),reducedMotion:reduced,state})
  },{rows,extra,values,seed,reduced})
}

async function centre(page,i){
  const box=await page.locator('.m3-board').boundingBox()
  return [box.x+(i%8+.5)*box.width/8,box.y+(Math.floor(i/8)+.5)*box.height/7]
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
  for(let i=0;i<56;i++){
    const family=await page.locator('.m3-token[data-cell="'+i+'"]').getAttribute('data-family')
    assert.equal(Number(family),board[i].family,'cell '+i)
  }
}

test('M3 view deals the injected seed into 56 tokens with a readable HUD',async t=>{
  const page=await open(t)
  await mount(page,{rows:null,values:[],seed:5})
  assert.equal(await page.locator('.m3-token').count(),56)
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
  for(let i=0;i<56;i++){
    const token=page.locator('.m3-token[data-cell="'+i+'"]')
    assert.equal(Number(await token.getAttribute('data-family')),expected[i].family,'cell '+i+' family')
    assert.equal(Number(await token.getAttribute('data-tier')),expected[i].tier,'cell '+i+' tier')
  }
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
  assert.ok(played.includes('m3Pop'))
})

test('M3-03 a nonmatching drop snaps back with a thud and costs nothing',async t=>{
  const page=await open(t)
  await mount(page,{rows:A})
  await drag(page,29,28)
  assert.equal(await left(page),'20')
  assert.equal(await score(page),'0 / 600')
  await expectFamilies(page,A)
  assert.ok((await cues(page)).includes('m3Thud'))
})

test('M3-02 M3-03 a tap and a drop outside the board are free and silent',async t=>{
  const page=await open(t)
  await mount(page,{rows:A})
  const [x,y]=await centre(page,29)
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.up()
  await page.clock.runFor(3000)
  const box=await page.locator('.m3-board').boundingBox()
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x,box.y-60,{steps:6})
  await page.mouse.up()
  await page.clock.runFor(3000)
  assert.equal(await left(page),'20')
  await expectFamilies(page,A)
  assert.ok(!(await cues(page)).includes('m3Thud'))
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

test('M3-08 losing shows the final score with Retry and Home',async t=>{
  const page=await open(t)
  await mount(page,{rows:A,extra:{moves:1},values:[0.95,0.3,0.7],seed:11})
  await drag(page,29,26)
  const panel=page.locator('.m3-panel')
  assert.ok(await panel.isVisible())
  assert.ok((await panel.textContent()).includes('30'))
  assert.ok((await page.getByRole('button',{name:'Retry',exact:true}).count())>0)
  assert.ok((await page.locator('.m3-panel [data-action="home"]').count())>0)
  await page.getByRole('button',{name:'Retry',exact:true}).click()
  await page.clock.runFor(1000)
  assert.equal(await page.locator('.m3-panel').count(),0)
  assert.equal(await left(page),'20')
  assert.equal(await score(page),'0 / 600')
})

test('M3-11 winning shows Level Complete with total, target, surplus, Replay, disabled Next and Home',async t=>{
  const page=await open(t)
  await mount(page,{rows:A,extra:{score:580,moves:5},values:[0.95,0.3,0.7],seed:11})
  await drag(page,29,26)
  const text=await page.locator('.m3-panel').textContent()
  for(const expected of ['Level Complete','610','600','10']) assert.ok(text.includes(expected),expected)
  const replay=page.getByRole('button',{name:'Replay',exact:true})
  assert.equal(await replay.isEnabled(),true)
  assert.equal(await page.getByRole('button',{name:'Next',exact:true}).isDisabled(),true)
  assert.ok((await page.locator('.m3-panel [data-action="home"]').count())>0)
  await replay.click()
  await page.clock.runFor(1000)
  assert.equal(await left(page),'20')
  assert.equal(await score(page),'0 / 600')
})

test('M3-17 reduced motion still credits the reward',async t=>{
  const page=await open(t,true)
  await mount(page,{rows:A,values:[0.95,0.3,0.7],reduced:true})
  await drag(page,29,26)
  assert.equal(await score(page),'30 / 600')
  assert.equal(await left(page),'19')
})
