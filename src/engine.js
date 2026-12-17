export const fresh=(rng,best=0,sound=true)=>({version:1,board:Array(64).fill(0),tray:['dot','bar','box'].map((shape,i)=>({shape,color:i+1})),score:0,best,streak:0,over:false,sound})
export const fits=()=>false,hasMove=()=>false,preview=()=>null,place=()=>null,startLevel=()=>null,playLevel=()=>null
