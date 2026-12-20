// Host adapter for the Match-3 mode. The host passes shared services in;
// nothing in src/match3 imports Burst Grid game modules.
import {mountMatch3} from './view.js'
import {match3Cues} from './audio.js'
export {MATCH3_LEVELS,MATCH3_ISLANDS} from './levels.js'

const MATCH_ROW=[1,9,17].map(y=>`<path opacity="${y===9?1:.48}" stroke="none" fill="currentColor" d="M1 ${y}h6v6H1zM9 ${y}h6v6H9zM17 ${y}h6v6H17z"/>`).join('')

export function match3Button(){
  return `<button class="round" data-action="match3" aria-label="Match-3"><svg aria-hidden="true" viewBox="0 0 24 24">${MATCH_ROW}</svg></button>`
}

export function openMatch3(container,{createAudio,sound=true,voice=true,reducedMotion=false,still=false,rng=Math.random,shineRng=Math.random,clock=window,hint=null}){
  const audio=createAudio(match3Cues)
  audio.setSound(sound)
  audio.setVoice?.(voice)
  const view=mountMatch3(container,{audio,sound,rng,reducedMotion,still,shineRng,clock,hint})
  return {
    pause(){view.pause();audio.stopPraise?.();audio.setSound(false)},
    resume(){audio.setVoice?.(voice);audio.setSound(sound);view.resume()},
    restart:view.restart,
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
    dispose(){
      view.dispose()
      audio.dispose()
    }
  }
}
