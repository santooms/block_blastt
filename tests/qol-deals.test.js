import test from 'node:test'
import assert from 'node:assert/strict'
import {SHAPES} from '../src/catalog.js'
import {fresh,fits,hasMove,place} from '../src/engine.js'

const piece = (shape,color=3)=>({shape,color})
const empty = ()=>Array(64).fill(0)
const family = key=>key.replace(/\d+$/,'')
const boardState = (...shapes)=>({
  version:1,board:empty(),tray:[0,1,2].map(i=>shapes[i]?piece(shapes[i]):null),
  score:0,best:0,streak:0,sound:true,over:false
})
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
}
function dimensions(shape){
  const cells=SHAPES[shape]
  return [Math.max(...cells.map(([r])=>r))+1,Math.max(...cells.map(([,c])=>c))+1]
}
const placementMasks=new Map()
function masks(shape){
  if(placementMasks.has(shape))return placementMasks.get(shape)
  const [h,w]=dimensions(shape),cells=SHAPES[shape],out=[]
  for(let r=0;r<=8-h;r++)for(let c=0;c<=8-w;c++){
    let mask=0n
    for(const [y,x] of cells)mask|=1n<<BigInt((r+y)*8+c+x)
    out.push(mask)
  }
  placementMasks.set(shape,out)
  return out
}
const packCache=new Map()
function packTogether(tray){
  const shapes=tray.map(p=>p.shape)
  const key=[...shapes].sort().join('|')
  if(packCache.has(key))return packCache.get(key)
  const [a,b,c]=shapes.map(masks)
  let ok=false
  search:for(const ma of a)for(const mb of b){
    if(ma&mb)continue
    const used=ma|mb
    for(const mc of c)if(!(used&mc)){ok=true;break search}
  }
  packCache.set(key,ok)
  return ok
}

test('AC34 fresh Endless draws one of six packable triples uniformly with catalog orientations',()=>{
  const allowed=[
    ['bar','box','pair'],
    ['corner','four','pair'],
    ['bar','corner','tee'],
    ['box','pair','zig'],
    ['bar','hook','pair'],
    ['bar','box','corner']
  ]
  const keys=new Set(allowed.map(f=>f.join('|')))
  const counts=new Map(allowed.map(f=>[f.join('|'),0]))
  const orders=new Map(allowed.map(f=>[f.join('|'),new Set()]))
  const seen=new Set(),colors=new Set()
  const rng=random(20261219),again=random(20261219)
  for(let i=0;i<6000;i++){
    const state=fresh(rng)
    assert.deepEqual(state,fresh(again))
    assert.equal(state.tray.length,3)
    assert.ok(state.tray.every(Boolean))
    assert.equal(state.score,0)
    assert.equal(state.board.length,64)
    assert.ok(state.board.every(cell=>cell===0))
    const order=state.tray.map(p=>family(p.shape))
    const key=[...order].sort().join('|')
    assert.ok(keys.has(key),'unexpected opening families: '+key)
    counts.set(key,counts.get(key)+1)
    orders.get(key).add(order.join('|'))
    assert.ok(packTogether(state.tray),'opening triple does not pack: '+key)
    for(const p of state.tray){
      assert.ok(Number.isInteger(p.color)&&p.color>=1&&p.color<=6)
      assert.ok(Object.hasOwn(SHAPES,p.shape))
      seen.add(p.shape)
      colors.add(p.color)
    }
  }
  for(const [key,count] of counts)assert.ok(count>=750&&count<=1250,`${key}: ${count}`)
  for(const [key,seenOrders] of orders)
    assert.equal(seenOrders.size,6,'opening slots were not shuffled for '+key)
  assert.equal(colors.size,6,'opening colors did not draw every color')
  const openingFamilies=new Set(allowed.flat())
  for(const key of Object.keys(SHAPES)){
    if(openingFamilies.has(family(key)))
      assert.ok(seen.has(key),'missing opening orientation '+key)
  }
})

test('AC35 early refills use all eight families then admit largeCorner at 600',()=>{
  const allowed=new Set(['pair','bar','four','box','corner','hook','tee','zig'])
  const counts=new Map([...allowed].map(f=>[f,0]))
  const seen=new Set()
  const source={...boardState('dot'),score:594,best:594}
  const rng=random(741)
  for(let i=0;i<3000;i++){
    const result=place(source,0,0,0,rng)
    assert.ok(result)
    assert.equal(result.state.score,599)
    assert.equal(result.state.tray.length,3)
    for(const p of result.state.tray){
      assert.ok(p)
      const f=family(p.shape)
      assert.ok(allowed.has(f),'unexpected early family '+p.shape)
      assert.ok(!p.shape.startsWith('largeCorner'))
      counts.set(f,counts.get(f)+1)
      seen.add(p.shape)
    }
  }
  const mean=3000*3/allowed.size
  for(const [f,count] of counts){
    assert.ok(count>0,'missing early family '+f)
    assert.ok(count>=mean*.75&&count<=mean*1.25,`${f}: ${count}`)
  }
  for(const f of allowed){
    for(const key of Object.keys(SHAPES).filter(k=>family(k)===f))
      assert.ok(seen.has(key),'missing early orientation '+key)
  }
  const source600={...boardState('dot'),score:595,best:595}
  const rng600=random(742)
  let large=false
  for(let i=0;i<3000;i++){
    const result=place(source600,0,0,0,rng600)
    assert.equal(result.state.score,600)
    if(result.state.tray.some(p=>p.shape.startsWith('largeCorner')))large=true
  }
  assert.ok(large,'largeCorner never dealt from 600 points')
})

test('AC35 fit replacement on a narrow board only deals fitting pair, bar and four pieces',()=>{
  const holes=new Set([
    '0,3','1,3','2,3','3,3','4,1','5,0','5,2','5,5','5,7','6,3','7,1','7,4','7,6'
  ])
  const board=Array(64).fill(1)
  for(const hole of holes){
    const [r,c]=hole.split(',').map(Number)
    board[r*8+c]=0
  }
  const source={version:1,board,tray:[piece('dot',1),null,null],score:594,best:594,streak:0,sound:true,over:false}
  const allowed=new Set(['pair','bar','four'])
  const seen=new Set()
  const rng=random(991)
  for(let i=0;i<500;i++){
    const result=place(source,0,7,1,rng)
    assert.ok(result)
    assert.deepEqual(result.event.rows,[])
    assert.deepEqual(result.event.cols,[])
    assert.equal(result.state.score,599)
    for(const p of result.state.tray){
      assert.ok(p)
      assert.ok(hasMove(result.state.board,[p]),`dealt piece ${p.shape} does not fit`)
      const f=family(p.shape)
      assert.ok(allowed.has(f),'unexpected fitting family '+p.shape)
      seen.add(f)
    }
  }
  for(const f of allowed)assert.ok(seen.has(f),'missing family '+f)
})

function rngState(seed){
  return {
    next(){return ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)},
    get(){return seed},
    set(value){seed=value}
  }
}
function legalMoves(state){
  if(state.over)return []
  const moves=[]
  for(let slot=0;slot<3;slot++){
    const p=state.tray[slot]
    if(!p)continue
    for(let row=0;row<8;row++)for(let col=0;col<8;col++)
      if(fits(state.board,p,row,col))moves.push([slot,row,col])
  }
  return moves
}
function evalBoard(board){
  let filled=0,adjacency=0,isolated=0
  for(let i=0;i<64;i++){
    const r=i>>3,c=i%8
    if(board[i]){filled++;continue}
    let neighbors=0
    for(const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const rr=r+dr,cc=c+dc
      if(rr<0||rr>7||cc<0||cc>7)continue
      if(!board[rr*8+cc])neighbors++
    }
    if(neighbors)adjacency+=neighbors
    else isolated++
  }
  return -filled*100-isolated*40+adjacency*2
}
function bestMove(state,randomState){
  const saved=randomState.get(),rng=()=>randomState.next()
  function search(current,depth){
    const options=legalMoves(current)
    if(!options.length)return {score:-1e9,move:null}
    const ranked=[]
    for(const move of options){
      const result=place(current,...move,rng)
      if(!result)continue
      let score=result.state.over?-1e8:evalBoard(result.state.board)
      score+=(result.event.rows.length+result.event.cols.length)*200
      ranked.push({score,move,state:result.state})
    }
    ranked.sort((a,b)=>b.score-a.score)
    if(depth<=1)return ranked[0]??{score:-1e9,move:null}
    let best=null
    for(const candidate of ranked.slice(0,4)){
      const sub=search(candidate.state,depth-1)
      const total=candidate.score+(sub.score>-1e8?sub.score*.5:sub.score)
      if(!best||total>best.score)best={score:total,move:candidate.move}
    }
    return best??{score:-1e9,move:null}
  }
  const best=search(state,3)
  randomState.set(saved)
  return best.move
}

test('AC17 same seed reproduces every place result for 200 consecutive scripted moves',()=>{
  const start={
    version:1,board:empty(),
    tray:[piece('pair',1),piece('bar',2),piece('box',3)],
    score:5000,best:5000,streak:0,over:false,sound:true
  }
  let first=structuredClone(start),second=structuredClone(start)
  const a=rngState(3),b=rngState(3)
  for(let i=0;i<200;i++){
    const move=bestMove(first,a)
    assert.ok(move,'no scripted move at '+i)
    const left=place(first,...move,()=>a.next())
    const right=place(second,...move,()=>b.next())
    assert.ok(left&&right,'scripted move rejected at '+i)
    assert.deepEqual(left,right,'seeded place diverged at move '+i)
    first=left.state
    second=right.state
    assert.equal(first.over,false,'scripted run became blocked at move '+i)
  }
  assert.equal(a.get(),b.get())
})
