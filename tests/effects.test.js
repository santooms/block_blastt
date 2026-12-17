import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest} from '../fixtures.js'

function event(streak,lines=1){
  const rows=streak?Array.from({length:lines},(_,i)=>i):[]
  const cleared=rows.flatMap(row=>Array.from({length:8},(_,col)=>({index:8*row+col,color:1+col%6})))
  return {streak,rows,cols:[],cleared,cells:streak?rows.map(row=>row*8):[16],
    points:streak?lines+10*streak*lines**2:1}
}

async function setup(t,{level=false,reduced=false}={}){
  const {page,url}=await browserTest(t,{reducedMotion:reduced?'reduce':'no-preference'})
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
  await page.goto(url+'harness.html')
  await page.evaluate(async level=>{
    if(level)document.querySelector('#score').id='line-progress'
    window.labels=[]
    // Include text painted to canvas as well as DOM feedback.
    for(const method of ['fillText','strokeText']){
      const original=CanvasRenderingContext2D.prototype[method]
      CanvasRenderingContext2D.prototype[method]=function(text,...args){
        labels.push(String(text))
        return original.call(this,text,...args)
      }
    }
    const {createAudio}=await import('./src/audio.js')
    const {createEffects}=await import('./src/effects.js')
    window.sound=createAudio()
    window.fx=createEffects(document.querySelector('#overlay'),sound)
  },level)
  return page
}

async function feedback(page,move){
  await page.evaluate(move=>{labels.length=0;fx.play(move)},move)
  const frames=[]
  for(const ms of [32,96,160,144,160,160]){
    await page.clock.runFor(ms)
    frames.push(await page.evaluate(()=>[document.body.innerText,...labels.splice(0)].join('|')))
  }
  return frames.join('|').replaceAll(/\s/g,'')
}

test('muted Endless shows actual awards and true combo, and non-clears reset it',async t=>{
  const page=await setup(t)
  await page.evaluate(()=>fx.setSound(false))
  for(const streak of [1,2,3,5,6,9,0,1]){
    const move=event(streak)
    const text=await feedback(page,move)
    assert.match(text,new RegExp('\\+'+move.points+'(?![0-9])'))
    if(streak>1)assert.ok(text.includes('COMBO×'+streak),text)
    else assert.doesNotMatch(text,/COMBO/)
    await page.clock.runFor(64)
    assert.equal(await page.evaluate(()=>document.body.innerText.trim()),'42')
  }
})

test('Levels reports combined line count under reduced motion without moving the board',async t=>{
  const page=await setup(t,{level:true,reduced:true})
  const text=await feedback(page,event(3,2))
  assert.match(text,/\+2(?!\d)/)
  assert.doesNotMatch(text,/\+122/)
  assert.equal(await page.evaluate(()=>document.getAnimations().some(anim=>
    anim.effect.getKeyframes().some(frame=>frame.translate||frame.transform&&frame.transform!=='none'))),false)
})

test('rapid clears preserve latest combined award, pass through input and clean up',async t=>{
  const page=await setup(t)
  await page.evaluate(move=>fx.play(move),event(2))
  await page.clock.runFor(64)
  const text=await feedback(page,event(3,2))
  assert.match(text,/\+122/)
  assert.match(text,/COMBO×3/)
  assert.equal(await page.evaluate(()=>{
    const overlay=document.querySelector('#overlay')
    const rect=overlay.getBoundingClientRect()
    return overlay.contains(document.elementFromPoint(rect.left+80,rect.top+80))
  }),false)
  await page.evaluate(move=>{fx.play(move);fx.dispose();labels.length=0},event(5))
  await page.clock.runFor(832)
  assert.equal(await page.evaluate(()=>document.body.innerText.trim()),'42')
  assert.deepEqual(await page.evaluate(()=>labels),[])
})

test('local synthesis plays a pop, climbs six notes with bass, caps pitch, staggers chimes and mutes',async t=>{
  const page=await setup(t)
  const notes=await page.evaluate(async moves=>{
    const tones=[]
    const start=OscillatorNode.prototype.start
    const schedule=AudioParam.prototype.setValueAtTime
    const values=new WeakMap()
    AudioParam.prototype.setValueAtTime=function(v,...args){
      if(!values.has(this))values.set(this,v)
      return schedule.call(this,v,...args)
    }
    OscillatorNode.prototype.start=function(when,...args){
      tones.push({hz:values.get(this.frequency)??this.frequency.value,when:when??0})
      return start.call(this,when,...args)
    }
    const groups=[]
    for(const move of moves){
      await fx.play(move)
      groups.push(tones.splice(0))
    }
    fx.setSound(false)
    await fx.play(moves[1])
    groups.push(tones.splice(0))
    fx.dispose()
    return groups
  },[0,1,2,3,4,5,6,7].map(n=>event(n)).concat(event(1,2)))
  assert.ok(notes[0].length,'placement pop missing')
  for(const [i,hz] of [523,659,784,1047,1319,1568,1568].entries()){
    assert.ok(notes[i+1].some(note=>Math.abs(note.hz-hz)<4),'missing bell '+hz)
    assert.ok(notes[i+1].some(note=>note.hz<250),'missing bass')
  }
  const bells=notes[8].filter(note=>note.hz>=500)
  assert.ok(bells.some(a=>bells.some(b=>b.when>a.when&&b.hz>a.hz)),'missing staggered rising chime')
  assert.deepEqual(notes[9],[])
})
