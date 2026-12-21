import {SHAPES,COLORS} from './catalog.js'
import {LEVELS,originalLevels} from './levels.js'
import {validateEndlessSnapshot,validateLevelCampaign} from './match3/index.js'

const endless='burst-grid.v1'
const campaign='burst-grid.levels.v1'
const match3Endless='burst-match.v1'
const match3Campaign='burst-match.levels.v1'
const count=n=>Number.isSafeInteger(n) && n>=0
const color=n=>count(n) && n<COLORS.length
const list=(items,size,valid)=>Array.isArray(items) && items.length===size && Array.from(items).every(valid)
const piece=p=>p===null || (typeof p?.shape==='string' && Object.hasOwn(SHAPES,p.shape) && color(p.color) && p.color>0)

const validPending=s=>s.pending===undefined || typeof s.pending==='boolean'

function snapshot(s){
  if(s?.version!==1 || !list(s.board,64,color) || !list(s.tray,3,piece) || !s.tray.some(Boolean)
    || !count(s.score) || !count(s.best) || s.best<s.score || !count(s.streak)
    || !validPending(s) || (s.pending && s.over)
    || typeof s.over!=='boolean' || typeof s.sound!=='boolean') return null
  return s
}

function progress(data){
  if(data?.version!==1)return null
  const {active,passed}=data
  const length=passed?.length
  if(length!==originalLevels.length && length!==LEVELS.length)return null
  if(!list(passed,length,v=>typeof v==='boolean'))return null
  const valid=count(active?.id) && active.id>=1 && active.id<=length &&
    validPending(active) && Array.isArray(active.moves) && active.moves.every(move=>
      list(move,3,(n,i)=>count(n) && n<(i===0?3:8)))
  return {version:1,passed:passed.concat(Array(LEVELS.length-length).fill(false)),active:valid?active:null}
}

function read(storage,key,validate){
  try {
    return validate(JSON.parse(storage.getItem(key)))
  } catch {
    return null
  }
}

function write(storage,key,validate,data){
  try {
    const value=validate(data)
    return !!value && storage.setItem(key,JSON.stringify(value))!==false
  } catch {
    return false
  }
}

export const load=storage=>read(storage,endless,snapshot)
export const save=(storage,state)=>write(storage,endless,snapshot,state)
export const loadLevels=storage=>read(storage,campaign,progress)
export const saveLevels=(storage,data)=>write(storage,campaign,progress,data)
export const loadMatch3Endless=storage=>read(storage,match3Endless,validateEndlessSnapshot)
export const saveMatch3Endless=(storage,state)=>write(storage,match3Endless,validateEndlessSnapshot,state)
export const loadMatch3Levels=storage=>read(storage,match3Campaign,validateLevelCampaign)
export const saveMatch3Levels=(storage,data)=>write(storage,match3Campaign,validateLevelCampaign,data)
