// Each pattern tiles a two-row strip. Later stages mix more irregular silhouettes.
const patterns = [
  ['rect','rect','box'],
  ['big','big','box','pair'],
  ['four','four','box','box'],
  ['five','bar','rect','box','bar'],
  ['corner','corner2','rect','box'],
  ['hook1','hook3','box','box'],
  ['tee','tee2','pair','pair','box']
]
export const originalLevels = Array.from({length:15},(_,index)=>{
  const id=index+1
  const board=Array(64).fill(0)
  // A broken foundation with a gap matching the first piece.
  const gap=2+index%4
  const start=(index*3)%(9-gap)
  for(let x=0;x<8;x++) if(x<start||x>=start+gap) board[56+x]=1+(index+x)%6
  const pool=patterns.slice(0,Math.min(7,1+Math.floor(id/2)))
  const sequence=[['pair','bar','four','five'][gap-2]]
  for(let j=0;j<10;j++) sequence.push(...pool[(index+j*5)%pool.length])
  const trays=[]
  for(let j=0;j+2<sequence.length;j+=3){
    trays.push(sequence.slice(j,j+3).map((shape,k)=>({shape,color:1+(index+j+k*2)%6})))
  }
  return {id,board,trays,target:id+1}
})

// Each opening tray interlocks with the lower two rows. The upper
// clusters leave room for alternate placements and vertical clears.
const openings = [
  [['box','corner','bar'], '00004400','03300000','00300000','00000000','00000000','00000000','00055111','00000002'],
  [['tee','box','pair'], '22000000','02000055','00000050','00033000','00000000','00000000','00040066','10140000'],
  [['zig','corner','box'], '00033300','00003000','11000002','10000022','00000000','00000000','00405500','60000500'],
  [['hook','bar','box'], '00000044','05500004','05500100','00001100','00000000','00000000','20000300','20055500'],
  [['tee','zig','pair'], '11000300','01003300','00000055','00660050','00000000','00000000','00000422','10120000']
]
function buildLevels(filler){
  return originalLevels.map((level,index)=>{
    if(!openings[index]) return level
    const [first,...rows]=openings[index]
    const sequence=[...first,...patterns[4],...patterns[5],...patterns[0],filler]
    const trays=[]
    for(let j=0;j<sequence.length;j+=3){
      trays.push(sequence.slice(j,j+3).map((shape,k)=>({shape,color:1+(index+j+2*k)%6})))
    }
    return {...level,board:[...rows.join('')].map(Number),trays}
  })
}
export const layoutTwo=buildLevels('dot')
export const LEVELS=buildLevels('pair')
