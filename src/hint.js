import {dimensions} from './markup.js'

export const DRAG_HINT_KEY='burst-grid.drag-hint.v1'
export const M3_HINT_KEY='burst-grid.m3-hint.v1'
export const HINT_IDLE_MS=4000
export const HINT_DURATION_MS=1600
export const HINT_CLEANUP_MS=1750

export function createHintStore(storage,key){
  let mem=null
  let shown=false
  function read(){
    if(mem!==null) return mem
    try {
      const v=storage?.getItem?.(key)
      if(v!==null && v!==undefined) return v
    } catch {}
    return null
  }
  function write(value){
    mem=value
    try { storage?.setItem?.(key,value) } catch {}
  }
  function shouldShow(){
    return !shown && read()!=='done'
  }
  function markShown(){
    if(shown || read()==='done') return
    shown=true
    write(read()==='1'?'done':'1')
  }
  function markDone(){
    shown=true
    if(read()!=='done') write('done')
  }
  return {read,shouldShow,markShown,markDone}
}

export function findBurstHint(state,previewFn){
  for(let slot=0;slot<3;slot++){
    const p=state.tray[slot]
    if(!p) continue
    const [w,h]=dimensions(p.shape)
    let best=null
    let bestDist=Infinity
    for(let row=0;row<8;row++){
      for(let col=0;col<8;col++){
        const hit=previewFn(state,slot,row,col)
        if(!hit) continue
        const dist=(row+h/2-4)**2+(col+w/2-4)**2
        if(dist<bestDist || (dist===bestDist && (row<best.row || (row===best.row && col<best.col)))){
          best={row,col,cells:hit.cells}
          bestDist=dist
        }
      }
    }
    if(best) return {slot,row:best.row,col:best.col,cells:best.cells,w,h,piece:p}
  }
  return null
}

export function mountBurstHint(root,target,{staticMode=false}={}){
  const board=root.querySelector('#board')
  const slotPiece=root.querySelector(`[data-slot="${target.slot}"] .piece`)
  if(!board || !slotPiece) return null
  const boardRect=board.getBoundingClientRect()
  const slotRect=slotPiece.getBoundingClientRect()
  if(boardRect.width<=0 || slotRect.width<=0) return null
  const unit=boardRect.width/8
  const tx=boardRect.left+target.col*unit
  const ty=boardRect.top+target.row*unit
  const tcx=tx+target.w*unit/2
  const tcy=ty+target.h*unit/2
  const scx=slotRect.left+slotRect.width/2
  const scy=slotRect.top+slotRect.height/2
  const sx=scx-target.w*unit/2
  const sy=scy-target.h*unit/2
  const dx=tx-sx
  const dy=ty-sy
  const hint=document.createElement('div')
  hint.className='drag-hint'+(staticMode?' static':'')
  hint.setAttribute('aria-hidden','true')
  const start=document.createElement('div')
  start.className='drag-hint-start'
  start.style.cssText=`left:${slotRect.left-4}px;top:${slotRect.top-4}px;width:${slotRect.width+8}px;height:${slotRect.height+8}px`
  hint.append(start)
  for(const cellIndex of target.cells){
    const r=cellIndex>>3
    const c=cellIndex&7
    const cell=document.createElement('div')
    cell.className='drag-hint-target'
    cell.style.cssText=`left:${boardRect.left+c*unit}px;top:${boardRect.top+r*unit}px;width:${unit}px;height:${unit}px`
    hint.append(cell)
  }
  if(!staticMode){
    const ns='http://www.w3.org/2000/svg'
    const svg=document.createElementNS(ns,'svg')
    svg.setAttribute('class','drag-hint-path')
    svg.setAttribute('aria-hidden','true')
    svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`)
    const line=document.createElementNS(ns,'line')
    line.setAttribute('x1',scx)
    line.setAttribute('y1',scy)
    line.setAttribute('x2',tcx)
    line.setAttribute('y2',tcy)
    svg.append(line)
    hint.append(svg)
    const ghost=slotPiece.cloneNode(true)
    ghost.classList.add('drag-hint-ghost')
    ghost.style.setProperty('--unit',unit+'px')
    ghost.style.left=sx+'px'
    ghost.style.top=sy+'px'
    ghost.style.setProperty('--dx',dx+'px')
    ghost.style.setProperty('--dy',dy+'px')
    hint.append(ghost)
    const finger=document.createElement('div')
    finger.className='drag-hint-finger'
    finger.style.left=scx+'px'
    finger.style.top=scy+'px'
    finger.style.setProperty('--dx',dx+'px')
    finger.style.setProperty('--dy',dy+'px')
    hint.append(finger)
  }
  root.append(hint)
  return hint
}
