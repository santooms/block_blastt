import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,shift,findGroups,hasLegalMove,release} from '../src/match3/engine.js'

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
