import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {browserTest} from '../fixtures.js'

test('AC9/21 simultaneous clears hit harder and leave a brief debris tail',async t=>{
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  const report=await page.evaluate(async()=>{
    const rate=48000
    class RenderContext extends OfflineAudioContext {
      constructor(){super(1,rate,rate)}
      // Rendering begins only once all voices are scheduled.
      async resume(){}
    }
    const {createAudio}=await import('./src/audio.js')
    async function measure(lines,muted=false,streak=1){
      const context=new RenderContext()
      window.AudioContext=class {constructor(){return context}}
      const sound=createAudio()
      const rows=Array.from({length:lines},(_,i)=>i)
      const move={rows,cols:[],streak,cells:rows.map(r=>8*r),points:lines+10*lines**2*streak,
        cleared:rows.flatMap(r=>Array.from({length:8},(_,c)=>({index:8*r+c,color:1})))}
      sound.play(move)
      if(muted){
        sound.setSound(false)
        sound.play(move)
      }
      const samples=(await context.startRendering()).getChannelData(0)
      sound.dispose()
      function rms(data,start,end){
        const part=data.subarray(start*48,end*48)
        return Math.sqrt(part.reduce((sum,x)=>sum+x*x,0)/part.length)
      }
      // Two 5 ms moving averages attenuate the bells above the bass band.
      function lowpass(data){
        let sum=0
        return data.map((x,i)=>{
          sum+=x-(data[i-240]??0)
          return sum/240
        })
      }
      const bass=lowpass(lowpass(samples))
      // First differences emphasize short, bright debris over sustained low tones.
      const detail=samples.map((x,i)=>x-(samples[i-1]??0))
      const envelope=Array.from({length:50},(_,i)=>rms(samples,i*20,i*20+20))
      return {peak:samples.reduce((peak,x)=>Math.max(peak,Math.abs(x)),0),
        snapRms:rms(samples,158,188),chipsRms:rms(samples,213,246),attackRms:rms(samples,90,220),bassRms:rms(bass,90,260),
        tailRms:rms(samples,350,650),tailDetailRms:rms(detail,350,650),
        after800ms:rms(samples,800,1000),
        audibleEndMs:20*(1+envelope.findLastIndex(x=>x>.001)),rmsPer20ms:envelope}
    }
    const combos=[]
    for(let streak=2;streak<=6;streak++) combos.push(await measure(1,false,streak))
    return {rate,combos,mutedCombo:await measure(1,true,6),single:await measure(1),double:await measure(2),
      fiveAtStreakSix:await measure(5,false,6),muted:await measure(2,true)}
  })
  if(process.env.BURST_EVIDENCE){
    const dir=process.env.BURST_EVIDENCE
    await mkdir(dir,{recursive:true})
    await writeFile(join(dir,'audio.json'),JSON.stringify(report,null,2))
  }
  const {single,double,fiveAtStreakSix,muted}=report
  assert.equal(muted.peak,0,'mute must silence scheduled and future voices')
  for(const clear of [single,double,fiveAtStreakSix,...report.combos]){
    assert.ok(clear.peak>0 && clear.peak<1,'expected unclipped audio')
    assert.equal(clear.after800ms,0,'clear exceeded burst duration')
  }
  assert.ok(double.bassRms>single.bassRms*1.3,`bass RMS ${single.bassRms} → ${double.bassRms}`)
  assert.ok(double.attackRms>single.attackRms*1.1,'missing stronger attack')
  assert.ok(double.tailRms>single.tailRms*2,'missing debris energy')
  assert.ok(double.tailDetailRms>single.tailDetailRms*2,'missing higher-frequency debris')
  assert.equal(report.mutedCombo.peak,0)
  assert.ok(report.combos[0].snapRms>single.snapRms*1.35,'second clear needs a separate audible snap')
  assert.ok(report.combos[1].chipsRms>report.combos[0].chipsRms*1.35,'third clear needs an extra chip impact')
  let last=single
  for(const [i,combo] of report.combos.entries()){
    assert.ok(combo.bassRms>last.bassRms,'bass impact should rise at ×'+(i+2))
    assert.ok(combo.tailDetailRms>single.tailDetailRms*1.5,'missing debris at ×'+(i+2))
    last=combo
  }
  assert.ok(last.bassRms>=double.bassRms*.8 && last.bassRms<double.bassRms,
    'late combo should approach the double clear while preserving its stronger hit')
  assert.ok(last.tailRms>report.combos[0].tailRms,'late combos need a fuller tail')
  assert.ok(double.audibleEndMs>=single.audibleEndMs+60,'tail must extend beyond single clear')
})
