import test from 'node:test'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {browserTest} from '../fixtures.js'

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
      const s=createAudio()
      for(const name of names){
        if(name==='menu') await s.menu(true)
        else if(name==='complete') s.levelWin(true)
        else if(name==='place') s.play({rows:[],cols:[],streak:0})
        else if(name==='clear') s.play({rows:[4],cols:[],streak:1})
        else if(name==='combo') s.play({rows:[0,1,2],cols:[2,3],streak:6})
        else s[name]()
      }
      if(muted)s.setSound(false)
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
    const cues={}
    for(const name of ['menu','click','pickup','returnPiece','deal','fail','almost','levelWin','complete',
      'place','clear','combo','tally','impact','victory']) cues[name]=await render([name])
    const transitions=[await render(['menu','click']),await render(['impact','victory']),
      await render(['combo','deal'])]
    return {rate,cues,transitions,muted:await render(['menu','click'],true)}
  })
  if(process.env.BURST_EVIDENCE) await writeFile(join(process.env.BURST_EVIDENCE,'mix.json'),JSON.stringify(report,null,2))
  const cues=Object.values(report.cues)
  const levels=cues.map(c=>c.active)
  const summary=JSON.stringify(report)
  assert.equal(report.muted.peak,0)
  assert.ok([...cues,...report.transitions].every(c=>c.peak>0&&c.peak<1),summary)
  assert.ok(report.cues.menu.rms>.105,summary)
  assert.ok(Math.min(...levels)>=.05 && Math.max(...levels)<=4*Math.min(...levels),summary)
})

test('Arcade Rush loops once per menu, cancels pending playback and fades on exit',async t=>{
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  const result=await page.evaluate(async()=>{
    const {createAudio}=await import('./src/audio.js')
    const ctx=new OfflineAudioContext(2,44100*27,44100)
    ctx.resume=async()=>{}
    window.AudioContext=class{constructor(){return ctx}}
    const audio=createAudio()
    const canceled=audio.menu(true)
    audio.menu(false)
    await canceled
    const sources=[]
    const original=ctx.createBufferSource.bind(ctx)
    ctx.createBufferSource=()=>{const node=original(); sources.push(node);return node}
    await Promise.all([audio.menu(true),audio.menu(true)])
    await audio.menu(true)
    const stopped=ctx.suspend(26)
    const rendered=ctx.startRendering()
    await stopped
    audio.menu(false)
    await OfflineAudioContext.prototype.resume.call(ctx)
    const signal=(await rendered).getChannelData(0)
    const peak=(a,b)=>signal.subarray(Math.floor(a*44100),Math.floor(b*44100)).reduce((m,x)=>Math.max(m,Math.abs(x)),0)
    audio.dispose()
    return {count:sources.length,loop:sources[0]?.loopEnd,before:peak(25.5,25.6),after:peak(25.6,25.7),exit:peak(26.5,27)}
  })
  assert.equal(result.count,1)
  assert.ok(Math.abs(result.loop-25.6)<.001)
  assert.ok(result.before>.01 && result.after>.01)
  assert.equal(result.exit,0)
})
