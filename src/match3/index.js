// Host adapter for the Match-3 mode. The host passes shared services in;
// nothing in src/match3 imports Burst Grid game modules.
import {mountMatch3} from './view.js'
import {match3Cues} from './audio.js'

const ICON='M3 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M15 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0'

export function match3Button(){
  return `<button class="round" data-action="match3" aria-label="Match-3"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${ICON}"/></svg></button>`
}

export function openMatch3(container,{createAudio,sound=true,reducedMotion=false,still=false,rng=Math.random,shineRng=Math.random,clock=window,hint=null}){
  const audio=createAudio(match3Cues)
  audio.setSound(sound)
  const view=mountMatch3(container,{audio,sound,rng,reducedMotion,still,shineRng,clock,hint})
  return {
    pause(){view.pause();audio.setSound(false)},
    resume(){audio.setSound(sound);view.resume()},
    restart:view.restart,
    cancelHint:view.cancelHint,
    setSound(on){
      sound=on
      audio.setSound(on)
      view.setSound(on)
    },
    dispose(){
      view.dispose()
      audio.dispose()
    }
  }
}
