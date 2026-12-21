import {fmt,sprites} from './markup.js'

async function asset(name){
  const image=new Image()
  image.src='./art/'+name
  await image.decode()
  return image
}
export async function downloadPoster(state,kind='burst'){
  const match3=kind==='match3'
  const [art,sheet]=match3
    ?await Promise.all([asset('poster-match3.webp'),asset('match3-discs.png')])
    :await Promise.all([asset('poster.webp'),asset('tiles.webp')])
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=1536
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(art,0,0,canvas.width,canvas.height)
  const number=fmt(state.score)

  function title(text,y,size,width,gold=false){
    ctx.save()
    ctx.textAlign='center'
    ctx.lineJoin='round'
    const font=px=>'italic 1000 '+px+'px "Arial Black",system-ui,sans-serif'
    ctx.font=font(size)
    size=Math.min(size,size*width/ctx.measureText(text).width)
    ctx.font=font(size)
    // A navy silhouette, extruded blue edge, and bright beveled face.
    const depth=size*.086
    ctx.lineWidth=size*.14
    ctx.strokeStyle='#000326'
    ctx.shadowColor='#00031c'
    ctx.shadowBlur=16
    ctx.shadowOffsetY=9
    ctx.strokeText(text,512,y+depth)
    ctx.shadowColor='transparent'
    ctx.strokeText(text,512,y)
    ctx.strokeStyle='#064dea'
    ctx.lineWidth=size*.04
    ctx.strokeText(text,512,y+depth)
    ctx.strokeStyle='#010936'
    ctx.lineWidth=size*.088
    ctx.strokeText(text,512,y)
    const face=ctx.createLinearGradient(0,y-size*.76,0,y)
    const colors=gold?['#fffed2','#ffeb29','#ffbc00','#ffea00','#fff8ac']:
      ['#fff','#fff','#bdddff','#ecfaff','#fff']
    for(const [i,stop] of [0,.41,.55,.89,1].entries()) face.addColorStop(stop,colors[i])
    ctx.fillStyle=face
    ctx.fillText(text,512,y)
    ctx.restore()
  }
  title('FINAL SCORE',361,57,650)
  const digits=Math.min(180,1050/number.length)
  title(number,462+digits*.35,digits,825,true)
  title('Think you can beat '+number+'?',606,51,888)

  function frame(inset,radius,fill){
    ctx.fillStyle=fill
    ctx.beginPath()
    ctx.roundRect(128-inset,656-inset,768+2*inset,768+2*inset,radius)
    ctx.fill()
  }
  const edge=ctx.createLinearGradient(0,630,0,1450)
  for(const [stop,color] of [[0,'#ebffff'],[.01,'#32deff'],[.06,'#0550dc'],[.6,'#042698'],[.98,'#0961ff'],[1,'#83fdff']]){
    edge.addColorStop(stop,color)
  }
  ctx.shadowColor='#00abff'
  ctx.shadowBlur=39
  frame(22,38,'#000323')
  ctx.shadowBlur=0
  frame(19,35,edge)
  frame(12,29,'#011762')
  frame(8,23,'#000424')
  if(match3){
    const discs=sheet
    const sw=discs.naturalWidth/5
    const sh=discs.naturalHeight/2
    for(let index=0;index<64;index++){
      const col=index%8,row=index>>3
      const left=128+col*96,top=656+row*96
      ctx.fillStyle=(row+col)%2===0?'#102d62':'#0b2151'
      ctx.fillRect(left,top,96,96)
      const cell=state.board[index]
      const valid=cell&&typeof cell==='object'&&Number.isInteger(cell.family)&&cell.family>=0&&cell.family<=4&&
        Number.isInteger(cell.tier)&&(cell.family===4?cell.tier===1:(cell.tier===1||cell.tier===2))
      if(valid) ctx.drawImage(discs,cell.family*sw,(cell.tier-1)*sh,sw,sh,left+6,top+6,84,84)
    }
  }else{
    const tiles=sheet
    state.board.forEach((color,index)=>{
      const [x,y,w,h]=sprites[color]
      const left=128+(index%8)*96,top=656+(index>>3)*96
      ctx.save()
      if(color===6) ctx.filter='hue-rotate(18deg) brightness(1.22)'
      ctx.drawImage(tiles,x,y,w,h,left+2,top+2,92,92)
      ctx.restore()
    })
  }
  // Avoid waiting for an idle frame to encode during the results animation.
  if(typeof OffscreenCanvas!=='undefined' && OffscreenCanvas.prototype.convertToBlob){
    try {
      const copy=new OffscreenCanvas(canvas.width,canvas.height)
      copy.getContext('2d').drawImage(canvas,0,0)
      return await copy.convertToBlob({type:'image/png'})
    } catch { /* Fall back to the original canvas if offscreen encoding fails. */ }
  }
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
}

export function showPoster(root,platform,signal,score,blob){
  const dialog=document.createElement('dialog')
  dialog.className='score-poster'
  dialog.setAttribute('aria-label','Share score image')
  dialog.innerHTML=`<img alt="Final score ${fmt(score)} and final board">
      <p>Press and hold the image for sharing options.</p>
      <div><button class="action">Save image</button><button class="action alt">Close</button></div>`
  const url=URL.createObjectURL(blob)
  dialog.querySelector('img').src=url
  dialog.querySelector('button').onclick=()=>platform.savePng(blob)
  dialog.querySelector('.alt').onclick=()=>dialog.close()
  function cleanup(){
  URL.revokeObjectURL(url)
  dialog.remove()
  signal.removeEventListener('abort',cleanup)
  }
  dialog.onclose=cleanup
  signal.addEventListener('abort',cleanup,{once:true})
  root.append(dialog)
  dialog.showModal()
}
