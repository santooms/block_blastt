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

test('Match-3 payoff timing, width, cache and cancellation',async t=>{
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  const result=await page.evaluate(async()=>{
    const {createAudio}=await import('./src/audio.js')
    const {match3Cues}=await import('./src/match3/audio.js')
    async function render(name,mode){
      const ctx=new OfflineAudioContext(2,48000*4,48000)
      ctx.resume=async()=>{}
      window.AudioContext=class{constructor(){return ctx}}
      const keeper=createAudio()
      keeper.click()
      keeper.cancelPreview()
      const s=createAudio(match3Cues)
      let allocated=0
      const make=ctx.createBuffer.bind(ctx)
      ctx.createBuffer=(...args)=>{allocated++;return make(...args)}
      s[name]()
      if(mode){
        s[name]()
        if(mode==='mute') s.setSound(false)
        else s.dispose()
      }
      const b=await ctx.startRendering()
      if(mode!=='dispose') s.dispose()
      keeper.dispose()
      const l=b.getChannelData(0),r=b.getChannelData(1)
      function windowRms(start,end,side=false){
        let sum=0
        for(let i=start*48;i<end*48;i++) sum+=((l[i]+(side?-r[i]:r[i]))/2)**2
        return Math.sqrt(sum/((end-start)*48))
      }
      const peak=l.reduce((p,x,i)=>Math.max(p,Math.abs(x),Math.abs(r[i])),0)
      return {peak,allocated,early:windowRms(0,16,true),
        attack:windowRms(25,120),hit:windowRms(155,300),wide:name==='m3Chord'?windowRms(500,800,true):windowRms(155,500,true),
        first:windowRms(230,290),second:windowRms(444,504),tail:windowRms(700,900)}
    }
    return [await render('m3Ultimate'),await render('m3Chord'),
      await render('m3Ultimate','mute'),await render('m3Chord','dispose')]
  })
  const [u,j,m,d]=result
  for(const x of [u,j]){
    assert.ok(x.peak>.35 && x.peak<.46)
    assert.ok(x.early<.0001 && x.wide/x.peak>.06)
  }
  assert.ok(u.attack/u.peak>.10 && u.hit/u.peak>.18 && u.tail/u.peak>.012)
  assert.ok(j.first/j.peak>.12 && j.second/j.peak>.12)
  for(const x of [m,d]){
    assert.equal(x.allocated,1)
    assert.equal(x.peak,0)
  }
})

test('Match-3 waves widen, retain distinct colours and resolve without a pause',async t=>{
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  const report=await page.evaluate(async()=>{
    const {createAudio}=await import('./src/audio.js')
    const {match3Cues}=await import('./src/match3/audio.js')
    const ctx=new OfflineAudioContext(2,48000*18,48000)
    ctx.resume=async()=>{}
    window.AudioContext=class{constructor(){return ctx}}
    let time=0
    Object.defineProperty(ctx,'currentTime',{get:()=>time})
    const s=createAudio(match3Cues)
    for(let i=0;i<5;i++){
      time=i
      s.m3Wave(0,1,[i])
      time=i+5
      s.m3Wave(i,1,[0])
    }
    time=10
    s.m3Wave(0,1,[0],true)
    time=11
    s.m3Wave(0,1,[0],true,[0])
    time=12
    s.m3Wave(3,6,[0,1,2,3,4],true,[0,1,2,3,4])
    time=13
    s.m3Wave(4,1,[4])
    s.m3Ultimate()
    for(const action of ['mute','dispose']){
      time=17
      const other=createAudio(match3Cues)
      other.m3Wave(3,1,[2])
      if(action==='mute') other.setSound(false)
      other.dispose()
    }
    const b=await ctx.startRendering()
    s.dispose()
    const l=b.getChannelData(0),r=b.getChannelData(1)
    function energy(t,start,end,side=false,compare=null){
      let sum=0
      for(let i=start*48;i<end*48;i++){
        const j=t*48000+i
        let x=(l[j]+(side?-r[j]:r[j]))/2
        if(compare!==null) x-=(l[compare*48000+i]+r[compare*48000+i])/2
        sum+=x*x
      }
      return Math.sqrt(sum/((end-start)*48))
    }
    const differences=[]
    for(let i=0;i<5;i++)for(let j=0;j<i;j++) differences.push(energy(i,0,400,false,j))
    return {differences,peak:l.reduce((p,x,i)=>Math.max(p,Math.abs(x),Math.abs(r[i])),0),
      widths:[5,6,7,8].map(t=>energy(t,0,500,true)/energy(t,0,500)),
      levels:[0,10,11].map(t=>energy(t,0,400)),
      late:energy(0,400,600),spill:energy(0,750,950),
      sustain:energy(13,425,475),silent:energy(17,0,1000)}
  })
  assert.ok(report.peak>.5 && report.peak<.70)
  assert.ok(report.differences.every(x=>x>.02))
  assert.ok(report.widths.every((x,i,a)=>x>.2 && (!i || x>a[i-1])))
  assert.ok(report.levels[2]>report.levels[1] && report.levels[1]>report.levels[0])
  assert.ok(report.late>.01 && report.spill<.005)
  assert.ok(report.sustain>.02)
  assert.equal(report.silent,0)
})

test('Match-3 longer clears add energy and width, fifth wave resolves without a pause',async t=>{
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  const report=await page.evaluate(async()=>{
    const {createAudio}=await import('./src/audio.js')
    const {match3Cues}=await import('./src/match3/audio.js')
    const ctx=new OfflineAudioContext(2,48000*43,48000)
    ctx.resume=async()=>{}
    window.AudioContext=class{constructor(){return ctx}}
    let time=0
    Object.defineProperty(ctx,'currentTime',{get:()=>time})
    const s=createAudio(match3Cues)
    for(let family=0;family<5;family++){
      for(let size=3;size<=7;size++){
        time=family*8+(size-3)*1.25
        s.m3Wave(0,1,[family],false,[],size)
      }
      time=family*8+6.25
      s.m3Wave(3,1,[family])
    }
    time=40
    s.m3Wave(4,1,[3])
    s.m3Ultimate()
    time=42
    s.m3Wave(4,6,[0,1,2,3,4],true,[0,1,2,3,4],7)
    s.m3Ultimate()
    const b=await ctx.startRendering()
    s.dispose()
    const l=b.getChannelData(0),r=b.getChannelData(1)
    function measure(t,offset=0,length=400){
      let total=0,side=0
      for(let i=0;i<length*48;i++){
        const j=48000*t+offset*48+i
        total+=(l[j]**2+r[j]**2)/2
        side+=((l[j]-r[j])/2)**2
      }
      return [Math.sqrt(total/(length*48)),Math.sqrt(side/(length*48))]
    }
    return {sizes:Array.from({length:5},(_,i)=>Array.from({length:5},(_,j)=>measure(i*8+j*1.25))),
      prev:measure(30.25),final:measure(40),onset:measure(40,0,30),ring:measure(40,750,150),
      end:measure(40,1500,400),peak:l.reduce((p,x,i)=>Math.max(p,Math.abs(x),Math.abs(r[i])),0)}
  })
  for(const sizes of report.sizes){
    for(let i=1;i<sizes.length;i++){
      assert.ok(sizes[i][0]>sizes[i-1][0])
      assert.ok(sizes[i][1]>sizes[i-1][1])
    }
  }
  assert.ok(report.peak>.7 && report.peak<1)
  const step=20*Math.log10(report.final[0]/report.prev[0])
  assert.ok(step>3 && step<5)
  assert.ok(report.onset[0]/report.final[0]>1 && report.ring[0]/report.final[0]>.06 && report.end[0]<.0001)
})

test('Match-3 three-cell clears, combined fifth wave, goal and refunds match ec32913 loudness',async t=>{
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  const actual=await page.evaluate(async()=>{
    const {createAudio}=await import('./src/audio.js')
    const {match3Cues}=await import('./src/match3/audio.js')
    const ctx=new OfflineAudioContext(2,60*48000,48000)
    ctx.resume=async()=>{}
    window.AudioContext=class{constructor(){return ctx}}
    let time=0
    Object.defineProperty(ctx,'currentTime',{get:()=>time})
    const s=createAudio(match3Cues)
    for(let w=0;w<5;w++)for(let family=0;family<5;family++){
      s.m3Wave(w,1,[family])
      if(w===4) s.m3Ultimate()
      time+=2
    }
    s.m3Chord()
    for(let w=0;w<4;w++){
      time+=2
      s.m3Bonus(w)
    }
    const buffer=await ctx.startRendering()
    s.dispose()
    // K-weighting at 48 kHz. Gate 400 ms blocks with 100 ms hops.
    return Array.from({length:30},(_,index)=>{
      const bins=new Float64Array(20)
      for(let c=0;c<2;c++){
        const y=Float64Array.from(buffer.getChannelData(c).subarray(index*96000,(index+1)*96000))
        for(const [b0,b1,b2,a1,a2] of [[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585],[1,-2,1,-1.99004745483398,.99007225036621]]){
          let x1=0,x2=0,y1=0,y2=0
          for(let i=0;i<y.length;i++){
            const x=y[i]
            y[i]=b0*x+b1*x1+b2*x2-a1*y1-a2*y2
            x2=x1;x1=x;y2=y1;y1=y[i]
          }
        }
        for(let i=0;i<y.length;i++) bins[Math.floor(i/4800)]+=y[i]*y[i]/19200
      }
      const blocks=Array.from({length:17},(_,i)=>bins[i]+bins[i+1]+bins[i+2]+bins[i+3])
      const db=e=>-.691+10*Math.log10(e)
      const avg=a=>a.reduce((s,x)=>s+x,0)/a.length
      const abs=blocks.filter(e=>db(e)>-70)
      return db(avg(abs.filter(e=>e>avg(abs)*.1)))
    })
  })
  // Independent reference renders from ec32913, in wave-major order.
  const reference=[
    -21.918,-21.119,-21.132,-21.366,-21.461,
    -22.814,-20.300,-20.457,-20.514,-20.631,
    -22.251,-21.495,-19.851,-21.710,-21.799,
    -21.574,-20.936,-21.004,-21.110,-21.131,
    -17.075,-16.995,-17.008,-17.015,-17.039,
    -21.009,-28.194,-27.969,-27.755,-27.554
  ]
  assert.equal(actual.length,reference.length)
  actual.forEach((v,i)=>assert.ok(Math.abs(v-reference[i])<=.5,'cue '+i+' measured '+v+' LUFS'))
})
