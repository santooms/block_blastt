import test from 'node:test'
import assert from 'node:assert/strict'
import {memory} from '../fixtures.js'
import {load,save,loadLevels,saveLevels} from '../src/save.js'

const key='burst-grid.v1', campaign='burst-grid.levels.v1'
const state={
  version:1, board:Array.from({length:64},(_,i)=>i%7),
  tray:[null,{shape:'hook7',color:1},{shape:'dot',color:6}],
  score:93,best:154,streak:2,over:false,sound:false
}
const data={version:1,passed:[true,...Array(49).fill(false)],active:{id:2,moves:[[0,7,3]]}}

test('each storage key preserves its own committed state',()=>{
  const storage=memory()
  assert.equal(load(storage),null)
  assert.equal(loadLevels(storage),null)
  assert.equal(save(storage,state),true)
  saveLevels(storage,data)
  assert.deepEqual(JSON.parse(storage.getItem(key)),state)
  assert.deepEqual(JSON.parse(storage.getItem(campaign)),data)
  assert.deepEqual(load(storage),state)
  assert.deepEqual(loadLevels(storage),data)
  const over={...state,over:true,tray:[null,null,{shape:'big',color:2}]}
  assert.ok(save(storage,over))
  assert.deepEqual(load(storage),over)
  assert.deepEqual(loadLevels(storage),data)
  saveLevels(storage,{...data,active:null})
  assert.deepEqual(loadLevels(storage),{...data,active:null})
})

test('reject malformed and incompatible state then recover',()=>{
  const storage=memory()
  for(const raw of ['{','null','[]','false','{}']){
    storage.setItem(key,raw)
    assert.equal(load(storage),null)
  }
  for(const patch of [
    {version:2},{board:[]},{board:[...state.board,0]},
    ...[-1,7,null,'2',0.5].map(value=>({board:state.board.with(2,value)})),
    {tray:[]},{tray:[null,null,null]},{tray:state.tray.slice(1)},
    ...[{shape:'unknown',color:2},{shape:'constructor',color:3},{shape:'dot',color:0},
      {shape:'dot',color:7},{}].map(p=>({tray:[p,...state.tray.slice(1)]})),
    {score:-1},{best:92},{best:2**53},{streak:0.5},{sound:1},{over:'false'}
  ]){
    storage.setItem(key,JSON.stringify({...state,...patch}))
    assert.equal(load(storage),null)
  }
  storage.setItem(key,JSON.stringify(state))
  assert.deepEqual(load(storage),state)
})

test('malformed active history does not discard valid passes',()=>{
  const storage=memory()
  for(const active of [{id:51,moves:[]},{id:0,moves:[]},{id:1,moves:'x'},{id:1,moves:[[0,0]]}]){
    storage.setItem(campaign,JSON.stringify({...data,active}))
    assert.deepEqual(loadLevels(storage),{...data,active:null})
  }
})

test('storage exceptions do not break play',()=>{
  const denied=()=>{throw Error('unavailable')}
  const storage={getItem:denied,setItem:denied}
  assert.equal(load(storage),null)
  assert.equal(loadLevels(storage),null)
  assert.doesNotThrow(()=>saveLevels(storage,data))
  assert.equal(save(storage,state),false)
  Object.assign(storage,memory())
  assert.equal(save(storage,state),true)
  assert.deepEqual(load(storage),state)
})

test('legacy passes expand without dropping layouts or pending losses',()=>{
  const storage=memory()
  const passed=Array(15).fill(true)
  const expanded=[...passed,...Array(35).fill(false)]
  for(const active of [null,{id:15,moves:[]},... [1,2,3].map(layout=>({id:2,moves:[[0,6,0]],layout,pending:true}))]){
    storage.setItem(campaign,JSON.stringify({version:1,passed,active}))
    const migrated=loadLevels(storage)
    assert.deepEqual(migrated,{version:1,passed:expanded,active})
    assert.ok(saveLevels(storage,migrated))
    assert.deepEqual(JSON.parse(storage.getItem(campaign)),migrated)
  }
  storage.setItem(campaign,JSON.stringify({version:1,passed,active:{id:16,moves:[]}}))
  assert.deepEqual(loadLevels(storage),{version:1,passed:expanded,active:null})
  for(const length of [14,16,49,51]){
    storage.setItem(campaign,JSON.stringify({...data,passed:Array(length).fill(true)}))
    assert.equal(loadLevels(storage),null)
  }
  const final={version:1,passed:Array(50).fill(true),active:{id:50,moves:[]}}
  assert.ok(saveLevels(storage,final))
  assert.deepEqual(loadLevels(storage),final)
})
