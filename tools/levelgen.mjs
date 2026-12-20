import {readFileSync,writeFileSync} from 'node:fs'
import {deepStrictEqual} from 'node:assert'
import {SHAPES} from '../src/catalog.js'
import {LEVELS} from '../src/levels.js'
import {startLevel,playLevel} from '../src/engine.js'

const family=shape=>shape.replace(/\d+$/,'')
const variants={}
for(const shape of Object.keys(SHAPES)){
  if(shape==='dot'||shape.startsWith('diagonal'))continue
  const name=family(shape)
  variants[name]??=[]
  variants[name].push(shape)
}
const solid=f=>['big','box','rect'].includes(f)
const irregular=f=>['corner','tee','hook','zig','largeCorner'].includes(f)
const families=Object.keys(variants)

function generate({id,trays}){
  const band=Math.floor((id-1)/5)
  let seed=0x41b7+id
  function randomIndex(items){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return Math.floor(seed/2**32*items.length)
  }
  const pick=items=>items[randomIndex(items)]
  const loop=trays.slice(0,2)
  const names=tray=>tray.map(p=>family(p.shape))
  const signature=tray=>names(tray).sort().join(',')
  const used=new Set(loop.map(signature))
  for(let attempt=0;loop.length<5+3*band;attempt++){
    if(attempt>=1000)throw Error('Tray generation exhausted for '+id)
    const group=[pick(families),pick(families),pick(families)]
    if(new Set(group).size<3||!group.some(irregular)||group.filter(solid).length>1)continue
    if(group.some(f=>solid(f)&&(names(loop.at(-1)).includes(f)||names(loop[0]).includes(f))))continue
    if(loop.length===2&&new Set([...loop.flatMap(names),...group]).size<6+band)continue
    // Give each generated tray a flexible piece for tight spaces.
    if(!group.some(f=>['corner','pair','bar'].includes(f)))continue
    const colors=[1,2,3,4,5,6]
    const tray=group.map(f=>({shape:pick(variants[f]),color:colors.splice(randomIndex(colors),1)[0]}))
    const key=signature(tray)
    if(used.has(key))continue
    used.add(key)
    loop.push(tray)
  }
  return loop.slice(2)
}

// Prefer cleared lines and compact placements that leave room to maneuver.
function rank({board,lines}){
  let score=lines*100
  for(let i=0;i<64;i++){
    if(!board[i])continue
    if(i%8===0||board[i-1])score+=2
    if(i%8===7||board[i+1])score+=2
    if(i<8||board[i-8])score+=2
    if(i>=56||board[i+8])score+=2
  }
  return score
}

function solve(id,order,width){
  let beam=[startLevel(id)]
  const limit=2*LEVELS[id-1].trays.length*3
  for(let depth=0;depth<limit&&beam.length;depth++){
    const slot=depth<3?order[depth]:depth%3
    const candidates=[]
    const seen=new Set()
    for(const run of beam){
      for(let r=0;r<8;r++)for(let c=0;c<8;c++){
        const next=playLevel(run,slot,r,c)?.run
        if(!next||next.status==='lost')continue
        if(next.status==='won')return next.moves
        // At a fixed depth the remaining slots match and colors do not affect fits.
        const key=next.lines+'|'+next.board.map(cell=>cell?1:0).join('')
        if(seen.has(key))continue
        seen.add(key)
        candidates.push({run:next,score:rank(next)})
      }
    }
    candidates.sort((a,b)=>b.score-a.score)
    beam=candidates.slice(0,width).map(item=>item.run)
  }
}

const stages=LEVELS.slice(0,15)
const tails=stages.map(generate)
// Run with --freeze after changing seeds or hand-authored openings.
// Only the tail data is regenerated. Normal runs check it against the source.
if(process.argv.includes('--freeze')){
  const file=new URL('../src/levels.js',import.meta.url)
  const source=readFileSync(file,'utf8')
  const data=tails.map(trays=>'  [\n'+trays.map(tray=>
    '    '+JSON.stringify(tray.map(({shape,color})=>[shape,color])).replaceAll('"',"'")
  ).join(',\n')+'\n  ]').join(',\n')
  writeFileSync(file,source.replace(/const tails=\[[\s\S]*?\](?=\s+const stagesOneToFifteen)/,'const tails=[\n'+data+'\n]'))
  process.exit(0)
}
const witnesses={}
for(const [index,level] of stages.entries()){
  const {id,board,trays}=level
  deepStrictEqual(trays.slice(2),tails[index])
  const paths=[[0,1,2],[1,2,0]].map(order=>{
    const path=solve(id,order,24)??solve(id,order,128)
    if(!path)throw Error('No win found for '+id+' starting with '+order[0])
    return path
  })
  witnesses[id]=paths
  console.log(id,board.filter(Boolean).length,trays[0].map(p=>p.shape).join(','),
    trays.length,new Set(trays.slice(0,3).flat().map(p=>family(p.shape))).size,...paths.map(p=>p.length))
}
const rows=Object.entries(witnesses).map(([id,paths])=>'  "'+id+'": '+JSON.stringify(paths))
writeFileSync(new URL('./level-witnesses.json',import.meta.url),'{\n'+rows.join(',\n')+'\n}\n')
