import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'

const puzzle=['10001001','11111011','01100011','11011011','00000000','11101111','11111110','10001110']
const click=(page,name)=>page.getByRole('button',{name,exact:true}).click()

async function open(t,rows=puzzle,shapes=['tee3','box','tee']){
  const {page,url}=await browserTest(t,{serviceWorkers:'block'})
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.addInitScript(run=>{
    for(const key of ['hardwareConcurrency','deviceMemory'])Object.defineProperty(navigator,key,{value:8})
    localStorage.setItem('burst-grid.v1',JSON.stringify(run))
    window.notes=[]
    const schedule=AudioParam.prototype.setValueAtTime
    AudioParam.prototype.setValueAtTime=function(hz,time){
      if(hz>1) notes.push({hz,time})
      return schedule.call(this,hz,time)
    }
  },{version:1,board:[...rows.join('')].map(Number),
    tray:shapes.map((shape,i)=>shape?{shape,color:i+1}:null),
    score:0,best:0,streak:0,sound:true,over:false})
  await page.goto(url)
  await skipIntro(page)
  return page
}

async function drop(page,slot,x,y){
  await page.locator('[data-slot="'+slot+'"]').hover()
  await page.mouse.down()
  const b=await page.locator('#board').boundingBox()
  await page.mouse.move(b.x+x*b.width/8,b.y+y*b.height/8,{steps:4})
  await page.mouse.up()
}

test('mouse can pull the island map down without starting a level',async t=>{
  const page=await open(t)
  await click(page,'Levels')
  const map=page.locator('.islands')
  const top=()=>map.evaluate(el=>el.scrollTop)
  const before=await top()
  const b=await map.boundingBox()
  await page.mouse.move(b.x+15,b.y+90)
  await page.mouse.down()
  await page.mouse.move(b.x+15,b.y+230,{steps:8})
  await page.mouse.up()
  assert.equal(await page.locator('#board').count(),0)
  assert.ok(await top()<before-80,'drag must scroll toward later stages')
  await click(page,'Level 1')
  assert.ok(await page.locator('#board').isVisible())
})

test('only the right T fits and its clear reopens the blocked tray',async t=>{
  const page=await open(t)
  await click(page,'Endless')
  await page.clock.runFor(800)
  const normal=()=>page.locator('[data-slot] .gem').evaluateAll(tiles=>tiles.every(tile=>{
    for(let el=tile;el && !el.matches('.tray');el=el.parentElement){
      const style=getComputedStyle(el)
      if(style.opacity!=='1'||/grayscale|saturate\(0\./.test(style.filter))return false
    }
    return true
  }))
  const save=()=>page.evaluate(()=>localStorage.getItem('burst-grid.v1'))
  const before=await save()
  assert.ok(await normal(),'non-fitting tray pieces must stay fully colored')
  await page.locator('[data-slot="1"]').hover()
  await page.mouse.down()
  assert.ok(await page.locator('.ghost').isVisible(),'can pick up non-fitting piece')
  await page.locator('#board').hover()
  await page.mouse.up()
  assert.equal(await page.locator('.ghost').count(),0)
  assert.equal(await save(),before)
  assert.equal(await page.locator('[data-slot="1"] .gem').count(),4)
  const scoreSize=()=>page.locator('#score').evaluate(el=>getComputedStyle(el).fontSize)
  const size=await scoreSize()
  const strip=await page.locator('#score i').evaluateHandle(el=>
    el.getAnimations({subtree:true}).find(a=>a.animationName==='score-slide'))
  await drop(page,2,3.5,5)
  assert.ok(await page.evaluate(strip=>{
    const score=document.querySelector('#score')
    return score.classList.contains('rolling') && strip.playState==='idle' &&
      !score.getAnimations({subtree:true}).some(a=>['rainbow','score-slide'].includes(a.animationName)) &&
      getComputedStyle(score).backgroundImage.includes('linear-gradient') &&
      getComputedStyle(score.querySelector('i')).visibility==='hidden'
  },strip))
  assert.equal(await page.locator('#score').textContent(),'70')
  await page.clock.runFor(800)
  assert.ok(await normal())
  assert.equal(await page.locator('[role=dialog]').count(),0)
  await page.clock.runFor(600)
  assert.ok(await page.evaluate(strip=>{
    const ink=document.querySelector('#score i')
    const slides=ink.getAnimations({subtree:true}).filter(a=>a.animationName==='score-slide')
    return slides.length===1 && slides[0]!==strip && slides[0].effect.getTiming().iterations===1 &&
      getComputedStyle(ink).visibility==='visible'
  },strip))
  assert.equal(await scoreSize(),size,'scoring must not shrink the Endless score')
})

test('terminal drop plays three descending notes after placement',async t=>{
  const page=await open(t,Array(4).fill(['01010101','10101010']).flat(),['dot','box',null])
  await click(page,'Endless')
  await page.evaluate(()=>notes.length=0)
  await drop(page,0,.5,.5)
  assert.equal(await page.getByRole('dialog').count(),0)
  // AC32: the dot blocks the board, so the run ends without another drop.
  await page.clock.runFor(1500+1100+115+85)
  assert.ok(await page.getByRole('button',{name:'Play again'}).isVisible())
  const notes=await page.evaluate(()=>window.notes)
  const [a,b,c]=notes.slice(-3)
  assert.ok(notes.length>=4 && notes[0].time<a.time && a.time<b.time && b.time<c.time &&
    a.hz>b.hz && b.hz>c.hz,JSON.stringify(notes))
})

test('tile highlights and rainbow score animate only with motion enabled',async t=>{
  const page=await open(t)
  await click(page,'Endless')
  const moving=()=>page.evaluate(()=>[
    [...document.querySelectorAll('#board .gem')].some(gem=>
      ['::before','::after'].some(p=>getComputedStyle(gem,p).animationName!=='none')),
    document.querySelector('#score i').getAnimations({subtree:true}).some(a=>
      a.animationName==='score-slide' && a.playState==='running' &&
      a.effect.getTiming().iterations===1 && a.effect.getTiming().duration===8000 &&
      a.effect.getKeyframes().some(k=>k.transform==='translateX(-75%)') &&
      getComputedStyle(a.effect.target).maskImage!=='none')
  ])
  assert.deepEqual(await moving(),[true,true])
  await page.locator('.play').evaluate(el=>{
    for(const a of el.getAnimations({subtree:true})) a.finish()
  })
  assert.ok(await page.locator('.play').evaluate(el=>
    !el.getAnimations({subtree:true}).length &&
    getComputedStyle(el.querySelector('#score i'),'::before').transform==='none' &&
    getComputedStyle(el.querySelector('.well'),'::after').opacity==='0' &&
    getComputedStyle(el.querySelector('small svg+svg')).opacity==='0' &&
    [...el.querySelectorAll('#board .gem:not(.c0),.tray .gem')].every(g=>getComputedStyle(g,'::after').opacity==='0')))
  await click(page,'Home')
  await click(page,'Endless')
  assert.deepEqual(await moving(),[true,true])
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.deepEqual(await moving(),[false,false])
})

test('entering play gives audible click feedback unless muted',async t=>{
  const page=await open(t)
  await click(page,'Endless')
  assert.ok(await page.evaluate(()=>notes.length>0))
  await click(page,'Home')
  await click(page,'Sound on')
  await page.evaluate(()=>notes.length=0)
  await click(page,'Endless')
  assert.equal(await page.evaluate(()=>notes.length),0)
})

test('unsupported mask keeps the static text gradient through an award',async t=>{
  const page=await open(t)
  await page.evaluate(()=>{
    const supports=CSS.supports.bind(CSS)
    CSS.supports=(...args)=>args[0]!=='mask-image' && supports(...args)
  })
  await click(page,'Endless')
  const gradient=async()=>assert.ok(await page.locator('#score').evaluate(el=>
    !el.classList.contains('masked') && getComputedStyle(el).backgroundImage.includes('linear-gradient') &&
    !el.getAnimations({subtree:true}).some(a=>['rainbow','score-slide'].includes(a.animationName))))
  await gradient()
  await drop(page,2,3.5,5)
  await gradient()
  await page.clock.runFor(1500)
  await gradient()
  assert.equal(await page.locator('#score').textContent(),'70')
})
