export const COLORS = [null,'#19dcff','#ff852c','#a76bff','#9bea35','#ff478b','#ffd43c']
export const SHAPES = {}
const bases = {
  dot:['x'], pair:['xx'], bar:['xxx'], four:['xxxx'], five:['xxxxx'],
  box:['xx','xx'], big:['xxx','xxx','xxx'], rect:['xxx','xxx'],
  corner:['x.','xx'], hook:['x.','x.','xx'], tee:['xxx','.x.'], zig:['xx.','.xx'],
  diagonalPair:['x.','.x'], diagonalBar:['x..','.x.','..x'],
  largeCorner:['x..','x..','xxx']
}
for (const [name,rows] of Object.entries(bases)) {
  let cells = rows.flatMap((row,r)=>[...row].flatMap((c,i)=>c==='x'?[[r,i]]:[]))
  const seen = new Set()
  for(let i=0;i<8;i++){
    if(i===4) cells=cells.map(([r,c])=>[r,-c])
    const min = axis => Math.min(...cells.map(p=>p[axis]))
    const offsets = cells.map(([r,c])=>[r-min(0),c-min(1)]).sort()
    const key = JSON.stringify(offsets)
    if(!seen.has(key)){
      SHAPES[name+(seen.size||'')]=offsets
      seen.add(key)
    }
    cells=cells.map(([r,c])=>[c,-r])
  }
}
