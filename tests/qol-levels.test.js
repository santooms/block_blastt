import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {SHAPES} from '../src/catalog.js'
import {fits,playLevel,startLevel} from '../src/engine.js'
import {LEVELS,layoutThree,originalLevels} from '../src/levels.js'

const family = key=>key.replace(/\d+$/,'')
const bands=[
  {minCells:14,maxCells:17,minTrays:5,minFamilies:6},
  {minCells:17,maxCells:20,minTrays:8,minFamilies:7},
  {minCells:20,maxCells:23,minTrays:11,minFamilies:8}
]
const bandFor=id=>bands[Math.floor((id-1)/5)]

function trayShapeList(tray){
  return tray.map(p=>p.shape).join(',')
}
function occupied(board){
  return board.reduce((count,cell)=>count+(cell?1:0),0)
}
function movesFrom(run){
  const out=[]
  for(let slot=0;slot<3;slot++){
    const p=run.tray[slot]
    if(!p)continue
    const cells=SHAPES[p.shape]
    const h=Math.max(...cells.map(([r])=>r))+1
    const w=Math.max(...cells.map(([,c])=>c))+1
    for(let row=0;row<=8-h;row++)for(let col=0;col<=8-w;col++){
      if(!fits(run.board,p,row,col))continue
      const next=playLevel(run,slot,row,col)
      assert.ok(next,'fits move must replay for stage '+run.id)
      out.push(next)
    }
  }
  return out
}
function findsClear(run,remaining){
  for(const next of movesFrom(run)){
    if(next.run.lines>0)return true
    if(remaining>1&&next.run.status==='playing'&&findsClear(next.run,remaining-1))return true
  }
  return false
}
function scanForEarlyWin(run,depth,history){
  for(const next of movesFrom(run)){
    const path=[...history,[next.event.cells[0],next.run.lines]]
    assert.notEqual(next.run.status,'won',
      `stage ${run.id} won within 3 moves (${JSON.stringify(path)})`)
    if(depth>1&&next.run.status==='playing')scanForEarlyWin(next.run,depth-1,path)
  }
}

test('AC36 keeps stages 16-50 frozen and earlier old layouts unchanged',()=>{
  assert.equal(LEVELS.length,50)
  for(let i=15;i<50;i++)assert.deepEqual(LEVELS[i],layoutThree[i],'stage '+(i+1))
  for(let i=5;i<15;i++)assert.deepEqual(layoutThree[i],originalLevels[i],'stage '+(i+1))
})

test('AC36 routes layout 4 runs and rejects unknown campaign layouts',()=>{
  assert.deepEqual(startLevel(1,false,3).board,layoutThree[0].board)
  assert.equal(startLevel(1,false,5),null)
  const current=startLevel(1)
  assert.ok(current)
  assert.equal(current.layout,4)
  assert.deepEqual(current.board,LEVELS[0].board)
  assert.equal(startLevel(1,true).layout,1)
})

test('AC36 stages 1-15 meet board, variety and tray rules for their bands',()=>{
  for(let id=1;id<=15;id++){
    const level=LEVELS[id-1],band=bandFor(id)
    assert.equal(level.id,id)
    assert.equal(level.target,id+1)
    assert.ok(Array.isArray(level.board)&&level.board.length===64)
    assert.ok(level.board.every(cell=>Number.isInteger(cell)&&cell>=0&&cell<=6))
    const cells=occupied(level.board)
    assert.ok(cells>=band.minCells&&cells<=band.maxCells,
      `stage ${id}: ${cells} occupied cells outside ${band.minCells}-${band.maxCells}`)
    for(let i=0;i<8;i++){
      assert.ok(![...Array(8).keys()].every(c=>level.board[i*8+c]),`stage ${id} full row ${i}`)
      assert.ok(![...Array(8).keys()].every(r=>level.board[r*8+i]),`stage ${id} full column ${i}`)
    }
    assert.notEqual(JSON.stringify([level.board,level.trays]),
      JSON.stringify([layoutThree[id-1].board,layoutThree[id-1].trays]),
      `stage ${id} still uses layout 3 data`)
    const lists=new Set(level.trays.map(trayShapeList))
    assert.ok(lists.size>=band.minTrays,
      `stage ${id}: only ${lists.size} distinct tray shape lists`)
    const prefix=[]
    for(let i=0;prefix.length<9;i++){
      const tray=level.trays[i%level.trays.length]
      assert.ok(Array.isArray(tray)&&tray.length===3)
      for(const p of tray)if(prefix.length<9)prefix.push(family(p.shape))
    }
    assert.ok(new Set(prefix).size>=band.minFamilies,
      `stage ${id}: only ${new Set(prefix).size} families in first 9 pieces`)
    for(const tray of level.trays){
      assert.ok(Array.isArray(tray)&&tray.length===3,'stage '+id+' tray size')
      assert.ok(tray.every(p=>p&&typeof p.shape==='string'&&Object.hasOwn(SHAPES,p.shape)))
      const families=tray.map(p=>family(p.shape))
      assert.equal(new Set(families).size,3,`stage ${id} tray families ${families.join(',')}`)
      const simple=families.filter(f=>f==='box'||f==='rect'||f==='big').length
      assert.ok(simple<=1,`stage ${id} has ${simple} simple families`)
      assert.ok(families.some(f=>['corner','hook','tee','zig','largeCorner'].includes(f)),
        `stage ${id} lacks irregular family`)
      assert.ok(families.every(f=>f!=='dot'&&!f.startsWith('diagonal')),
        `stage ${id} has excluded family`)
    }
    for(const p of level.trays[0]){
      let anchors=0
      for(let row=0;row<8;row++)for(let col=0;col<8;col++)
        if(fits(level.board,p,row,col))anchors++
      assert.ok(anchors>=2,`stage ${id} opening ${p.shape} has ${anchors} anchors`)
    }
  }
})

test('AC36 stages 1-5 introduce the requested opening shapes',()=>{
  const shapes=id=>LEVELS[id-1].trays[0].map(p=>p.shape)
  assert.ok(shapes(1).includes('hook1'),'stage 1 '+shapes(1).join(','))
  assert.ok(shapes(2).includes('zig1'),'stage 2 '+shapes(2).join(','))
  assert.ok(shapes(3).includes('zig2'),'stage 3 '+shapes(3).join(','))
  assert.ok(shapes(4).some(s=>s.startsWith('largeCorner')),'stage 4 '+shapes(4).join(','))
  assert.ok(shapes(5).includes('big'),'stage 5 '+shapes(5).join(','))
})

test('AC36 stages 1-15 clear within their move limit',()=>{
  for(let id=1;id<=15;id++){
    const limit=id<=5?2:3
    const run=startLevel(id)
    assert.ok(run)
    const cleared=findsClear(run,limit)
    assert.ok(cleared,`stage ${id} has no clear within ${limit} moves`)
  }
})

test('AC36 stages 1-5 cannot be won within three moves',()=>{
  for(let id=1;id<=5;id++){
    const run=startLevel(id)
    assert.ok(run)
    scanForEarlyWin(run,3,[])
  }
})

test('AC36 winning witnesses clear every stage from two different first slots',()=>{
  let witnesses
  try{
    const raw=readFileSync(new URL('../tools/level-witnesses.json',import.meta.url),'utf8')
    witnesses=JSON.parse(raw)
  }catch(error){
    assert.fail('AC36 witness file unavailable: '+error.message)
  }
  assert.ok(witnesses&&typeof witnesses==='object')
  for(let id=1;id<=15;id++){
    const lists=witnesses[id]
    assert.ok(Array.isArray(lists)&&lists.length===2,`stage ${id} needs two witness lists`)
    for(const list of lists){
      assert.ok(Array.isArray(list)&&list.length>0,`stage ${id} witness empty or invalid`)
      for(const move of list){
        assert.ok(Array.isArray(move)&&move.length===3)
        const [slot,row,col]=move
        assert.ok(Number.isInteger(slot)&&slot>=0&&slot<=2)
        assert.ok(Number.isInteger(row)&&row>=0&&row<=7)
        assert.ok(Number.isInteger(col)&&col>=0&&col<=7)
      }
      let run=startLevel(id)
      assert.ok(run)
      for(const [index,move] of list.entries()){
        const next=playLevel(run,...move)
        assert.ok(next,`stage ${id} witness move ${index} ${JSON.stringify(move)} was rejected`)
        run=next.run
        if(index<list.length-1)
          assert.notEqual(run.status,'won',`stage ${id} witness won before its last move`)
      }
      assert.equal(run.status,'won',`stage ${id} witness did not finish in a win`)
    }
    assert.notEqual(lists[0][0][0],lists[1][0][0],`stage ${id} witnesses share first slot`)
  }
})

test('AC36 runtime sources never reference the offline level generator',()=>{
  const root=fileURLToPath(new URL('../src/',import.meta.url))
  const files=[]
  function walk(dir){
    for(const entry of readdirSync(dir,{withFileTypes:true})){
      const path=join(dir,entry.name)
      if(entry.isDirectory())walk(path)
      else if(entry.isFile())files.push(path)
    }
  }
  walk(root)
  assert.ok(files.length>0)
  for(const file of files){
    const source=readFileSync(file,'utf8')
    assert.ok(!source.includes('levelgen'),'runtime source mentions levelgen: '+file)
    assert.ok(!source.includes('tools/'),'runtime source mentions tools/: '+file)
  }
})
