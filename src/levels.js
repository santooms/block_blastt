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
export const LEVELS = Array.from({length:15},(_,index)=>{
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
