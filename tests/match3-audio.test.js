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
      const ctx=new OfflineAudioContext(2,rate,rate)
      // Schedule all voices before rendering this isolated mix.
      ctx.resume=async()=>{}
      window.AudioContext=class{constructor(){return ctx}}
      const s=createAudio(match3Cues)
      if(muted) s.setSound(false)
      for(const [name,...args] of calls) s[name](...args)
      const buffer=await ctx.startRendering()
      const data=buffer.getChannelData(0)
      const right=buffer.getChannelData(1)
      const mono=data.every((sample,i)=>sample===right[i])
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
      return {mono,peak,active,rms:Math.sqrt(total/data.length)}
    }
    const cues=[
      ['m3Hover'],['m3Pickup'],['m3Thud'],
      ['m3Wave',0,1,[0],false,[]],['m3Wave',0,1,[1],false,[]],['m3Wave',0,1,[2],false,[]],
      ['m3Wave',0,1,[3],false,[]],['m3Wave',0,1,[4],true,[]],['m3Wave',3,6,[0,1,2,3,4],true,[0,1,2,3]],
      ['m3Bonus',0],['m3Bonus',3],['m3Wave',4,6,[0,1,2,3,4],true,[0,1,2,3],7],
      ['m3Sweep'],['m3Arrive'],['m3Chord'],['m3Victory'],['m3Fail']
    ]
    const out={}
    for(const cue of cues){
      const key=cue[0]+'('+cue.slice(1).join(',')+')'
      const result=await render([cue])
      if(cue[0]==='m3Wave'&&!result.mono) throw Error(key+' is off centre')
      out[key]=result.peak
    }
    for(let family=0;family<5;family++){
      async function wave(index,size){
        const result=await render([['m3Wave',index,1,[family],size>3,[],size]])
        if(!result.mono||result.peak>=1) throw Error('Invalid wave mix '+[family,index,size])
        return result.rms
      }
      let previous=await wave(0,3)
      for(let size=4;size<=7;size++){
        const current=await wave(0,size)
        if(current<=previous) throw Error('Flat size step '+[family,size])
        previous=current
      }
      // Separate float32 mixer renders can differ by a rounding unit.
      if(Math.abs(await wave(0,8)-previous)>1e-7) throw Error('Size must cap at seven')
      if(await wave(4,3)<=await wave(3,3)) throw Error('Missing fifth-wave cadence '+family)
      if(await wave(5,3)>=await wave(4,3)) throw Error('Repeated cadence '+family)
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
