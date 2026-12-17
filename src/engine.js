import {SHAPES, COLORS} from './catalog.js'
import {LEVELS,originalLevels} from './levels.js'

const shapes = Object.keys(SHAPES)
const axis = Array.from({length:8}, (_,i)=>i)
const pick = (items,rng)=>items[Math.floor(rng()*items.length)]
const coordinate = n=>Number.isInteger(n) && n>=0 && n<8

export function fits(board,piece,row,col){
  if(!coordinate(row) || !coordinate(col) || !piece || !Object.hasOwn(SHAPES,piece.shape)) return false
  return SHAPES[piece.shape].every(([y,x])=>
    row+y<8 && col+x<8 && board[(row+y)*8+col+x]===0)
}

export function hasMove(board,tray){
  return tray.some(piece=>piece && axis.some(r=>axis.some(c=>fits(board,piece,r,c))))
}

const starter=['pair','pair1','bar','bar1','box','corner','corner1','corner2','corner3','four','four1']
function deal(board,rng,score=0){
  const color=()=>1+Math.floor(rng()*(COLORS.length-1))
  if(score===0){
    const suffix=rng()<.5?'':'1'
    return ['bar','pair','bar'].map(shape=>({shape:shape+suffix,color:color()}))
  }
  const pool=score<120?starter:shapes
  const tray=Array.from({length:3},()=>({
    shape:pick(pool,rng), color:color()
  }))
  // Offer a gap filler while the player builds up a score.
  if(score<250){
    const available=pool.filter(shape=>hasMove(board,[{shape}]))
    for(const p of tray) if(available.length&&!hasMove(board,[p])) p.shape=pick(available,rng)
    pick(tray,rng).shape='dot'
  }
  if(!hasMove(board,tray)){
    const available=shapes.filter(shape=>hasMove(board,[{shape}]))
    if(available.length) pick(tray,rng).shape=pick(available,rng)
  }
  return tray
}

function initial(board,tray,best,sound){
  return {version:1,board,tray,score:0,best,streak:0,over:false,sound}
}

export function fresh(rng,best=0,sound=true){
  const board=Array(64).fill(0)
  return initial(board,deal(board,rng),best,sound)
}

function project(state,slot,row,col){
  if(state.over || !Number.isInteger(slot) || slot<0 || slot>=3) return null
  const piece=state.tray[slot]
  if(!fits(state.board,piece,row,col)) return null
  const board=state.board.slice()
  const cells=SHAPES[piece.shape].map(([y,x])=>(row+y)*8+col+x)
  for(const i of cells) board[i]=piece.color
  const rows=axis.filter(r=>axis.every(c=>board[r*8+c]))
  const cols=axis.filter(c=>axis.every(r=>board[r*8+c]))
  return {board,footprint:{cells,rows,cols}}
}

export function preview(state,slot,row,col){
  return project(state,slot,row,col)?.footprint ?? null
}

function commit(state,slot,row,col,refill){
  const move=project(state,slot,row,col)
  if(!move) return null
  const {board,footprint}=move
  const {cells,rows,cols}=footprint
  const cleared=[]
  for(let index=0;index<board.length;index++){
    if(rows.includes(Math.floor(index/8)) || cols.includes(index%8)){
      cleared.push({index,color:board[index]})
      board[index]=0
    }
  }
  const lines=rows.length+cols.length
  const streak=lines ? state.streak+1 : 0
  const points=cells.length+10*lines**2*streak
  const score=state.score+points
  let tray=state.tray.slice()
  tray[slot]=null
  if(!tray.some(Boolean)) tray=refill(board,score)
  return {
    state:{...state,board,tray,score,best:Math.max(state.best,score),streak,over:!hasMove(board,tray)},
    event:{...footprint,cleared,points,streak}
  }
}

export function place(state,slot,row,col,rng){
  return commit(state,slot,row,col,(board,score)=>deal(board,rng,score))
}

const fixedTray=(level,index)=>level.trays[index%level.trays.length].map(piece=>({...piece}))

export function startLevel(id,legacy=false){
  const level=(legacy?originalLevels:LEVELS)[id-1]
  if(!level || level.id!==id) return null
  return {...initial(level.board.slice(),fixedTray(level,0),0,true),
    id,legacy,moves:[],lines:0,target:level.target,status:'playing'}
}

export function playLevel(run,slot,row,col){
  if(run.status!=='playing') return null
  const level=(run.legacy?originalLevels:LEVELS)[run.id-1]
  const result=commit(run,slot,row,col,()=>fixedTray(level,Math.floor((run.moves.length+1)/3)))
  if(!result) return null
  const {state,event}=result
  const moves=[...run.moves,[slot,row,col]]
  const lines=run.lines+event.rows.length+event.cols.length
  const status=lines>=run.target ? 'won' : state.over ? 'lost' : 'playing'
  return {run:{...state,moves,lines,status,over:status!=='playing'},event}
}
