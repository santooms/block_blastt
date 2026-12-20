import {LEVELS} from './levels.js'
import {fresh,hasMove,startLevel,playLevel} from './engine.js'
import {load,save,loadLevels} from './save.js'

export const musicKey='burst-grid.music.v1'
export const musicModes=['on','half','off']
export const voiceKey='burst-grid.voice.v1'
export const openedKey='burst-grid.endless-opened.v1'

export function restoreCampaign(data){
  const active=data.active
  if(!active || (active.id>1 && !data.passed[active.id-2])) return null
  // Unmarked runs keep the data they were played on (AC36).
  const layout=active.layout??(active.id<=5?1:active.id<=15?3:4)
  let run=startLevel(active.id,layout===1,layout)
  if(!run) return null
  for(const move of active.moves){
    run=playLevel(run,...move)?.run
    if(!run) return null
  }
  // AC32: legacy pending runs are finalized. Earned passes stay.
  return !active.pending && run.status==='playing'?run:null
}

export function usable(state){
  if(!state || (state.over || !!state.pending)===hasMove(state.board,state.tray)) return false
  const line=Array.from({length:8},(_,i)=>i)
  return !line.some(i=>line.every(j=>state.board[i*8+j])||line.every(j=>state.board[j*8+i]))
}
export function loadSession(storage,rng=Math.random){
  let bgm='on'
  try {
    const mode=storage.getItem(musicKey)
    if(musicModes.includes(mode)) bgm=mode
  } catch {}
  let voice=true
  try { if(storage.getItem(voiceKey)==='off') voice=false } catch {}
  const saved=load(storage)
  const restoring=usable(saved)
  const endless=restoring?saved:fresh(rng)
  // AC32: a legacy pending run is finalized on load.
  if(endless.pending){
    delete endless.pending
    endless.over=true
    save(storage,endless)
  }
  // Other modes can save the starter tray before Endless is ever opened.
  let firstEndless=!endless.score && !endless.board.some(Boolean)
  if(restoring && firstEndless){
    try { firstEndless=storage.getItem(openedKey)!=='yes' } catch {}
  }
  const campaign=loadLevels(storage)??{version:1,passed:Array(LEVELS.length).fill(false),active:null}
  const level=restoreCampaign(campaign)
  return {bgm,voice,endless,firstEndless,campaign,level}
}
