import test from 'node:test'
import assert from 'node:assert/strict'
import {memory} from '../fixtures.js'
import {fresh,freshEndless,shift,findGroups,hasLegalMove,release,validateEndlessSnapshot} from '../src/match3/engine.js'
import {load,save,loadMatch3Endless,saveMatch3Endless} from '../src/save.js'

// Letters: f flame 0, m moon 1, s star 2, n note 3, g gold 4. Uppercase = tier 2.
const FAMILIES='fmsng'
function parse(rows){
  return rows.join('').split('').map(ch=>({family:FAMILIES.indexOf(ch.toLowerCase()),tier:ch===ch.toUpperCase()?2:1}))
}
const FILL=['fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm']
const A=['fmsnfmsn','snfmsnfm','fmsnfmsn','snmgnsfm','fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm']
const B=['fmsnfmsn','snfmsnfm','fmsnfmsn','snmgnsfm','fmsnfmsn','snSmsnfm','fmmnfmsn','snfmsnfm']
const C=['fmsnfmsn','snfmsnfm','fmgnfmsn','snmsngfm','fmgnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm']
const D=['fmsnfmsn','snmmmnfm','fmsmfmsn','snfmsnfm','fmsnfmsn','nNnmsnfm','fmsnfmsn','snfmsnfm']
const state=(rows,extra={})=>({version:1,board:parse(rows),score:0,moves:20,target:600,phase:'playing',secured:false,...extra})
function lcg(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
}
// Returns the listed values first, then continues with lcg(seed).
function scripted(values,seed=11){
  let i=0
  const rest=lcg(seed)
  return ()=>i<values.length?values[i++]:rest()
}
const noDraw=()=>assert.fail('unexpected random draw')
const disc=(family,tier=1)=>({family,tier})

test('M3-01 fresh deals a deterministic tier 1 board with no group and a legal drag',()=>{
  const s=fresh(lcg(7))
  assert.deepEqual(s,fresh(lcg(7)))
  assert.equal(s.version,1)
  assert.equal(s.score,0)
  assert.equal(s.moves,20)
  assert.equal(s.target,600)
  assert.equal(s.phase,'playing')
  assert.equal(s.secured,false)
  assert.equal(s.board.length,64)
  for(const cell of s.board){
    assert.equal(cell.tier,1)
    assert.ok(Number.isInteger(cell.family))
    assert.ok(cell.family>=0&&cell.family<=4)
  }
  assert.deepEqual(findGroups(s.board),[])
  assert.equal(hasLegalMove(s.board),true)
  for(let seed=1;seed<=10;seed++){
    const b=fresh(lcg(seed)).board
    assert.deepEqual(findGroups(b),[])
    assert.equal(hasLegalMove(b),true)
  }
})

test('M3-02 shift inserts along a row or column and shifts crossed discs toward the origin',()=>{
  const F=parse(FILL)
  const before=JSON.stringify(F)
  assert.deepEqual(shift(F,30,27),parse(['fmsnfmsn','snfmsnfm','fmsnfmsn','snffmsnm','fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm']))
  assert.deepEqual(shift(F,25,29),parse(['fmsnfmsn','snfmsnfm','fmsnfmsn','sfmsnnfm','fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm']))
  assert.deepEqual(shift(F,0,24),parse(['smsnfmsn','fnfmsnfm','smsnfmsn','fnfmsnfm','fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm']))
  assert.equal(shift(F,5,5),null)
  assert.equal(shift(F,0,9),null)
  assert.equal(shift(F,-1,3),null)
  const s56=shift(F,0,56)
  assert.equal(s56.length,64)
  assert.deepEqual(s56[56],F[0])
  assert.deepEqual(s56[0],F[8])
  assert.deepEqual(s56[48],F[56])
  assert.equal(shift(F,0,64),null)
  assert.equal(JSON.stringify(F),before)
})

test('M3-04 findGroups merges same-family runs that share a cell and ignores tier',()=>{
  assert.deepEqual(findGroups(parse(FILL)),[])
  assert.deepEqual(findGroups(parse(D)),[{family:1,cells:[10,11,12,19,27],intersections:[11]},{family:3,cells:[40,41,42],intersections:[]}])
})

test('M3-03 invalid releases return the same state and charge nothing',()=>{
  const s=state(A)
  for(const to of [28,18,29]){
    const r=release(s,29,to,noDraw)
    assert.equal(r.valid,false,'release to '+to)
    assert.equal(r.state,s)
  }
  const lost={...s,phase:'lost'}
  const rl=release(lost,29,26,noDraw)
  assert.equal(rl.valid,false)
  assert.equal(rl.state,lost)
  const done={...s,phase:'complete'}
  const rd=release(done,29,26,noDraw)
  assert.equal(rd.valid,false)
  assert.equal(rd.state,done)
})

test('M3-04 M3-05 M3-07 a valid release spends a move, pays 10 per tier 1 cell, drops and refills',()=>{
  const s=state(A)
  const before=JSON.stringify(s)
  const r=release(s,29,26,scripted([0.95,0.3,0.7]))
  assert.equal(r.valid,true)
  assert.equal(r.waves.length,1)
  assert.equal(r.secured,false)
  assert.equal(r.shuffled,false)
  assert.deepEqual(r.waves[0].groups,[{family:2,cells:[18,26,34],points:30,gold:false,created:null}])
  assert.equal(r.waves[0].points,30)
  assert.equal(r.waves[0].refunds,0)
  const w=r.waves[0].board
  assert.deepEqual(w[26],disc(2))
  assert.deepEqual(w[34],disc(0))
  assert.deepEqual(w[18],disc(4))
  assert.deepEqual(w[10],disc(1))
  assert.deepEqual(w[2],disc(3))
  assert.deepEqual(r.state.board,w)
  assert.equal(r.state.score,30)
  assert.equal(r.state.moves,19)
  assert.equal(r.state.phase,'playing')
  assert.equal(JSON.stringify(s),before)
})

test('M3-06 a group of four pays tier 2 at 20 and leaves one tier 2 disc at the drop cell',()=>{
  const r=release(state(B),29,26,scripted([0.95,0.3,0.7]))
  assert.equal(r.waves.length,1)
  assert.deepEqual(r.waves[0].groups,[{family:2,cells:[18,26,34,42],points:50,gold:false,created:26}])
  const w=r.waves[0].board
  assert.deepEqual(w[42],disc(2,2))
  assert.deepEqual(w[34],disc(0))
  assert.deepEqual(w[26],disc(2))
  assert.deepEqual(w[50],disc(1))
  assert.equal(r.state.score,50)
  assert.equal(r.state.moves,19)
})

test('M3-05 a gold-only turn pays nothing, spends a move and returns it',()=>{
  const r=release(state(C),29,26,scripted([0.3,0.7,0.0]))
  assert.equal(r.waves.length,1)
  assert.deepEqual(r.waves[0].groups,[{family:4,cells:[18,26,34],points:0,gold:true,created:null}])
  assert.equal(r.waves[0].points,0)
  assert.equal(r.waves[0].refunds,1)
  assert.equal(r.state.score,0)
  assert.equal(r.state.moves,20)
  assert.equal(r.state.phase,'playing')
})

test('M3-08 zero moves below target loses, and a refund on the last move keeps playing',()=>{
  const lost=release(state(A,{moves:1}),29,26,scripted([0.95,0.3,0.7])).state
  assert.equal(lost.moves,0)
  assert.equal(lost.score,30)
  assert.equal(lost.phase,'lost')
  const kept=release(state(C,{moves:1}),29,26,scripted([0.3,0.7,0.0])).state
  assert.equal(kept.moves,1)
  assert.equal(kept.phase,'playing')
})

test('M3-08 M3-11 reaching the target latches the win once and completes the level',()=>{
  const r=release(state(A,{score:580,moves:5}),29,26,scripted([0.95,0.3,0.7]))
  assert.equal(r.secured,true)
  assert.equal(r.state.secured,true)
  assert.equal(r.state.phase,'complete')
  assert.equal(r.state.score,610)
  assert.equal(r.state.moves,4)
  const last=release(state(A,{score:580,moves:1}),29,26,scripted([0.95,0.3,0.7])).state
  assert.equal(last.phase,'complete')
  assert.equal(last.moves,0)
  const again=release(r.state,29,26,noDraw)
  assert.equal(again.valid,false)
  assert.equal(again.state,r.state)
})

test('M3-01/04/07 8x8 bottom-row (56..63) match, shift to 63, and gravity refill',()=>{
  const F=parse(FILL)
  const s63=shift(F,56,63)
  assert.equal(s63.length,64)
  assert.deepEqual(s63[63],F[56])
  assert.deepEqual(s63[56],F[57])
  assert.deepEqual(s63.slice(0,56),F.slice(0,56))
  const rows=['fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm','fmsnfmsn','snfmsnfm','fmsnfmsn','mmsmnfsn']
  assert.deepEqual(findGroups(parse(rows)),[])
  assert.equal(hasLegalMove(parse(rows)),true)
  const r=release(state(rows),58,59,scripted([0.95,0.3,0.7]))
  assert.equal(r.valid,true)
  assert.deepEqual(r.waves[0].groups,[{family:1,cells:[56,57,58],points:30,gold:false,created:null}])
  const w=r.waves[0].board
  assert.equal(w.length,64)
  // gravity: every column 0..2 drops one row, the bottom row takes the old row 6 discs
  assert.deepEqual(w[56],disc(0))
  assert.deepEqual(w[57],disc(1))
  assert.deepEqual(w[58],disc(2))
  assert.deepEqual(w[48],parse(rows)[40])
  assert.deepEqual(w[59],disc(2))
  assert.equal(r.state.score,30)
  assert.equal(r.state.moves,19)
  assert.equal(r.state.board.length,64)
})

// Endless snapshots have no target or secured fields.
const endless=(rows,extra={})=>({version:1,mode:'endless',board:parse(rows),score:0,best:0,moves:20,phase:'playing',newRecord:false,...extra})

// A deterministic dead board: no groups and no legal move.
const DEAD=['fmsngfms','sngfmsng','gfmsngfm','msngfmsn','ngfmsngf','fmsngfms','sngfmsng','gfmsngfm']

// One deterministic board where releasing cell 8 onto 24 clears a flame triple,
// refills into a dead board, and triggers the endless shuffle.
const SHUF=['fmsngfms','nsngfmsn','fngfmsng','fgfmsngf','gfmsngfm','fmsngfms','msngfmsn','sngfmsng']
const SHUF_VALUES=[0.5,0.3,0.1]

test('freshEndless keeps the endless shape, preserves best and normalizes invalid best values',()=>{
  const s=freshEndless(lcg(7),250)
  assert.deepEqual(s,freshEndless(lcg(7),250))
  assert.deepEqual(Object.keys(s).sort(),['best','board','mode','moves','newRecord','phase','score','version'])
  assert.equal(s.version,1)
  assert.equal(s.mode,'endless')
  assert.equal(s.score,0)
  assert.equal(s.best,250)
  assert.equal(s.moves,20)
  assert.equal(s.phase,'playing')
  assert.equal(s.newRecord,false)
  assert.equal('target' in s,false)
  assert.equal('secured' in s,false)
  assert.deepEqual(s.board,fresh(lcg(7)).board)
  assert.equal(s.board.length,64)
  for(const cell of s.board){
    assert.equal(cell.tier,1)
    assert.ok(Number.isInteger(cell.family)&&cell.family>=0&&cell.family<=4)
  }
  assert.deepEqual(findGroups(s.board),[])
  assert.equal(hasLegalMove(s.board),true)
  assert.equal(freshEndless(lcg(7)).best,0)
  for(const bad of [-1,1.5,NaN,Infinity,-Infinity,'5',null,undefined,Number.MAX_SAFE_INTEGER+1]){
    assert.equal(freshEndless(lcg(7),bad).best,0,String(bad))
  }
  assert.equal(freshEndless(lcg(7),0).best,0)
  assert.equal(freshEndless(lcg(7),123456).best,123456)
  // Invalid opening draws are skipped until a match-free playable board appears.
  const skipped=freshEndless(scripted(Array(64).fill(0.01),7),5)
  assert.deepEqual(skipped.board,freshEndless(lcg(7),5).board)
})

test('endless release stays playing past 600 and only records a strictly higher best',()=>{
  const past=release(endless(A,{score:580,best:580,moves:5}),29,26,scripted([0.95,0.3,0.7]))
  assert.equal(past.valid,true)
  assert.equal(past.secured,false)
  assert.equal(past.state.mode,'endless')
  assert.equal(past.state.score,610)
  assert.equal(past.state.best,610)
  assert.equal(past.state.moves,4)
  assert.equal(past.state.phase,'playing')
  assert.equal(past.state.newRecord,true)
  assert.equal('target' in past.state,false)
  assert.equal('secured' in past.state,false)

  const first=release(endless(A),29,26,scripted([0.95,0.3,0.7])).state
  assert.equal(first.score,30)
  assert.equal(first.best,30)
  assert.equal(first.newRecord,true)

  const lower=release(endless(A,{score:50,best:100}),29,26,scripted([0.95,0.3,0.7])).state
  assert.equal(lower.score,80)
  assert.equal(lower.best,100)
  assert.equal(lower.newRecord,false)

  const tie=release(endless(A,{score:70,best:100}),29,26,scripted([0.95,0.3,0.7])).state
  assert.equal(tie.score,100)
  assert.equal(tie.best,100)
  assert.equal(tie.newRecord,false)

  const latchedGold=release(endless(C,{score:100,best:100,newRecord:true}),29,26,scripted([0.3,0.7,0.0])).state
  assert.equal(latchedGold.score,100)
  assert.equal(latchedGold.best,100)
  assert.equal(latchedGold.newRecord,true)

  const latchedUp=release(endless(A,{score:100,best:100,newRecord:true}),29,26,scripted([0.95,0.3,0.7])).state
  assert.equal(latchedUp.score,130)
  assert.equal(latchedUp.best,130)
  assert.equal(latchedUp.newRecord,true)
})

test('endless gold refunds are uncapped and a move refund on the last move survives',()=>{
  for(const moves of [24,25]){
    const r=release(endless(C,{moves}),29,26,scripted([0.3,0.7,0.0]))
    assert.equal(r.valid,true)
    assert.equal(r.state.score,0)
    assert.equal(r.state.moves,moves,String(moves))
    assert.equal(r.state.phase,'playing')
    assert.equal(r.state.newRecord,false)
  }
  const saved=release(endless(C,{moves:1}),29,26,scripted([0.3,0.7,0.0])).state
  assert.equal(saved.moves,1)
  assert.equal(saved.phase,'playing')
})

test('endless loss is only when moves reach zero, never on a target score',()=>{
  const lost=release(endless(A,{moves:1}),29,26,scripted([0.95,0.3,0.7]))
  assert.equal(lost.valid,true)
  assert.equal(lost.shuffled,false)
  assert.equal(lost.state.score,30)
  assert.equal(lost.state.best,30)
  assert.equal(lost.state.moves,0)
  assert.equal(lost.state.phase,'lost')
  const high=release(endless(A,{score:1000,best:1000,moves:1}),29,26,scripted([0.95,0.3,0.7])).state
  assert.equal(high.score,1030)
  assert.equal(high.best,1030)
  assert.equal(high.moves,0)
  assert.equal(high.phase,'lost')
  const still=release(lost.state,29,26,noDraw)
  assert.equal(still.valid,false)
  assert.equal(still.state,lost.state)
})

test('endless shuffles a dead post-cascade board while moves remain, but not when the move loses',()=>{
  assert.deepEqual(findGroups(parse(SHUF)),[])
  assert.equal(hasLegalMove(parse(SHUF)),true)
  assert.deepEqual(findGroups(parse(DEAD)),[])
  assert.equal(hasLegalMove(parse(DEAD)),false)

  const r=release(endless(SHUF),8,24,scripted(SHUF_VALUES))
  assert.equal(r.valid,true)
  assert.equal(r.shuffled,true)
  assert.equal(r.waves.length,1)
  assert.equal(r.waves[0].points,30)
  assert.deepEqual(r.waves[0].groups,[{family:0,cells:[0,8,16],points:30,gold:false,created:null}])
  assert.equal(r.state.score,30)
  assert.equal(r.state.best,30)
  assert.equal(r.state.moves,19)
  assert.equal(r.state.phase,'playing')
  assert.equal(r.state.newRecord,true)
  assert.deepEqual(findGroups(r.state.board),[])
  assert.equal(hasLegalMove(r.state.board),true)
  assert.deepEqual(validateEndlessSnapshot(r.state),r.state)

  const last=release(endless(SHUF,{moves:1}),8,24,scripted(SHUF_VALUES))
  assert.equal(last.valid,true)
  assert.equal(last.shuffled,false)
  assert.equal(last.state.moves,0)
  assert.equal(last.state.phase,'lost')
  assert.deepEqual(last.state.board,last.waves[0].board)
  assert.deepEqual(validateEndlessSnapshot(last.state),last.state)
})

test('validateEndlessSnapshot accepts valid snapshots and strips optional extras',()=>{
  const base=endless(A,{score:30,best:120,moves:12})
  assert.deepEqual(validateEndlessSnapshot(base),base)
  assert.equal('sound' in validateEndlessSnapshot(base),false)

  const withSound=validateEndlessSnapshot({...base,sound:false})
  assert.equal(withSound.sound,false)
  assert.equal(validateEndlessSnapshot({...base,sound:true}).sound,true)
  assert.equal('sound' in validateEndlessSnapshot({...base,sound:undefined}),false)

  const moreMoves=validateEndlessSnapshot({...base,moves:25})
  assert.equal(moreMoves.moves,25)
  assert.equal(validateEndlessSnapshot({...base,moves:25,phase:'playing'}).phase,'playing')

  const lost=endless(A,{score:30,best:100,moves:0,phase:'lost'})
  assert.deepEqual(validateEndlessSnapshot(lost),lost)
  const lostDead=validateEndlessSnapshot(endless(DEAD,{moves:0,phase:'lost'}))
  assert.equal(lostDead.phase,'lost')

  const record=endless(A,{score:120,best:120,moves:5,newRecord:true})
  assert.deepEqual(validateEndlessSnapshot(record),record)
  const recordLost=endless(DEAD,{score:120,best:120,moves:0,phase:'lost',newRecord:true})
  assert.deepEqual(validateEndlessSnapshot(recordLost),recordLost)

  const extra={...base,foo:'drop',target:600,secured:false,board:base.board.map((c,i)=>i===0?{...c,extra:true}:c)}
  const clean=validateEndlessSnapshot(extra)
  assert.deepEqual(Object.keys(clean).sort(),['best','board','mode','moves','newRecord','phase','score','version'])
  assert.deepEqual(clean.board[0],{family:base.board[0].family,tier:base.board[0].tier})
  assert.deepEqual(clean,base)
})

test('validateEndlessSnapshot rejects malformed, inconsistent and illegal snapshots',()=>{
  const base=endless(A,{score:30,best:120,moves:12})
  const withCell=(index,cell)=>({...base,board:base.board.map((c,i)=>i===index?cell:c)})
  const matched={...base,board:base.board.map((c,i)=>i===0||i===1||i===2?{family:0,tier:1}:c)}
  assert.ok(findGroups(matched.board).length>0)
  const sparse=base.board.slice()
  delete sparse[5]
  const cases=[
    ['null',()=>null],
    ['undefined',()=>undefined],
    ['string',()=>'x'],
    ['array',()=>[]],
    ['bad version',()=>({...base,version:2})],
    ['missing version',()=>({...base,version:undefined})],
    ['level mode',()=>({...base,mode:'level'})],
    ['missing mode',()=>({...base,mode:undefined})],
    ['board not array',()=>({...base,board:{}})],
    ['short board',()=>({...base,board:base.board.slice(0,63)})],
    ['long board',()=>({...base,board:[...base.board,{family:0,tier:1}]})],
    ['sparse board',()=>({...base,board:sparse})],
    ['null cell',()=>withCell(5,null)],
    ['string cell',()=>withCell(5,'f')],
    ['missing tier',()=>withCell(5,{family:0})],
    ['missing family',()=>withCell(5,{tier:1})],
    ['negative family',()=>withCell(5,{family:-1,tier:1})],
    ['high family',()=>withCell(5,{family:5,tier:1})],
    ['fractional family',()=>withCell(5,{family:1.5,tier:1})],
    ['zero tier',()=>withCell(5,{family:0,tier:0})],
    ['tier three',()=>withCell(5,{family:0,tier:3})],
    ['tier two hourglass',()=>withCell(5,{family:4,tier:2})],
    ['existing match',()=>matched],
    ['best below score',()=>({...base,score:50,best:40})],
    ['negative score',()=>({...base,score:-1})],
    ['fractional score',()=>({...base,score:1.5})],
    ['string score',()=>({...base,score:'30'})],
    ['unsafe score',()=>({...base,score:Number.MAX_SAFE_INTEGER+1})],
    ['negative best',()=>({...base,best:-1})],
    ['fractional best',()=>({...base,best:1.5})],
    ['string best',()=>({...base,best:'120'})],
    ['negative moves',()=>({...base,moves:-1})],
    ['fractional moves',()=>({...base,moves:1.5})],
    ['string moves',()=>({...base,moves:'12'})],
    ['unsafe moves',()=>({...base,moves:Number.MAX_SAFE_INTEGER+1})],
    ['non-boolean newRecord string',()=>({...base,newRecord:'false'})],
    ['non-boolean newRecord number',()=>({...base,newRecord:1})],
    ['missing newRecord',()=>({...base,newRecord:undefined})],
    ['newRecord below best',()=>({...base,score:30,best:120,newRecord:true})],
    ['newRecord zero score',()=>({...base,score:0,best:0,newRecord:true})],
    ['playing with zero moves',()=>({...base,moves:0,phase:'playing'})],
    ['playing with dead board',()=>({...base,board:parse(DEAD),moves:12,phase:'playing'})],
    ['lost with moves',()=>({...base,moves:1,phase:'lost'})],
    ['complete phase',()=>({...base,phase:'complete'})],
    ['unknown phase',()=>({...base,phase:'paused'})],
    ['non-boolean sound',()=>({...base,sound:'yes'})],
    ['null sound',()=>({...base,sound:null})]
  ]
  for(const [name,make] of cases){
    assert.equal(validateEndlessSnapshot(make()),null,name)
  }
  assert.equal(validateEndlessSnapshot(withCell(5,{family:4,tier:1})).board[5].tier,1)
})

test('match3 endless save is isolated under burst-match.v1 and validates snapshots',()=>{
  const storage=memory()
  const base=endless(A,{score:30,best:120,moves:12,sound:false})
  assert.equal(loadMatch3Endless(storage),null)
  assert.equal(load(storage),null)
  assert.equal(saveMatch3Endless(storage,{...base,moves:0,phase:'playing'}),false)
  assert.equal(storage.getItem('burst-match.v1'),null)
  assert.equal(saveMatch3Endless(storage,base),true)
  assert.deepEqual(JSON.parse(storage.getItem('burst-match.v1')),base)
  assert.deepEqual(loadMatch3Endless(storage),base)
  assert.equal(load(storage),null)

  const grid={version:1,board:Array.from({length:64},(_,i)=>i%7),tray:[null,{shape:'hook7',color:1},{shape:'dot',color:6}],score:93,best:154,streak:2,over:false,sound:false}
  assert.equal(save(storage,grid),true)
  assert.deepEqual(JSON.parse(storage.getItem('burst-grid.v1')),grid)
  assert.deepEqual(load(storage),grid)
  assert.deepEqual(loadMatch3Endless(storage),base)

  const extra={...base,extra:'drop',sound:undefined,board:base.board.map((c,i)=>i===0?{...c,extra:true}:c)}
  assert.equal(saveMatch3Endless(storage,extra),true)
  const stored=JSON.parse(storage.getItem('burst-match.v1'))
  assert.equal('extra' in stored,false)
  assert.equal('sound' in stored,false)
  assert.deepEqual(stored.board[0],base.board[0])

  storage.setItem('burst-match.v1','{broken')
  assert.equal(loadMatch3Endless(storage),null)
  storage.setItem('burst-match.v1',JSON.stringify({...base,moves:0,phase:'playing'}))
  assert.equal(loadMatch3Endless(storage),null)
  storage.setItem('burst-match.v1',JSON.stringify({...base,version:2}))
  assert.equal(loadMatch3Endless(storage),null)

  const denied={getItem(){throw Error('denied')},setItem(){throw Error('denied')}}
  assert.equal(loadMatch3Endless(denied),null)
  assert.equal(saveMatch3Endless(denied,base),false)
})
