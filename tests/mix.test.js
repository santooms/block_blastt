import test from 'node:test'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {browserTest,skipIntro} from '../fixtures.js'

test('AC9 phone mix raises soft cues and music without clipping transitions',async t=>{
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  const report=await page.evaluate(async()=>{
    const {createAudio}=await import('./src/audio.js')
    const rate=48000
    async function render(names,muted=false){
      const ctx=new OfflineAudioContext(1,rate*2,rate)
      // Schedule all voices before rendering this isolated mix.
      ctx.resume=async()=>{}
      window.AudioContext=class{constructor(){return ctx}}
      const s=createAudio(),extras=[]
      for(const name of names){
        if(name==='menu') s.menu(true)
        else if(name==='half') s.menu(true,.5)
        else if(name==='gameplay') s.menu(false)
        else if(name==='complete') s.levelWin(true)
        else if(name==='place') s.play({rows:[],cols:[],streak:0})
        else if(name==='clear') s.play({rows:[4],cols:[],streak:1})
        else if(name==='combo'){
          const effects=createAudio()
          effects.play({rows:[0,1,2],cols:[2,3],streak:6})
          extras.push(effects)
        }
        else s[name]()
      }
      if(muted)s.setSound(false)
      const data=(await ctx.startRendering()).getChannelData(0)
      for(const fx of extras) fx.dispose()
      s.dispose()
      let peak=0,active=0,total=0
      // Compare strongest 20ms windows so short ticks aren't penalized for silence.
      for(let i=0;i<data.length;i+=960){
        let energy=0
        for(const x of data.subarray(i,i+960)){
          peak=Math.max(peak,Math.abs(x))
          energy+=x*x
        }
        total+=energy
        active=Math.max(active,Math.sqrt(energy/960))
      }
      return {peak,active,rms:Math.sqrt(total/data.length)}
    }
    const cues={}
    for(const name of ['menu','click','pickup','returnPiece','deal','fail','almost','levelWin','complete',
      'place','clear','combo','tally','impact','victory']) cues[name]=await render([name])
    const transitions=[await render(['menu','click']),await render(['impact','victory']),
      await render(['combo','deal']),await render(['gameplay','combo'])]
    const audio=createAudio()
    const hasHover=typeof audio.hover==='function'
    audio.dispose()
    return {rate,cues,transitions,gameplay:await render(['gameplay']),muted:await render(['menu','click'],true),
      half:await render(['half']),hover:hasHover?await render(['hover']):null,
      mutedHover:hasHover?await render(['hover'],true):null}
  })
  if(process.env.BURST_EVIDENCE) await writeFile(join(process.env.BURST_EVIDENCE,'mix.json'),JSON.stringify(report,null,2))
  const cues=Object.values(report.cues)
  const levels=cues.map(c=>c.active)
  const summary=JSON.stringify(report)
  assert.equal(report.muted.peak,0)
  assert.equal(report.gameplay.peak,0,summary)
  assert.ok(report.cues.combo.active>report.gameplay.active*3,summary)
  assert.ok([...cues,...report.transitions].every(c=>c.peak>0&&c.peak<1),summary)
  assert.ok(report.cues.menu.rms>.105,summary)
  assert.ok(Math.min(...levels)>=.05 && Math.max(...levels)<=4*Math.min(...levels),summary)
  const ratio=report.half.rms/report.cues.menu.rms
  assert.ok(ratio>=.48 && ratio<.6,'half gain through soft limiter: '+ratio)
  assert.ok(report.hover?.active>0 && report.hover.peak<1)
  assert.equal(report.mutedHover.peak,0)
})

test('menu theme stops on entry and single clears earn praise in both modes',async t=>{
  const {page,url}=await browserTest(t,{viewport:{width:550,height:947},hasTouch:true})
  await page.addInitScript(()=>{
    window.loops=0
    const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start=function(...a){if(this.loop) loops++;return start.apply(this,a)}
    AudioBufferSourceNode.prototype.stop=function(...a){if(this.loop) loops--;return stop.apply(this,a)}
  })
  await page.goto(url)
  const tap=name=>page.getByRole('button',{name,exact:true}).tap()
  await skipIntro(page,'tap')
  assert.equal(await page.evaluate(()=>loops),1)
  await tap('Match-3')
  assert.equal(await page.evaluate(()=>loops),0)
  await tap('Home')
  assert.equal(await page.evaluate(()=>loops),1)
  await tap('Levels')
  assert.equal(await page.evaluate(()=>loops),1)
  await tap('Play Level 1')
  assert.equal(await page.evaluate(()=>loops),0)
  assert.equal(await page.locator('[data-action=music]').count(),0)
  await tap('Home')
  await tap('Music on')
  assert.equal(await page.locator('[data-action=music]').getAttribute('aria-label'),'Music half')
  assert.equal(await page.evaluate(()=>loops),1)
  await page.reload()
  await skipIntro(page)
  assert.equal(await page.evaluate(()=>loops),1)
  await tap('Music half')
  assert.equal(await page.evaluate(()=>loops),0)
  await page.reload()
  await skipIntro(page,'tap')
  assert.equal(await page.evaluate(()=>loops),0)
  await tap('Music off')
  assert.equal(await page.evaluate(()=>loops),1)
  assert.equal(await page.locator('[data-action=music]').getAttribute('aria-label'),'Music on')
  await tap('Endless')
  assert.equal(await page.evaluate(()=>loops),0)
  assert.equal(await page.locator('[data-action=music]').count(),0)
  const labels=await page.evaluate(async()=>{
    const {createEffects}=await import('./src/effects.js')
    return ['score','line-progress'].map(id=>{
      document.querySelector('#score,#line-progress').id=id
      const overlay=document.createElement('div')
      overlay.style.width='320px'
      document.body.append(overlay)
      const fx=createEffects(overlay,{})
      fx.play({rows:[2],cols:[],cells:[16],points:11,streak:1,color:3,
        cleared:Array.from({length:8},(_,i)=>({index:16+i,color:3}))})
      const words=overlay.textContent
      fx.dispose()
      return words
    })
  })
  for(const label of labels){
    assert.match(label,/Good!/)
    assert.doesNotMatch(label,/COMBO/)
  }
})

test('island hover voices play once per entry on unlocked stages and respect mute',async t=>{
  const {page,url}=await browserTest(t,{viewport:{width:1280,height:900}})
  await page.addInitScript(()=>{
    window.voices=0
    for(const type of [OscillatorNode,AudioBufferSourceNode]){
      const start=type.prototype.start
      type.prototype.start=function(...args){window.voices++;return start.apply(this,args)}
    }
  })
  await page.goto(url)
  await skipIntro(page)
  await page.getByRole('button',{name:'Levels',exact:true}).click()
  const open=page.locator('.island:has([data-stage="1"])'),locked=page.locator('.island:has([data-stage="2"])')
  const count=()=>page.evaluate(()=>window.voices)
  const before=await count()
  await locked.hover()
  assert.equal(await count(),before)
  await locked.click()
  const rejected=await count()
  assert.ok(rejected>before)
  assert.ok(await locked.locator('.face').evaluate(el=>el.getAnimations().some(a=>a.id==='locked')))
  assert.equal(await page.locator('#board').count(),0)
  await open.hover()
  const after=await count()
  assert.ok(after>rejected)
  await page.mouse.move(...await open.evaluate(el=>{
    const b=el.getBoundingClientRect()
    return [b.x+b.width*.55,b.y+b.height*.5]
  }))
  assert.equal(await count(),after)
  await page.getByRole('button',{name:'Sound on'}).click()
  const muted=await count()
  await locked.click()
  await open.hover()
  assert.equal(await count(),muted)
})
