import {jackpot} from './payoffs.js'

// Cached stereo layers. Each entry is onset, pitch, level, decay rate.
const motifs=[
  [[.016,415.30,.15,7],[.088,830.61,.13,7]],
  [[.020,622.25,.145,7],[.112,739.99,.13,6]],
  [[.012,739.99,.105,8],[.073,987.77,.105,8],[.141,1479.98,.089,7]],
  [[.018,493.88,.16,7],[.119,622.25,.145,6]],
  [[.014,739.99,.14,7],[.095,987.77,.125,6]]
]

function waveLayer(context,key){
  const rate=16000,n=key===8?24000:rate
  const buffer=context.createBuffer(2,n,rate)
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
  let seed=931+key
  function noise(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/2147483648-1
  }

  // A struck mode with an exponential decay and a short click-free attack.
  function mode(out,at,hz,level,decay,attack=.004){
    const start=Math.round(at*rate),end=Math.min(n,start+Math.ceil(rate*7/decay))
    const w=2*Math.PI*hz/rate,step=2*Math.cos(w),fade=Math.exp(-decay/rate)
    let v=0,prev=-Math.sin(w)
    for(let i=start;i<end;i++){
      out[i]+=v*level*Math.min(1,(i-start)/(rate*attack))
      const next=step*v-prev
      prev=v;v=next;level*=fade
    }
  }

  if(key===5){
    // Mono ceramic contact, stretched membrane and a pitched low shell.
    let phase=0,air=0,hz=186
    const glide=Math.exp(-24/rate)
    for(let i=0;i<rate*.62;i++){
      const t=i/rate
      phase+=2*Math.PI*(hz+61.735)/rate
      hz*=glide
      air+=.49*(noise()-air)
      left[i]=Math.min(1,t/.0015)*(
        .305*Math.sin(phase)*Math.exp(-8*t)+
        .098*Math.sin(phase*2)*Math.exp(-11*t)+
        .41*air*Math.exp(-50*t))
    }
    mode(left,0,987.77,.11,65,.001)
    mode(left,.002,2670,.05,92,.001)
    mode(left,.008,123.47,.126,7)
    mode(left,.012,246.94,.095,8)
    mode(left,.015,370,.068,9)
    right.set(left)
  }

  for(const side of [-1,1]){
    const out=side<0?left:right
    if(key===5){
      let grain=0
      for(let i=300;i<rate*.52;i++){
        if(noise()>.994) grain=.14*noise()
        out[i]+=grain*noise()*(1-i/(rate*.52))
        grain*=.969
      }
    }else if(key===6){
      // Open fifth and octave bloom behind the higher waves.
      for(const hz of [246.94,369.99,493.88,739.99]){
        mode(out,.032,hz*(1+side*.004),.087,5.3,.067)
        mode(out,.071,hz*2*(1-side*.002),.037,6,.09)
      }
    }else if(key===7){
      // Resonant fifth with a wide octave. Reuse at higher rates for long clears.
      mode(out,.004,369.99,.119,5.5)
      mode(out,.006,739.99*(1+side*.004),.138,5.9)
      mode(out,.014,1479.98*(1-side*.003),.073,7,.018)
      mode(out,.006,2042.37,.037,22)
    }else if(key===8){
      // A to D in the final register, resting on the same D as wave three.
      for(const [at,hz,gain] of [[.025,880,.117],[.155,1174.66,.151]]){
        mode(out,at,hz,gain,5)
        mode(out,at,hz/2*(1+side*.003),gain*.81,4.6,.018)
        mode(out,at+.008,hz*2*(1-side*.002),gain*.39,6,.024)
        mode(out,at,hz*2.76,gain*.19,23)
      }
      mode(out,.15,293.665,.12,3.4,.028)
      mode(out,.15,440*(1+side*.004),.082,3.5,.04)
      mode(out,.15,739.99*(1-side*.003),.068,3.6,.04)
    }else{
      for(const [at,hz,level,decay] of motifs[key]){
        mode(out,at,hz,level,decay)
        mode(out,at,hz/2,level*.68,decay+.7)
        mode(out,at,hz*2.76,level*.25,24,.002)
        mode(out,at+.009,hz*(1+side*.005),level*.46,decay,.024)
        mode(out,at+.024,hz*(side<0?2:2.997),level*.21,7,.042)
      }
    }
    room(out,side)
  }
  return buffer
}

const layers=Array.from({length:9},(_,key)=>context=>waveLayer(context,key))

function room(out,side){
  const n=out.length
  // Diffuse room with staggered reflections, damped feedback and allpasses.
  const wet=new Float32Array(n)
  for(const d of [521,733,997]){
    const line=new Float32Array(d+side*37)
    let smooth=0
    for(let i=0;i<n;i++){
      const j=i%line.length,x=line[j]
      smooth+=.68*(x-smooth)
      line[j]=out[i]*.23+.59*smooth
      wet[i]+=x
    }
  }
  for(const d of [211,149,83]){
    const line=new Float32Array(d+side*8)
    for(let i=0;i<n;i++){
      const j=i%line.length,x=wet[i]
      wet[i]=line[j]-.62*x
      line[j]=x+.62*wet[i]
    }
  }
  let bass=0
  for(let i=0;i<n;i++){
    bass+=.13*(wet[i]-bass)
    out[i]=(out[i]+wet[i]-bass)*Math.min(1,(n-i)/3200)
  }
}

// Linear cue gains matched to the original three-cell clears through the shared mixer.
// Use one trim across all layers so the motif, body and room stay in balance.
const waveGains=[
  [0.6747,0.7181,0.8201,0.727,0.7642],
  [0.5436,0.7063,0.7779,0.7287,0.7518],
  [0.5225,0.5441,0.7348,0.5653,0.5777],
  [0.5158,0.5281,0.5698,0.5523,0.5627]
]
const fifthGain=.69
const jackpotGain=.395

function waveGain(wave,families){
  if(wave===4) return fifthGain
  const row=waveGains[Math.max(0,Math.min(3,wave))]
  if(!families.length) return row[0]
  return Math.sqrt(families.reduce((sum,f)=>sum+(row[f]??row[0])**2,0)/families.length)
}

export function match3Cues({tone,withAudio,effect}){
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
    m3Wave(wave=0,groups=1,families=[0],special=false,tier2=[],largest=3){
      withAudio(now=>{
        const w=Math.min(3,Math.max(0,wave))
        const k=rise(w)
        const length=Math.min(4,Math.max(0,largest-3))
        const extra=Math.min(3,Math.max(0,groups-1))*.045+Number(special)*.105
        const weight=length*.065+(wave===4?.14:0)
        const trim=waveGain(wave,families)
        const play=(key,gain,rate=k,delay=0)=>effect(layers[key],now+delay,gain*trim,rate)
        play(5,.79+w*.135+extra+weight)
        play(6,.19+.34*w+extra*1.8+weight*2)
        const gain=(.86+.064*w+extra+weight*.6)/Math.sqrt(Math.max(1,families.length))
        for(const family of families){
          if(!motifs[family]) continue
          play(family,tier2.includes(family)?gain*1.14:gain)
          if(tier2.includes(family)) play(family,gain*.34,2*k)
        }
        if(length>=1) play(7,.65+.085*length,k,.061)
        if(length>=2){
          play(7,.78+.09*length,k*4/3,.169)
          play(6,.57+.06*length,k,.216)
        }
        if(length>=3) play(7,.64+.13*length,k*5/3,.262)
        if(length>=4) play(7,.98,k*2,.348)
      })
    },
    m3Ultimate(){
      withAudio(now=>effect(layers[8],now,fifthGain))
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
      withAudio(now=>effect(jackpot,now,jackpotGain))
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
