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
// Each chapter adds a layer of obstacles to a rotating skyline. The open
// shaft prevents full rows, and the lower three rows remain a working area.
function challenge(id){
  const index=id-16
  const chapter=Math.floor(index/7)
  const board=Array(64).fill(0)
  const shaft=(index*3+chapter)%8
  for(let dx=1;dx<8;dx++){
    const x=(shaft+dx)%8
    const height=Math.min(4,1+Math.floor((chapter+(dx*dx+id*dx)%4)/2))
    for(let y=0;y<height;y++)board[y*8+x]=1+(dx+chapter)%6
  }
  const gap=2+index%4
  const start=(id*5+chapter)%(9-gap)
  for(let x=0;x<8;x++)if(x<start||x>=start+gap)board[56+x]=1+(id+x)%6

  // Use only complete two- and three-row strips so the target can always
  // be reached before the fixed sequence loops. Mix in more hooks late.
  const strips=[patterns[0],patterns[1],patterns[2],patterns[4],patterns[5]]
  const pieces=[['pair','bar','four','five'][gap-2]]
  for(let i=0;i<Math.ceil(id/2);i++){
    const choice=(id*7+i*(id%4+1)+Math.floor(i/3))%(strips.length+chapter)
    pieces.push(...strips[choice>=strips.length ? 3+choice%2 : choice])
  }
  while(pieces.length%3)pieces.push('pair')
  const trays=[]
  for(let i=0;i<pieces.length;i+=3){
    trays.push(pieces.slice(i,i+3).map((shape,j)=>({shape,color:1+(id+i+2*j)%6})))
  }
  return {id,board,trays,target:id+1}
}

// Layout 3 is frozen so saved runs replay their original moves.
export const layoutThree=buildLevels('pair').concat(Array.from({length:35},(_,i)=>challenge(16+i)))
// Layout 4. Each board is followed by its two opening trays.
const starts=[
  [
    ['00003300','00000300','22000000','02000000','00000066','00000000','11000555','10000000'],
    [['hook1',1],['pair1',3],['corner',5]],
    [['bar',4],['tee2',6],['box',2]]
  ],
  [
    ['00500000','00500044','00500040','00000000','00000000','00200000','06200033','06600003'],
    [['zig1',2],['bar',5],['corner3',1]],
    [['hook7',6],['pair1',4],['four',3]]
  ],
  [
    ['44000000','04000022','00000002','00000000','00000660','00000600','11100555','00000000'],
    [['zig2',5],['box',2],['pair',4]],
    [['bar1',1],['hook3',3],['tee',6]]
  ],
  [
    ['00011000','00001000','60000022','66000000','00000000','00000000','00000550','44000555'],
    [['largeCorner',3],['tee1',4],['bar',2]],
    [['corner2',1],['four1',5],['pair',6]]
  ],
  [
    ['22000044','02000040','00000000','00000000','00000000','11000666','01000006','00033000'],
    [['big',6],['corner1',1],['pair1',5]],
    [['hook4',3],['tee2',2],['bar',4]]
  ],
  [
    ['00300044','00300004','03300000','00000000','11000555','00000005','00600000','00666000'],
    [['hook1',5],['bar1',1],['zig',3]],
    [['pair',2],['box',6],['corner3',4]]
  ],
  [
    ['04400000','04000111','00000100','00000000','33000066','03000060','00000200','00000222'],
    [['four',4],['tee3',3],['pair1',6]],
    [['zig2',2],['corner',5],['rect',1]]
  ],
  [
    ['00006600','11000600','01000000','00000033','00000003','22000444','00000400','00004400'],
    [['largeCorner2',6],['corner3',2],['bar1',1]],
    [['hook5',3],['pair',4],['box',5]]
  ],
  [
    ['05500022','00500020','00500000','00000000','11000044','01000004','00600000','06660033'],
    [['four',3],['zig3',6],['hook2',2]],
    [['bar1',5],['corner1',1],['tee2',4]]
  ],
  [
    ['00011000','66001000','06000022','00000002','00000000','44400555','00400005','00400055'],
    [['rect1',4],['tee',1],['corner',6]],
    [['hook6',2],['four',5],['pair1',3]]
  ],
  [
    ['22000440','02000040','00000040','00000000','11000555','01000005','00033000','66603000'],
    [['hook7',3],['box',1],['bar1',5]],
    [['zig2',2],['pair1',4],['tee3',6]]
  ],
  [
    ['00440000','00040066','11040006','01000000','00040000','33000022','03000500','00005555'],
    [['four',1],['largeCorner3',6],['pair',3]],
    [['corner2',4],['bar1',2],['zig',5]]
  ],
  [
    ['55000066','55000060','50022000','00002000','30000004','33000044','00000040','01111000'],
    [['zig1',5],['tee2',2],['four',4]],
    [['rect',6],['pair1',1],['hook3',3]]
  ],
  [
    ['00003300','11000300','01200066','00200006','04400000','00400000','00400555','22000055'],
    [['largeCorner1',2],['hook4',4],['pair',1]],
    [['bar1',6],['tee',3],['box',5]]
  ],
  [
    ['02200055','00200005','00200000','00000011','00000010','44000010','04000666','00033006'],
    [['corner3',1],['four1',5],['hook1',6]],
    [['zig3',3],['bar',2],['pair1',4]]
  ]
]

const tails=[
  [
    [['four',3],['tee3',5],['bar1',2]],
    [['pair',1],['rect1',5],['corner2',4]],
    [['bar',6],['hook4',2],['big',5]]
  ],
  [
    [['tee1',5],['box',3],['pair1',4]],
    [['five1',4],['four',1],['corner2',2]],
    [['bar',5],['pair1',4],['tee',2]]
  ],
  [
    [['largeCorner',2],['tee1',3],['bar',6]],
    [['bar',6],['corner1',1],['zig1',2]],
    [['corner',2],['big',5],['tee1',4]]
  ],
  [
    [['box',4],['hook',2],['corner',1]],
    [['big',4],['zig1',2],['bar',6]],
    [['four1',2],['zig',1],['corner2',5]]
  ],
  [
    [['tee2',5],['corner',6],['bar1',1]],
    [['five',1],['bar',6],['tee3',2]],
    [['largeCorner3',1],['box',4],['bar',3]]
  ],
  [
    [['hook5',3],['rect1',1],['pair1',6]],
    [['zig1',3],['corner2',6],['largeCorner1',4]],
    [['bar',3],['pair1',1],['corner2',5]],
    [['bar',3],['tee2',4],['five',6]],
    [['pair1',1],['rect',4],['largeCorner2',5]],
    [['zig1',2],['corner1',1],['bar',3]]
  ],
  [
    [['big',6],['largeCorner2',5],['bar',1]],
    [['largeCorner3',6],['box',3],['bar',2]],
    [['bar',1],['hook3',3],['corner3',6]],
    [['hook5',6],['five1',5],['bar',1]],
    [['four1',5],['corner1',4],['largeCorner1',1]],
    [['pair',4],['corner3',3],['zig3',6]]
  ],
  [
    [['tee2',5],['zig1',1],['bar',4]],
    [['zig2',1],['pair',6],['four',3]],
    [['corner2',6],['five',5],['hook3',4]],
    [['hook7',6],['bar',4],['pair1',1]],
    [['pair',4],['zig2',2],['five1',1]],
    [['pair',2],['zig3',4],['box',3]]
  ],
  [
    [['hook4',2],['box',4],['bar1',3]],
    [['bar1',4],['zig',1],['four1',6]],
    [['pair',5],['tee3',1],['five1',4]],
    [['four',1],['corner2',5],['box',3]],
    [['hook3',5],['five1',1],['corner',6]],
    [['pair',4],['tee2',5],['box',1]]
  ],
  [
    [['tee3',2],['pair1',5],['zig1',1]],
    [['bar',5],['tee',3],['big',4]],
    [['corner1',3],['largeCorner',2],['hook5',4]],
    [['bar',4],['box',5],['tee3',1]],
    [['four1',1],['bar',6],['corner2',4]],
    [['corner',3],['five',4],['tee2',5]]
  ],
  [
    [['rect',6],['four1',1],['corner3',2]],
    [['corner2',3],['four1',6],['largeCorner',1]],
    [['hook2',1],['rect',3],['bar',2]],
    [['corner1',6],['big',5],['four',2]],
    [['hook5',4],['tee3',1],['bar',2]],
    [['largeCorner3',5],['pair1',1],['zig2',3]],
    [['zig3',5],['bar',6],['largeCorner3',3]],
    [['five1',5],['corner3',3],['tee2',2]],
    [['corner2',5],['hook6',2],['four1',4]]
  ],
  [
    [['corner3',5],['rect',1],['hook4',3]],
    [['four',3],['corner',6],['five1',5]],
    [['zig1',2],['four1',4],['pair',6]],
    [['zig3',3],['pair1',4],['largeCorner',5]],
    [['big',3],['zig1',1],['pair',5]],
    [['rect1',2],['pair1',3],['zig2',4]],
    [['corner1',6],['box',4],['five1',5]],
    [['hook',6],['bar1',4],['zig1',3]],
    [['largeCorner2',5],['pair',6],['big',3]]
  ],
  [
    [['five1',2],['corner3',1],['zig3',6]],
    [['four',1],['largeCorner',5],['pair1',2]],
    [['rect',6],['tee1',3],['corner2',4]],
    [['pair',3],['zig2',2],['hook3',5]],
    [['corner1',5],['four',3],['rect1',2]],
    [['four1',1],['pair',3],['hook7',5]],
    [['hook6',6],['rect1',2],['corner',5]],
    [['pair',3],['bar',5],['zig2',6]],
    [['bar',6],['big',3],['hook7',1]]
  ],
  [
    [['zig2',1],['bar1',6],['corner3',5]],
    [['hook3',3],['four1',2],['bar1',4]],
    [['bar',2],['four',1],['corner',6]],
    [['box',3],['largeCorner2',1],['bar',4]],
    [['big',4],['hook1',3],['bar1',2]],
    [['tee2',1],['pair1',3],['four',5]],
    [['largeCorner2',5],['pair1',3],['big',1]],
    [['five',4],['bar1',1],['zig2',5]],
    [['pair',2],['zig',3],['tee2',6]]
  ],
  [
    [['bar1',4],['tee2',1],['five1',5]],
    [['corner3',2],['rect',4],['five1',5]],
    [['corner1',6],['tee2',5],['big',4]],
    [['zig',4],['five',5],['bar1',2]],
    [['zig',3],['four1',1],['corner',5]],
    [['box',1],['bar1',4],['tee',2]],
    [['zig2',5],['pair',3],['tee2',6]],
    [['corner2',3],['hook5',4],['bar',5]],
    [['bar1',6],['big',4],['largeCorner',2]]
  ]
]

const stagesOneToFifteen=starts.map(([rows,first,second],index)=>{
  const id=index+1
  const board=[...rows.join('')].map(Number)
  const trays=[first,second,...tails[index]].map(tray=>tray.map(([shape,color])=>({shape,color})))
  return {id,board,trays,target:id+1}
})
export const LEVELS=[...stagesOneToFifteen, ...layoutThree.slice(15)]
