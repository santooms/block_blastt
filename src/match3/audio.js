// Match-3 sound cues. Built on the shared Burst Grid synth through createAudio(match3Cues).
// Each colour keeps its own rising signature on top of the shared Burst Grid blast.
const LAYERS=[
  [[440,.014,.14,.18,880,'triangle'],[1047,.061,.085,.08,2093,'sawtooth']],
  [[659,.018,.19,.19,784,'sine'],[1318,.093,.27,.105,1318,'sine']],
  [[1568,.012,.29,.145,1568,'sine'],[2093,.064,.085,.075,2093,'sine'],[3136,.112,.09,.06,3136,'sine']],
  [[523,.016,.145,.18,523,'triangle'],[659,.108,.21,.17,659,'triangle']],
  [[784,.012,.18,.16,784,'sine'],[1047,.088,.22,.14,1047,'triangle']]
]
export function match3Cues({tone,withAudio,blast}){
  let sweeps=[]
  const rise=wave=>2**(Math.min(Math.max(wave,0),3)/12)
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
    m3Wave(wave=0,groups=1,families=[0],special=false,tier2=[]){
      withAudio(now=>{
        const w=Math.max(wave,0)
        const k=rise(w)
        const gain=1/Math.sqrt(Math.max(1,families.length))
        if(w===0){
          tone(410,now,.095,.19,126,'sine')
          tone(820,now,.054,.07,296,'triangle')
        }
        const hit=now+(w===0?.065:0)
        blast(hit,Math.min(6,groups+1+Number(special)+Math.min(w,4)),w+2)
        tone(164,hit,.34,.2,49,'sine')
        for(const family of families){
          const layer=LAYERS[family]
          if(!layer) continue
          for(const [hz,dt,length,volume,end,type] of layer) tone(hz*k,hit+dt,length,volume*gain,end*k,type)
          if(tier2.includes(family)){
            const [hz,dt]=layer[0]
            tone(2*hz*k,hit+dt,.16,.042*gain,2*hz*k,'sine')
          }
        }
      })
    },
    // Fifth chain wave: the ultimate. A huge hit, a rising charge, a bright power-chord stab and a shimmering tail.
    m3Ultimate(){
      withAudio(now=>{
        blast(now,6,8)
        tone(55,now,.9,.3,30,'sine')
        tone(110,now,.5,.16,55,'triangle')
        tone(220,now+.05,.42,.05,1760,'sawtooth')
        tone(330,now+.05,.42,.05,2640,'triangle')
        const stab=now+.47
        tone(65,stab,.7,.24,41,'sine')
        ;[262,330,392,523].forEach(hz=>tone(hz,stab,.75,.09,hz*1.01,'triangle'))
        ;[1047,1568,2093].forEach((hz,i)=>tone(hz,stab+i*.04,.95,.07))
        for(let i=0;i<10;i++){
          const at=stab+.1+i*.07
          const hz=3000+1200*Math.abs(Math.sin(i*1.7))
          tone(hz,at,.3,.035-i*.002)
        }
      })
    },
    m3Bonus(wave=0){
      withAudio(now=>{
        const k=rise(wave)
        tone(1568*k,now,.23,.115,1568*k,'sine')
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
    // Goal reached: a jackpot. A fast bell run up, a bright "ting ting! ting ting!" and a shower of coins.
    m3Chord(){
      withAudio(now=>{
        tone(131,now,.32,.16,196,'triangle')
        ;[1047,1319,1568,2093].forEach((hz,i)=>{
          tone(hz,now+i*.05,.2,.1)
          tone(hz*2.76,now+i*.05,.06,.025)
        })
        ;[[.24,2093],[.34,2637],[.52,2093],[.62,2637]].forEach(([at,hz])=>{
          tone(hz,now+at,.34,.12)
          tone(hz*2.76,now+at,.08,.03)
        })
        for(let i=0;i<14;i++){
          const at=now+.3+i*.05+.012*Math.sin(i*5.3)
          const hz=2300+650*Math.sin(i*2.41)
          tone(hz,at,.26,.045)
          tone(hz*2.38,at,.09,.018)
        }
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
