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
    // Burst Grid's hover chirp, shorter and about half as loud, played the moment a new cell is entered.
    m3Hover(){
      withAudio(now=>{
        tone(1120,now,.06,.042,2280)
        tone(3240,now,.04,.012,1880,'triangle')
      })
    },
    m3Pickup(){
      withAudio(now=>{
        tone(420,now,.065,.17,760)
        tone(1520,now+.012,.045,.035,1820)
      })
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
