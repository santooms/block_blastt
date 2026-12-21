// Match-3 rules engine. Pure and deterministic: randomness is injected.
// See SPEC.md "Shared contract (S1)".
import {MATCH3_LEVELS,getMatch3Level} from './levels.js'
export const ROWS=8
export const COLS=8
export const TARGET=600
export const MOVES=20
export const WEIGHTS=Object.freeze([22,22,22,22,12])

const GOLD=4

const valid=i=>Number.isInteger(i)&&i>=0&&i<ROWS*COLS

const draw=(rng,weights=WEIGHTS)=>{
  const x=rng()*100
  let accumulated=0
  let lastNonZero=0
  for(let f=0;f<5;f++){
    const weight=weights[f]
    if(weight>0){
      lastNonZero=f
      accumulated+=weight
      if(x<accumulated)return {family:f,tier:1}
    }
  }
  return {family:lastNonZero,tier:1}
}

const lowestLeftmost=cells=>cells.reduce((best,cell)=>{
  const row=Math.floor(cell/8),col=cell%8
  const bestRow=Math.floor(best/8),bestCol=best%8
  return row>bestRow||(row===bestRow&&col<bestCol)?cell:best
})

const lane=(from,to)=>{
  if(Math.floor(from/8)===Math.floor(to/8)){
    const row=Math.floor(from/8)
    return Array.from({length:COLS},(_,c)=>row*8+c)
  }
  if(from%8===to%8){
    const col=from%8
    return Array.from({length:ROWS},(_,r)=>col+r*8)
  }
  return null
}

const hasGroup=b=>{
  for(let r=0;r<ROWS;r++){
    const o=r*8
    for(let c=0;c<COLS-2;c++){
      const f=b[o+c].family
      if(f===b[o+c+1].family&&f===b[o+c+2].family)return true
    }
  }
  for(let c=0;c<COLS;c++){
    for(let r=0;r<ROWS-2;r++){
      const f=b[r*8+c].family
      if(f===b[(r+1)*8+c].family&&f===b[(r+2)*8+c].family)return true
    }
  }
  return false
}

const drawExcluding=(rng,weights,banA,banB)=>{
  let total=0,last=-1
  for(let f=0;f<5;f++){
    if(f!==banA&&f!==banB&&weights[f]>0){total+=weights[f];last=f}
  }
  if(total<=0)return draw(rng,weights)
  const x=rng()*total
  let acc=0
  for(let f=0;f<5;f++){
    if(f!==banA&&f!==banB&&weights[f]>0){
      acc+=weights[f]
      if(x<acc)return {family:f,tier:1}
    }
  }
  return {family:last,tier:1}
}

const dealConstructive=(rng,weights)=>{
  for(;;){
    const board=new Array(ROWS*COLS)
    for(let i=0;i<ROWS*COLS;i++){
      const r=i>>3,c=i&7
      const banA=c>=2&&board[i-1].family===board[i-2].family?board[i-1].family:-1
      const banB=r>=2&&board[i-8].family===board[i-16].family?board[i-8].family:-1
      board[i]=drawExcluding(rng,weights,banA,banB)
    }
    if(hasLegalMove(board))return board
  }
}

const shuffle=(board,rng)=>{
  for(;;){
    const b=board.slice()
    for(let i=b.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1))
      const swap=b[i]
      b[i]=b[j]
      b[j]=swap
    }
    if(!hasGroup(b)&&hasLegalMove(b))return b
  }
}

export function shift(board,from,to){
  if(!valid(from)||!valid(to)||from===to)return null
  const line=lane(from,to)
  if(!line)return null
  const values=line.map(i=>board[i])
  const [held]=values.splice(line.indexOf(from),1)
  values.splice(line.indexOf(to),0,held)
  const next=board.slice()
  line.forEach((i,k)=>{next[i]=values[k]})
  return next
}

export function findGroups(board){
  const runs=[]
  for(let r=0;r<ROWS;r++){
    let c=0
    while(c<COLS){
      let e=c
      while(e+1<COLS&&board[r*8+e+1].family===board[r*8+c].family)e++
      if(e-c>=2){
        const cells=[]
        for(let k=c;k<=e;k++)cells.push(r*8+k)
        runs.push({family:board[r*8+c].family,cells,dir:'h'})
      }
      c=e+1
    }
  }
  for(let c=0;c<COLS;c++){
    let r=0
    while(r<ROWS){
      let e=r
      while(e+1<ROWS&&board[(e+1)*8+c].family===board[r*8+c].family)e++
      if(e-r>=2){
        const cells=[]
        for(let k=r;k<=e;k++)cells.push(k*8+c)
        runs.push({family:board[r*8+c].family,cells,dir:'v'})
      }
      r=e+1
    }
  }
  let groups=[]
  for(const run of runs){
    const merged=groups.filter(group=>group.family===run.family&&group.runs.some(other=>other.cells.some(cell=>run.cells.includes(cell))))
    groups=groups.filter(group=>!merged.includes(group))
    groups.push({family:run.family,runs:merged.flatMap(group=>group.runs).concat([run])})
  }
  const result=groups.map(group=>{
    const cells=[...new Set(group.runs.flatMap(run=>run.cells))].sort((a,b)=>a-b)
    const horizontal=new Set(group.runs.filter(run=>run.dir==='h').flatMap(run=>run.cells))
    const vertical=new Set(group.runs.filter(run=>run.dir==='v').flatMap(run=>run.cells))
    const intersections=cells.filter(cell=>horizontal.has(cell)&&vertical.has(cell))
    return {family:group.family,cells,intersections}
  })
  return result.sort((a,b)=>a.cells[0]-b.cells[0])
}

export function hasLegalMove(board){
  for(let r=0;r<ROWS;r++){
    for(let a=0;a<COLS;a++)for(let b=0;b<COLS;b++){
      if(a!==b&&findGroups(shift(board,r*8+a,r*8+b)).length>0)return true
    }
  }
  for(let c=0;c<COLS;c++){
    for(let a=0;a<ROWS;a++)for(let b=0;b<ROWS;b++){
      if(a!==b&&findGroups(shift(board,a*8+c,b*8+c)).length>0)return true
    }
  }
  return false
}

export function dealBoard(rng,weights=WEIGHTS){
  let active=0
  for(let f=0;f<5;f++)if(weights[f]>0)active++
  if(active<4)return dealConstructive(rng,weights)
  for(;;){
    const board=Array.from({length:ROWS*COLS},()=>draw(rng,weights))
    if(!hasGroup(board)&&hasLegalMove(board))return board
  }
}

export function fresh(rng){
  const board=dealBoard(rng)
  return {version:1,board,score:0,moves:MOVES,target:TARGET,phase:'playing',secured:false}
}

export function freshLevel(level,rng){
  const cfg=typeof level==='number'?getMatch3Level(level):(getMatch3Level(level?.id)??level)
  const weights=Array.isArray(cfg?.weights)&&cfg.weights.length===5?[...cfg.weights]:[...WEIGHTS]
  return {
    version:1,mode:'level',levelId:cfg?.id??1,
    board:dealBoard(rng,weights),
    score:0,moves:cfg?.moves??MOVES,target:cfg?.target??TARGET,weights,
    phase:'playing',secured:false
  }
}

export function freshEndless(rng,best=0){
  const safeBest=Number.isSafeInteger(best)&&best>=0?best:0
  return {
    version:1,mode:'endless',board:dealBoard(rng),
    score:0,best:safeBest,moves:MOVES,phase:'playing',newRecord:false
  }
}

const isNonNegInt=n=>Number.isSafeInteger(n)&&n>=0
const validCell=cell=>cell!==null&&typeof cell==='object'&&
  Number.isInteger(cell.family)&&cell.family>=0&&cell.family<=4&&
  Number.isInteger(cell.tier)&&(cell.family===4?cell.tier===1:(cell.tier===1||cell.tier===2))

export function validateEndlessSnapshot(data){
  if(!data||typeof data!=='object')return null
  if(data.version!==1||data.mode!=='endless')return null
  if(!Array.isArray(data.board)||data.board.length!==ROWS*COLS)return null
  for(let i=0;i<ROWS*COLS;i++){
    if(!(i in data.board)||!validCell(data.board[i]))return null
  }
  if(findGroups(data.board).length!==0)return null
  if(!isNonNegInt(data.score)||!isNonNegInt(data.best)||!isNonNegInt(data.moves))return null
  if(data.best<data.score)return null
  if(typeof data.newRecord!=='boolean')return null
  if(data.newRecord===true&&(data.score!==data.best||data.score===0))return null
  const playing=data.phase==='playing'&&data.moves>0&&hasLegalMove(data.board)
  const lost=data.phase==='lost'&&data.moves===0
  if(!playing&&!lost)return null
  if('sound' in data&&data.sound!==undefined&&typeof data.sound!=='boolean')return null
  return {
    version:1,mode:'endless',
    board:data.board.map(c=>({family:c.family,tier:c.tier})),
    score:data.score,best:data.best,moves:data.moves,phase:data.phase,newRecord:data.newRecord,
    ...(typeof data.sound==='boolean'?{sound:data.sound}:{})
  }
}

function validateLevelActive(active,passed){
  if(!active||typeof active!=='object')return null
  if(active.version!==1||active.mode!=='level')return null
  const cfg=getMatch3Level(active.levelId)
  if(!cfg)return null
  if(!(active.levelId===1||passed[active.levelId-2]))return null
  if(!Array.isArray(active.board)||active.board.length!==ROWS*COLS)return null
  for(let i=0;i<ROWS*COLS;i++){
    if(!(i in active.board)||!validCell(active.board[i]))return null
    if(!(cfg.weights[active.board[i].family]>0))return null
  }
  if(findGroups(active.board).length!==0)return null
  if(!hasLegalMove(active.board))return null
  if(!isNonNegInt(active.score)||active.score>=cfg.target)return null
  if(!isNonNegInt(active.moves)||active.moves<=0)return null
  if(active.target!==cfg.target||active.phase!=='playing'||active.secured!==false)return null
  return {
    version:1,mode:'level',levelId:cfg.id,
    board:active.board.map(c=>({family:c.family,tier:c.tier})),
    score:active.score,moves:active.moves,target:cfg.target,weights:[...cfg.weights],
    phase:'playing',secured:false
  }
}

export function validateLevelCampaign(data){
  if(!data||typeof data!=='object'||data.version!==1)return null
  if(!Array.isArray(data.passed)||data.passed.length!==MATCH3_LEVELS.length||!Array.from(data.passed).every(v=>typeof v==='boolean'))return null
  if('sound' in data&&data.sound!==undefined&&typeof data.sound!=='boolean')return null
  const passed=data.passed.slice()
  const active=validateLevelActive(data.active,passed)
  return {
    version:1,passed,active,
    ...(typeof data.sound==='boolean'?{sound:data.sound}:{})
  }
}

export function release(state,from,to,rng){
  if(state.phase!=='playing')return {valid:false,state}
  const moved=shift(state.board,from,to)
  if(!moved||findGroups(moved).length===0)return {valid:false,state}
  const endless=state.mode==='endless'
  const weights=Array.isArray(state.weights)&&state.weights.length===5?state.weights:WEIGHTS
  let board=moved
  let score=state.score
  let moves=state.moves-1
  let secured=state.secured
  let latched=false
  let wave=0
  const waves=[]
  for(;;){
    const found=findGroups(board)
    if(found.length===0)break
    wave++
    let points=0
    let refunds=0
    const groups=[]
    for(const g of found){
      const gold=g.family===GOLD
      const groupPoints=gold?0:g.cells.reduce((sum,cell)=>sum+(board[cell].tier===2?20:10),0)
      let created=null
      if(!gold&&g.cells.length>=4){
        if(wave===1&&g.cells.includes(to))created=to
        else if(g.intersections.length)created=lowestLeftmost(g.intersections)
        else created=lowestLeftmost(g.cells)
      }
      groups.push({family:g.family,cells:g.cells,points:groupPoints,gold,created})
      points+=groupPoints
      if(gold)refunds+=g.cells.length-2
    }
    const next=board.slice()
    for(const group of groups)for(const cell of group.cells)next[cell]=null
    for(const group of groups)if(group.created!==null)next[group.created]={family:group.family,tier:2}
    for(let col=0;col<COLS;col++){
      const kept=[]
      for(let r=0;r<ROWS;r++)if(next[r*8+col]!==null)kept.push(next[r*8+col])
      const empty=ROWS-kept.length
      for(let k=0;k<kept.length;k++)next[(empty+k)*8+col]=kept[k]
      for(let r=empty-1;r>=0;r--)next[r*8+col]=draw(rng,weights)
    }
    board=next
    score+=points
    moves+=refunds
    if(!endless&&!secured&&score>=state.target){
      secured=true
      latched=true
    }
    waves.push({groups,points,refunds,board})
  }
  if(endless){
    const prevBest=state.best??0
    const best=Math.max(prevBest,score)
    const newRecord=Boolean(state.newRecord)||score>prevBest
    let phase='playing'
    let shuffled=false
    if(moves<=0)phase='lost'
    else if(!hasLegalMove(board)){
      board=shuffle(board,rng)
      shuffled=true
    }
    return {valid:true,state:{...state,board,score,best,moves,phase,newRecord},waves,secured:false,shuffled}
  }
  let phase='playing'
  let shuffled=false
  if(secured)phase='complete'
  else if(moves<=0)phase='lost'
  else if(!hasLegalMove(board)){
    board=shuffle(board,rng)
    shuffled=true
  }
  return {valid:true,state:{...state,board,score,moves,phase,secured},waves,secured:latched,shuffled}
}
