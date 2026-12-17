import {solution} from './solutions.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {SHAPES} from '../src/catalog.js'
import {LEVELS,originalLevels} from '../src/levels.js'
import {fresh,fits,hasMove,preview,place,startLevel,playLevel} from '../src/engine.js'

const piece = (shape,color=3)=>({shape,color})
const empty = ()=>Array(64).fill(0)
const noDraw = ()=>assert.fail('unexpected random draw')
const boardState = (...shapes)=>({
  version:1, board:empty(), tray:[0,1,2].map(i=>shapes[i]?piece(shapes[i]):null),
  score:0,best:0,streak:0,sound:true,over:false
})
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
}

test('opening, reset, replacement sampling and deterministic streams',()=>{
  const rng=random(32), again=random(32)
  const advanced={...boardState('dot'),score:1245,best:1245}
  const counts = new Map(Object.keys(SHAPES).filter(k=>k!=="dot"&&!k.startsWith("diagonal")).map(k=>[k,0]))
  const orientations=new Set()
  for(let i=0;i<4000;i++){
    const state=fresh(rng,91,false)
    assert.deepEqual(state,fresh(again,91,false))
    assert.deepEqual(state,{...boardState(),tray:state.tray,best:91,sound:false})
    assert.equal(state.tray.length,3)
    orientations.add(state.tray[0].shape)
    const suffix=state.tray[0].shape==='bar'?'':'1'
    assert.deepEqual(state.tray.map(p=>p.shape),['bar','pair','bar'].map(s=>s+suffix))
    for(const p of state.tray) assert.ok(Number.isInteger(p.color)&&p.color>=1&&p.color<=6)
    const deal=place(advanced,0,0,0,rng)
    assert.deepEqual(deal,place(advanced,0,0,0,again))
    for(const p of deal.state.tray){
      assert.ok(counts.has(p.shape))
      assert.ok(Number.isInteger(p.color)&&p.color>=1&&p.color<=6)
      counts.set(p.shape,counts.get(p.shape)+1)
    }
  }
  assert.equal(orientations.size,2)
  const mean=12000/counts.size
  for(const count of counts.values()) assert.ok(Math.abs(count-mean)<mean*.3)
  const start=fresh(()=>0)
  assert.equal(start.sound,true)
  assert.equal(start.best,0)
  assert.equal(new Set(place(advanced,0,0,0,()=>0).state.tray.map(p=>p.shape)).size,1)
})

test('the opening clears one line and gap assistance transitions at 600 and 1,250',()=>{
  for(const draw of [0,.99]){
    const rng=()=>draw
    let state=fresh(rng)
    for(const [slot,pos] of [0,3,5].entries())
      state=place(state,slot,draw?pos:0,draw?0:pos,rng).state
    assert.deepEqual(state.board,empty())
    assert.equal(state.score,90)
    assert.ok(state.tray.every(p=>p.shape!=='dot'))
  }
  const simple=/^(pair1?|bar1?|four1?|box|corner[123]?)$/
  for(const score of [599,600,1249,1250]){
    const rng=random(125)
    const source={...boardState('dot'),score:score-5,best:score-5}
    const deals=Array.from({length:100},()=>place(source,0,0,0,rng).state.tray)
    assert.ok(deals.flat().every(p=>p.shape!=='dot'&&!p.shape.startsWith('diagonal')))
    assert.equal(deals.flat().every(p=>simple.test(p.shape)),score<600)
  }
})

test('all fixed orientations respect occupied offsets, edges and holes',()=>{
  assert.equal(Object.keys(SHAPES).length,37)
  assert.equal(new Set(Object.values(SHAPES).map(c=>JSON.stringify([...c].sort()))).size,37)
  for(const [shape,cells] of Object.entries(SHAPES)){
    const board=empty(), p=piece(shape)
    const r=7-Math.max(...cells.map(c=>c[0])), c=7-Math.max(...cells.map(c=>c[1]))
    assert.ok(fits(board,p,r,c))
    for(const [y,x] of [[-1,0],[0,-1],[r+1,c],[r,c+1]]) assert.equal(fits(board,p,y,x),false)
    for(const [y,x] of cells){
      board[(r+y)*8+c+x]=1
      assert.equal(fits(board,p,r,c),false)
      board[(r+y)*8+c+x]=0
    }
  }
  const board=empty()
  board[1]=4
  assert.ok(fits(board,piece('corner'),0,0))
})

test('crossing lines preview, unique colored burst, immediate best and reset',()=>{
  const s=boardState('dot','bar','dot')
  s.board.fill(2,24,32)
  s.board.fill(0,26,29)
  for(let i=3;i<64;i+=8) if(i!==27) s.board[i]=6
  for(let i=2;i<58;i+=8) s.board[i]=1
  s.board[62]=4
  const first=place(s,0,7,2,noDraw)
  assert.ok(first)
  assert.equal(first.event.points,55)
  const before=first.state
  const snapshot=structuredClone(before)
  for(const move of [[0,0,0],[1,3,1],[1,0,6],[1,-1,0],[4,0,0],[1,1.5,0]]){
    assert.equal(preview(before,...move),null)
    assert.equal(place(before,...move,noDraw),null)
  }
  const footprint={cells:[26,27,28],rows:[3],cols:[3]}
  assert.deepEqual(preview(before,1,3,2),footprint)
  const {state,event}=place(before,1,3,2,noDraw)
  assert.deepEqual(before,snapshot)
  const cleared=snapshot.board.flatMap((color,index)=>index%8===3||Math.floor(index/8)===3?[{index,color:color||3}]:[])
  assert.deepEqual({...event,cleared:[...event.cleared].sort((a,b)=>a.index-b.index)},
    {...footprint,cleared,points:415,streak:2})
  assert.deepEqual(state,{...boardState(null,null,'dot'),board:empty().fill(4,62,63),score:470,best:470,streak:2})
  const latest=place(state,2,0,0,random(18))
  assert.equal(latest.state.streak,0)
  assert.equal(latest.event.points,5)
  assert.equal(latest.state.score,475)
  assert.ok(latest.state.tray.every(Boolean))
  assert.deepEqual(latest,place(state,2,0,0,random(18)))
})

const checker=()=>empty().map((_,i)=>(i+Math.floor(i/8))%2)
test('last legal position, exhausted partial tray and frozen results',()=>{
  const s=boardState('box','pair')
  s.board=checker()
  s.board[61]=1
  s.board[62]=0
  assert.ok(hasMove(s.board,s.tray))
  const result=place(s,1,7,6,noDraw)
  assert.ok(result)
  assert.deepEqual(result.state.tray,[piece('box'),null,null])
  assert.equal(result.state.over,true)
  assert.equal(hasMove(result.state.board,result.state.tray),false)
  assert.equal(place(result.state,0,0,0,noDraw),null)
  assert.equal(preview({...s,over:true},1,7,6),null)
})

test('blocked new batches rescue one slot, with all three slots reachable',()=>{
  const s=boardState(null,null,'dot')
  s.score=s.best=1245
  // One isolated hole per row and column remains after placing the dot.
  const holes=[2,5,0,3,6,1,4,7]
  s.board=empty().map((_,i)=>i%8===holes[i>>3]?0:1)
  assert.deepEqual(Object.keys(SHAPES).filter(shape=>hasMove(s.board,[piece(shape)])),['dot'])
  s.board[0]=0
  const isolated=place(s,2,0,0,()=>0).state
  assert.ok(isolated.over)
  assert.ok(isolated.tray.every(p=>p.shape!=='dot'))
  s.board=empty().map((_,i)=>i%9===0?0:1)
  s.board[7]=0
  const rng=random(893), rescues=new Set()
  for(let i=0;i<100;i++){
    const result=place(s,2,0,7,rng)
    assert.ok(result)
    assert.equal(result.state.over,false)
    const tray=result.state.tray
    assert.ok(tray.every(Boolean))
    assert.equal(tray.filter(p=>p.shape.startsWith('diagonal')).length,1)
    const slot=tray.findIndex(p=>p.shape.startsWith('diagonal'))
    assert.ok(slot>=0)
    rescues.add(slot)
  }
  assert.equal(rescues.size,3)
})

test('clear opens space before testing remaining pieces',()=>{
  const s=boardState('dot','five')
  s.board=checker()
  s.board.fill(2,0,7)
  s.board[7]=0
  const result=place(s,0,0,7,noDraw)
  assert.ok(result)
  assert.equal(result.state.over,false)
  assert.ok(hasMove(result.state.board,result.state.tray))
})

test('blocked fixed tray, target precedence, and retry',()=>{
  const initial=startLevel(1)
  assert.ok(initial)
  const run={...initial,board:checker(),tray:[piece('dot'),piece('big'),null]}
  run.board.fill(4,0,7)
  run.board[7]=0
  const open=playLevel({...run,tray:[piece('dot'),piece('big'),piece('five')]},0,0,7).run
  assert.equal(open.status,'playing')
  const lost=playLevel(run,0,0,7).run
  assert.equal(lost.status,'lost')
  assert.equal(playLevel(lost,1,0,0),null)
  const won=playLevel({...run,lines:run.target-1},0,0,7).run
  assert.equal(won.status,'won')
  assert.equal(playLevel(won,1,0,0),null)
  assert.deepEqual(startLevel(1),initial)
})

test('fixed trays wrap and never reroll even on a blocked refill',()=>{
  const run=startLevel(1)
  assert.ok(run)
  const trays=LEVELS[0].trays
  const moves=Array.from({length:trays.length*3-1},(_,i)=>[i%3,0,0])
  const last={...run,moves,board:checker(),tray:[null,null,piece('dot')]}
  const next=playLevel(last,2,0,0).run
  assert.deepEqual(next.tray,trays[0])
  assert.equal(next.status,'lost')
})

test('unmarked early saves retain the original layout and tray sequence',()=>{
  for(const level of originalLevels.slice(0,5)){
    let run=startLevel(level.id,true)
    assert.deepEqual(run.board,level.board)
    assert.notDeepEqual(run.board,startLevel(level.id).board)
    for(const move of solution(level)){
      const index=run.moves.length
      assert.deepEqual(run.tray[move[0]],level.trays[Math.floor(index/3)][move[0]])
      run=playLevel(run,...move).run
      if(run.status==='won') break
    }
    assert.equal(run.status,'won')
  }
})
for(let id=1;id<=50;id++) test('verified solution and replay for stage '+id,()=>{
  const level=LEVELS[id-1]
  const initial=startLevel(id)
  assert.ok(initial)
  assert.deepEqual(initial.board,level.board)
  assert.equal(initial.target,level.target)
  assert.equal(initial.target,id+1)
  assert.equal(initial.id,id)
  assert.equal(initial.lines,0)
  assert.deepEqual(initial.moves,[])
  assert.equal(playLevel(initial,0,-1,0),null)
  const history=[]
  let run=initial, lines=0
  for(const move of solution(level)){
    const tray=level.trays[Math.floor(history.length/3)%level.trays.length]
    assert.deepEqual(run.tray,tray.map((p,i)=>i<move[0]?null:p))
    assert.equal(run.status,'playing')
    const next=playLevel(run,...move)
    assert.ok(next,'legal move '+move)
    lines+=next.event.rows.length+next.event.cols.length
    history.push(move)
    run=next.run
    assert.deepEqual(run.moves,history)
    assert.equal(run.lines,lines)
    if(lines>=level.target) break
  }
  assert.ok(lines>=level.target)
  assert.equal(run.status,'won')
  assert.deepEqual(startLevel(id),initial)
  assert.deepEqual(history.reduce((s,m)=>playLevel(s,...m).run,startLevel(id)),run)
})

test('a refill guarantees a highest-ranked legal ordinary shape even alongside a diagonal',()=>{
  const state=boardState('dot')
  state.score=state.best=1500
  // Two nearly filled rows have a shared 2x2 opening. The third has
  // just one hole so a diagonal can qualify without beating a box.
  state.board.fill(3,48,54)
  state.board.fill(3,56,62)
  state.board.fill(1,16,23)
  state.board[46]=1 // exclude the three-row rectangle
  const rng=random(42)
  let diagonal=false
  for(let i=0;i<100;i++){
    const {board,tray}=place(state,0,0,0,rng).state
    const slot=tray.findIndex(p=>p.shape==='box')
    assert.ok(slot>=0)
    assert.deepEqual(preview({board,tray},slot,6,6).rows,[6,7])
    const count=tray.filter(p=>p.shape.startsWith('diagonal')).length
    assert.ok(count<=1)
    if(count)diagonal=true
  }
  assert.ok(diagonal)
})

test('clear ranking rewards near-finished lines first, then points, and uses random ties',()=>{
  const s=boardState('dot')
  // A line needing two cells beats a high-value five-cell horizontal gap.
  s.score=s.best=1300
  s.board.fill(3,0,6)
  s.board.fill(3,56,59)
  s.board[22]=1 // leave tied four-cell candidates
  const winners=new Set()
  let rank=-1
  for(const shape of Object.keys(SHAPES)){
    if(shape==='dot'||shape.startsWith('diagonal'))continue
    for(let i=0;i<64;i++){
      const p=preview({...s,board:s.board.with(27,3),tray:[piece(shape)]},0,i>>3,i%8)
      if(!p?.rows.length)continue
      const value=Number(p.rows.includes(0))*10+p.cells.length
      if(value>rank){winners.clear();rank=value}
      if(value===rank)winners.add(shape)
    }
  }
  assert.ok(winners.size>1)
  const rng=random(37),seen=new Set(),slots=new Set()
  for(let i=0;i<120;i++){
    const {tray}=place(s,0,3,3,rng).state
    const chosen=tray.filter(p=>winners.has(p.shape))
    assert.ok(chosen.length)
    if(chosen.length===1){
      seen.add(chosen[0].shape)
      slots.add(tray.indexOf(chosen[0]))
    }
  }
  assert.ok(seen.size>1)
  assert.equal(slots.size,3)
})

test('an early refill can prepare a line with one hole when a clear is impossible',()=>{
  const s=boardState('dot')
  s.board.fill(1,0,3)
  const rng=random(18)
  for(let i=0;i<30;i++)assert.ok(place(s,0,7,7,rng).state.tray.some(p=>p.shape==='four'))
})

test('fit assistance changes at the committed 1250 boundary',()=>{
  const s=boardState('dot')
  s.board=checker()
  s.board[61]=1
  s.board[62]=0
  const rng=random(33)
  for(const score of [1249,1250]){
    s.score=s.best=score-5
    let blocked=false
    for(let i=0;i<60;i++){
      const {state}=place(s,0,0,0,rng)
      assert.equal(state.score,score)
      assert.ok(hasMove(state.board,state.tray))
      if(state.tray.some(p=>!hasMove(state.board,[p])))blocked=true
    }
    assert.equal(blocked,score===1250)
  }
})

test('50 distinct challenges with no new single cells',()=>{
  assert.equal(LEVELS.length,50)
  assert.equal(new Set(LEVELS.map(l=>JSON.stringify([l.board,l.trays]))).size,50)
  for(const level of LEVELS){
    assert.equal(level.board.length,64)
    assert.ok(level.trays.every(t=>t.length===3&&t.every(p=>p.shape!=='dot'&&SHAPES[p.shape])))
  }
  assert.equal(startLevel(51),null)
})
