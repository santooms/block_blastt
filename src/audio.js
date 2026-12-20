import {tuning} from './tuning.js'

// Edvard Grieg, Peer Gynt Suite No. 1, Op. 46, IV (Peters, 1888).
// Slow, low-register adaptation of the opening theme. Each slot is an
// eighth note. Wrap echoes into the start of the loop for a continuous tail.
function renderTheme(context){
  const theme=[
    47,49,50,52,54,50,54,null, 53,49,53,null,52,48,52,null,
    47,49,50,52,54,50,54,59, 57,55,54,52,50,52,54,null
  ]
  const rate=22050, step=.36
  const buffer=context.createBuffer(1,Math.round(theme.length*2*step*rate),rate)
  const samples=buffer.getChannelData(0)
  function note(midi,slot,duration,level,attack=.008){
    const first=Math.round(slot*step*rate)
    const count=Math.round(duration*step*rate)
    const phase=2*Math.PI*440*2**((midi-69)/12)/rate
    const stepFactor=2*Math.cos(phase)
    let previous=-Math.sin(phase), wave=0
    for(let i=0;i<count;i++){
      const amplitude=Math.min(1,i/(attack*rate))
      const fade=1-i/count
      samples[(first+i)%samples.length]+=level*amplitude*wave*fade*fade*fade
      const next=stepFactor*wave-previous
      previous=wave
      wave=next
    }
  }
  for(let i=0;i<theme.length*2;i++){
    const pitch=theme[i%theme.length]
    if(i%4===0){
      note(35,i,13,.16,.35)
      note(42,i,12,.068,.4)
    }
    if(pitch==null) continue
    note(pitch,i,3,.15)
    note(pitch+12,i,2.5,i<theme.length ? .085 : .12)
    note(pitch+19,i,.75,.05)
    note(pitch+12,i+1.5,3,.019)
    note(pitch,i+3,4,.013)
  }
  return buffer
}

// Major arpeggio over a short, pitched-drum attack.
const bells=[523.25,659.26,783.99,1046.5,1318.51,1567.98]

// Board reveal arpeggio: 51 tones anchored to the intro start time, sorted
// ascending so the scheduler can feed them in 120 ms lookahead batches.
const INTRO_NOTES=[]
for(let i=0;i<16;i++){
  const hz=285*2**(i/9)
  INTRO_NOTES.push([hz,i*.03,.091,.18,hz*1.75,'sine'])
  INTRO_NOTES.push([hz*2.3,i*.03,.036,.07,hz,'triangle'])
  INTRO_NOTES.push([hz*1.3,1.11-i*.03,.074,.15,hz*.64,'sine'])
}
INTRO_NOTES.push([1320,.51,.22,.08,1320,'sine'])
INTRO_NOTES.push([260,1.09,.11,.2,65,'sine'])
INTRO_NOTES.push([660,1.09,.105,.12,1320,'sine'])
INTRO_NOTES.sort((a,b)=>a[1]-b[1])

// UI, gameplay and results can overlap. Give them one output stage while
// each adapter keeps control of its own voices and mute/dispose lifecycle.
let mixer

const PRAISE_FILES={good:'./art/voice/good.wav',great:'./art/voice/great.wav',amazing:'./art/voice/amazing.wav'}
let praiseBytes=null

function loadPraiseBytes(){
  if(praiseBytes) return praiseBytes
  if(typeof fetch!=='function') return Promise.resolve(null)
  praiseBytes=Promise.all(Object.entries(PRAISE_FILES).map(async ([k,url])=>{
    const res=await fetch(url)
    if(!res.ok) throw new Error('HTTP '+res.status)
    return [k,await res.arrayBuffer()]
  })).then(entries=>Object.fromEntries(entries)).catch(()=>{
    praiseBytes=null
    return null
  })
  return praiseBytes
}

function decodePraise(m){
  if(!m || m.praiseClips) return Promise.resolve(m?.praiseClips ?? null)
  if(m.praiseDecode) return m.praiseDecode
  m.praiseDecode=loadPraiseBytes().then(async raw=>{
    if(!raw || !m.context){ m.praiseDecode=null; return null }
    const out={}
    for(const k of ['good','great','amazing']) out[k]=await m.context.decodeAudioData(raw[k].slice(0))
    m.praiseClips=out
    return out
  }).catch(()=>{
    m.praiseDecode=null
    return null
  })
  return m.praiseDecode
}

function ramp(param,value,start,end){
  if(param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(start)
  else {
    const from=param.value
    param.cancelScheduledValues(start)
    param.setValueAtTime(from,start)
  }
  param.linearRampToValueAtTime(value,end)
}

export function updateMix(){
  if(!mixer)return
  for(const key of ['master','music','effects']){
    mixer[key].gain.setTargetAtTime(tuning[key]/100,mixer.context.currentTime,.008)
  }
}
function acquireMixer(){
  if(!mixer){
    const context=new (window.AudioContext || window.webkitAudioContext)()
    try{
      const input=context.createGain()
      const limiter=context.createWaveShaper()
      // Leave room for summing voices before the curve. AC33 raises the
      // small-signal gain by 6 dB (x1.995) and caps the soft ceiling at 0.98.
      input.gain.value=.5
      const drive=1.995*.93*2.9/.98
      limiter.curve=Float32Array.from({length:4097},(_,i)=>.98*Math.tanh(drive*(i/2048-1)))
      const master=context.createGain(), music=context.createGain(), effects=context.createGain(), voice=context.createGain()
      master.gain.value=tuning.master/100
      music.gain.value=tuning.music/100
      effects.gain.value=tuning.effects/100
      voice.gain.value=1
      music.connect(input)
      effects.connect(input)
      voice.connect(input)
      input.connect(limiter).connect(master).connect(context.destination)
      mixer={context,master,music,effects,voice,praiseClips:null,praiseDecode:null,users:0}
    } catch(error) {
      context.close?.().catch(()=>{})
      throw error
    }
  }
  mixer.users++
  return mixer
}

export function createAudio(extend){
  let context, output, enabled=true, voiceEnabled=true, disposed=false
  let score, music, debris, introTimer=null
  const voices=new Set()
  const praiseVoices=new Set()

  function stop(){
    if(introTimer){ clearTimeout(introTimer); introTimer=null }
    for(const voice of voices){
      try { voice.disconnect(); voice.stop() } catch {}
    }
    voices.clear()
    music=null
  }

  function stopPraise(){
    for(const v of praiseVoices){
      try { v.source.disconnect(); v.gain.disconnect(); v.source.stop() } catch {}
    }
    praiseVoices.clear()
  }

  // Planar stereo PCM16 with 6 dB of headroom. Decode on first use only.
  const buffers=new Map()
  function effect(pcm,at,level=1,rate=1){
    let buffer=buffers.get(pcm)
    if(!buffer && typeof pcm==='function'){
      buffer=pcm(context)
      buffers.set(pcm,buffer)
    }
    if(!buffer){
      const bytes=atob(pcm)
      buffer=context.createBuffer(2,bytes.length/4,24000)
      let p=0
      for(let c=0;c<2;c++){
        const samples=buffer.getChannelData(c)
        for(let i=0;i<samples.length;i++){
          const word=bytes.charCodeAt(p++) | (bytes.charCodeAt(p++)<<8)
          samples[i]=(word<<16>>16)/16384
        }
      }
      buffers.set(pcm,buffer)
    }
    const source=context.createBufferSource()
    const envelope=context.createGain()
    source.buffer=buffer
    source.playbackRate.value=rate
    envelope.gain.setValueAtTime(level,at)
    source.connect(envelope).connect(output)
    voices.add(source)
    source.onended=()=>{
      voices.delete(source)
      source.disconnect()
      envelope.disconnect()
    }
    source.start(at)
  }

  function tone(hz,at,length,volume,endHz=hz,type='sine'){
    const voice=context.createOscillator()
    const envelope=context.createGain()
    voice.type=type
    voice.frequency.setValueAtTime(hz,at)
    voice.frequency.exponentialRampToValueAtTime(endHz,at+length)
    envelope.gain.setValueAtTime(0,at)
    envelope.gain.linearRampToValueAtTime(volume,at+.006)
    envelope.gain.exponentialRampToValueAtTime(.0001,at+length)
    voice.connect(envelope).connect(output)
    voices.add(voice)
    voice.onended=()=>{
      voices.delete(voice)
      voice.disconnect()
      envelope.disconnect()
    }
    voice.start(at)
    voice.stop(at+length)
  }

  function withAudio(schedule){
    if(!enabled || disposed) return
    try {
      if(!context) ({context,effects:output}=acquireMixer())
      if(context.state==='suspended') context.resume().catch(()=>{})
      schedule(context.currentTime)
    } catch { stop() }
  }

  function menu(active,volume=1){
    if(!active && !music) return
    withAudio(now=>{
      if(!active){
        const {source,gain}=music
        gain.cancelScheduledValues(now)
        gain.setTargetAtTime(0,now,.008)
        source.stop(now+.04)
        music=null
        return
      }
      const level=.94*volume
      if(music){
        music.gain.setTargetAtTime(level,now,.025)
        return
      }
      score ??= renderTheme(context)
      const source=context.createBufferSource()
      const envelope=context.createGain()
      source.buffer=score
      source.loop=true
      source.connect(envelope).connect(mixer.music)
      const gain=envelope.gain
      const start=context.currentTime
      gain.setValueAtTime(0,start)
      gain.setTargetAtTime(level,start,.15)
      voices.add(source)
      source.onended=()=>{
        voices.delete(source)
        source.disconnect()
        envelope.disconnect()
      }
      source.start(start)
      music={source,gain}
    })
  }

  function blast(hit,lines,streak){
    // Bring the crack and low thump up together from ×2 to ×6.
    // Reserve the full layer and extended decay for simultaneous lines.
    const strength=lines===1 ? .5+.1*Math.min(4,streak-2) : 1
    const power=Math.min(1,Math.max(0,lines-2)/4)
    tone(104,hit+.008,.54+.14*power,(.27+.09*power)*strength,43-10*power)

    // A separate, short tile snap cuts through the bell on small speakers.
    // Later streaks scatter extra chips without changing simultaneous clears.
    if(lines===1){
      const step=Math.min(6,streak)-2
      const snap=hit+.068
      tone(1180+step*160,snap,.085,.17+step*.018,310,'triangle')
      if(step>=1) tone(1740+step*170,snap+.055,.07,.1+step*.017,540,'triangle')
      if(step>=3) tone(2900,snap+.105,.06,.13,710,'triangle')
    }

    // A sharp crack gives way to scattered, progressively softer chip impacts.
    // Reuse the same noise texture, stretching it for larger bursts.
    if(!debris){
      const rate=22050
      debris=context.createBuffer(1,Math.round(rate*.56),rate)
      const samples=debris.getChannelData(0)
      let seed=73
      function scatter(){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        return seed/2**32
      }
      function crunch(at,length,level){
        const offset=Math.round(at*rate)
        const count=Math.round(length*rate)
        let noise=0
        for(let i=0;i<count;i++){
          noise=.55*noise+.45*(scatter()*2-1)
          samples[offset+i]+=noise*level*(1-i/count)**2
        }
      }
      crunch(0,.14,.28)
      for(let t=.04;t<.51;t+=.012+scatter()*.045){
        crunch(t,.018+scatter()*.032,.11*(1-t))
      }
    }
    const source=context.createBufferSource()
    source.buffer=debris
    source.playbackRate.value=1-.17*power
    const gain=context.createGain()
    gain.gain.value=(.82+.32*power)*strength
    source.connect(gain).connect(output)
    voices.add(source)
    source.onended=()=>{
      voices.delete(source)
      source.disconnect()
      gain.disconnect()
    }
    source.start(hit)
  }

  function play({rows,cols,streak}){
    withAudio(now=>{
      stop()
      tone(410,now,.095,.235,126)
      tone(820,now,.054,.083,296,'triangle')
      const lines=rows.length+cols.length
      if(!lines) return
      const hit=now+.09
      const note=bells[Math.min(5,streak-1)]
      if(lines>1 || streak>=2) blast(hit,lines,streak)
      else {
        // Short, bright ceramic crack on the very first line.
        tone(1540,hit+.009,.078,.16,380,'triangle')
        tone(730,hit+.039,.095,.12,195,'triangle')
      }
      tone(164,hit,.34,.25,49)
      tone(note,hit,.53,.125)
      tone(note*2.01,hit,.205,.034)
      tone(261.63,hit,.49,.074)
      if(streak>=2) tone(392,hit+.023,.45,.05)
      for(let i=1;i<lines;i++){
        tone(note*2**(i*2/12),hit+i*.036,.32,.066/Math.sqrt(i))
      }
      if(streak>=6){
        for(const [i,ratio] of [1.5,2,3].entries()) tone(note*ratio,hit+.2+i*.058,.24,.021)
      }
    })
  }

  const api={
    play,
    menu,
    prime(){
      if(disposed) return
      try {
        if(!context) ({context,effects:output}=acquireMixer())
        if(context.state==='suspended') context.resume().catch(()=>{})
        decodePraise(mixer)
      } catch {}
    },
    warm(){
      try { loadPraiseBytes() } catch {}
    },
    async ready(){
      if(disposed) return null
      try {
        if(!context) ({context,effects:output}=acquireMixer())
        return await decodePraise(mixer)
      } catch { return null }
    },
    praise(tier,delaySeconds=.09){
      if(!enabled || !voiceEnabled || disposed) return
      if(!PRAISE_FILES[tier]) return
      withAudio(now=>{
        if(!mixer.praiseClips) decodePraise(mixer)
        const clip=mixer.praiseClips?.[tier]
        if(!clip) return
        const at=now+delaySeconds
        for(const old of praiseVoices){
          if(old.end>at){
            const fadeStart=Math.max(now,at-.04)
            ramp(old.gain.gain,0,fadeStart,at)
            old.end=at
            try { old.source.stop(at) } catch {}
          }
        }
        const source=context.createBufferSource()
        const gain=context.createGain()
        source.buffer=clip
        gain.gain.value=.30
        gain.gain.setValueAtTime(.30,at)
        source.connect(gain).connect(mixer.voice)
        const entry={source,gain,tier,at,end:at+clip.duration}
        praiseVoices.add(entry)
        source.onended=()=>{
          praiseVoices.delete(entry)
          try { source.disconnect(); gain.disconnect() } catch {}
        }
        source.start(at)
      })
    },
    stopPraise,
    intro(){
      withAudio(now=>{
        stop()
        // If running under OfflineAudioContext (non-realtime render), schedule all synchronously.
        if(typeof OfflineAudioContext!=='undefined' && context instanceof OfflineAudioContext){
          for(const [hz,offset,length,volume,endHz,type] of INTRO_NOTES) tone(hz,now+offset,length,volume,endHz,type)
          return
        }
        let cursor=0
        const horizon=.12
        function pump(){
          introTimer=null
          if(!enabled || disposed || !context) return
          const limit=context.currentTime+horizon
          while(cursor<INTRO_NOTES.length && now+INTRO_NOTES[cursor][1]<=limit){
            const [hz,offset,length,volume,endHz,type]=INTRO_NOTES[cursor++]
            tone(hz,Math.max(context.currentTime,now+offset),length,volume,endHz,type)
          }
          if(cursor<INTRO_NOTES.length) introTimer=setTimeout(pump,60)
        }
        pump()
      })
    },
    cancelIntro:stop,
    cancelPreview:stop,
    locked(){
      withAudio(now=>{
        // Short latch click and a low, quickly damped buzz.
        tone(930,now,.042,.13,180,'triangle')
        tone(154,now+.012,.19,.12,76,'sawtooth')
      })
    },
    hover(){
      withAudio(now=>{
        tone(1120,now,.1,.083,2280)
        tone(3240,now,.067,.024,1880,'triangle')
      })
    },
    pickup(){
      withAudio(now=>tone(320,now,.11,.21,740))
    },
    returnPiece(){
      withAudio(now=>tone(265,now,.16,.24,104,'triangle'))
    },
    deal(){
      withAudio(now=>[523,659,784].forEach((hz,i)=>tone(hz,now+.15+i*.07,.17,.178)))
    },
    almost(){
      // A hopeful lift that droops into a low, unresolved sigh.
      withAudio(now=>{
        tone(370,now,.32,.14,415,'triangle')
        tone(392,now+.17,.53,.2,294,'triangle')
        tone(294,now+.48,1.16,.23,196,'triangle')
        tone(147,now+.48,1.32,.17,98)
        tone(440,now+.51,.88,.06,294)
      })
    },
    levelWin(final){
      withAudio(now=>{
        const notes=final?[392,494,587,784,988,1175,1568]:[523,659,784,1047]
        notes.forEach((hz,i)=>{
          const at=now+i*.095
          tone(hz,at,.62,.145)
          tone(hz/2,at,.49,.08,hz/2,'triangle')
        })
      })
    },
    tally(progress=0){
      withAudio(now=>{
        const hz=810+1050*progress
        tone(hz,now,.046,.29,hz*.76,'triangle')
        tone(hz*2.63,now,.034,.068)
        tone(455,now+.013,.027,.11,198)
      })
    },
    impact(){
      withAudio(now=>{
        tone(2370,now,.048,.115,196,'triangle')
        tone(320,now,.135,.24,68,'triangle')
        tone(116,now+.008,.44,.31,34)
      })
    },
    victory(){
      withAudio(now=>{
        // A latch snaps open, then coins scatter and ring at irregular intervals.
        tone(675,now,.085,.16,144,'triangle')
        tone(154,now,.33,.21,52)
        for(let i=0;i<18;i++){
          const at=now+.024+i*.024+i*i*.002+.009*Math.sin(i*7.9)
          const hz=1830+716*Math.sin(i*2.41)
          const level=.093-i*.003
          // Inharmonic resonances and a closely detuned shimmer.
          tone(hz,at,.48,level)
          tone(hz+13,at+.006,.32,level*.48)
          tone(hz*2.38,at,.14,level*.39)
        }
      })
    },
    click(){
      withAudio(now=>{
        tone(610,now,.062,.24,175,'triangle')
        tone(880,now,.14,.14)
        tone(1320,now+.024,.21,.08)
      })
    },
    // Descending A–G–F♯ fragment from the same theme.
    fail(delaySeconds=0){
      withAudio(now=>{
        const start=now+delaySeconds
        tone(440,start,.42,.14)
        tone(392,start+.18,.48,.15)
        tone(369.99,start+.39,.89,.17,365,'triangle')
      })
    },
    setSound(value){ enabled=value; if(!enabled){ stop(); stopPraise() } },
    setVoice(value){ voiceEnabled=Boolean(value); if(!voiceEnabled) stopPraise() },
    dispose(){
      buffers.clear()
      debris=null
      score=null
      disposed=true
      stop()
      stopPraise()
      if(context && --mixer.users===0){
        mixer=null
        try {context.close?.().catch(()=>{})} catch {}
      }
      context=output=null
    }
  }
  // Optional extra cues (such as the Match-3 mode) share this synth and mixer.
  return extend?Object.assign(api,extend({tone,withAudio,blast,effect})):api
}
