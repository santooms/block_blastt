import {COLORS} from './catalog.js'

const gold='#ffdb57'
const clamp=n=>Math.min(1,Math.max(0,n))
const pulse=t=>Math.sin(Math.PI*clamp(t))

export function createEffects(overlay,audio){
  const doc=overlay.ownerDocument
  const board=doc.querySelector('#board')
  const target=doc.querySelector('#score,#line-progress')
  const levels=target.id==='line-progress'
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let frame,disposed=false
  const animations=[]
  const layer=doc.createElement('div')
  layer.className='burst-layer'
  layer.setAttribute('aria-hidden','true')
  overlay.append(layer)

  function clear(){
    cancelAnimationFrame(frame)
    for(const animation of animations) animation.cancel()
    animations.length=0
    layer.replaceChildren()
  }

  function animate(node,keys,duration,delay=0){
    if(node) animations.push(node.animate(keys,{duration,delay,easing:'ease-out',fill:node.classList.contains('burst-label')?'both':'none'}))
  }

  function play(event){
    if(disposed) return
    clear()
    try { audio.play(event) } catch {}
    const {rows,cols,streak,cells,points,cleared}=event
    const lines=rows.length+cols.length
    const rect=overlay.getBoundingClientRect()
    const metric=target.getBoundingClientRect()
    const size=rect.width, unit=size/8
    const tx=metric.left+metric.width/2-rect.left
    const ty=metric.top+metric.height/2-rect.top
    const center=i=>[(i%8+.5)*unit,(Math.floor(i/8)+.5)*unit]
    const calm=reduced.matches
    const lifetime=calm?445:lines?780:460
    const impact=lines?530:50

    function label(text,y,kind,x=size/2){
      const el=doc.createElement('b')
      el.className='burst-label '+kind
      el.style.left=x+'px'
      el.style.top=y+'px'
      el.textContent=text
      layer.append(el)
      return el
    }
    const award=(!levels || lines) && label('+'+(levels?lines:points),unit*.82,'burst-award')
    const combo=streak>1 && label('COMBO ×'+streak,size*.44,'burst-combo')
    if(!calm){
      if(lines>1) animate(board,[{translate:'0 0'},{translate:'2px 3px'},{translate:'-2px -2px'},{translate:'0 0'}],175,105)
      if(award){
        animate(target,[{scale:'1'},{scale:'1.19'},{scale:'1'}],205,impact)
        animate(award,[{scale:'.7',opacity:0},{scale:'1.13',opacity:1,offset:.17},
          {scale:'1',opacity:1,offset:.72},{translate:'0 -10px',opacity:0}],lines?500:430,lines?262:0)
      }
      if(combo) animate(combo,[{scale:'.4',opacity:0},{scale:'1.12',opacity:1,offset:.22},
        {scale:'1',opacity:1,offset:.78},{scale:'1.04',opacity:0}],590,130)
    }

    // Extend the drawing area to the metric, including side-mounted scores.
    const pad=unit*1.4
    const left=Math.min(-pad,tx-pad), top=Math.min(-pad,ty-pad)
    const width=Math.max(size+pad,tx+pad)-left, height=Math.max(size+pad,ty+pad)-top
    const canvas=doc.createElement('canvas')
    const ratio=window.devicePixelRatio||1
    canvas.width=Math.ceil(width*ratio)
    canvas.height=Math.ceil(height*ratio)
    Object.assign(canvas.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
    layer.prepend(canvas)
    const ctx=canvas.getContext('2d')
    ctx.scale(ratio,ratio)
    ctx.translate(-left,-top)
    ctx.globalCompositeOperation='lighter'
    ctx.lineCap='round'

    function ring(x,y,r,color,w){
      ctx.strokeStyle=color
      ctx.lineWidth=w
      ctx.beginPath()
      ctx.arc(x,y,r,0,Math.PI*2)
      ctx.stroke()
    }
    function shard(x,y,r,angle,color){
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(angle)
      ctx.fillStyle=color
      ctx.beginPath()
      ctx.moveTo(0,-r)
      ctx.lineTo(r*.45,0)
      ctx.lineTo(0,r)
      ctx.lineTo(-r*.45,0)
      ctx.fill()
      ctx.fillStyle='#ffffff99'
      ctx.beginPath()
      ctx.moveTo(0,-r)
      ctx.lineTo(r*.45,0)
      ctx.lineTo(0,r)
      ctx.fill()
      ctx.restore()
    }
    function sweep(index,vertical,t){
      if(t<=0 || t>=1) return
      ctx.save()
      if(vertical) ctx.transform(0,1,1,0,0,0)
      const y=(index+.5)*unit
      ctx.globalAlpha=pulse(t)
      const end=size*clamp(t*2)
      for(const [w,color] of [[.62,'#308fff66'],[.23,'#77faff'],[.072,'white']]){
        ctx.fillStyle=color
        ctx.fillRect(0,y-unit*w/2,end,unit*w)
      }
      ctx.restore()
    }
    function blast(ms){
      rows.forEach((r,i)=>sweep(r,false,(ms-i*36)/214))
      cols.forEach((c,i)=>sweep(c,true,(ms-(rows.length+i)*36)/214))
      const t=clamp((ms-90)/385)
      if(t<=0 || t>=1) return
      for(const [i,{index,color}] of cleared.entries()){
        const [x,y]=center(index)
        ctx.globalAlpha=(1-t)**2
        ring(x,y,(.18+t*.78)*unit,COLORS[color],unit*.07)
        const count=Math.min(streak>=3?7:4,Math.floor(104/cleared.length))
        ctx.globalAlpha=pulse(t**.65)
        for(let j=0;j<count;j++){
          const a=i*2.4+j*6.283/count
          const d=unit*(1-(1-t)**3)*(.65+(i+j*7)%11*.12)
          shard(x+Math.cos(a)*d,y+Math.sin(a)*d+t*t*unit,unit*(.075+j%3*.045),a+5*t,
            j===0?'white':COLORS[color])
        }
      }
      if(streak>=3){
        ctx.globalAlpha=1-t
        ring(size/2,size/2,size*.63*t**.68,gold,unit*.09*(1-t))
      }
    }
    function comet(ms){
      const [sx,sy]=cleared.reduce(([x,y],cell)=>{
        const [a,b]=center(cell.index)
        return [x+a/cleared.length,y+b/cleared.length]
      },[0,0])
      const t=(ms-185)/345
      if(t<0 || t>1.47) return
      const trails=streak>=2?2:1
      for(let trail=0;trail<trails;trail++){
        const neon=trail?'#ff60cd':'#45eaff'
        for(let i=20;i>=0;i--){
          const p=t-i*.022
          if(p<0 || p>1) continue
          const x=sx+(tx-sx)*p+pulse(p)*unit*(trail?-1:1)
          const y=sy+(ty-sy)*p-pulse(p)*unit*.55
          ctx.globalAlpha=(1-i/21)*Math.min(1,.54+.1*streak)
          ring(x,y,unit*.07,neon,unit*.12)
          shard(x+Math.sin(i*5)*i,y+Math.cos(i*3)*i,unit*.15,p*7,'white')
        }
      }
      if(t>1){
        ctx.globalAlpha=1-(t-1)*2
        ring(tx,ty,(t-1)*unit*2,gold,unit*.06)
      }
    }
    function crown(ms){
      const t=clamp((ms-128)/585)
      if(t<=0 || t>=1) return
      ctx.globalAlpha=pulse(t**.6)
      for(let i=0;i<36;i++){
        const a=Math.PI*(i/35-1)
        const d=(1-(1-t)**4)*unit*(2+i%3*.72)
        const x=size/2+Math.cos(a)*d
        const y=unit*2.3+Math.sin(a)*d
        shard(x,y,unit*.24*(1-t),a+Math.PI/2,COLORS[1+i%6])
        shard(x,y+t*t*unit*(2+i%5),unit*.12,t*6+i,gold)
      }
    }
    const start=performance.now()
    function draw(){
      const ms=performance.now()-start
      if(ms>=lifetime){ clear(); return }
      ctx.clearRect(left,top,width,height)
      const pop=clamp(ms/(calm?lifetime:184))
      ctx.globalAlpha=(1-pop)*.75
      ctx.fillStyle='#9deeff'
      const edge=unit*(calm?.9:.83+.26*pulse(pop))
      for(const index of calm && lines?cleared.map(c=>c.index):cells){
        const [x,y]=center(index)
        ctx.beginPath()
        ctx.roundRect(x-edge/2,y-edge/2,edge,edge,unit*.16)
        ctx.fill()
      }
      if(lines && !calm){
        blast(ms)
        comet(ms)
        if(streak>=5) crown(ms)
      }
      frame=requestAnimationFrame(draw)
    }
    draw()
  }

  return {
    play,
    setSound(enabled){ try { audio.setSound(enabled) } catch {} },
    dispose(){
      disposed=true
      clear()
      layer.remove()
      try { audio.dispose() } catch {}
    }
  }
}
