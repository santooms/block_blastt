// Match-3 sound cues. Built on the shared Burst Grid synth through createAudio(match3Cues).
export function match3Cues({tone,withAudio}){
  let sweeps=[]
  return {
    m3Hover(){
      withAudio(now=>tone(2400,now,.035,.06,2150,'triangle'))
    },
    m3Pickup(){
      withAudio(now=>{
        tone(420,now,.065,.17,760)
        tone(1520,now+.012,.045,.035,1820)
      })
    },
    m3Thud(){
      withAudio(now=>tone(180,now,.12,.22,70))
    },
    m3Pop(family,tier=1,wave=0){
      withAudio(now=>{
        const k=2**(Math.min(Math.max(wave,0),3)/12)
        const base=[220,392,1568,523,659][family]??523
        if(family===0){
          tone(220*k,now,.09,.22,140*k)
          tone(1800*k,now+.01,.07,.05,3200*k,'sawtooth')
          tone(2600*k,now+.06,.02,.04,1400*k,'square')
          tone(3100*k,now+.085,.015,.03,1700*k,'square')
        }
        else if(family===1){
          tone(392*k,now,.22,.2,330*k,'triangle')
          tone(784*k,now,.12,.06,700*k)
        }
        else if(family===2){
          tone(1568*k,now,.3,.13)
          tone(3136*k,now+.05,.08,.04)
          tone(3520*k,now+.09,.07,.035)
        }
        else if(family===3){
          tone(523*k,now,.16,.17,523*k,'triangle')
          tone(659*k,now+.08,.2,.17,659*k,'triangle')
        }
        else [659,784,988].forEach((hz,i)=>tone(hz*k,now+i*.07,.2,.15))
        if(tier===2) tone(base*2*k,now,.18,.05)
      })
    },
    m3Sweep(){
      withAudio(now=>{
        sweeps=sweeps.filter(end=>end>now)
        if(sweeps.length>=2) return
        sweeps.push(now+.85)
        for(let i=0;i<6;i++) tone(500+i*90,now+i*.13,.1,.05,900+i*120)
      })
    },
    m3Arrive(){
      withAudio(now=>{
        tone(1047,now,.12,.12)
        tone(1568,now+.03,.1,.05)
      })
    },
    m3Chord(){
      withAudio(now=>{
        [523,659,784,1047].forEach((hz,i)=>tone(hz,now+i*.06,.6,.12,hz*1.02))
        tone(2093,now+.3,.5,.08)
      })
    },
    m3Victory(){
      withAudio(now=>[523,659,784,1047,1319].forEach((hz,i)=>{
        tone(hz,now+i*.09,.5,.13)
        tone(hz/2,now+i*.09,.4,.07,hz/2,'triangle')
      }))
    },
    m3Fail(){
      withAudio(now=>{
        tone(392,now,.4,.15)
        tone(330,now+.2,.45,.15)
        tone(262,now+.42,.8,.17,247,'triangle')
        tone(131,now+.42,.9,.12,98)
      })
    }
  }
}
