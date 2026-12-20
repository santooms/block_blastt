import test from 'node:test'
import assert from 'node:assert/strict'
import {SHAPES} from '../src/catalog.js'
import {fresh,place} from '../src/engine.js'

test('AC26 both diagonal slopes at each length enter at 600 and score occupied cells only',()=>{
  const keys=Object.keys(SHAPES)
  function deals(total){
    const state={...fresh(()=>0),tray:[{shape:'dot',color:1},null,null],score:total-5,best:total-5}
    state.board.fill(2,24,32)
    state.board[27]=0
    const shapes=new Set()
    let seed=42
    const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
    for(let i=0;i<256;i++){
      const tray=place(state,0,0,0,rng).state.tray
      for(const p of tray)shapes.add(p.shape)
    }
    return shapes
  }
  const early=deals(599),full=deals(600)
  for(const length of [2,3])for(const rising of [false,true]){
    const offsets=Array.from({length},(_,r)=>[r,rising?length-1-r:r])
    const shape=keys.find(key=>JSON.stringify([...SHAPES[key]].sort())===JSON.stringify(offsets))
    assert.ok(shape,JSON.stringify(offsets))
    assert.ok(!early.has(shape)&&full.has(shape))
    const state=fresh(()=>0)
    state.tray[0]={shape,color:4}
    state.board[rising?0:1]=2
    const result=place(state,0,0,0,()=>0)
    assert.equal(result?.event.points,length*5)
    assert.deepEqual(result.event.cells.slice().sort((a,b)=>a-b),offsets.map(([r,c])=>8*r+c))
    assert.equal(result.state.board[rising?0:1],2)
  }
})
