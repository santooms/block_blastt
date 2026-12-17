// Major arpeggio over a short, pitched-drum attack.
const bells=[523.25,659.26,783.99,1046.5,1318.51,1567.98]

export function createAudio(){
  let context, enabled=true, disposed=false
  const voices=new Set()

  function stop(){
    for(const voice of voices){
      try { voice.disconnect(); voice.stop() } catch {}
    }
    voices.clear()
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
    voice.connect(envelope).connect(context.destination)
    voices.add(voice)
    voice.onended=()=>{
      voices.delete(voice)
      voice.disconnect()
      envelope.disconnect()
    }
    voice.start(at)
    voice.stop(at+length)
  }

  function play({rows,cols,streak}){
    if(!enabled || disposed) return
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)()
      if(context.state==='suspended') context.resume().catch(()=>{})
      stop()
      const now=context.currentTime
      tone(410,now,.095,.17,126)
      tone(820,now,.054,.044,296,'triangle')
      const lines=rows.length+cols.length
      if(!lines) return
      const hit=now+.09
      const note=bells[Math.min(5,streak-1)]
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
    } catch { stop() }
  }

  return {
    play,
    menu(active){},
    click(){},
    fail(delaySeconds){},
    setSound(value){ enabled=value; if(!enabled) stop() },
    dispose(){
      disposed=true
      stop()
      try { context?.close().catch(()=>{}) } catch {}
    }
  }
}
