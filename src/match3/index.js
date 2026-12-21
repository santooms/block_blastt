// Host adapter for the Match-3 mode. The host passes shared services in;
// nothing in src/match3 imports Burst Grid game modules.
import {mountMatch3} from './view.js'
import {match3Cues} from './audio.js'
export {MATCH3_LEVELS,MATCH3_ISLANDS,getMatch3Level} from './levels.js'
export {freshEndless,freshLevel,validateEndlessSnapshot,validateLevelCampaign} from './engine.js'

export function openMatch3(container,{createAudio,sound=true,voice=true,reducedMotion=false,still=false,rng=Math.random,shineRng=Math.random,clock=window,hint=null,mode='level',state=null,intro=false,crownSvg='',onCommit=null,onLost=null,level=null,isFinal=false,onNext=null,onMap=null}){
  const audio=createAudio(match3Cues)
  audio.setSound(sound)
  audio.setVoice?.(voice)
  const view=mountMatch3(container,{audio,sound,rng,reducedMotion,still,shineRng,clock,hint,mode,state,intro,crownSvg,onCommit,onLost,level,isFinal,onNext,onMap})
  return {
    pause(){view.pause();audio.stopPraise?.();audio.setSound(false)},
    resume(){audio.setVoice?.(voice);audio.setSound(sound);view.resume()},
    restart(nextState){return view.restart(nextState)},
    cancelHint:view.cancelHint,
    setSound(on){
      sound=on
      audio.setSound(on)
      view.setSound(on)
    },
    setVoice(on){
      voice=on
      audio.setVoice?.(on)
    },
    refit:view.refit,
    dispose(){
      view.dispose()
      audio.dispose()
    }
  }
}
