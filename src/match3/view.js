import {ROWS,COLS,MOVES,fresh,freshEndless,freshLevel,shift,findGroups,release} from './engine.js'
const fmt=n=>n.toLocaleString('en-US')
// Sampled face colors for the flying SVG emblems. Board art is in match3-discs.png.
const FLIGHT_COLORS=['#a52ffc','#fc8600','#8dea01','#01daf9','#ff0088']
const PATHS=[
  'M12 2c1 3.5 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.3-4 2.5-5.3.2 1.7 1 2.8 2.2 3.3C11 8.7 11.2 5 12 2z',
  'M15.5 3.2A9 9 0 1 0 20.8 15 7.2 7.2 0 0 1 15.5 3.2z',
  'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z',
  'M9 5l11-2.5v11.6a3 3 0 1 1-2-2.8V6.9L11 8.5v8.6a3 3 0 1 1-2-2.8z',
  'M5 2H19C22 2 23 5 21 7L16.5 12 21 17C23 19 22 22 19 22H5C2 22 1 19 3 17L7.5 12 3 7C1 5 2 2 5 2Z'
]
function flightGlyph(family){
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[family]}"/></svg>`
}
// Moves relay + prism bloom helpers. Pure, cheap, no libraries.
const PLUS_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 2.5h5v7h7v5h-7v7h-5v-7h-7v-5h7z"/></svg>'
const restHex=(n,safe)=>safe||n>=7?'#ffffff':n>=4?'#ffd23a':'#ff5367'
const hexRgb=hex=>[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]
function mixHex(a,b,t){
  const A=hexRgb(a),B=hexRgb(b)
  return `rgb(${Math.round(A[0]+(B[0]-A[0])*t)}, ${Math.round(A[1]+(B[1]-A[1])*t)}, ${Math.round(A[2]+(B[2]-A[2])*t)})`
}
const easeOut=t=>1-(1-t)**3
const easeIn=t=>t*t*(2-t)*t
const easeSmooth=t=>t*t*(3-2*t)
const seg=(ms,a,b)=>Math.max(0,Math.min(1,(ms-a)/(b-a)))

export function mountMatch3(container,{audio,sound=true,rng=Math.random,reducedMotion=false,still=false,shineRng=Math.random,clock=window,hint=null,state:initial,intro=false,mode='level',crownSvg='',onCommit=null,onLost=null,level=null,isFinal=false,onNext=null,onMap=null}={}){
  const isEndless=mode==='endless'||initial?.mode==='endless'
  if(still) container.classList.add('still')
  if(isEndless) container.dataset.mode='endless'
  const play=document.createElement('div')
  play.className='m3-play'
  const hudLead=isEndless
    ?`<div class="m3-endless-stats">
      <div class="m3-stat m3-stat-score"><span class="m3-stat-label">Score</span><b class="m3-score-num"></b></div>
      <div class="m3-stat m3-stat-best"><span class="m3-stat-label">${crownSvg}Best</span><b class="m3-best-num"></b></div>
    </div>`
    :`<div class="m3-track"><div class="m3-fill"></div><span class="m3-score"></span><i class="m3-check" hidden>✓</i></div>`
  play.innerHTML=`<div class="m3-hud">
    ${hudLead}
    <i class="m3-divider" aria-hidden="true"></i>
    <div class="m3-moves" data-left=""><span class="m3-moves-label">Moves</span><span class="m3-moves-val"><span class="m3-moves-plus" aria-hidden="true"></span><b></b><span class="m3-moves-glint" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 0L14.4 9.6 24 12 14.4 14.4 12 24 9.6 14.4 0 12 9.6 9.6Z"/></svg></span></span></div>
  </div>
  <div class="m3-frame well"><div class="m3-board" aria-label="Match-3 board" tabindex="0" role="application">
    <div class="m3-lane m3-row" hidden></div><div class="m3-lane m3-col" hidden></div>
  </div></div>
  <div class="m3-note" aria-live="polite"></div>`
  container.append(play)

  const board=play.querySelector('.m3-board')
  const hudEl=play.querySelector('.m3-hud')
  const scoreText=play.querySelector('.m3-score')
  const fill=play.querySelector('.m3-fill')
  const track=play.querySelector('.m3-track')
  const check=play.querySelector('.m3-check')
  const scoreStatEl=play.querySelector('.m3-stat-score')
  const bestStatEl=play.querySelector('.m3-stat-best')
  const scoreNumEl=play.querySelector('.m3-score-num')
  const bestNumEl=play.querySelector('.m3-best-num')
  const movesBox=play.querySelector('.m3-moves')
  const movesText=movesBox.querySelector('b')
  const movesVal=movesBox.querySelector('.m3-moves-val')
  const movesPlus=movesBox.querySelector('.m3-moves-plus')
  const movesGlint=movesBox.querySelector('.m3-moves-glint')
  const divider=play.querySelector('.m3-divider')
  const rowLane=play.querySelector('.m3-row')
  const colLane=play.querySelector('.m3-col')
  const note=play.querySelector('.m3-note')
  // Burst Grid praise labels (effects.css) float over the board.
  const praiseLayer=document.createElement('div')
  praiseLayer.className='burst-layer'
  board.parentElement.append(praiseLayer)

  let state=initial??(isEndless?freshEndless(rng,0):level?freshLevel(level,rng):fresh(rng))
  const startMoves=level?.moves??MOVES
  let elements=[]
  let shownScore=state.score
  let shownMoves=state.moves
  let movesFx=null
  let movesFxCommit=null
  let movesFxId=0
  let movesGen=0
  let locked=false
  let soundOn=sound
  let hidden=false
  let hold=null
  let hoverCell=null
  let focusCell=0
  let panel=null,notice=null
  let shineTimer=null
  let hintTimer=null,hintHideTimer=null,hintEl=null
  let wonCue=Boolean(state.secured)
  let bestBase=isEndless?(state.best??0):0
  let crossedBest=isEndless?Boolean(state.newRecord):false
  let ended=isEndless&&state.phase==='lost'
  let lastScoreLen=0,lastBestLen=0
  const cue=(name,...args)=>{if(soundOn && !hidden) audio?.[name]?.(...args)}
  const lifetime=new AbortController()

  const now=()=>performance.now()
  let queue=[],frame=0,pausedAt=0
  function after(ms,fn){queue.push({at:now()+ms,fn});wake()}
  const motions=new Set()
  function motion(duration,draw){
    const item={start:now(),duration,draw}
    motions.add(item)
    draw(0)
    wake()
    return item
  }
  function wake(){
    if(!frame && !hidden && (queue.length||motions.size)) frame=requestAnimationFrame(run)
  }
  function run(){
    frame=0
    const t=now()
    queue.sort((a,b)=>a.at-b.at)
    while(queue.length && queue[0].at<=t) queue.shift().fn()
    for(const item of motions){
      const ms=Math.max(0,t-item.start)
      item.draw(Math.min(ms,item.duration))
      if(ms>=item.duration) motions.delete(item)
    }
    wake()
  }

  function pause(){
    if(hidden)return
    hidden=true
    clearShine()
    clearHint()
    cancelDrag()
    cancelAnimationFrame(frame)
    frame=0
    pausedAt=now()
  }
  function resume(){
    if(!hidden)return
    const gap=now()-pausedAt
    queue.forEach(item=>{item.at+=gap})
    motions.forEach(item=>{item.start+=gap})
    hidden=false
    wake()
    scheduleShine()
  }

  function clearShine(){
    if(shineTimer!==null){
      clock.clearTimeout(shineTimer)
      shineTimer=null
    }
    for(const el of elements){
      if(!el) continue
      el.classList.remove('shine')
      el.style.removeProperty('--shine-lag')
    }
  }
  function canShine(){
    return !hidden && !still && !reducedMotion && !hold && !locked && !panel && !notice && !opening && !document.querySelector('.shade') && !container.inert
  }
  function scheduleShine(){
    if(hidden || still || reducedMotion || lifetime.signal.aborted) return
    if(shineTimer!==null) return
    const wait=5000+Math.floor(shineRng()*3000)
    shineTimer=clock.setTimeout(runShine,wait)
  }
  function runShine(){
    shineTimer=null
    if(hidden || still || reducedMotion || lifetime.signal.aborted) return
    if(canShine()){
      const candidates=elements.filter(el=>el && el.dataset.family!=='4' && !el.classList.contains('held') && !el.classList.contains('pop') && !el.classList.contains('lit') && !el.classList.contains('shine'))
      const count=Math.min(3,candidates.length)
      for(let k=0;k<count;k++){
        const j=k+Math.floor(shineRng()*(candidates.length-k))
        ;[candidates[k],candidates[j]]=[candidates[j],candidates[k]]
        const el=candidates[k]
        el.style.setProperty('--shine-lag',(k*100)+'ms')
        el.classList.add('shine')
      }
    }
    scheduleShine()
  }

  function clearHint(){
    if(hintTimer!==null){ clock.clearTimeout(hintTimer); hintTimer=null }
    if(hintHideTimer!==null){ clock.clearTimeout(hintHideTimer); hintHideTimer=null }
    hintEl?.remove()
    hintEl=null
  }
  function showHint(){
    hintTimer=null
    if(!hint || !hint.shouldShow() || lifetime.signal.aborted) return
    if(hidden || hold || locked || panel || notice || opening || document.querySelector('.shade') || container.inert) return
    if(state.phase!=='playing' || state.moves!==startMoves || state.score!==0) return
    const origin=27, dest=28
    const disc=state.board[origin]
    if(!disc) return
    const staticMode=reducedMotion || still
    const el=document.createElement('div')
    el.className='m3-hint'+(staticMode?' static':'')
    el.setAttribute('aria-hidden','true')
    el.dataset.from=String(origin)
    el.dataset.to=String(dest)
    const startBox='<div class="m3-hint-start"></div>'
    const targetBox='<div class="m3-hint-target"></div>'
    if(staticMode){
      el.innerHTML=startBox+targetBox
    }else{
      const bgPos=`${disc.family*25}% ${disc.tier===2?100:0}%`
      el.innerHTML=`${startBox}${targetBox}<div class="m3-hint-mover"><div class="m3-hint-disc" data-family="${disc.family}" style="background-position:${bgPos}"></div><div class="m3-hint-finger"></div></div>`
    }
    board.append(el)
    hintEl=el
    hint.markShown()
    if(!staticMode){
      hintHideTimer=clock.setTimeout(()=>{
        hintHideTimer=null
        hintEl?.remove()
        hintEl=null
      },1750)
    }
  }
  function scheduleHint(){
    clearHint()
    if(!hint || !hint.shouldShow() || hidden || lifetime.signal.aborted) return
    if(opening || hold || locked || panel || notice || document.querySelector('.shade') || container.inert) return
    if(state.phase!=='playing' || state.moves!==startMoves || state.score!==0) return
    hintTimer=clock.setTimeout(showHint,4000)
  }

  function place(el,cell){
    el.dataset.cell=cell
    el.style.left=((cell%8)+.5)*12.5+'%'
    el.style.top=(Math.floor(cell/8)+.5)*100/ROWS+'%'
  }
  function paint(el,disc){
    el.dataset.family=disc.family
    el.dataset.tier=disc.tier
    el.style.backgroundPosition=`${disc.family*25}% ${disc.tier===2?100:0}%`
  }
  function token(disc,cell){
    const el=document.createElement('div')
    el.className='m3-token'
    el.innerHTML='<span class="m3-gloss" aria-hidden="true"></span>'
    paint(el,disc)
    place(el,cell)
    board.append(el)
    return el
  }
  let opening=null
  function reveal(interrupted=false){
    if(!opening)return
    motions.delete(opening)
    opening=null
    for(const el of elements){
      el.style.removeProperty('transform')
      el.style.removeProperty('opacity')
    }
    scheduleShine()
    if(!interrupted) scheduleHint()
  }
  // Player input during the deal skips it and silences the shared intro.
  function interrupt(){
    clearHint()
    if(opening) cue('cancelIntro')
    reveal(true)
  }
  function deal(){
    render()
    if(reducedMotion || still){scheduleShine();scheduleHint();return}
    cue('intro')
    // The live deal rises, holds, then settles from the top down.
    const lastT=new Array(elements.length),lastO=new Array(elements.length)
    opening=motion(1100,ms=>{
      if(ms===1100)return reveal()
      elements.forEach((el,i)=>{
        const delay=(ROWS-1-Math.floor(i/8))*60+Math.floor(i%8/2)*15
        const rise=Math.min(1,Math.max(0,(ms-delay)/150))
        const settle=Math.min(1,Math.max(0,(ms-920+delay*.65)/180))
        const bounce=Math.sin(Math.PI*settle)
        const scale=1-(1-rise)**3+.13*Math.sin(Math.PI*rise)-.06*bounce
        const t=`translateY(${18*(1-rise)+5*bounce}%) scale(${scale})`
        const o=String(Math.min(1,rise*3))
        if(t!==lastT[i]){
          el.style.transform=t
          lastT[i]=t
        }
        if(o!==lastO[i]){
          el.style.opacity=o
          lastO[i]=o
        }
      })
    })
  }

  function render(){
    board.querySelectorAll('.m3-token').forEach(el=>el.remove())
    elements=state.board.map((disc,cell)=>token(disc,cell))
    hud()
  }

  function fillRatio(){
    return Math.min(Math.round(shownScore)/state.target,1)
  }
  function fitEndlessStats(){
    if(!isEndless)return
    for(const [statEl,numEl] of [[scoreStatEl,scoreNumEl],[bestStatEl,bestNumEl]]){
      numEl.style.removeProperty('font-size')
      const avail=statEl.clientWidth-6
      if(!(avail>0))continue
      const needed=numEl.scrollWidth
      if(needed>avail){
        const base=parseFloat(getComputedStyle(numEl).fontSize)||16
        numEl.style.fontSize=Math.max(10,Math.floor(base*avail/needed*10)/10)+'px'
      }
    }
  }
  function hud(){
    if(isEndless){
      const displayScore=Math.round(shownScore)
      const displayBest=Math.max(bestBase,displayScore)
      const sTxt=fmt(displayScore)
      const bTxt=fmt(displayBest)
      scoreNumEl.textContent=sTxt
      bestNumEl.textContent=bTxt
      if(sTxt.length!==lastScoreLen||bTxt.length!==lastBestLen){
        lastScoreLen=sTxt.length
        lastBestLen=bTxt.length
        fitEndlessStats()
      }
    }else{
      scoreText.textContent=fmt(Math.round(shownScore))+' / '+fmt(state.target)
      fill.style.setProperty('--gap',(100-fillRatio()*100)+'%')
      check.hidden=!wonCue
    }
    movesBox.dataset.left=String(shownMoves)
    movesText.textContent=fmt(shownMoves)
    movesBox.classList.toggle('safe',!isEndless&&wonCue)
  }

  function lanes(cell){
    if(cell===null){
      rowLane.hidden=colLane.hidden=true
      return
    }
    rowLane.hidden=colLane.hidden=false
    rowLane.style.top=Math.floor(cell/8)*100/ROWS+'%'
    colLane.style.left=(cell%8)*12.5+'%'
  }
  function lit(cell){
    elements.forEach(el=>el.classList.remove('lit'))
    if(cell!==null) elements[cell].classList.add('lit')
  }
  function mark(cells){
    elements.forEach(el=>el.classList.remove('valid'))
    const order=hold?hold.order:elements
    for(const cell of cells) order[cell]?.classList.add('valid')
  }

  function cellAt(x,y){
    const r=board.getBoundingClientRect()
    if(x<r.left||x>r.right||y<r.top||y>r.bottom)return null
    const col=Math.min(7,Math.floor((x-r.left)/r.width*8))
    const row=Math.min(ROWS-1,Math.floor((y-r.top)/r.height*ROWS))
    return row*8+col
  }
  function clearAssistTimer(){
    if(hold?.assistTimer!==null && hold?.assistTimer!==undefined){
      clock.clearTimeout(hold.assistTimer)
      hold.assistTimer=null
    }
  }
  function isValidDest(dest){
    return dest!==null && findGroups(shift(state.board,hold.origin,dest)).length>0
  }
  function resolvePointer(x,y,isUp){
    const c=cellAt(x,y)
    if(c===null){
      if(!isUp){
        hold.leftOrigin=true
        hold.offLane=true
        hold.keep=null
      }
      return {dest:null,outside:true,assisted:false}
    }
    const r=board.getBoundingClientRect()
    const cw=r.width/8
    const ch=r.height/ROWS
    const orow=Math.floor(hold.origin/8)
    const ocol=hold.origin%8
    const ox=r.left+(ocol+.5)*cw
    const oy=r.top+(orow+.5)*ch
    const gdx=x-ox, gdy=y-oy
    const tdx=x-hold.startX, tdy=y-hold.startY
    const travel=Math.hypot(tdx,tdy)
    const elapsed=now()-hold.t0
    const inRow=Math.floor(c/8)===orow
    const inCol=c%8===ocol
    const inLane=inRow||inCol
    const geom=inLane && c!==hold.origin ? c : null
    const ray=geom===null ? null : (inRow ? Math.sign(geom-hold.origin) : 8*Math.sign(geom-hold.origin))
    if(!isUp){
      if(c===hold.origin){
        hold.keep=null
        if(hold.leftOrigin) hold.returned=true
      }else if(!inLane){
        hold.leftOrigin=true
        hold.offLane=true
        hold.keep=null
      }else{
        hold.leftOrigin=true
        if(hold.ray!==null && hold.ray!==ray){
          hold.switched=true
          hold.keep=null
        }
        hold.ray=ray
      }
    }
    if(geom!==null && isValidDest(geom)){
      if(!isUp) hold.keep={dest:geom,x,y}
      return {dest:geom,outside:false,assisted:false}
    }
    if(!isUp) hold.keep=null
    if(c===hold.origin){
      if(!hold.returned && !hold.offLane && !hold.switched && elapsed<=230 && travel>=18){
        let adj=null
        if(Math.abs(tdx)>=2*Math.abs(tdy)){
          const cand=hold.origin+Math.sign(tdx)
          if(Math.floor(cand/8)===orow) adj=cand
        }else if(Math.abs(tdy)>=2*Math.abs(tdx)){
          const cand=hold.origin+8*Math.sign(tdy)
          if(cand>=0 && cand<ROWS*COLS) adj=cand
        }
        if(adj!==null) return {dest:adj,outside:false,assisted:true}
      }
      return {dest:null,outside:false,assisted:false}
    }
    if(geom!==null){
      const sameRay=!hold.returned && !hold.offLane && !hold.switched && (hold.ray===null || hold.ray===ray)
      const along=inRow ? Math.abs(gdx)/cw : Math.abs(gdy)/ch
      if(sameRay && elapsed<=230 && travel>=18 && along>=1.5 && along<=2.5){
        const adj=hold.origin+ray
        if(isValidDest(adj)) return {dest:adj,outside:false,assisted:true}
      }
    }
    if(isUp && hold.keep!==null && Math.hypot((x-hold.keep.x)/cw,(y-hold.keep.y)/ch)<=0.3){
      return {dest:hold.keep.dest,outside:false,assisted:false}
    }
    return {dest:geom,outside:false,assisted:false}
  }
  function applyPointerPreview(x,y){
    if(!hold) return
    clearAssistTimer()
    const {dest,assisted}=resolvePointer(x,y,false)
    if(dest!==hold.dest) preview(dest)
    if(assisted){
      const wait=Math.max(1,Math.ceil(231-(now()-hold.t0)))
      hold.assistTimer=clock.setTimeout(()=>{
        if(!hold) return
        hold.assistTimer=null
        applyPointerPreview(hold.lastX,hold.lastY)
      },wait)
    }
  }
  function preview(dest){
    hold.dest=dest
    hold.order=dest===null?elements.slice():shift(elements,hold.origin,dest)
    for(let i=0;i<hold.order.length;i++){
      const el=hold.order[i]
      if(el!==hold.el) place(el,i)
    }
    if(dest===null) mark([])
    else mark(findGroups(shift(state.board,hold.origin,dest)).flatMap(g=>g.cells))
  }

  function cancelDrag(){
    if(!hold)return onPointerLeave()
    clearAssistTimer()
    elements.forEach(place)
    elements.forEach(el=>el.classList.remove('held','valid'))
    hold=null
    onPointerLeave()
    if(!opening && !locked && !panel && !hidden) scheduleShine()
  }

  function finish(dest,outside){
    if(!hold)return
    if(dest===null||outside){
      cancelDrag()
      return
    }
    const result=release(state,hold.origin,dest,rng)
    if(!result.valid){
      cue('returnPiece')
      board.classList.add('returning')
      cancelDrag()
      after(140,()=>board.classList.remove('returning'))
      return
    }
    clearAssistTimer()
    elements=dest===hold.dest?hold.order:shift(elements,hold.origin,dest)
    elements.forEach(place)
    elements.forEach(el=>el.classList.remove('held','valid'))
    hold=null
    onPointerLeave()
    commit(result)
  }

  function onPointerDown(e){
    if(e.button!==0)return
    clearHint()
    if(locked||panel||hold)return
    interrupt()
    const c=cellAt(e.clientX,e.clientY)
    if(c===null)return
    clearShine()
    board.setPointerCapture(e.pointerId)
    hold={
      origin:c,el:elements[c],dest:null,order:elements.slice(),
      pointer:e.pointerId,moved:false,t0:now(),
      startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,
      keep:null,leftOrigin:false,ray:null,returned:false,offLane:false,switched:false,
      assistTimer:null
    }
    hold.el.classList.add('held','lit')
    lanes(c)
    cue('m3Pickup')
  }
  function onPointerMove(e){
    if(hold && e.pointerId===hold.pointer){
      hold.moved=true
      hold.lastX=e.clientX
      hold.lastY=e.clientY
      const r=board.getBoundingClientRect()
      hold.el.style.left=(e.clientX-r.left)/r.width*100+'%'
      hold.el.style.top=(e.clientY-r.top)/r.height*100+'%'
      applyPointerPreview(e.clientX,e.clientY)
      return
    }
    if(locked||panel)return
    const c=cellAt(e.clientX,e.clientY)
    if(c!==hoverCell){
      hoverCell=c
      lanes(c)
      lit(c)
      if(c!==null) cue('m3Hover')
    }
  }
  function onPointerLeave(){
    if(hold)return
    hoverCell=null
    lanes(null)
    lit(null)
  }
  function releaseAt(x,y){
    clearAssistTimer()
    const {dest,outside}=resolvePointer(x,y,true)
    finish(dest,outside)
  }
  function onPointerUp(e){
    if(hold && e.pointerId===hold.pointer) releaseAt(e.clientX,e.clientY)
  }
  function onPointerCancel(){
    if(hold) cancelDrag()
  }
  function onKeyDown(e){
    clearHint()
    interrupt()
    if(locked||panel)return
    if(!hold){
      let moved=false
      if(e.key==='ArrowLeft'){if(focusCell%8>0) focusCell-=1;moved=true}
      else if(e.key==='ArrowRight'){if(focusCell%8<7) focusCell+=1;moved=true}
      else if(e.key==='ArrowUp'){if(focusCell>=8) focusCell-=8;moved=true}
      else if(e.key==='ArrowDown'){if(focusCell<(ROWS-1)*COLS) focusCell+=8;moved=true}
      if(moved){
        elements.forEach(el=>el.classList.remove('focus'))
        elements[focusCell].classList.add('focus')
        lanes(focusCell)
        e.preventDefault()
        return
      }
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault()
        const c=focusCell
        hold={origin:c,el:elements[c],dest:null,order:elements.slice(),pointer:null,moved:false,kdest:c}
        hold.el.classList.add('held','lit')
        lanes(c)
        cue('m3Pickup')
      }
      return
    }
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='ArrowUp'||e.key==='ArrowDown'){
      let next=hold.kdest
      if(e.key==='ArrowLeft'&&next%8>0) next-=1
      else if(e.key==='ArrowRight'&&next%8<7) next+=1
      else if(e.key==='ArrowUp'&&next>=8) next-=8
      else if(e.key==='ArrowDown'&&next<(ROWS-1)*COLS) next+=8
      if(next!==hold.kdest){
        const origin=hold.origin
        if(Math.floor(next/8)===Math.floor(origin/8)||next%8===origin%8){
          hold.kdest=next
          place(hold.el,next)
          preview(next===origin?null:next)
        }
      }
      e.preventDefault()
      return
    }
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault()
      const dest=hold.kdest===hold.origin?null:hold.kdest
      finish(dest,false)
      return
    }
    if(e.key==='Escape'){
      e.preventDefault()
      cancelDrag()
    }
  }

  function clearedCounts(wave){
    const counts=Array(8).fill(0)
    for(const group of wave.groups){
      for(const cell of group.cells){
        if(cell!==group.created) counts[cell%8]++
      }
    }
    return counts
  }
  function maxDrop(wave){
    return Math.max(0,...clearedCounts(wave))
  }
  function fallTime(wave){
    return 100+30*maxDrop(wave)
  }
  function waveLength(wave){
    return reducedMotion?120:180+fallTime(wave)+40
  }

  function pulse(el){
    el.classList.remove('pulse')
    void el.offsetWidth
    el.classList.add('pulse')
  }

  function scoreFlight(f,x,y,delay){
    f.classList.add('m3-score-flight')
    motion(delay+950,ms=>{
      const elapsed=ms-delay
      if(elapsed<0)return
      const origin=play.getBoundingClientRect()
      let dx,dy,arc
      if(isEndless){
        const box=scoreNumEl.getBoundingClientRect()
        dx=box.left+box.width/2-origin.left-x
        dy=box.top+box.height/2-origin.top-y
        arc=Math.min(hudEl.getBoundingClientRect().width*.12,Math.abs(dy)*.25)
      }else{
        const box=track.getBoundingClientRect()
        dx=box.left+box.width*fillRatio()-origin.left-x
        dy=box.top+box.height/2-origin.top-y
        arc=Math.min(box.width*.16,Math.abs(dy)*.25)
      }
      const t=Math.min(1,elapsed/850)
      const lift=Math.min(1,elapsed/150)
      const u=Math.min(1,Math.max(0,(elapsed-150)/700))
      const wave=Math.sin(3*Math.PI*u)*Math.sin(Math.PI*u)
      const tx=dx*u+arc*.55*wave
      const ty=dy*u-arc*(1-(1-lift)**2)*(1-u)-arc*.6*Math.sin(Math.PI*u)
      const scale=1-.24*Math.max(0,(t-700/850)*850/150)
      f.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`
      f.style.opacity=String(Math.min(1,elapsed/60,(950-elapsed)/100))
    })
  }

  function award(cell,group,k){
    const er=elements[cell].getBoundingClientRect()
    const pr=play.getBoundingClientRect()
    const x=er.left+er.width/2-pr.left
    const y=er.top+er.height/2-pr.top
    let a=null
    if(group.gold){
      if(k===0){
        a=document.createElement('div')
        a.className='m3-award'
        a.textContent='+'+Math.max(1,group.cells.length-2)
      }
    }else{
      a=document.createElement('div')
      a.className='m3-award'
      a.textContent='+'+(elements[cell].dataset.tier==='2'?20:10)
    }
    if(a){
      a.style.left=x+'px'
      a.style.top=y+'px'
      play.append(a)
      a.animate([
        {opacity:0,translate:'-50% -30%'},
        {opacity:1,translate:'-50% -80%',offset:.3},
        {opacity:0,translate:'-50% -140%'}
      ],{duration:600,delay:90+k*25,fill:'both'})
    }
    const f=document.createElement('div')
    f.className='m3-fly'
    f.innerHTML=flightGlyph(group.family)
    f.style.color=FLIGHT_COLORS[group.family]
    f.style.left=x+'px'
    f.style.top=y+'px'
    play.append(f)
    let spark=null
    if(group.gold){
      // Aim at the left prefix slot just left of the digits, never across the gold divider.
      const vr=movesVal.getBoundingClientRect()
      const hudUnit=Math.max(1,hudEl.getBoundingClientRect().width/100)
      let tx=vr.left-pr.left-2.4*hudUnit
      const ty=vr.top+vr.height/2-pr.top
      const minTx=divider.getBoundingClientRect().right-pr.left+1.4*hudUnit
      if(tx<minTx) tx=minTx
      const dx=tx-x
      const dy=ty-y
      const duration=k===0?470:Math.max(260,470-k*25)
      const delay=150+k*25
      const frames=k===0?[
        {transform:'translate(0,0) scale(1)',opacity:1},
        {transform:'translate(0,-12px) scale(1)',offset:.18},
        {transform:`translate(${dx*.6}px,${dy*.7-30}px) scale(.86)`,offset:.82},
        {transform:`translate(${dx}px,${dy}px) scale(.5)`,offset:.915,opacity:1},
        {transform:`translate(${dx}px,${dy}px) scale(.16,.46)`,opacity:0}
      ]:[
        {transform:'translate(0,0) scale(1)',opacity:1},
        {transform:'translate(0,-12px) scale(1)',offset:.18},
        {transform:`translate(${dx*.6}px,${dy*.7-30}px) scale(.86)`,offset:.82},
        {transform:`translate(${dx}px,${dy}px) scale(.5)`,opacity:0}
      ]
      f.animate(frames,{duration,delay,easing:'ease-in-out',fill:'both'})
      if(k===0){
        // Crisp white plus spark blooms where the hourglass pinches out.
        spark=document.createElement('div')
        spark.className='m3-fly-plus'
        spark.innerHTML=PLUS_SVG
        spark.style.left=tx+'px'
        spark.style.top=ty+'px'
        play.append(spark)
        spark.animate([
          {transform:'scale(.35)',opacity:0},
          {transform:'scale(1.15)',opacity:1,offset:.55},
          {transform:'scale(.85)',opacity:0}
        ],{duration:75,delay:580,fill:'both'})
        after(670,()=>{spark?.remove();spark=null})
      }
    }else scoreFlight(f,x,y,150+k*25)
    after(1100+k*25,()=>{a?.remove();f.remove();spark?.remove()})
    if(k===0&&!group.gold) after(150,()=>cue('m3Sweep'))
  }

  function drop(wave){
    play.querySelectorAll('.m3-token.pop').forEach(el=>el.remove())
    for(const group of wave.groups){
      if(group.created!==null) paint(elements[group.created],{family:group.family,tier:2})
    }
    const cleared=new Set()
    for(const group of wave.groups){
      for(const cell of group.cells){
        if(cell!==group.created) cleared.add(cell)
      }
    }
    const nextElements=new Array(ROWS*COLS)
    const moves=[]
    for(let col=0;col<8;col++){
      const kept=[]
      for(let r=0;r<ROWS;r++){
        const cell=r*8+col
        if(!cleared.has(cell)) kept.push({el:elements[cell],oldRow:r})
      }
      const empty=ROWS-kept.length
      kept.forEach((item,k)=>{
        const newRow=empty+k
        const cell=newRow*8+col
        nextElements[cell]=item.el
        moves.push({el:item.el,cell,distance:newRow-item.oldRow})
      })
      for(let row=empty-1;row>=0;row--){
        const cell=row*8+col
        const el=token(wave.board[cell],cell)
        el.style.top=(row-empty+.5)*100/ROWS+'%'
        el.offsetTop
        nextElements[cell]=el
        moves.push({el,cell,distance:empty})
      }
    }
    for(const item of moves){
      item.el.style.transitionDuration=(reducedMotion?0:100+30*item.distance)+'ms'
      place(item.el,item.cell)
    }
    elements=nextElements
    after(reducedMotion?0:fallTime(wave),()=>elements.forEach((el,i)=>{
      el.style.transitionDuration=''
      paint(el,wave.board[i])
    }))
  }

  function arrive(points){
    cue('m3Arrive')
    pulse(isEndless?scoreStatEl:track)
    const crossed=()=>{
      if(isEndless&&!crossedBest&&Math.round(shownScore)>bestBase){
        crossedBest=true
        if(!reducedMotion){
          bestStatEl.classList.remove('m3-crown-glow')
          void bestStatEl.offsetWidth
          bestStatEl.classList.add('m3-crown-glow')
        }
      }
    }
    if(reducedMotion){shownScore+=points;hud();crossed();return}
    const start=shownScore
    const end=shownScore+points
    // One displayed value drives the digits, clip and traveling symbols.
    for(let i=1;i<=15;i++){
      after(i*16,()=>{
        shownScore=start+(end-start)*i/15
        hud()
        crossed()
      })
    }
  }

  function clearCue(){
    wonCue=true
    cue('m3Chord')
    track.classList.add('cleared')
    hud()
  }

  // Same words, classes and keyframes as Burst Grid (src/effects.js).
  function praise(index,groups){
    praiseLayer.replaceChildren()
    const tier=index===0&&groups===1?'good':index<3?'great':'amazing'
    cue('praise',tier)
    if(reducedMotion)return
    const text=tier==='good'?'Good!':tier==='great'?'Great!':'Amazing!'
    const el=document.createElement('b')
    el.className='burst-label burst-praise'
    el.style.left='50%'
    el.style.top='12%'
    el.textContent=text
    el.dataset.face=text
    praiseLayer.append(el)
    el.animate([{scale:'.25',opacity:0,rotate:'-13deg'},
      {scale:'1.21',opacity:1,rotate:'4deg',offset:.19},
      {scale:'.96',offset:.33},{scale:'1',opacity:1,rotate:'0deg',offset:.74},
      {translate:'0 -12px',opacity:0}],{duration:560,delay:90,easing:'ease-out',fill:'both'})
    after(650,()=>el.remove())
  }

  function clearMovesFx(){
    movesFxId++
    movesFxCommit=null
    if(movesFx){ motions.delete(movesFx); movesFx=null }
    movesText.style.removeProperty('color')
    movesText.style.removeProperty('transform')
    movesText.style.removeProperty('opacity')
    movesText.style.removeProperty('text-shadow')
    movesPlus.style.opacity='0'
    movesPlus.style.removeProperty('transform')
    movesPlus.innerHTML=''
    movesGlint.style.opacity='0'
    movesGlint.style.removeProperty('transform')
  }

  // One layout read per refund: keeps the prefix clear of the gold divider and the digits.
  function plusFit(){
    const hr=hudEl.getBoundingClientRect()
    const hudUnit=Math.max(1,hr.width/100)
    const numPx=parseFloat(getComputedStyle(movesText).fontSize)||(7.5*hudUnit)
    const dr=divider.getBoundingClientRect()
    const vr=movesVal.getBoundingClientRect()
    const gapPx=Math.max(0,vr.left-dr.right-0.9*hudUnit)
    const plusW=movesPlus.getBoundingClientRect().width||(5.2*hudUnit)
    let slideInPx=0.65*hudUnit
    if(plusW+0.9*hudUnit+slideInPx>gapPx) slideInPx=Math.max(0,Math.min(slideInPx,gapPx-0.9*hudUnit-plusW))
    const fitScale=Math.min(1,Math.max(0.42,(gapPx-0.6*hudUnit)/Math.max(1,plusW)))
    return {hudUnit,numPx,slideInPx,fitScale}
  }

  function playMovesRefundReduced(amount,waveIndex,gen){
    if(gen!==movesGen) return
    if(movesFxCommit) movesFxCommit()
    shownMoves+=amount
    hud()
    cue('m3Bonus',waveIndex)
    clearMovesFx()
    const fxId=movesFxId
    movesPlus.innerHTML='<span class="m3-plus-sign">+</span>'+amount
    const {fitScale}=plusFit()
    movesPlus.style.transform=`translate(0px, -50%) scale(${fitScale.toFixed(3)})`
    movesPlus.style.opacity='1'
    movesText.style.color='#47ffaa'
    after(280,()=>{ if(gen===movesGen && fxId===movesFxId && !movesFx) clearMovesFx() })
  }

  function playMovesRefund(amount,waveIndex,gen){
    if(gen!==movesGen || panel) return
    if(movesFxCommit) movesFxCommit()
    clearMovesFx()
    const oldCount=shownMoves
    const newCount=oldCount+amount
    movesPlus.innerHTML='<span class="m3-plus-sign">+</span>'+amount
    const {hudUnit,numPx,slideInPx,fitScale}=plusFit()
    const twoDigit=oldCount>=10||newCount>=10
    const peakScale=twoDigit?1.055:1.095
    const GREEN='#47ffaa'
    const s1=(0.25*hudUnit).toFixed(1)
    const s2=(0.3*hudUnit).toFixed(1)
    const s3=(0.6*hudUnit).toFixed(1)
    const glowPx=Math.max(2,0.65*hudUnit).toFixed(1)
    const baseShadow=`0 ${s1}px ${s2}px #001546, 0 0 ${s3}px #01083b`
    let swapped=false
    const commitSwap=()=>{
      if(swapped) return
      swapped=true
      movesFxCommit=null
      shownMoves+=amount
      hud()
      cue('m3Bonus',waveIndex)
    }
    movesFxCommit=commitSwap
    movesFx=motion(440,ms=>{
      if(ms>=50) commitSwap()
      if(ms>=440){
        clearMovesFx()
        hud()
        return
      }
      if(ms<50){
        // Relay lift-out and prefix entry.
        const u=seg(ms,0,50)
        movesPlus.style.opacity=String(u)
        movesPlus.style.transform=`translate(${(-slideInPx*(1-easeOut(u))).toFixed(2)}px, -50%) scale(${(fitScale*(0.86+0.18*easeOut(u))).toFixed(3)})`
        const iu=easeIn(u)
        movesText.style.opacity=String(1-iu)
        movesText.style.transform=`translateY(${(-numPx*0.09*iu).toFixed(2)}px)`
        return
      }
      // Swap, ping and prism bloom rise.
      const targetHex=restHex(shownMoves,wonCue)
      if(ms<230){
        movesPlus.style.opacity='1'
        movesPlus.style.transform=`translate(0px, -50%) scale(${fitScale.toFixed(3)})`
      }else if(ms<340){
        const u=seg(ms,230,340)
        const iu=easeIn(u)
        movesPlus.style.opacity=String(1-u)
        movesPlus.style.transform=`translate(${(0.55*hudUnit*iu).toFixed(2)}px, -50%) scale(${(fitScale*(1-0.22*iu)).toFixed(3)})`
      }else{
        movesPlus.style.opacity='0'
      }
      if(ms<130){
        const u=easeOut(seg(ms,50,130))
        movesGlint.style.opacity=String(u)
        movesGlint.style.transform=`scale(${(1.35*u).toFixed(3)}) rotate(0deg)`
      }else if(ms<235){
        const u=seg(ms,130,235)
        movesGlint.style.opacity=String(1-u)
        movesGlint.style.transform=`scale(${(1.35-0.35*u).toFixed(3)}) rotate(${(25*u).toFixed(1)}deg)`
      }else{
        movesGlint.style.opacity='0'
      }
      if(ms<150){
        const u=seg(ms,50,150)
        const eu=easeOut(u)
        const y=(0.11-0.14*eu)*numPx
        const sx=1+(peakScale-1)*0.65*eu
        const sy=0.86+(peakScale-0.86)*eu
        movesText.style.opacity=String(Math.min(1,u*1.4))
        movesText.style.transform=`translateY(${y.toFixed(2)}px) scale(${sx.toFixed(3)},${sy.toFixed(3)})`
      }else if(ms<230){
        const u=easeSmooth(seg(ms,150,230))
        const y=(-0.03*(1-u))*numPx
        const sx=(1+(peakScale-1)*0.65)*(1-u)+1*u
        const sy=peakScale*(1-u)+1*u
        movesText.style.opacity='1'
        movesText.style.transform=`translateY(${y.toFixed(2)}px) scale(${sx.toFixed(3)},${sy.toFixed(3)})`
      }else{
        movesText.style.opacity='1'
        movesText.style.transform=''
      }
      if(ms<260){
        movesText.style.color=GREEN
        movesText.style.textShadow=`${baseShadow}, 0 0 ${glowPx}px rgba(37,251,170,0.60)`
      }else{
        const cu=easeSmooth(seg(ms,260,440))
        const alpha=(0.6*(1-cu)).toFixed(3)
        movesText.style.color=mixHex(GREEN,targetHex,cu)
        movesText.style.textShadow=Number(alpha)>0.01?`${baseShadow}, 0 0 ${glowPx}px rgba(37,251,170,${alpha})`:baseShadow
      }
    })
  }

  function playWave(wave,index,gen){
    // One explosive cue per wave: every distinct colour keeps its own signature.
    const families=[...new Set(wave.groups.map(group=>group.family))]
    const tier2=[...new Set(wave.groups.filter(group=>group.cells.some(cell=>elements[cell].dataset.tier==='2')).map(group=>group.family))]
    const special=wave.refunds>0||tier2.length>0||wave.groups.some(group=>group.created!==null)
    const largest=Math.max(3,...wave.groups.map(group=>group.cells.length))
    cue('m3Wave',index,wave.groups.length,families,special,tier2,largest)
    praise(index,wave.groups.length)
    wave.groups.forEach((group,g)=>{
      group.cells.forEach((cell,k)=>{
        if(cell!==group.created) elements[cell].classList.add('pop')
        if(!reducedMotion) award(cell,group,k)
      })
    })
    after(reducedMotion?0:180,()=>drop(wave))
    after(reducedMotion?0:1000,()=>arrive(wave.points))
    if(wave.refunds>0){
      if(reducedMotion) playMovesRefundReduced(wave.refunds,index,gen)
      else after(620,()=>playMovesRefund(wave.refunds,index,gen))
    }
  }

  function closeResult(){
    if(!panel)return
    notice?.remove()
    notice=null
    board.inert=false
    panel.remove()
    panel=null
    play.inert=false
    const header=container.querySelectorAll('.m3-top,.shell-utilities')
    header.forEach(h=>{h.inert=false})
  }
  function presentLoss(host,replay){
    // Levels uses the same fail cue, banner keyframes and near-miss cue.
    cue('fail',0)
    notice=document.createElement('div')
    notice.className='no-moves'
    notice.setAttribute('role','status')
    notice.textContent='Out of moves'
    notice.style.fontFamily=getComputedStyle(host).fontFamily
    board.parentElement.append(notice)
    const flash=notice.animate(reducedMotion?[{opacity:1},{opacity:1}]:[
      {opacity:0,scale:'.7'}, {opacity:1,scale:'1.07',offset:.14},
      {opacity:1,scale:'1',offset:.23},{opacity:1,scale:'1',offset:.9},
      {opacity:0,scale:'1'}
    ],{duration:1100,fill:'both'})
    flash.pause()
    board.inert=true
    panel.inert=true
    const fade=reducedMotion?1:115
    motion(1100+fade,ms=>{
      if(ms<1100){
        flash.currentTime=ms
        return
      }
      if(notice){
        flash.cancel()
        notice.remove()
        notice=null
        play.inert=true
        host.append(panel)
      }
      panel.style.opacity=String((ms-1100)/fade)
      if(ms<1100+fade)return
      panel.style.removeProperty('opacity')
      panel.inert=false
      panel.classList.add('presented')
      cue('almost')
      if(!container.inert) replay.focus({preventScroll:true})
    })
  }
  function showResult(won){
    clearShine()
    clearHint()
    if(won) cue('m3Victory')
    const heading=won?(isFinal?'CAMPAIGN COMPLETE!':'LEVEL PASSED!'):'LEVEL FAILED'
    panel=document.createElement('section')
    panel.className='shade m3-result'
    panel.dataset.outcome=won?(isFinal?'complete':'won'):'lost'
    const buttons=won
      ?`<button class="action" data-m3="replay">Replay</button>
        ${!isFinal?`<button class="action" data-m3="next"${onNext?'':' disabled'}>Next</button>`:''}
        ${onMap?'<button class="action alt" data-m3="map">Map</button>':''}
        <button class="action alt" data-action="home">Home</button>`
      :`<button class="action" data-m3="replay">Retry</button>
        ${onMap?'<button class="action alt" data-m3="map">Map</button>':''}
        <button class="action alt" data-action="home">Home</button>`
    panel.innerHTML=`<div class="m3-panel" role="dialog" aria-modal="true" aria-label="${heading}">
      <h2>${heading}</h2>
      ${buttons}
    </div>`
    const header=container.querySelectorAll('.m3-top,.shell-utilities')
    header.forEach(h=>{h.inert=true})
    const host=container.closest('#app')??container
    const replay=panel.querySelector('[data-m3="replay"]')
    replay.addEventListener('click',()=>{
      restart()
      if(!isEndless) onCommit?.(state,null)
      board.focus({preventScroll:true})
    },{once:true})
    const next=panel.querySelector('[data-m3="next"]')
    if(next&&onNext) next.addEventListener('click',()=>onNext(),{once:true})
    const map=panel.querySelector('[data-m3="map"]')
    if(map&&onMap) map.addEventListener('click',()=>onMap(),{once:true})
    if(!won)return presentLoss(host,replay)
    play.inert=true
    panel.classList.add('presented')
    host.append(panel)
    if(!container.inert) replay.focus({preventScroll:true})
  }

  function settle(result){
    if(result.shuffled){
      // Keep input locked until the shuffled board is on screen.
      note.textContent='Shuffling'
      after(300,()=>{locked=false;render();note.textContent='';scheduleShine()})
      return
    }
    if(state.phase==='playing'){
      locked=false
      hud()
      scheduleShine()
      return
    }
    if(isEndless){
      after(reducedMotion?0:1000,()=>{
        clearMovesFx()
        shownScore=state.score
        shownMoves=state.moves
        ended=true
        locked=true
        hud()
        play.inert=true
        board.inert=true
        onLost?.(state)
      })
      return
    }
    after(reducedMotion?0:1000,()=>{
      clearMovesFx()
      shownScore=state.score
      shownMoves=state.moves
      showResult(state.phase==='complete')
      hud()
    })
  }

  function commit(result){
    clearShine()
    clearHint()
    hint?.markDone()
    locked=true
    const before=state
    state=result.state
    onCommit?.(result.state,result)
    clearMovesFx()
    play.querySelectorAll('.m3-fly-plus').forEach(el=>el.remove())
    movesGen++
    const gen=movesGen
    shownMoves=before.moves-1
    hud()
    let at=0
    let running=before.score
    result.waves.forEach((wave,index)=>{
      after(at,()=>playWave(wave,index,gen))
      if(!isEndless&&!wonCue&&running<state.target&&running+wave.points>=state.target) after(at+90,clearCue)
      running+=wave.points
      at+=waveLength(wave)
    })
    after(at,()=>settle(result))
  }

  board.addEventListener('pointerdown',onPointerDown,{signal:lifetime.signal})
  board.addEventListener('pointermove',onPointerMove,{signal:lifetime.signal})
  board.addEventListener('pointerleave',onPointerLeave,{signal:lifetime.signal})
  board.addEventListener('pointerup',onPointerUp,{signal:lifetime.signal})
  board.addEventListener('pointercancel',onPointerCancel,{signal:lifetime.signal})
  board.addEventListener('lostpointercapture',onPointerCancel,{signal:lifetime.signal})
  board.addEventListener('keydown',onKeyDown,{signal:lifetime.signal})
  board.addEventListener('animationend',e=>{
    if(e.animationName!=='m3-shine')return
    const el=e.target.closest?.('.m3-token')
    if(!el)return
    el.classList.remove('shine')
    el.style.removeProperty('--shine-lag')
  },{signal:lifetime.signal})
  if(typeof matchMedia==='function'){
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',e=>{
      reducedMotion=e.matches
      clearHint()
      if(e.matches) clearShine()
      else if(!opening && !locked && !panel) scheduleShine()
    },{signal:lifetime.signal})
  }
  window.addEventListener('resize',()=>{clearHint();fitEndlessStats()},{signal:lifetime.signal})
  window.addEventListener('blur',()=>{cancelDrag();clearHint()},{signal:lifetime.signal})
  if(isEndless) document.fonts?.ready?.then?.(()=>{if(!lifetime.signal.aborted) fitEndlessStats()})
  function restart(nextState){
    try{audio?.stopPraise?.()}catch{}
    reveal()
    motions.clear()
    queue=[]
    cancelAnimationFrame(frame)
    frame=0
    cancelDrag()
    closeResult()
    movesGen++
    clearMovesFx()
    play.querySelectorAll('.m3-award,.m3-fly,.m3-fly-plus').forEach(el=>el.remove())
    praiseLayer.replaceChildren()
    note.textContent=''
    board.classList.remove('returning')
    track?.classList.remove('cleared','pulse')
    movesBox.classList.remove('pulse')
    state=nextState??(isEndless?freshEndless(rng,state.best??0):level?freshLevel(level,rng):fresh(rng))
    ended=isEndless&&state.phase==='lost'
    play.inert=ended
    board.inert=ended
    bestBase=isEndless?(state.best??0):0
    crossedBest=isEndless?Boolean(state.newRecord):false
    scoreStatEl?.classList.remove('pulse')
    bestStatEl?.classList.remove('m3-crown-glow')
    shownScore=state.score
    shownMoves=state.moves
    locked=ended
    wonCue=Boolean(state.secured)
    focusCell=0
    clearShine()
    clearHint()
    if(ended) render()
    else deal()
  }
  function setSound(on){
    soundOn=on
  }
  function dispose(){
    lifetime.abort()
    reveal()
    motions.clear()
    queue=[]
    cancelAnimationFrame(frame)
    closeResult()
    clearAssistTimer()
    movesGen++
    clearMovesFx()
    clearShine()
    clearHint()
    if(still) container.classList.remove('still')
    if(isEndless) delete container.dataset.mode
    play.remove()
  }

  if(isEndless&&state.phase==='lost'){
    render()
    ended=true
    locked=true
    play.inert=true
    board.inert=true
    hud()
  }else if(initial&&!intro){render();scheduleShine();scheduleHint()}
  else deal()
  return {pause,resume,setSound,restart,cancelHint:clearHint,refit:fitEndlessStats,dispose}
}
