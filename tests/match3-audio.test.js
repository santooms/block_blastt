import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest} from '../fixtures.js'

test('M3-18 Match-3 cues are audible, below clipping and silent when muted',async t=>{
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  const report=await page.evaluate(async()=>{
    const {createAudio}=await import('./src/audio.js')
    const {match3Cues}=await import('./src/match3/audio.js')
    const rate=48000
    async function render(calls,muted=false){
      const ctx=new OfflineAudioContext(1,rate,rate)
      // Schedule all voices before rendering this isolated mix.
      ctx.resume=async()=>{}
      window.AudioContext=class{constructor(){return ctx}}
      const s=createAudio(match3Cues)
      if(muted) s.setSound(false)
      for(const [name,...args] of calls) s[name](...args)
      const data=(await ctx.startRendering()).getChannelData(0)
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
    const cues=[
      ['m3Hover'],['m3Pickup'],['m3Thud'],
      ['m3Wave',0,1,[0],false,[]],['m3Wave',0,1,[1],false,[]],['m3Wave',0,1,[2],false,[]],
      ['m3Wave',0,1,[3],false,[]],['m3Wave',0,1,[4],true,[]],['m3Wave',3,6,[0,1,2,3,4],true,[0,1,2,3]],
      ['m3Bonus',0],['m3Bonus',3],['m3Ultimate'],
      ['m3Sweep'],['m3Arrive'],['m3Chord'],['m3Victory'],['m3Fail']
    ]
    const out={}
    for(const cue of cues){
      const key=cue[0]+'('+cue.slice(1).join(',')+')'
      out[key]=(await render([cue])).peak
    }
    out.muted=(await render(cues,true)).peak
    return out
  })
  for(const [cue,peak] of Object.entries(report)){
    if(cue==='muted') continue
    assert.ok(peak>0.01,cue+' peak '+peak+' is too quiet')
    assert.ok(peak<1,cue+' peak '+peak+' clips')
  }
  assert.equal(report.muted,0)
})
