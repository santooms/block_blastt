import {COLORS} from './catalog.js'
import {tuning} from './tuning.js'

const gold='#ffdb57'
const clamp=n=>Math.min(1,Math.max(0,n))
const pulse=t=>Math.sin(Math.PI*clamp(t))

export function createEffects(overlay,audio){
  const doc=overlay.ownerDocument
  const board=doc.querySelector('#board')
  const target=doc.querySelector('#score,#line-progress')
  const levels=target.id==='line-progress'
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let frame,stripCache,disposed=false
  const animations=[]
  const layer=doc.createElement('div')
  layer.className='burst-layer'
  layer.setAttribute('aria-hidden','true')
  overlay.append(layer)

  let opening=false,previewing=false
  function cancelPreview(){
    if(!previewing)return
    previewing=false
    try { audio.cancelPreview?.() } catch {}
    clear()
  }
  function cancelIntro(){
    if(!opening) return
    opening=false
    try { audio.cancelIntro?.() } catch {}
    clear()
  }

  function intro(tile){
    if(disposed) return
    cancelIntro()
    cancelPreview()
    if(reduced.matches) return
    clear()
    opening=true
    // Contiguous groups share a face. The wave reverses after a short hold.
    const pattern=['11222334','15266344','55561342','32211122',
      '33664452','13364555','11444226','51132266']
    const grid=doc.createElement('div')
    const html=[]
    for(let row=0;row<8;row++){
      for(let col=0;col<8;col++){
        const color=Number(pattern[row][col])
        if(tile) html.push('<div><span style="transform:scale(0);opacity:0">'+tile(color)+'</span></div>')
        else html.push('<div><span style="background-color:'+COLORS[color]+';transform:scale(0);opacity:0"></span></div>')
      }
    }
    grid.className=tile ? 'burst-opening atlas' : 'burst-opening'
    grid.innerHTML=html.join('')
    layer.append(grid)
    const groups=[]
    const cells=grid.children
    for(let i=0;i<cells.length;i++){
      const row=i>>3, col=i&7
      const cell=cells[i]
      const face=cell.firstElementChild
      const step=(7-row)*60+Math.floor(col/2)*15
      groups.push({cell,face,step,done:false,scale:0,opacity:0})
    }
    try { audio.intro?.() } catch {}
    const start=performance.now()
    function draw(){
      const ms=performance.now()-start
      if(ms>=1200 || reduced.matches){ cancelIntro(); return }
      for(const g of groups){
        if(g.done) continue
        const rise=clamp((ms-g.step)/105)
        const drain=clamp((ms-1110+g.step)/90)
        if(drain===1){ g.cell.style.visibility='hidden'; g.done=true; continue }
        const scale=1-(1-rise)**3+.13*pulse(rise)-drain**2
        const opacity=clamp(rise*3)*(1-drain)
        if(scale===g.scale && opacity===g.opacity) continue
        g.scale=scale
        g.opacity=opacity
        g.face.style.transform='scale('+scale+')'
        g.face.style.opacity=opacity
      }
      frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
  }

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
    cancelIntro()
    clear()
    previewing=!!event.preview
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
    const power=Math.min(6,streak)+Math.min(2,lines-1)
    // Hold only the painted burst. Input, saves and score stay live.
    const hold=lines && !calm ? Math.min(36,24+2*(power-1)) : 0

    function label(text,y,kind,x=size/2){
      const el=doc.createElement('b')
      el.className='burst-label '+kind
      el.style.left=x+'px'
      el.style.top=y+'px'
      el.textContent=text
      el.dataset.face=text
      layer.append(el)
      return el
    }
    const award=(!levels || lines) && label('+'+(levels?lines:points),unit*.82,'burst-award')
    const comboY=unit*4.5
    const tier=lines>0?(streak===1 && lines===1?'good':streak<5?'great':'amazing'):null
    const praise=tier && label(tier==='good'?'Good!':tier==='great'?'Great!':'Amazing!',unit*3,'burst-praise')
    if(tier) try { audio.praise?.(tier) } catch {}
    const combo=streak>1 && label('COMBO ×'+streak,comboY,'burst-combo')
    if(combo && combo.offsetWidth>size*.85) combo.style.fontSize=(size*.11*size*.85/combo.offsetWidth)+'px'
    if(!calm){
      if(lines){
        const kick=Math.min(unit*.14,7,(1.5+power)*tuning.shake/100)
        const frames=[[0,0],[.65,1],[-1,-.62],[.72,.32],[-.4,.16],[.17,-.21],[0,0]]
          .map(([x,y])=>({translate:`${x*kick}px ${y*kick}px`}))
        const surface=board?.closest('.well')??board
        if(surface) animations.push(surface.animate(frames,{
          id:'clear-kick',duration:96+power*15,delay:90+hold,easing:'linear'
        }))
      }
      // Animate the tile face only. Cell geometry remains the snap target.
      for(const i of cells){
        if(cleared.some(c=>c.index===i)) continue
        let tile=board?.children[i]?.firstElementChild
        if(previewing){
          // Use a temporary face even when the committed cell is empty.
          const cell=doc.createElement('div')
          Object.assign(cell.style,{position:'absolute',width:'12.5%',height:'12.5%',
            left:(i%8)*12.5+'%',top:(i>>3)*12.5+'%'})
          cell.innerHTML=event.tile(event.color)
          layer.append(cell)
          tile=cell.firstElementChild
        }
        if(tile) animations.push(tile.animate([
          {scale:'1.09 .90',easing:'cubic-bezier(.18,.8,.28,1)'},
          {scale:'.96 1.05',offset:.47,easing:'ease-out'},
          {scale:'1'}
        ],{duration:tuning.settle}))
      }
      if(award){
        animate(target,[{scale:'1'},{scale:lines?String(tuning.pop/100):'1.07'},{scale:'1'}],205,impact)
        animate(award,[{scale:'.7',opacity:0},{scale:'1.13',opacity:1,offset:.17},
          {scale:'1',opacity:1,offset:.72},{translate:'0 -10px',opacity:0}],lines?465:430,lines?300:0)
      }
      if(praise) animate(praise,[{scale:'.25',opacity:0,rotate:'-13deg'},
        {scale:'1.21',opacity:1,rotate:'4deg',offset:.19},
        {scale:'.96',offset:.33},{scale:'1',opacity:1,rotate:'0deg',offset:.74},
        {translate:'0 -12px',opacity:0}],560,90)
      if(combo) animate(combo,[{scale:'.4',opacity:0},{scale:'1.12',opacity:1,offset:.22},
        {scale:'1',opacity:1,offset:.78},{scale:'1.04',opacity:0}],535,150)
    }

    // Extend the drawing area to the metric, including side-mounted scores.
    const pad=unit*1.4
    const left=Math.min(-pad,tx-pad), top=Math.min(-pad,ty-pad)
    const width=Math.max(size+pad,tx+pad)-left, height=Math.max(size+pad,ty+pad)-top
    const canvas=doc.createElement('canvas')
    const ratio=Math.min(window.devicePixelRatio||1,1,Math.sqrt(950000/(width*height)))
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
    // Build a single reusable strip in cell coordinates for both axes.
    function goldStrip(){
      const scale=Math.ceil(unit*ratio)
      if(stripCache?.width===scale*10) return stripCache
      const strip=doc.createElement('canvas')
      stripCache=strip
      strip.width=scale*10
      strip.height=scale*4
      const g=strip.getContext('2d')
      g.scale(scale,scale)
      g.translate(1,2)
      const gradient=g.createLinearGradient(0,-.46,0,.46)
      gradient.addColorStop(0,'#fffecf')
      gradient.addColorStop(.15,'#ffed27')
      gradient.addColorStop(.58,'#ffb000')
      gradient.addColorStop(1,'#ff7700')
      const halo=g.createLinearGradient(0,-1,0,1)
      for(const [p,color] of [[0,'#ff760000'],[.5,'#ff8000'],[1,'#ff760000']]) halo.addColorStop(p,color)
      g.fillStyle=halo
      g.fillRect(0,-1,8,2)
      for(let i=0;i<8;i++){
        g.fillStyle=gradient
        g.beginPath()
        g.roundRect(i+.032,-.46,.936,.92,.11)
        g.fill()
        g.strokeStyle='#fff77d'
        g.lineWidth=.024
        g.stroke()
        g.beginPath()
        g.roundRect(i+.097,-.393,.806,.775,.07)
        g.strokeStyle='#fffda7'
        g.lineWidth=.016
        g.stroke()
        g.fillStyle='#fff'
        g.beginPath()
        g.ellipse(i+.165,-.37,.087,.034,-.45,0,Math.PI*2)
        g.fill()
      }
      g.globalCompositeOperation='lighter'
      function flare(x,r,spokes){
        const light=g.createRadialGradient(x,0,0,x,0,r)
        light.addColorStop(0,'#ffffff')
        light.addColorStop(.27,'#ffcd38ae')
        light.addColorStop(1,'#ff660000')
        g.fillStyle=light
        g.fillRect(x-r,-r,2*r,2*r)
        for(let i=0;i<spokes;i++){
          g.save()
          g.translate(x,0)
          g.rotate(i*Math.PI*2/spokes + Math.sin(i)*.14)
          g.fillStyle=i%3?'#fff6b6ce':'#ffffff'
          g.beginPath()
          g.moveTo(0,-.045)
          g.lineTo(r*(.7+.59*(i%4)/3),0)
          g.lineTo(0,.045)
          g.fill()
          g.restore()
        }
      }
      for(let i=1;i<=7;i++) flare(i,i===4?1.06:.64,i===4?18:7)
      for(const [w,color] of [[.28,'#ffb40f48'],[.134,'#ffff3890'],[.05,'#fff']]){
        g.fillStyle=color
        g.fillRect(0,-w/2,8,w)
      }
      return strip
    }
    const strip=lines && !calm && goldStrip()
    function sweep(index,vertical,t){
      if(t<0 || t>=1) return
      ctx.save()
      if(vertical) ctx.transform(0,1,1,0,0,0)
      ctx.translate(0,(index+.5)*unit)
      ctx.scale(unit,unit)
      const fade=clamp((1-t)*3)
      // Stagger the traveling cores but keep the full tile silhouettes visible on impact.
      ctx.globalAlpha=fade*(.36+.64*clamp(t*5))
      ctx.globalCompositeOperation='source-over'
      ctx.save()
      ctx.beginPath()
      ctx.rect(-1,-2,10*clamp(.08+t*3.8),4)
      ctx.clip()
      ctx.drawImage(strip,-1,-2,10,4)
      ctx.restore()
      ctx.globalCompositeOperation='lighter'
      ctx.globalAlpha=fade*pulse(t**.72)
      for(const side of [-1,1]){
        ctx.save()
        ctx.translate(4,0)
        ctx.scale(side,1)
        // Curved edge streaks and two swarms of tapered rays.
        ctx.strokeStyle='#ffdc65'
        ctx.lineWidth=.017
        ctx.beginPath()
        ctx.arc(2.25,-.35,1.05,3.45+t,5.9+t)
        ctx.stroke()
        for(let i=0;i<10;i++){
          const x=1.05+i%5*.62+t*.45
          const y=(i%2?1:-1)*(.2+(i*7%9)*.13)*(.5+t)
          ctx.fillStyle=i%3?'#ffbe32':'#fff'
          ctx.beginPath()
          ctx.moveTo(x-.65,y*.42)
          ctx.lineTo(x,y-.025)
          ctx.lineTo(x+.22,y*1.22)
          ctx.lineTo(x,y+.025)
          ctx.fill()
        }
        ctx.restore()
      }
      ctx.restore()
    }

    function crystal(x,y,r,angle){
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(angle)
      ctx.scale(r,r)
      ctx.globalCompositeOperation='source-over'
      const facets=[[1,0],[-.48,.44],[-1,-.04],[-.64,-.39]]
      const faces=['#ff9e00','#ffda0b','#fff381','#ffd400']
      for(const [i,point] of facets.entries()){
        ctx.beginPath()
        ctx.moveTo(-.36,0)
        ctx.lineTo(...point)
        ctx.lineTo(...facets[(i+1)%4])
        ctx.closePath()
        ctx.fillStyle=faces[i]
        ctx.fill()
        ctx.strokeStyle='#fffcc6'
        ctx.lineWidth=.032
        ctx.stroke()
      }
      ctx.restore()
    }
    const particleCount=Math.min(streak>=3?9:6,Math.floor(tuning.shards/Math.max(1,cleared.length)))
    const origin=cleared.reduce(([x,y],cell)=>{
      const [a,b]=center(cell.index)
      return [x+a/cleared.length,y+b/cleared.length]
    },[0,0])
    // Launch from exposed edges only, keeping the center of a large piece legible.
    const droplets=[]
    if(!calm){
      const perCell=Math.round(Math.max(5,Math.ceil(18/cells.length))*tuning.spray/100)
      for(const i of cells){
        const [x,y]=center(i)
        for(let j=0;j<perCell;j++){
          const angle=(j/perCell+i*.382)*2*Math.PI
          const dx=Math.cos(angle), dy=Math.sin(angle)
          const neighbor=Math.abs(dx)>Math.abs(dy)?Math.sign(dx):8*Math.sign(dy)
          if(cells.includes(i+neighbor) && (Math.abs(neighbor)===8 || i>>3===(i+neighbor)>>3)) continue
          const seed=i*13+j*7
          const speed=1.9+(seed%11)*.2
          droplets.push({x:x+dx*unit*.39,y:y+dy*unit*.39,
            vx:dx*speed,vy:dy*speed*.74-1.35,r:unit*(.052+.013*(seed%6))*tuning.droplets/100,
            duration:280+seed%9*20,trail:j%3===0})
        }
      }
    }
    function splash(ms){
      ctx.save()
      ctx.globalCompositeOperation='source-over'
      const tint=COLORS[event.color]??COLORS[1]
      for(const p of droplets){
        const t=ms/p.duration
        if(t>=1) continue
        const x=p.x+unit*p.vx*t
        const y=p.y+unit*t*(p.vy+3.3*t)
        const r=p.r*(1-t*t)
        ctx.globalAlpha=clamp((1-t)*2.4)
        if(p.trail){
          const tail=Math.min(t,.17*(1-t))
          ctx.beginPath()
          ctx.moveTo(x-unit*p.vx*tail,y-unit*tail*(p.vy+6.6*t))
          ctx.lineTo(x,y)
          ctx.lineWidth=r*1.4
          ctx.strokeStyle=tint
          ctx.stroke()
          ctx.lineWidth=r*.52
          ctx.strokeStyle='white'
          ctx.stroke()
        }else{
          ctx.fillStyle=tint
          ctx.beginPath()
          ctx.arc(x,y,r,0,2*Math.PI)
          ctx.fill()
          ctx.fillStyle='#ffffffdc'
          ctx.beginPath()
          ctx.arc(x-r*.27,y-r*.3,r*.36,0,2*Math.PI)
          ctx.fill()
        }
      }
      ctx.restore()
    }
    function blast(ms){
      rows.forEach((r,i)=>sweep(r,false,(ms-i*36)/406))
      cols.forEach((c,i)=>sweep(c,true,(ms-(rows.length+i)*36)/406))
      const t=clamp((ms-81)/490)
      if(t<=0 || t>=1) return
      for(const [i,{index,color}] of cleared.entries()){
        const [x,y]=center(index)
        ctx.globalAlpha=(1-t)**2*.66
        ring(x,y,(.18+t*.78)*unit,COLORS[color],unit*.07)
        const count=particleCount
        ctx.globalAlpha=pulse(t**.65)*(lines>2?.72:.92)
        for(let j=0;j<count;j++){
          const a=i*2.4+j*6.283/count
          const d=unit*(1-(1-t)**3)*(.95+(i+j*7)%11*.162)
          if(j%3!==2){
            const radius=unit*(j===0?.37:j%3?.142:.074)*(1-.58*t)
            crystal(x+Math.cos(a)*d,y+Math.sin(a)*d+t*t*unit,radius,a+.44*t)
            continue
          }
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
      const [sx,sy]=origin
      const t=(ms-185)/345
      if(t<0 || t>1.47) return
      const trails=streak>=2?2:1
      for(let trail=0;trail<trails;trail++){
        const neon=trail?'#ff60cd':'#45eaff'
        for(let i=20;i>=0;i-=2){
          const p=t-i*.022
          if(p<0 || p>1) continue
          const x=sx+(tx-sx)*p+pulse(p)*unit*(trail?-1:1)
          const y=sy+(ty-sy)*p-pulse(p)*unit*.55
          ctx.globalAlpha=(1-i/21)*Math.min(1,.54+.1*streak)
          ring(x,y,unit*.07,neon,unit*.12)
          if(i%4===0) crystal(x+unit*.23*Math.sin(i),y+unit*.14*Math.cos(i),unit*.14,p*4)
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
      for(let i=0;i<18;i++){
        const a=Math.PI*(i/17-1)
        const d=(1-(1-t)**4)*unit*(2+i%3*.72)
        const x=size/2+Math.cos(a)*d
        const y=unit*2.3+Math.sin(a)*d
        shard(x,y,unit*.24*(1-t),a+Math.PI/2,COLORS[1+i%6])
        shard(x,y+t*t*unit*(2+i%5),unit*.12,t*6+i,gold)
      }
    }
    const tintCells=calm && lines?cleared.map(c=>c.index):cells
    const start=performance.now()
    let held=false
    function draw(){
      const ms=performance.now()-start
      if(ms>=lifetime){ clear(); return }
      // Skip identical held frames, then catch up before the score comet.
      const frozen=ms>=90 && ms<90+hold
      if((frozen && held) || !canvas.parentNode){ frame=requestAnimationFrame(draw); return }
      held=frozen
      const time=ms<90?ms:frozen?90:ms-hold*clamp((406-ms)/(316-hold))
      ctx.clearRect(left,top,width,height)
      const pop=clamp(time/(calm?lifetime:184))
      if(pop<1){
        ctx.globalAlpha=(1-pop)*.75
        ctx.fillStyle='#9deeff'
        const edge=unit*(calm?.9:.83+.26*pulse(pop))
        for(const index of tintCells){
          const [x,y]=center(index)
          ctx.beginPath()
          ctx.roundRect(x-edge/2,y-edge/2,edge,edge,unit*.16)
          ctx.fill()
        }
      }
      if(lines && !calm){
        blast(time)
        comet(ms)
        if(streak>=5) crown(time)
      }
      if(!calm && time<460) splash(time)
      frame=requestAnimationFrame(draw)
    }
    draw()
  }

  return {
    play,
    intro,
    cancelIntro,
    cancelPreview,
    setSound(enabled){ try { audio.setSound(enabled) } catch {} },
    setVoice(enabled){ try { audio.setVoice?.(enabled) } catch {} },
    stopPraise(){ try { audio.stopPraise?.() } catch {} },
    dispose(){
      disposed=true
      clear()
      layer.remove()
      try { audio.dispose() } catch {}
    }
  }
}
