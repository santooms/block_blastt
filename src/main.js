import {SHAPES,COLORS} from './catalog.js'
import {fresh,hasMove,preview,place,startLevel,playLevel} from './engine.js'
import {load,save,loadLevels,saveLevels} from './save.js'
import {createEffects} from './effects.js'

const fmt = n=>n.toLocaleString('en-US')
const icons={
  home:'M3 11 12 3 21 11 V21H15V14H9V21H3Z',
  speaker:'M3 9H7L12 5V19L7 15H3Z M16 9Q19 12 16 15 M19 5Q25 12 19 19',
  mute:'M3 9H7L12 5V19L7 15H3Z M16 10L21 15M21 10L16 15',
  restart:'M4 10A8 8 0 1 1 5 17M4 4V10H10',
  levels:'M1 20 9 5 14 14 17 9 23 20Z M6 11 9 12 11 10',
  endless:'M12 12C8 5 2 6 2 12S8 19 12 12 22 6 22 12 16 19 12 12Z',
  lock:'M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10',
  crown:'M4 17 2 6 8 11 12 4 16 11 22 6 20 17Z M5 21H19',
  next:'M9 6L15 12 9 18',
  check:'M4 12 10 18 21 6'
}
const svg=name=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`
const btn=(id,text,cls='action',label=text)=>`<button class="${cls}" data-action="${id}" aria-label="${label}">${text}</button>`
const round=(id,label,icon=id)=>btn(id,svg(icon),'round',label)
const tile=color=>`<i style="--tile:${COLORS[color]}"></i>`
function dimensions(shape){
  return [1,0].map(axis=>1+Math.max(...SHAPES[shape].map(p=>p[axis])))
}
function piece({shape,color}){
  const [w,h]=dimensions(shape)
  return `<div class="piece" style="--w:${w};--h:${h}">${SHAPES[shape].map(([r,c])=>
    `<span style="grid-area:${r+1}/${c+1}">${tile(color)}</span>`).join('')}</div>`
}

// Decorative pieces use the same facets and palette as the playable tiles.
function sky(){
  const orbit=[['tee',1,16,22,-24],['hook',2,83,24,24],['box',4,13,71,18],
    ['zig',5,86,76,-23],['corner',3,32,94,-26],['pair',6,66,7,28]]
  const stars=Array.from({length:100},(_,i)=>
    `<b style="left:${(i*313%101)}%;top:${i*i*59%103}%;--n:${i%7}"></b>`).join('')
  return `<div class="sky" aria-hidden="true">${stars}</div><div class="orbit" aria-hidden="true">${orbit.map(([shape,color,x,y,a])=>
    `<div style="left:${x}%;top:${y}%;--a:${a}deg">${piece({shape,color})}</div>`).join('')}</div>`
}

function title(){
  const letters=['BURST','GRID'].map(word=>`<span data-text="${word}">${word}</span>`).join(' ')
  return `<h1><em></em>${letters}<b>✦</b><b>✦</b><b>✦</b></h1>`
}

function imageOf(state){
  const canvas=document.createElement('canvas')
  canvas.width=900
  canvas.height=1220
  const ctx=canvas.getContext('2d')
  const gradient=ctx.createLinearGradient(0,0,0,1220)
  gradient.addColorStop(0,'#243ebe')
  gradient.addColorStop(1,'#060e3f')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,900,1220)
  function label(text,y,size,color='white'){
    ctx.font='900 '+size+'px "Arial Black",sans-serif'
    ctx.textAlign='center'
    ctx.fillStyle=color
    ctx.fillText(text,450,y,850)
  }
  label('BURST GRID',105,86,'#ffde43')
  label('Final score  '+fmt(state.score),197,58)
  state.board.forEach((color,i)=>{
    const x=62+i%8*98,y=242+Math.floor(i/8)*98
    ctx.fillStyle=COLORS[color]||'#080f49'
    ctx.beginPath()
    ctx.roundRect(x,y,90,90,15)
    ctx.fill()
    if(color){
      ctx.fillStyle='#ffffff85'
      ctx.fillRect(x+14,y+7,62,6)
      ctx.fillStyle='#05084940'
      ctx.fillRect(x+9,y+74,72,9)
    }
  })
  label('Personal best  '+fmt(state.best),1100,54,'#ffde43')
  label('Think you can beat '+fmt(state.best)+'?',1170,38)
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
}

function restoreCampaign(data){
  const active=data.active
  if(!active || (active.id>1 && !data.passed[active.id-2])) return null
  let run=startLevel(active.id)
  for(const move of active.moves){
    run=playLevel(run,...move)?.run
    if(!run) return null
  }
  return run.status==='playing'?run:null
}

function usable(state){
  if(!state || state.over===hasMove(state.board,state.tray)) return false
  const line=Array.from({length:8},(_,i)=>i)
  return !line.some(i=>line.every(j=>state.board[i*8+j])||line.every(j=>state.board[j*8+i]))
}

export function mount(root,platform){
  const {storage}=platform
  const saved=load(storage)
  let endless=usable(saved)?saved:fresh(Math.random)
  const campaign=loadLevels(storage)??{version:1,passed:Array(15).fill(false),active:null}
  let level=restoreCampaign(campaign)
  let view,drag,fx,hidden=false,disposed=false
  const lifetime=new AbortController()
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:lifetime.signal})
  const find=selector=>root.querySelector(selector)
  const current=()=>view==='level'?level:endless
  const sound=()=>round('sound',endless.sound?'Sound on':'Sound off',endless.sound?'speaker':'mute')
  function persist(){
    save(storage,endless)
    const active=level?.status==='playing'?{id:level.id,moves:level.moves}:null
    saveLevels(storage,{...campaign,active})
  }
  if(campaign.active && !level) saveLevels(storage,{...campaign,active:null})
  function silence(){
    fx?.dispose()
    fx=null
  }
  function connect(){
    if(hidden || !find('#overlay') || fx) return
    fx=createEffects(find('#overlay'),platform.createAudio())
    fx.setSound(endless.sound)
  }
  function screen(name,html){
    cancel()
    silence()
    view=name
    root.className=name
    root.innerHTML=sky()+html
  }
  function home(){
    const mode=(id,label)=>btn(id,svg(id)+'<span>'+label+'</span>'+svg('next'),'mode '+id,label)
    screen('home',`<div class="top">${sound()}</div><section class="launch">${title()}
      <nav>${mode('endless','Endless')}${mode('levels','Levels')}</nav></section>`)
  }
  function map(){
    const next=campaign.passed.indexOf(false)
    const selected=level?.status==='playing'?level.id:next===-1?15:next+1
    const islands=campaign.passed.map((passed,i)=>{
      const locked=i>0&&!campaign.passed[i-1]
      return `<div class="island" style="--x:${Math.round(28*Math.sin(i*1.3))}%">
        <div class="crystals"><i></i><i></i><i></i></div>
        <button aria-label="Level ${i+1}" data-stage="${i+1}" ${locked?'disabled':''}
          class="${i+1===selected?'selected':''}">${locked?svg('lock'):i+1}${passed?svg('check'):''}</button></div>`
    }).join('')
    screen('map',`<header>${round('home','Home')}<h2>Levels</h2>${sound()}</header>
      <div class="islands">${islands}</div>${level?.status==='playing'?btn('resume','Resume'):''}`)
    find('.selected').scrollIntoView({block:'center'})
  }
  function start(id){
    level=startLevel(id)
    play('level')
  }
  function play(name){
    const isLevel=name==='level'
    screen(name,`<section class="play">
      <header>${round('home','Home')}
      <div class="metric">${isLevel?
        '<small>Level '+level.id+'</small><strong id="line-progress"></strong>':
        '<small>'+svg('crown')+' <span id="best"></span></small><strong id="score"></strong>'}</div>
      ${sound()}${round('restart','Restart')}</header>
      <div class="well"><div id="board"></div><div id="overlay"></div><div class="projection"></div></div>
      <div class="tray"></div></section>`)
    paint()
    connect()
    persist()
    if(current().over) results()
  }
  function paint(){
    const s=current()
    if(view==='level') find('#line-progress').textContent=s.lines+' / '+s.target
    else{
      find('#score').textContent=fmt(s.score)
      find('#best').textContent=fmt(s.best)
    }
    find('#board').innerHTML=s.board.map(c=>'<div>'+(c?tile(c):'')+'</div>').join('')
    find('.tray').innerHTML=s.tray.map((p,i)=>`<div data-slot="${i}">${p?piece(p):''}</div>`).join('')
  }
  function modal(html){
    cancel()
    find('.play').inert=true
    root.insertAdjacentHTML('beforeend',`<section class="shade"><div role="dialog" aria-modal="true">${html}</div></section>`)
    find('.shade button').focus({preventScroll:true})
  }
  function results(){
    const win=level?.status==='won'
    const final=win&&level.id===15
    const homeButton=round('home','Home')
    if(view==='endless') modal(`<h2>Game over</h2><p>Score <b>${fmt(endless.score)}</b></p>
      <p>Best <b>${fmt(endless.best)}</b></p><div class="actions">${btn('again','Play again')}${btn('share','Share high score','action alt')}</div>${homeButton}`)
    else modal(`<h2>${final?'★ Campaign complete!':win?'Level passed!':'Level failed'}</h2>
      ${win&&!final?btn('next','Next level'):''}${btn('retry','Retry')}${btn('levels','Map','action alt')}${homeButton}`)
  }
  async function share(button){
    const snapshot=endless
    button.disabled=true
    try{
      const blob=await imageOf(snapshot)
      if(!blob||!button.isConnected) return
      const result=await platform.sharePng(blob).catch(()=>'unavailable')
      if(result==='unavailable' && button.isConnected){
        button.textContent='Save image'
        button.setAttribute('aria-label','Save image')
        button.removeAttribute('data-action')
        button.onclick=()=>platform.savePng(blob)
      }
    }finally{button.disabled=false}
  }
  listen(root,'click',e=>{
    const b=e.target.closest('button')
    if(!b || b.disabled) return
    if(b.dataset.stage){
      const id=Number(b.dataset.stage)
      if(id===level?.id && level.status==='playing') play('level')
      else start(id)
      return
    }
    switch(b.dataset.action){
      case 'home': home(); break
      case 'sound':
        endless={...endless,sound:!endless.sound}
        fx?.setSound(endless.sound)
        b.outerHTML=sound()
        persist()
        break
      case 'endless': play('endless'); break
      case 'levels': map(); break
      case 'resume': play('level'); break
      case 'next': start(level.id+1); break
      case 'retry': start(level.id); break
      case 'restart':
        modal('<h2>Restart?</h2>'+btn(view==='level'?'retry':'again','Restart')+btn('cancel','Cancel','action alt'))
        break
      case 'cancel': find('.shade').remove(); find('.play').inert=false; break
      case 'again': endless=fresh(Math.random,endless.best,endless.sound); play('endless'); break
      case 'share': share(b); break
    }
  })

  function cancel(){
    if(!drag) return
    const {slot,id,ghost}=drag
    drag=null
    slot.classList.remove('holding')
    ghost.remove()
    find('.projection').replaceChildren()
    if(slot.hasPointerCapture(id)) slot.releasePointerCapture(id)
  }
  function move(e){
    if(!drag || e.pointerId!==drag.id) return
    const {ghost,w,h,index}=drag
    const rect=find('#board').getBoundingClientRect()
    const unit=rect.width/8
    const x=e.clientX-w*unit/2
    // Keep the last row reachable without dragging into the system gesture area.
    const gap=Math.min(22, Math.max(0,innerHeight-rect.bottom-26))
    const y=e.clientY-h*unit/2-(e.pointerType==='touch'?h*unit/2+gap:0)
    const row=Math.round((y-rect.top)/unit), col=Math.round((x-rect.left)/unit)
    ghost.style.left=x+'px'
    ghost.style.top=y+'px'
    ghost.style.setProperty('--unit',unit+'px')
    const hint=preview(current(),index,row,col)
    drag.drop=hint?[index,row,col]:null
    const projection=find('.projection')
    projection.replaceChildren()
    if(!hint) return
    const color=current().tray[index].color
    for(let i=0;i<64;i++){
      const r=i>>3,c=i%8
      const line=hint.rows.includes(r)||hint.cols.includes(c)
      const occupied=hint.cells.includes(i)
      if(line||occupied){
        const cell=document.createElement('div')
        cell.style.gridArea=(r+1)+'/'+(c+1)
        if(line) cell.className='lit'
        if(occupied) cell.innerHTML=tile(color)
        projection.append(cell)
      }
    }
  }
  listen(root,'pointerdown',e=>{
    const slot=e.target.closest('[data-slot]')
    if(!slot || !e.isPrimary || e.button!==0 || hidden || drag || current().over) return
    const index=Number(slot.dataset.slot)
    const p=current().tray[index]
    if(!p) return
    e.preventDefault()
    const [w,h]=dimensions(p.shape)
    const ghost=slot.firstElementChild.cloneNode(true)
    ghost.classList.add('ghost')
    slot.classList.add('holding')
    slot.setPointerCapture(e.pointerId)
    root.append(ghost)
    drag={slot,index,w,h,ghost,id:e.pointerId}
    move(e)
  })
  listen(root,'pointermove',move)
  for(const type of ['pointercancel','lostpointercapture']) listen(root,type,e=>{
    if(drag?.id===e.pointerId) cancel()
  })
  listen(root,'pointerup',e=>{
    if(!drag || drag.id!==e.pointerId) return
    if(!drag.slot.hasPointerCapture(e.pointerId)) return cancel()
    move(e)
    const {drop}=drag
    cancel()
    if(!drop) return
    const challenge=view==='level'
    const result=challenge?playLevel(level,...drop):place(endless,...drop,Math.random)
    if(!result) return
    if(challenge){
      level=result.run
      if(level.status==='won') campaign.passed[level.id-1]=true
    }else endless=result.state
    persist()
    paint()
    fx?.play(result.event)
    platform.haptic?.(result.event.cleared.length?'clear':'placement')
    if(current().over) results()
  })
  // CSS grid handles layout. Recreate transient layers on density changes.
  function resize(){
    cancel()
    silence()
    connect()
  }
  listen(window,'resize',resize)
  listen(window,'blur',cancel)
  let density
  function watch(){
    density=matchMedia('(resolution: '+devicePixelRatio+'dppx)')
    density.addEventListener('change',()=>{resize();watch()},{once:true,signal:lifetime.signal})
  }
  watch()
  const unsubscribe=platform.onVisibility(visible=>{
    if(hidden===!visible || disposed) return
    hidden=!visible
    if(hidden){cancel();silence();persist()}
    else resize()
  })
  home()
  return ()=>{
    disposed=true
    lifetime.abort()
    unsubscribe()
    cancel()
    silence()
    root.replaceChildren()
  }
}

