import {LEVELS} from './levels.js'
import {menuMarkup} from './menu.js'
import {SHAPES} from './catalog.js'
import {fresh,hasMove,preview,place,startLevel,playLevel} from './engine.js'
import {load,save,loadLevels,saveLevels} from './save.js'
import {createEffects} from './effects.js'
import {openMatch3,match3Button} from './match3/index.js'

const fmt = n=>n.toLocaleString('en-US')
const icons={
  music:'M9 17V6L20 3V14 M9 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M20 14a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  quiet:'M9 17V6L20 3V14 M9 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M3 3L21 21',
  home:'M3 11 12 3 21 11 V21H15V14H9V21H3Z',
  speaker:'M3 9H7L12 5V19L7 15H3Z M16 9Q19 12 16 15 M19 5Q25 12 19 19',
  mute:'M3 9H7L12 5V19L7 15H3Z M16 10L21 15M21 10L16 15',
  restart:'M4 10A8 8 0 1 1 5 17M4 4V10H10',
  lock:'M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10',
  crown:'M4 17 2 6 8 11 12 4 16 11 22 6 20 17Z M5 21H19',
  check:'M4 12 10 18 21 6',
  eye:'M2 12Q12 3 22 12Q12 21 2 12Z M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6'
}
const svg=name=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`
const btn=(id,text,cls='action',label=text)=>`<button class="${cls}" data-action="${id}" aria-label="${label}">${text}</button>`
const round=(id,label,icon=id)=>btn(id,svg(icon),'round',label)
function dimensions(shape){
  return [1,0].map(axis=>1+Math.max(...SHAPES[shape].map(p=>p[axis])))
}
function piece({shape,color}){
  const [w,h]=dimensions(shape)
  return `<div class="piece" style="--w:${w};--h:${h}">${SHAPES[shape].map(([r,c])=>
    `<span style="grid-area:${r+1}/${c+1}">${tile(color)}</span>`).join('')}</div>`
}

// Reuse the supplied atlas regions for both the live tiles and result cards.
const sprites=[[76,254,100,102],[185,366,105,107],[405,252,105,108],
  [735,366,106,107],[185,975,106,107],[295,478,105,107],[405,252,105,108]]
const tile=color=>{
  const [x,y,w,h]=sprites[color]
  return `<i class="gem c${color}" style="--x:${x};--y:${y};--w0:${w};--h0:${h}"></i>`
}
function sky(name){
  if(name==="map") return '<div class="sky" aria-hidden="true"></div>'
  const stars=Array.from({length:180},(_,i)=>{
    const size=1+i%3
    return `<b style="left:${i*137%181/1.81}%;top:${(i*i*59+i)%197/1.97}%;width:${size}px;height:${size}px;opacity:${.2+(i%7)/9}"></b>`
  }).join('')
  return '<div class="sky" aria-hidden="true">'+stars+'</div>'
}
function title(){
  return `<h1><span>Burst Grid</span><picture class="menu-logo">
    <source media="(prefers-reduced-motion: no-preference)" type="image/webp" srcset="./art/burst-grid.webp">
    <img src="./art/burst-grid.png" alt="" draggable="false">
  </picture></h1>`
}
async function asset(name){
  const image=new Image()
  image.src='./art/'+name
  await image.decode()
  return image
}
async function downloadPoster(state){
  const [art,tiles]=await Promise.all([asset('poster.webp'),asset('tiles.webp')])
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
  state.board.forEach((color,index)=>{
    const [x,y,w,h]=sprites[color]
    const left=128+(index%8)*96,top=656+(index>>3)*96
    ctx.save()
    if(color===6) ctx.filter='hue-rotate(18deg) brightness(1.22)'
    ctx.drawImage(tiles,x,y,w,h,left+2,top+2,92,92)
    ctx.restore()
  })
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

function restoreCampaign(data){
  const active=data.active
  if(!active || (active.id>1 && !data.passed[active.id-2])) return null
  // Unmarked runs keep the data they were played on (AC36).
  const layout=active.layout??(active.id<=5?1:active.id<=15?3:4)
  let run=startLevel(active.id,layout===1,layout)
  if(!run) return null
  for(const move of active.moves){
    run=playLevel(run,...move)?.run
    if(!run) return null
  }
  // AC32: legacy pending runs are finalized. Earned passes stay.
  return !active.pending && run.status==='playing'?run:null
}

function usable(state){
  if(!state || (state.over || !!state.pending)===hasMove(state.board,state.tray)) return false
  const line=Array.from({length:8},(_,i)=>i)
  return !line.some(i=>line.every(j=>state.board[i*8+j])||line.every(j=>state.board[j*8+i]))
}

export function mount(root,platform,launch={}){
  const {storage}=platform
  const musicKey='burst-grid.music.v1'
  const musicModes=['on','half','off']
  let bgm='on'
  try {
    const mode=storage.getItem(musicKey)
    if(musicModes.includes(mode)) bgm=mode
  } catch {}
  const musicIcon=()=>bgm==='off'?'quiet':'music'
  const musicButton=()=>round('music','Music '+bgm,musicIcon())
  const saved=load(storage)
  const restoring=usable(saved)
  let endless=restoring?saved:fresh(Math.random)
  // AC32: a legacy pending run is finalized on load.
  if(endless.pending){
    delete endless.pending
    endless.over=true
    save(storage,endless)
  }
  // Other modes can save the starter tray before Endless is ever opened.
  const openedKey='burst-grid.endless-opened.v1'
  let firstEndless=!endless.score && !endless.board.some(Boolean)
  if(restoring && firstEndless){
    try { firstEndless=storage.getItem(openedKey)!=='yes' } catch {}
  }
  const campaign=loadLevels(storage)??{version:1,passed:Array(LEVELS.length).fill(false),active:null}
  let level=restoreCampaign(campaign)
  let view,drag,fx,reveal,hidden=false,disposed=false
  const uiAudio=launch.audio ?? platform.createAudio()
  hidden=Boolean(launch.hidden)
  let unlocked=false, grab=null
  let m3=null
  function syncAudio(){
    const enabled=unlocked && !hidden && endless.sound
    uiAudio.setSound(enabled)
    uiAudio.menu?.(enabled && bgm!=='off' && (view==='home'||view==='map'),bgm==='half' ? .5 : 1)
  }
  function unlock(){
    if(hidden || root.inert) return
    if(unlocked){
      if(endless.sound) uiAudio.prime?.()
      return
    }
    unlocked=true
    syncAudio()
  }
  const lifetime=new AbortController()
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:lifetime.signal})
  const find=selector=>root.querySelector(selector)
  const current=()=>view==='level'?level:endless
  const sound=()=>round('sound',endless.sound?'Sound on':'Sound off',endless.sound?'speaker':'mute')
  function persist(){
    if(save(storage,endless) && !endless.score){
      try { storage.setItem(openedKey,firstEndless?'no':'yes') } catch {}
    }
    const active=level?.status==='playing'?{id:level.id,moves:level.moves}:null
    if(active && level.id<=15 && !level.legacy) active.layout=level.layout
    saveLevels(storage,{...campaign,active})
  }
  if(campaign.active && !level) saveLevels(storage,{...campaign,active:null})
  let rollFrame,notice
  // Rasterize only the settled number. Keep the strip mounted across rolls.
  function maskScore(score){
    if(weakDevice) return
    const ink=score.querySelector('i')
    const style=getComputedStyle(score)
    const d=devicePixelRatio
    const canvas=document.createElement('canvas')
    canvas.width=Math.round(parseFloat(style.width)*d)
    canvas.height=Math.round(parseFloat(style.height)*d)
    const ctx=canvas.getContext('2d')
    if(!ctx || !('letterSpacing' in ctx) || !CSS.supports('mask-image','url("")')) return
    ctx.scale(d,d)
    ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily
    ctx.letterSpacing=style.letterSpacing
    const m=ctx.measureText(score.textContent)
    const baseline=(parseFloat(style.height)+m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2
    if(!Number.isFinite(baseline)) return
    ctx.fillText(score.textContent,parseFloat(style.paddingLeft),Math.round(baseline))
    ink.style.setProperty('--digits','url('+canvas.toDataURL()+')')
    score.classList.add('masked')
  }
  function finishRoll(){
    cancelAnimationFrame(rollFrame)
    const score=find('#score.rolling')
    if(!score) return
    score.classList.remove('rolling')
    score.querySelector('span[aria-hidden]').remove()
    delete score.dataset.shown
  }
  function countUp(from,to){
    const score=find('#score')
    if(!score || to<=from || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Keep the actual score accessible while the visual counter catches up.
    const reel=document.createElement('span')
    reel.setAttribute('aria-hidden','true')
    score.querySelector('i').before(reel)
    score.classList.add('rolling')
    const start=performance.now()
    const duration=Math.min(950,150+14*(to-from))
    let last=from
    function tick(){
      const fraction=Math.min(1,(performance.now()-start)/duration)
      // Never jump over an integer, even when frames arrive late.
      const expected=from+Math.floor((to-from)*fraction)
      const shown=Math.min(last+1,expected)
      if(shown>=to) return finishRoll()
      last=shown
      score.dataset.shown=shown
      reel.dataset.digits=fmt(shown)
      rollFrame=requestAnimationFrame(tick)
    }
    tick()
  }
  function silence(){
    settle()
    finishRoll()
    notice?.remove()
    notice=null
    reveal?.cancel()
    reveal=null
    fx?.dispose()
    fx=null
  }
  function connect(){
    if(hidden || !root.isConnected || !find('#overlay') || fx) return
    fx=createEffects(find('#overlay'),platform.createAudio())
    fx.setSound(endless.sound)
  }
  const weakDevice=(navigator.deviceMemory??Infinity)<=2 || (navigator.hardwareConcurrency??Infinity)<=4
  let routes
  function screen(name,html){
    routes?.disconnect()
    routes=null
    cancel()
    silence()
    m3?.dispose()
    m3=null
    poster=null
    view=name
    root.className=name
    if(name==='map' && weakDevice) root.classList.add('still')
    root.innerHTML=sky(name)+html
    if(name==='home' || name==='map'){
      const logo=find('.menu-logo img')
      logo.onerror=()=>logo.previousElementSibling?.remove()
      const dust=document.createElement('div')
      dust.className='wind'
      dust.setAttribute('aria-hidden','true')
      for(let i=0;i<26;i++){
        const mote=document.createElement('i')
        mote.style.cssText=`left:${(i*47+9)%99}%;top:${(i*31+12)%98}%;--phase:-${i*.83}s;--speed:${4+i%6}s`
        dust.append(mote)
      }
      root.append(dust)
    }
    syncAudio()
  }
  function home(){
    screen('home',menuMarkup(title(),musicButton()+sound()+match3Button(),btn))
    platform.addPrivacy?.(root)
  }
  function match3(){
    screen('match3',`<section class="m3"><header class="m3-top">${round('home','Home')}<strong class="level-title">LEVEL 1</strong><div class="m3-tools">${sound()}${round('restart','Restart')}</div></header></section>`)
    m3=openMatch3(find('.m3'),{createAudio:platform.createAudio,sound:endless.sound,reducedMotion:reducedMotion.matches})
  }
  function map(){
    const next=campaign.passed.indexOf(false)
    const selected=level?.status==='playing'?level.id:next===-1?LEVELS.length:next+1
    const x=i=>50+29*Math.sin(i*1.33)
    // Interleave three fixed dash patterns. Non-scaling strokes keep the
    // 14px spacing and round caps even on wide or resized maps.
    const route=i=>{
      const curve=`M${x(i)} 100 Q${x(i)} 28 ${x(i+1)} 0`
      return [0,1,2].map(j=>`<g stroke-dashoffset="${-14*j}">
        ${[13,9,5].map(width=>`<path vector-effect="non-scaling-stroke" stroke-width="${width}" d="${curve}"/>`).join('')}
      </g>`).join('')
    }
    const islands=campaign.passed.map((passed,i)=>{
      const locked=i>0&&!campaign.passed[i-1]
      const trail=i===LEVELS.length-1?'':`<svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${route(i)}</svg>`
      const sparks=locked?'':Array.from({length:14},(_,j)=>
        `<i aria-hidden="true" class="spark" style="--angle:${j*360/14}deg;--lag:${j%4*65}ms;--reach:${81+j%3*12}"></i>`
      ).join('')
      return `<div class="stage">${trail}<div class="island" style="left:${x(i)}%">
        <button aria-label="Level ${i+1}" data-stage="${i+1}" ${locked?'disabled':''}
          class="${i+1===selected?'selected':''}"><span class="face">${i+1}${locked?svg('lock'):passed?svg('check'):''}</span></button><i aria-hidden="true" class="thruster"></i>${sparks}</div></div>`
    }).reverse().join('')
    screen('map',`<header>${round('home','Home')}${musicButton()}${title()}${sound()}</header>
      <div class="islands">${islands}</div>${level?.status==='playing'?btn('resume','Resume'):btn('start','▶  Play Level '+selected,'action','Play Level '+selected)}`)
    find('[data-action="start"]')?.setAttribute('data-start',selected)
    find('.selected').scrollIntoView({block:'center'})
    if(weakDevice)return
    routes=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)target.classList.toggle('visible',isIntersecting)
    },{root:find('.islands')})
    for(const trail of root.querySelectorAll('.trail'))routes.observe(trail)
  }
  function replayIsland(island){
    if(!island || weakDevice || reducedMotion.matches || grab)return
    const stage=island.parentElement
    for(const row of [stage,stage.nextElementSibling]){
      const trail=row?.querySelector('.trail.visible')
      if(trail)replay(trail,'visible')
    }
    if(island.querySelector('button:enabled'))replay(island,'lit')
  }
  function replay(node,name){
    node.classList.remove(name)
    // Resolve the removed style before reapplying, even during a previous pass.
    void getComputedStyle(node.firstElementChild).animationName
    node.classList.add(name)
  }
  listen(root,'animationend',e=>{
    if(e.animationName==='magic-ring')e.target.classList.remove('lit')
  })
  function start(id){
    level=startLevel(id)
    play('level',true)
  }
  function play(name,intro=false){
    const isLevel=name==='level'
    screen(name,`<section class="play">
      <header>${round('home','Home')}
      ${isLevel?'<strong class="level-title">Level '+level.id+'</strong>':
        '<small>'+svg('crown')+svg('crown')+' <span id="best"></span></small><strong id="score"><span></span><i aria-hidden="true"></i></strong>'}
      ${sound()}${round('restart','Restart')}
      ${isLevel?'<div class="progress">Lines <b id="line-progress"></b><div class="meter"></div></div>':''}</header>
      <div class="well"><div id="board"></div><div id="overlay"></div><div class="projection"></div></div>
      <div class="tray"></div></section>`)
    paint(!current().over,true)
    connect()
    if(!isLevel) firstEndless=false
    if(intro && !current().over && !reducedMotion.matches) fx?.intro?.(tile)
    persist()
    if(current().over){
      results()
      if(!isLevel) celebrate()
    }
  }
  function paint(deal=false,animate=false){
    const panel=find('.play')
    panel.classList.toggle('still',weakDevice)
    if(!animate) panel.classList.remove('pass')
    const s=current()
    if(view==='level'){
      find('#line-progress').textContent=s.lines+' / '+s.target
      find('.meter').innerHTML=Array.from({length:s.target},(_,i)=>'<i class="'+(i<s.lines?'full':'')+'"></i>').join('')
    }
    else{
      find('#score span').textContent=fmt(s.score)
      find('#best').textContent=fmt(s.best)
      const width=find('#board').offsetWidth
      for(const [selector,ratio] of [['#score',.39],['small',.16]]){
        const label=find(selector)
        label.style.removeProperty('font-size')
        const max=selector==='small' && label.offsetTop>0.55*label.parentElement.clientHeight ? width*.28 : width*ratio
        if(label.scrollWidth>max) label.style.fontSize=parseFloat(getComputedStyle(label).fontSize)*max/label.scrollWidth+'px'
      }
      maskScore(find('#score'))
    }
    find('#board').innerHTML=s.board.map(c=>'<div>'+tile(c)+'</div>').join('')
    find('.tray').classList.toggle('dealing',deal)
    find('.tray').innerHTML=s.tray.map((p,i)=>
      `<div data-slot="${i}">${p?piece(p):''}</div>`
    ).join('')
    // Replace the current pass on entry or a committed move. Resize only redraws.
    if(animate && !weakDevice && !reducedMotion.matches) replay(panel,'pass')
  }
  function modal(html){
    cancel()
    find('.play,.m3').inert=true
    root.insertAdjacentHTML('beforeend',`<section class="shade"><div role="dialog" aria-modal="true">${html}</div></section>`)
    const shade=find('.shade')
    if(view==='match3' || !current().over){
      shade.dataset.outcome='restart'
      shade.classList.add('presented')
    }else if(view==='level'){
      shade.dataset.outcome=level.status==='won' && level.id===LEVELS.length?'complete':level.status
    }
    find('.shade button').focus({preventScroll:true})
  }
  let tallyFrame,prizeAudio
  function settle(){
    cancelAnimationFrame(tallyFrame)
    prizeAudio?.dispose()
    prizeAudio=null
    const total=find('.finish .stats b')
    if(!total) return
    const finish=find('.finish')
    finish.classList.add('settled','covered')
    for(const effect of total.getAnimations()) effect.cancel()
    for(const coin of finish.querySelectorAll('.coin')) coin.remove()
    total.textContent=fmt(endless.score)
    if(endless.newRecord===true && endless.score===endless.best) crown(total.parentElement)
  }
  function crown(panel){
    if(panel.classList.contains('record')) return
    panel.classList.add('record')
    panel.querySelector('span').innerHTML=svg('crown')+' New best!'
  }
  function celebrate(){
    const finish=find('.finish')
    if(!finish) return
    finish.classList.add('covered')
    if(hidden) return
    finish.classList.add('entered')
    const panel=find('.stats p')
    const total=panel.querySelector('b')
    const target=endless.score
    const record=endless.newRecord===true && target===endless.best
    prizeAudio=platform.createAudio()
    prizeAudio.setSound(endless.sound)
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      total.textContent=fmt(target)
      if(record){
        crown(panel)
        prizeAudio.victory?.()
      }
      return
    }
    const start=performance.now()
    const duration=Math.min(1850,680+Math.sqrt(target)*28)
    let tickAt=0,previous=0
    function advance(){
      const elapsed=performance.now()-start-240
      const progress=Math.min(1,Math.max(0,elapsed/duration))
      const shown=Math.floor(target*(1-(1-progress)**1.6))
      if(shown!==previous){
        total.textContent=fmt(shown)
        previous=shown
        if(elapsed>=tickAt && progress<1){
          prizeAudio.tally?.(progress)
          tickAt=elapsed+72-32*progress
        }
      }
      if(progress<1){
        tallyFrame=requestAnimationFrame(advance)
        return
      }
      total.animate([{scale:1},{scale:1.67,offset:.48},{scale:.84,offset:.66},
        {scale:1.1,offset:.85},{scale:1}],{duration:425,easing:'ease-out'})
      const landing=performance.now()+260
      function slam(){
        if(performance.now()<landing){
          tallyFrame=requestAnimationFrame(slam)
          return
        }
        prizeAudio.impact?.()
        panel.classList.add('hit')
        if(record){
          crown(panel)
          prizeAudio.victory?.()
          for(let i=0;i<30;i++){
            const spark=document.createElement('i')
            spark.className='coin'
            spark.style.cssText=`--angle:${i*137}deg;--distance:${3+i%6}em;--lag:${i*6}ms`
            panel.append(spark)
            spark.onanimationend=()=>spark.remove()
          }
        }
      }
      tallyFrame=requestAnimationFrame(slam)
    }
    advance()
  }
  let poster
  function results(){
    const peek=btn('peek',svg('eye'),'round peek','Peek at board').replace('<button','<button aria-pressed="false"')
    const win=level?.status==='won'
    const final=win&&level.id===LEVELS.length
    const homeButton=round('home','Home')
    if(view==='endless'){
      // Prepare locally so the share gesture need not wait for PNG encoding.
      poster=downloadPoster(endless).catch(()=>null)
      const action=platform.nativeShare || matchMedia('(max-width: 600px), (pointer: coarse)').matches
        ?btn('share','Share Score','action alt')
        :btn('download','Share Score','action alt','Share Score')
      modal(`<h2><span>Game over</span></h2>
        <div class="stats"><p><span>Score</span><b>0</b></p>
        <p>Best ${svg('crown')}<b>${fmt(endless.best)}</b></p></div>
        <div class="final-grid">${endless.board.map(tile).join('')}</div>
        <div class="actions">${btn('again',svg('restart')+'Play Again','action','Play again')}${action}</div>${homeButton}${peek}`)
      find('.stats').style.setProperty('--digits',fmt(endless.best).length)
      find('.shade').classList.add('finish')
    }
    else modal(`<h2>${final?'Campaign complete!':win?'Level passed!':'Level failed'}</h2>
      ${win&&!final?btn('next','Next level'):''}${btn('retry','Retry')}${btn('levels','Map','action alt')}${homeButton}${peek}`)
  }
  function showPoster(blob){
    const dialog=document.createElement('dialog')
    dialog.className='score-poster'
    dialog.setAttribute('aria-label','Share score image')
    dialog.innerHTML=`<img alt="Final score ${fmt(endless.score)} and final board">
      <p>Press and hold the image for sharing options.</p>
      <div><button class="action">Save image</button><button class="action alt">Close</button></div>`
    const url=URL.createObjectURL(blob)
    dialog.querySelector('img').src=url
    dialog.querySelector('button').onclick=()=>platform.savePng(blob)
    dialog.querySelector('.alt').onclick=()=>dialog.close()
    function cleanup(){
      URL.revokeObjectURL(url)
      dialog.remove()
      lifetime.signal.removeEventListener('abort',cleanup)
    }
    dialog.onclose=cleanup
    lifetime.signal.addEventListener('abort',cleanup,{once:true})
    root.append(dialog)
    dialog.showModal()
  }
  async function share(button){
    const snapshot=endless
    button.disabled=true
    try{
      const blob=await poster || await downloadPoster(snapshot)
      if(!blob||!button.isConnected) return
      if(button.dataset.action==='download') return platform.savePng(blob)
      const result=await platform.sharePng(blob).catch(()=>'unavailable')
      if(result==='unavailable' && button.isConnected) showPoster(blob)
    }finally{button.disabled=false}
  }
  // Exercise the real scoring and effect paths on an isolated example board.
  // A spare piece prevents a refill and keeps the live deal stream untouched.
  listen(root,'playtest-preview',({detail})=>{
    if(detail==='cancel')return fx?.cancelPreview?.()
    if(!fx || hidden || drag || !find('#board') || find('.shade') || current().over)return
    if(!['placement','clear','combo'].includes(detail))return
    const board=Array(64).fill(0)
    const combo=detail==='combo'
    for(let i=0;i<8;i++){
      if(detail!=='placement' && (i<2 || i>4)) board[32+i]=1+i%6
      if(combo && i!==4) board[i*8+3]=1+i%6
    }
    const piece={shape:'bar',color:1}
    const demo={board,tray:[piece,piece,null],score:0,best:0,streak:combo?4:0}
    const {event}=place(demo,0,4,2,()=>0)
    fx.play({...event,color:piece.color,preview:true,tile})
  })
  listen(root,'pointerdown',()=>fx?.cancelPreview?.())
  listen(root,'keydown',()=>fx?.cancelPreview?.())
  listen(root,'pointerdown',unlock)
  listen(window,'keydown',unlock)
  listen(root,'click',e=>{
    // Disabled stage buttons pass pointer events to their island. Native
    // scrolling and captured map drags do not click the island.
    const locked=e.target.closest('.island')?.querySelector('button:disabled .face')
    if(locked && !hidden){
      if(endless.sound)uiAudio.locked?.()
      for(const a of locked.getAnimations())if(a.id==='locked')a.cancel()
      const shifts=reducedMotion.matches || weakDevice?[0,0,0]:[0,-5,4,-3,2,0]
      const tint=locked.animate(shifts.map(x=>({transform:`translateX(${x}px)`})),
        {id:'locked',duration:330,easing:'ease-out'})
      locked.parentElement.classList.add('rejected')
      tint.onfinish=()=>locked.parentElement.classList.remove('rejected')
      return
    }
    const b=e.target.closest('button')
    if(!b || b.disabled) return
    if(b.closest('.shade') && reveal?.playState==='running' && notice) return
    unlock()
    if(b.dataset.action!=='sound' && !hidden && endless.sound) uiAudio.click?.()
    if(b.dataset.stage){
      const id=Number(b.dataset.stage)
      if(id===level?.id && level.status==='playing') play('level')
      else start(id)
      return
    }
    switch(b.dataset.action){
      case 'peek': {
        const on=find('.shade').classList.toggle('peeking')
        b.setAttribute('aria-pressed',String(on))
        break
      }
      case 'home':
        if(view==='endless' && endless.over){
          firstEndless=true
          endless=fresh(Math.random,endless.best,endless.sound)
          persist()
        }
        home()
        break
      case 'music':
        bgm=musicModes[(musicModes.indexOf(bgm)+1)%musicModes.length]
        try { storage.setItem(musicKey,bgm) } catch {}
        syncAudio()
        b.setAttribute('aria-label','Music '+bgm)
        b.innerHTML=svg(musicIcon())
        break
      case 'sound':
        endless={...endless,sound:!endless.sound}
        fx?.setSound(endless.sound)
        m3?.setSound(endless.sound)
        syncAudio()
        if(endless.sound) uiAudio.click?.()
        b.outerHTML=sound()
        persist()
        break
      case 'endless': play('endless',firstEndless); break
      case 'levels': map(); break
      case 'match3': match3(); break
      case 'start': start(Number(b.dataset.start)); break
      case 'resume': play('level'); break
      case 'next': start(level.id+1); break
      case 'retry': start(level.id); break
      case 'restart':
        modal('<h2>Restart?</h2>'+btn(view==='level'?'retry':view==='match3'?'m3restart':'again','Restart')+btn('cancel','Cancel','action alt'))
        break
      case 'cancel': find('.shade').remove(); find('.play,.m3').inert=false; break
      case 'm3restart': find('.shade').remove(); find('.m3').inert=false; m3?.restart(); break
      case 'again': endless=fresh(Math.random,endless.best,endless.sound); play('endless',true); break
      case 'download':
      case 'share': share(b); break
    }
  })

  // A short release burst survives navigation, even when the pressed
  // button has already been replaced by the destination screen.
  let pressed,burst
  function releasePress(){
    pressed?.classList.remove('pressed')
    pressed=null
  }
  listen(root,'pointerdown',e=>{
    if(!e.isPrimary || e.pointerType!=='touch') return
    releasePress()
    pressed=e.target.closest('button:enabled')
    pressed?.classList.add('pressed')
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    listen(window,type,e=>{if(e.isPrimary) releasePress()})
  }
  listen(window,'blur',releasePress)
  function ripple(x,y,gold=false){
    if(hidden || (view==='map' && weakDevice) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    burst?.remove()
    const light=document.createElement('div')
    burst=light
    light.className='tap-burst'+(gold?' gold':'')
    light.setAttribute('aria-hidden','true')
    light.style.left=x+'px'
    light.style.top=y+'px'
    for(let i=0;i<10;i++){
      const shard=document.createElement('i')
      shard.style.rotate=i*36+'deg'
      light.append(shard)
    }
    root.append(light)
    light.addEventListener('animationend',e=>{
      if(e.target===light) light.remove()
    })
  }
  listen(root,'click',e=>{
    const b=e.target.closest('button')
    if(!b || e.pointerType!=='touch' && !e.sourceCapabilities?.firesTouchEvents) return
    ripple(e.clientX,e.clientY,b.matches('.levels,[data-stage],.action:not(.alt)'))
  })

  // Touch uses native momentum scrolling. Capture a mouse only once it
  // has travelled far enough to distinguish a grab from a stage click.
  let glide,velocity=0
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  function stopGlide(){
    cancelAnimationFrame(glide)
    velocity=0
  }
  function coast(map,speed){
    stopGlide()
    if(reducedMotion.matches) return
    velocity=Math.max(-3.8,Math.min(3.8,speed))
    let stamp=performance.now(),position=map.scrollTop
    function step(){
      const now=performance.now()
      const dt=Math.min(50,now-stamp)
      stamp=now
      const decay=Math.exp(-dt/235)
      position+=velocity*235*(1-decay)
      velocity*=decay
      map.scrollTop=position
      if(position<=0 || position>=map.scrollHeight-map.clientHeight || Math.abs(velocity)<.035){
        stopGlide()
        return
      }
      glide=requestAnimationFrame(step)
    }
    glide=requestAnimationFrame(step)
  }
  // Navigation can put a new destination under a stationary cursor.
  // Wait for actual mouse movement before lighting it or playing a cue.
  let hoveredIsland
  function islandCue(island){
    if(!island || hidden || !unlocked || !endless.sound || grab || velocity)return
    if(island.querySelector('button:enabled'))uiAudio.hover?.()
  }
  listen(root,'pointermove',e=>{
    if(e.pointerType!=='mouse' || e.buttons)return
    if(view==='home'){
      const launch=e.target.closest('.launch')
      if(launch && !launch.hasAttribute('data-mouse'))launch.setAttribute('data-mouse','')
    }
    if(view!=='map')return
    const island=e.target.closest('.island')
    if(hoveredIsland===island)return
    hoveredIsland=island
    replayIsland(island)
    islandCue(island)
  })
  listen(root,'pointerout',e=>{
    if(hoveredIsland && !hoveredIsland.contains(e.relatedTarget))hoveredIsland=null
  })
  listen(root,'focusin',e=>{
    if(view==='map' && e.target.matches('button:focus-visible')){
      const island=e.target.closest('.island')
      replayIsland(island)
      islandCue(island)
    }
  })
  listen(root,'wheel',e=>{
    const map=e.target.closest('.islands')
    if(!map || !e.deltaY || e.ctrlKey || reducedMotion.matches || !e.cancelable) return
    e.preventDefault()
    const factor=e.deltaMode===1?18:e.deltaMode===2?map.clientHeight:1
    const speed=e.deltaY*factor/190
    coast(map,velocity*speed<0?speed:velocity+speed)
  })
  function releaseMap(flick=false){
    if(!grab) return
    const {map,id,time,speed}=grab
    if(flick && map.hasPointerCapture(id) && performance.now()-time<100) coast(map,speed)
    grab=null
    map.classList.remove('grabbing')
    if(map.hasPointerCapture(id)) map.releasePointerCapture(id)
  }
  listen(root,'pointerdown',e=>{
    if(view!=='map'||hidden||!e.isPrimary||e.button!==0) return
    stopGlide()
    if(e.pointerType==='touch')return replayIsland(e.target.closest('.island'))
    const map=e.target.closest('.islands')
    if(map) grab={map,id:e.pointerId,y:e.clientY,top:map.scrollTop,time:performance.now(),speed:0}
  })
  listen(window,'pointermove',e=>{
    if(!grab || grab.id!==e.pointerId) return
    if(!(e.buttons&1)) return releaseMap()
    const {map,id,y,top}=grab
    if(!map.hasPointerCapture(id)){
      if(Math.abs(y-e.clientY)<5) return
      map.setPointerCapture(id)
      map.classList.add('grabbing')
    }
    const now=performance.now()
    const before=map.scrollTop
    map.scrollTop=top+y-e.clientY
    const dt=Math.max(8,now-grab.time)
    grab.speed=.55*grab.speed+.45*(map.scrollTop-before)/dt
    grab.time=now
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    listen(window,type,e=>{ if(grab?.id===e.pointerId) releaseMap(type==='pointerup') })
  }
  function cancel(){
    fx?.cancelIntro?.()
    stopGlide()
    releaseMap()
    if(!drag) return
    const {slot,id,ghost}=drag
    drag=null
    slot.classList.remove('holding')
    ghost.remove()
    find('.projection').replaceChildren()
    if(slot.hasPointerCapture(id)) slot.releasePointerCapture(id)
  }
  // AC30: within 1.25 cells, prefer distance, then the current target, then row and column.
  const closer=(a,b)=>Math.abs(a[0]-b[0])>1e-6?a[0]<b[0]:a[1]!==b[1]?a[1]<b[1]:a[2]!==b[2]?a[2]<b[2]:a[3]<b[3]
  const within=([r,c],fy,fx)=>(fy-r)**2+(fx-c)**2<=1.5625+1e-6
  function resolve(fy,fx){
    const state=current(), row=Math.round(fy), col=Math.round(fx)
    if(preview(state,drag.index,row,col)) return [row,col]
    if(!drag.onBoard) return null
    let best=null,rank
    for(let r=row-1;r<=row+1;r++)for(let c=col-1;c<=col+1;c++){
      if(!within([r,c],fy,fx) || !preview(state,drag.index,r,c)) continue
      const next=[(fy-r)**2+(fx-c)**2,drag.target?.[0]===r&&drag.target?.[1]===c?0:1,r,c]
      if(!best || closer(next,rank)){best=[r,c];rank=next}
    }
    return best
  }
  function move(e,release=false){
    if(!drag || e.pointerId!==drag.id) return
    const {ghost,w,h,index,rect}=drag
    const unit=rect.width/8
    const x=e.clientX-w*unit/2
    // AC31: lift touch pieces clearly above the finger, but keep row eight reachable.
    const gap=Math.min(Math.min(84,Math.max(48,1.5*unit)),Math.max(0,innerHeight-rect.bottom-26))
    const y=e.clientY-h*unit/2-(e.pointerType==='touch'?h*unit/2+gap:0)
    const fy=(y-rect.top)/unit, fx=(x-rect.left)/unit
    const centerY=y+h*unit/2
    drag.onBoard=e.clientX>=rect.left && e.clientX<rect.right && centerY>=rect.top && centerY<rect.bottom
    ghost.style.translate=x+'px '+y+'px'
    // A release within 0.2 cells of the last preview keeps that legal target.
    const steady=release && drag.target && Math.hypot(fy-drag.fy,fx-drag.fx)<=.2 &&
      within(drag.target,fy,fx) && preview(current(),index,...drag.target)
    const target=steady?drag.target:resolve(fy,fx)
    drag.fy=fy
    drag.fx=fx
    // Keep the snapped light wave running while the resolved target is unchanged.
    if(target?.[0]===drag.target?.[0] && target?.[1]===drag.target?.[1]) return
    drag.target=target
    const hint=target && preview(current(),index,...target)
    drag.drop=hint?[index,...target]:null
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
        if(line){
          cell.className='lit'
          cell.style.setProperty('--step',hint.rows.includes(r)?c:r)
        }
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
    fx?.cancelIntro?.()
    // Stop the impact kick before measuring the next drop.
    for(const a of find('.well').getAnimations()) if(a.id==='clear-kick') a.cancel()
    const [w,h]=dimensions(p.shape)
    const rect=find('#board').getBoundingClientRect()
    const ghost=slot.firstElementChild.cloneNode(true)
    ghost.style.setProperty('--unit',rect.width/8+'px')
    ghost.classList.add('ghost')
    slot.classList.add('holding')
    slot.setPointerCapture(e.pointerId)
    root.append(ghost)
    drag={slot,index,w,h,ghost,rect,id:e.pointerId,startX:e.clientX,startY:e.clientY}
    if(e.pointerType==='touch') ripple(e.clientX,e.clientY)
    uiAudio.pickup?.()
    move(e)
  })
  listen(root,'pointermove',move)
  for(const type of ['pointercancel','lostpointercapture']) listen(root,type,e=>{
    if(drag?.id===e.pointerId) cancel()
  })
  listen(root,'pointerup',e=>{
    if(!drag || drag.id!==e.pointerId) return
    if(!drag.slot.hasPointerCapture(e.pointerId)) return cancel()
    move(e,true)
    const {drop,startX,startY,index}=drag
    const challenge=view==='level'
    // AC31: a touch must travel more than 3 CSS px before it can place a piece.
    const still=e.pointerType==='touch' && Math.hypot(e.clientX-startX,e.clientY-startY)<=3
    cancel()
    if(!drop || still){
      uiAudio.returnPiece?.()
      return
    }
    const color=current().tray[index].color
    const prior=Number(find('#score')?.dataset.shown??endless.score)
    finishRoll()
    const result=challenge?playLevel(level,...drop):place(endless,...drop,Math.random)
    if(!result) return
    if(challenge){
      level=result.run
      if(level.status==='won') campaign.passed[level.id-1]=true
    }else{
      const record=result.state.score>endless.best
      endless=result.state
      if(record) endless.newRecord=true
    }
    persist()
    paint(!current().over && current().tray.every(Boolean),true)
    if(!challenge) countUp(prior,endless.score)
    fx?.play({...result.event,color})
    if(!current().over && current().tray.every(Boolean)) uiAudio.deal?.()
    if(e.pointerType==='touch' && endless.sound && !reducedMotion.matches){
      const {rows,cols,streak}=result.event
      const kind=rows.length+cols.length>1 || streak>1?'combo':streak?'clear':'placement'
      try { platform.haptic?.(kind) } catch {} // Device feedback cannot block results.
    }
    if(current().over){
      const won=challenge && level.status==='won'
      // AC32: hold the blocked board for 2.5 s before Out of moves. Wins keep their timing.
      const delay=!won?2500:reducedMotion.matches?445:result.event.cleared.length?780:460
      showOutcome(challenge,delay)
    }
  })
  function showOutcome(challenge,delay){
    results()
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
    const lost=!challenge || level.status==='lost'
    if(lost){
      if(endless.sound) uiAudio.fail?.(delay/1000)
      notice=document.createElement('div')
      notice.className='no-moves'
      notice.setAttribute('role','status')
      notice.textContent='Out of moves'
      // Stay hidden through the pause in both motion modes.
      notice.style.opacity='0'
      find('.well').append(notice)
      const flash=notice.animate(calm?[{opacity:1},{opacity:1}]:[
        {opacity:0,scale:'.7'}, {opacity:1,scale:'1.07',offset:.14},
        {opacity:1,scale:'1',offset:.23},{opacity:1,scale:'1',offset:.9},
        {opacity:0,scale:'1'}
      ],{delay,duration:1100})
      const banner=notice
      flash.onfinish=()=>banner.remove()
      delay+=1100
    }
    const shade=find('.shade')
    reveal=shade.animate([
      {opacity:0,pointerEvents:'none'},
      {opacity:1,pointerEvents:'none'}
    ],{delay,duration:calm?1:115,fill:'backwards'})
    const show=reveal
    show.finished.then(()=>{
      if(reveal!==show) return
      if(challenge){
        shade.classList.add('presented')
        if(!hidden && endless.sound){
          if(lost) uiAudio.almost?.()
          else uiAudio.levelWin?.(level.id===LEVELS.length)
        }
      }
      else celebrate()
    },()=>{})
  }
  // CSS grid handles layout. Recreate transient layers on density changes.
  function resize(){
    cancel()
    silence()
    if(find('#board')) paint()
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
    syncAudio()
    if(hidden){releasePress();burst?.remove();cancel();silence();persist();m3?.pause()}
    else{resize();m3?.resume()}
  })
  home()
  launch.onReady?.(()=>{
    if(disposed) return
    unlocked=true
    syncAudio()
  })
  return ()=>{
    routes?.disconnect()
    disposed=true
    m3?.dispose()
    uiAudio.dispose()
    lifetime.abort()
    unsubscribe()
    cancel()
    silence()
    root.replaceChildren()
  }
}
