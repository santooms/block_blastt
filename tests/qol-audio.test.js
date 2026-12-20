import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest} from '../fixtures.js'

// Baselines measured at the S1 freeze commit 1955551 before AC33.
const baselines={
  pickup:0.12447412664072273,
  click:0.13068305370676764,
  deal:0.11838506507707997,
  returnPiece:0.1266567248201609,
  hover:0.05127570589531339
}

test('AC33 louder master lifts quiet cues by 6 dB while keeping peaks under the ceiling',async t=>{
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
    return {cues,transitions,gameplay:await render(['gameplay']),muted:await render(['menu','click'],true),
      hover:hasHover?await render(['hover']):null,
      mutedHover:hasHover?await render(['hover'],true):null}
  })
  const summary=JSON.stringify(report)
  for(const [name,baseline] of Object.entries(baselines)){
    const cue=name==='hover'?report.hover:report.cues[name]
    assert.ok(cue,'missing render for '+name)
    assert.ok(cue.active>=baseline*1.8,
      `${name} active ${cue.active} is below 1.8x baseline ${baseline} (${baseline*1.8})`)
  }
  for(const cue of [...Object.values(report.cues),...report.transitions]){
    assert.ok(cue.peak<=.985,'peak over ceiling: '+summary)
  }
  if(report.hover)assert.ok(report.hover.peak<=.985,'hover peak over ceiling: '+summary)
  assert.equal(report.muted.peak,0,'muted mix must be silent')
  if(report.mutedHover)assert.equal(report.mutedHover.peak,0,'muted hover must be silent')
})
