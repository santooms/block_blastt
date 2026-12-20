import {SHAPES, COLORS} from './catalog.js'
import {LEVELS,originalLevels,layoutTwo,layoutThree} from './levels.js'

const diagonals=Object.keys(SHAPES).filter(key=>key.startsWith('diagonal'))
const shapes=Object.keys(SHAPES).filter(key=>key!=='dot'&&!diagonals.includes(key))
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

const family=key=>key.replace(/\d+$/,'')
const orientations=name=>Object.keys(SHAPES).filter(key=>family(key)===name)
const openings=[['pair','bar','box'],['pair','corner','four'],['bar','corner','tee'],
  ['pair','box','zig'],['bar','pair','hook'],['bar','box','corner']]
const early=['pair','bar','four','box','corner','hook','tee','zig']
const starter=early.flatMap(orientations)
function helpfulDiagonals(board,rescue){
  // A diagonal covers at most one hole in any given row or column.
  const rows=new Uint8Array(8),cols=new Uint8Array(8)
  board.forEach((cell,i)=>{
    if(!cell){rows[i>>3]++;cols[i%8]++}
  })
  if(!rescue&&!rows.includes(1)&&!cols.includes(1))return []
  return diagonals.filter(shape=>axis.some(r=>axis.some(c=>
    fits(board,{shape},r,c)&&(rescue||SHAPES[shape].some(([y,x])=>rows[r+y]===1||cols[c+x]===1))
  )))
}
// Count occupied cells in each local row and column of a shape once.
const profiles=Object.fromEntries(shapes.map(shape=>{
  const rows=[],cols=[]
  for(const [y,x] of SHAPES[shape]){
    rows[y]=(rows[y]??0)+1
    cols[x]=(cols[x]??0)+1
  }
  return [shape,{rows,cols}]
}))

function preferredShapes(board,available){
  const holes=new Uint8Array(16).fill(8)
  board.forEach((cell,i)=>{
    if(cell){holes[i>>3]--;holes[8+i%8]--}
  })
  // Even the longest bar cannot bring a line with seven holes down to one.
  if(holes.every(n=>n>6))return []
  let bestLines=0,bestClose=0,bestSize=0
  const winners=new Set(),setups=new Set()
  for(const shape of available){
    const {rows,cols}=profiles[shape]
    const size=SHAPES[shape].length
    for(let r=0;r<=8-rows.length;r++)for(let c=0;c<=8-cols.length;c++){
      if(!fits(board,{shape},r,c))continue
      let lines=0,close=0
      for(let i=0;i<rows.length+cols.length;i++){
        const row=i<rows.length
        const index=row?i:i-rows.length
        const before=holes[(row?r:8+c)+index]
        const left=before-(row?rows:cols)[index]
        if(left===0){
          lines++
          if(before<=2)close++
        }else if(left===1)setups.add(shape)
      }
      if(!lines)continue
      // The bonus is identical for equal line counts at a given streak.
      const rank=lines-bestLines || close-bestClose || size-bestSize
      if(rank>0){
        winners.clear()
        bestLines=lines
        bestClose=close
        bestSize=size
      }
      if(rank>=0)winners.add(shape)
    }
  }
  return [...(winners.size?winners:setups)]
}

function deal(board,rng,score=0){
  const color=()=>1+Math.floor(rng()*(COLORS.length-1))
  if(score===0){
    const tray=pick(openings,rng).map(name=>({shape:pick(orientations(name),rng)}))
    for(let i=tray.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1))
      ;[tray[i],tray[j]]=[tray[j],tray[i]]
    }
    return tray.map(p=>({shape:p.shape,color:color()}))
  }
  const pool=score<600?starter:shapes
  const draw=()=>score<600?pick(orientations(pick(early,rng)),rng):pick(pool,rng)
  const tray=Array.from({length:3},()=>({
    shape:draw(), color:color()
  }))
  const available=pool.filter(shape=>hasMove(board,[{shape}]))
  if(!available.length){
    const rescue=score>=600?helpfulDiagonals(board,true):[]
    if(rescue.length)pick(tray,rng).shape=pick(rescue,rng)
    return tray
  }
  if(score<1250){
    for(const p of tray)if(!available.includes(p.shape)){
      if(score<600){
        const name=pick(early.filter(f=>available.some(key=>family(key)===f)),rng)
        p.shape=pick(available.filter(key=>family(key)===name),rng)
      }else p.shape=pick(available,rng)
    }
  }
  const preferred=preferredShapes(board,available)
  let priority
  if(preferred.length || !hasMove(board,tray)){
    priority=pick(tray,rng)
    priority.shape=pick(preferred.length?preferred:available,rng)
  }
  if(score>=600){
    const helpful=helpfulDiagonals(board,false)
    if(helpful.length && rng()<1-(shapes.length/(shapes.length+helpful.length))**3)
      pick(tray.filter(piece=>piece!==priority),rng).shape=pick(helpful,rng)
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
  const points=5*(cells.length+10*lines**2*streak)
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

const campaign=layout=>[,originalLevels,layoutTwo,layoutThree,LEVELS][layout]
export function startLevel(id,legacy=false,layout=legacy?1:4){
  const level=campaign(layout)?.[id-1]
  if(!level || level.id!==id) return null
  return {...initial(level.board.slice(),fixedTray(level,0),0,true),
    id,legacy,layout,moves:[],lines:0,target:level.target,status:'playing'}
}

export function playLevel(run,slot,row,col){
  if(run.status!=='playing') return null
  const level=campaign(run.layout)[run.id-1]
  const result=commit(run,slot,row,col,()=>fixedTray(level,Math.floor((run.moves.length+1)/3)))
  if(!result) return null
  const {state,event}=result
  const moves=[...run.moves,[slot,row,col]]
  const lines=run.lines+event.rows.length+event.cols.length
  const status=lines>=run.target ? 'won' : state.over ? 'lost' : 'playing'
  return {run:{...state,moves,lines,status,over:status!=='playing'},event}
}
