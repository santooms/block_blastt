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
  const advanced={...boardState('dot'),score:249,best:249}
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

test('the opening clears one line and gap assistance transitions at 120 and 250',()=>{
  for(const draw of [0,.99]){
    const rng=()=>draw
    let state=fresh(rng)
    for(const [slot,pos] of [0,3,5].entries())
      state=place(state,slot,draw?pos:0,draw?0:pos,rng).state
    assert.deepEqual(state.board,empty())
    assert.equal(state.score,18)
    assert.ok(state.tray.every(p=>p.shape!=='dot'))
  }
  const simple=/^(pair1?|bar1?|four1?|box|corner[123]?)$/
  for(const score of [119,120,249,250]){
    const rng=random(125)
    const source={...boardState('dot'),score:score-1,best:score-1}
    const deals=Array.from({length:100},()=>place(source,0,0,0,rng).state.tray)
    assert.ok(deals.flat().every(p=>p.shape!=='dot'&&!p.shape.startsWith('diagonal')))
    assert.equal(deals.flat().every(p=>simple.test(p.shape)),score<120)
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
  assert.equal(first.event.points,11)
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
    {...footprint,cleared,points:83,streak:2})
  assert.deepEqual(state,{...boardState(null,null,'dot'),board:empty().fill(4,62,63),score:94,best:94,streak:2})
  const latest=place(state,2,0,0,random(18))
  assert.equal(latest.state.streak,0)
  assert.equal(latest.event.points,1)
  assert.equal(latest.state.score,95)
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
  s.score=s.best=249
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

// Coordinates for the successive strips in the campaign. Leave partial
// strips above the reusable bottom three rows.
function solution(level){
  const pieces=level.trays.flat()
  const openings=[
    [[6,0],[6,2],[7,4]],
    [[6,0],[6,4],[7,6]],
    [[6,0],[6,3],[6,6]],
    [[5,1],[6,2],[6,6]],
    [[6,0],[6,3],[7,6]]
  ]
  const opening=level!==originalLevels[level.id-1] && openings[level.id-1]
  const moves=opening?opening.map(([r,c],slot)=>[slot,r,c]):[[0,7,level.board.slice(56).indexOf(0)]]
  let spare=level.id===9?4:0, lines=opening?2:1
  while(lines<level.target){
    const shape=pieces[moves.length].shape
    let coords
    switch(shape){
      case 'rect': coords=[[6,0],[6,3],[6,6]]; break
      case 'big': coords=[[5,0],[5,3],[5,6],[7,6]]; lines++; break
      case 'four': coords=[[6,0],[7,0],[6,4],[6,6]]; break
      case 'five': coords=[[spare,0],[spare,5],[spare,0],[spare,3],[spare,5]]; spare--; break
      case 'corner': coords=[[6,0],[6,1],[6,3],[6,6]]; break
      case 'hook1': coords=[[6,0],[6,1],[6,4],[6,6]]; break
      case 'tee':
        coords=[[2,0],[2,2],[2,4],[4,0],[2,6]]

        lines--
        break
      default: assert.fail('missing solution strip '+shape)
    }
    for(const [r,c] of coords) moves.push([moves.length%3,r,c])
    lines+=2
  }
  return moves
}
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
for(let id=1;id<=15;id++) test('verified solution and replay for stage '+id,()=>{
  const level=LEVELS[id-1]
  const initial=startLevel(id)
  assert.ok(initial)
  assert.deepEqual(initial.board,level.board)
  assert.equal(initial.target,level.target)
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
