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
    const board=document.createElement('div')
    board.id='board'
    document.body.prepend(board)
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

test('kick starts at the first clear, builds through six, and stops on non-clears',async t=>{
  const page=await setup(t)
  const kicks=await page.evaluate(moves=>{
    fx.setSound(false)
    return moves.map(move=>{
      fx.play(move)
      const impulse=document.querySelector('#board').getAnimations().find(a=>
        a.effect.getKeyframes().some(frame=>frame.translate))
      if(!impulse) return null
      const amplitude=Math.max(...impulse.effect.getKeyframes().map(frame=>
        Math.max(...frame.translate.split(' ').map(v=>Math.abs(parseFloat(v))))))
      return {amplitude,duration:impulse.effect.getTiming().duration}
    })
  },[1,2,3,4,5,6,7,0].map(n=>event(n)).concat(event(1,2)))
  assert.ok(kicks[0]?.amplitude>0)
  for(let i=1;i<6;i++){
    assert.ok(kicks[i].amplitude>=kicks[i-1].amplitude)
    assert.ok(kicks[i].duration>kicks[i-1].duration)
  }
  assert.deepEqual(kicks[6],kicks[5])
  assert.equal(kicks[7],null)
  assert.ok(kicks[8].amplitude>kicks[0].amplitude)
})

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

// Sample actual overlay pixels so both DOM tiles and canvas effects are covered.
async function pixels(page){
  const clip=await page.locator('#overlay').boundingBox()
  const png=await page.screenshot({clip,scale:'css'})
  return page.evaluate(async data=>{
    const img=new Image()
    img.src='data:image/png;base64,'+data
    await img.decode()
    const ctx=new OffscreenCanvas(320,320).getContext('2d')
    ctx.drawImage(img,0,0)
    const rgba=ctx.getImageData(0,0,320,320).data
    let pink=0,top=0,bottom=0
    for(let i=0;i<rgba.length;i+=4){
      const r=rgba[i],g=rgba[i+1],b=rgba[i+2]
      if(Math.max(r,g,b)-Math.min(r,g,b)>45){
        if(i<rgba.length/2)top++
        else bottom++
      }
      const x=i/4%320,y=Math.floor(i/1280)
      if(r>g+45 && b>g+20 && r>b && Math.hypot(x-140,y-180)>23)pink++
    }
    return {pink,top,bottom}
  },png.toString('base64'))
}

test('AC27 intro fills from below, holds a full board, drains from above and cancels',async t=>{
  const page=await setup(t)
  assert.ok(await page.evaluate(()=>typeof fx.intro==='function' && typeof fx.cancelIntro==='function'))
  await page.evaluate(()=>{fx.setSound(false);fx.intro()})
  await page.clock.runFor(240)
  const filling=await pixels(page)
  assert.ok(filling.bottom>filling.top)
  await page.clock.runFor(360)
  const full=await pixels(page)
  assert.ok(full.top>20000 && full.bottom>20000)
  await page.clock.runFor(352)
  const draining=await pixels(page)
  assert.ok(draining.bottom>draining.top)
  await page.clock.runFor(448)
  const empty={pink:0,top:0,bottom:0}
  assert.deepEqual(await pixels(page),empty)
  await page.evaluate(()=>{fx.intro()})
  await page.clock.runFor(272)
  await page.evaluate(()=>fx.cancelIntro())
  assert.deepEqual(await pixels(page),empty)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.evaluate(()=>{fx.intro()})
  await page.clock.runFor(576)
  assert.deepEqual(await pixels(page),empty)
})

test('AC28 muted drop splashes tile color beyond its footprint except in reduced motion',async t=>{
  const page=await setup(t)
  for(const reduced of [false,true]){
    await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'})
    await page.evaluate(move=>{fx.setSound(false);fx.play(move)},{...event(0),cells:[35],color:5})
    await page.clock.runFor(144)
    const {pink}=await pixels(page)
    if(reduced)assert.equal(pink,0)
    else assert.ok(pink>6,'expected pink droplets outside the placed cell')
    await page.clock.runFor(672)
    assert.equal((await pixels(page)).pink,0)
  }
})

test('AC28 praise follows streak tiers alongside the exact combo and award',async t=>{
  const page=await setup(t)
  await page.evaluate(()=>fx.setSound(false))
  for(const streak of [2,3,4,5,8]){
    const move=event(streak)
    const text=await feedback(page,move)
    assert.match(text,streak<5?/great/i:/amazing/i)
    assert.ok(text.includes('COMBO\u00d7'+streak))
    assert.ok(text.includes('+'+move.points))
  }
})

test('intro renders one face per cell through the atlas socket and cleans up',async t=>{
  const page=await setup(t)
  const result=await page.evaluate(()=>{
    fx.setSound(false)
    fx.intro(c=>'<i class="gem c'+c+'"></i>')
    const grid=document.querySelector('.burst-opening.atlas')
    const cells=grid?.querySelectorAll(':scope > div').length ?? 0
    const gems=grid?.querySelectorAll('.gem').length ?? 0
    fx.cancelIntro()
    return {
      atlas:!!grid,
      cells,
      gems,
      left:document.querySelectorAll('.burst-opening, .burst-opening *').length,
      layerChildren:document.querySelector('#overlay .burst-layer')?.childElementCount ?? -1
    }
  })
  assert.equal(result.atlas,true)
  assert.equal(result.cells,64)
  assert.equal(result.gems,64,'expected exactly one gem per cell: '+result.gems)
  assert.equal(result.left,0)
  assert.equal(result.layerChildren,0)
})

test('intro lookahead batches tones and cancelIntro stops pending batches',async t=>{
  const page=await setup(t)
  await page.evaluate(async()=>{
    const {createAudio}=await import('./src/audio.js')
    const starts=[]
    let now=0
    class Param{
      constructor(){this.value=0}
      setValueAtTime(value){this.value=value}
      linearRampToValueAtTime(){}
      exponentialRampToValueAtTime(){}
      setTargetAtTime(){}
      cancelScheduledValues(){}
    }
    class Node{
      connect(target){return target}
      disconnect(){}
    }
    class Oscillator extends Node{
      constructor(){
        super()
        this.type='sine'
        this.frequency=new Param()
        this.onended=null
      }
      start(when=0){starts.push(when)}
      stop(){}
    }
    class Gain extends Node{
      constructor(){super();this.gain=new Param()}
    }
    class MockContext{
      constructor(){this.state='running';this.destination=new Node()}
      get currentTime(){return now}
      createGain(){return new Gain()}
      createWaveShaper(){return new Node()}
      createOscillator(){return new Oscillator()}
      close(){return Promise.resolve()}
    }
    window.AudioContext=MockContext
    window.audioTest={starts,createAudio,audio:createAudio(),setNow:value=>{now=value}}
  })
  const initial=await page.evaluate(()=>{
    const {starts,audio}=window.audioTest
    starts.length=0
    audio.intro()
    return starts.slice()
  })
  assert.ok(initial.length>0,'intro scheduled no tones')
  assert.ok(initial.length<16,'intro should batch, not schedule all 51 synchronously: '+initial.length)
  assert.ok(initial.every(when=>when<=.12+1e-9),'initial batch escaped the 120 ms lookahead: '+initial)
  const cancelled=await page.evaluate(()=>{
    const {starts,audio}=window.audioTest
    audio.cancelIntro()
    return starts.length
  })
  for(let elapsed=60;elapsed<=1500;elapsed+=60){
    await page.evaluate(ms=>window.audioTest.setNow(ms/1000),elapsed)
    await page.clock.runFor(60)
  }
  assert.equal(await page.evaluate(()=>window.audioTest.starts.length),cancelled,
    'cancelled intro kept scheduling batches')
  const firstBatch=await page.evaluate(()=>{
    const {starts,audio,createAudio,setNow}=window.audioTest
    audio.dispose()
    starts.length=0
    setNow(0)
    window.audioTest.audio=createAudio()
    window.audioTest.audio.intro()
    return starts.length
  })
  assert.ok(firstBatch>0 && firstBatch<16,'fresh intro should start batched: '+firstBatch)
  const counts=[firstBatch]
  for(let elapsed=60;elapsed<=1500;elapsed+=60){
    await page.evaluate(ms=>window.audioTest.setNow(ms/1000),elapsed)
    await page.clock.runFor(60)
    counts.push(await page.evaluate(()=>window.audioTest.starts.length))
  }
  assert.equal(counts.at(-1),51,'expected all 51 intro tones scheduled: '+counts.join(','))
  assert.ok(counts.some(count=>count>firstBatch && count<51),
    'expected tones to arrive in batches: '+counts.join(','))
  await page.evaluate(()=>window.audioTest.audio.dispose())
})
