import {LEVELS} from './levels.js'
import {menuMarkup,outlineMarkup} from './menu.js'
import {fresh,preview,place,startLevel,playLevel} from './engine.js'
import {save,saveLevels,loadMatch3Endless,saveMatch3Endless,loadMatch3Levels,saveMatch3Levels} from './save.js'
import {createEffects} from './effects.js'
import {openMatch3,freshEndless,freshLevel,getMatch3Level,MATCH3_LEVELS} from './match3/index.js'
import {fmt,svg,btn,round,dimensions,piece,tile,sky,title} from './markup.js'
import {downloadPoster,showPoster} from './poster.js'
import {musicKey,musicModes,voiceKey,openedKey,loadSession} from './session.js'
import {shellUtilities,fitShell,resetShell} from './shell.js'
import {DRAG_HINT_KEY,M3_HINT_KEY,HINT_IDLE_MS,HINT_CLEANUP_MS,createHintStore,findBurstHint,mountBurstHint} from './hint.js'

export function mount(root,platform,launch={}){
  const {storage}=platform
  const clock=launch.clock ?? window
  let {bgm,voice,endless,firstEndless,campaign,level}=loadSession(storage)
  const dragHint=createHintStore(storage,DRAG_HINT_KEY)
  const m3Hint=createHintStore(storage,M3_HINT_KEY)
  let openedBefore=false
  try { openedBefore=storage.getItem(openedKey)==='yes' } catch {}
  const hasProgress=endless.best>0 || endless.score>0 || endless.board.some(Boolean) || campaign.passed.some(Boolean)
  if(hasProgress || (dragHint.read()===null && openedBefore)) dragHint.markDone()
  const musicIcon=()=>bgm==='off'?'quiet':'music'
  const musicButton=()=>round('music','Music '+bgm,musicIcon())
  const voiceButton=()=>round('voice',voice?'Voice on':'Voice off',voice?'voice':'voiceOff')
  const dotsButton=()=>'<button class="round" data-action="menu-tools" aria-label="Home controls" aria-controls="home-actions" aria-expanded="false">'+svg('dots')+'</button>'
  let view,drag,fx,reveal,hidden=false,disposed=false
  const uiAudio=launch.audio ?? platform.createAudio()
  hidden=Boolean(launch.hidden)
  let unlocked=false, grab=null
  let m3=null
  let m3Mode='level'
  let m3Endless=loadMatch3Endless(storage)
  let m3Campaign=loadMatch3Levels(storage) ?? {version:1,passed:Array(MATCH3_LEVELS.length).fill(false),active:null}
  let m3LevelId=1
  let mapGame='burst'
  let m3Ending=false
  let m3ResultSnapshot=null
  const HOME_MOTES=[
    [12,18,.42],[86,21,.34],[24,33,.28],[75,35,.46],[9,52,.30],
    [91,56,.38],[18,71,.44],[83,74,.26],[31,85,.32],[69,88,.40]
  ]
  let homeGame='burst', homeSwipe=null, swipeConsumed=false, swipeClearTimer=null
  const isM3Endless=()=>view==='match3' && m3Mode==='endless'
  const isM3Level=()=>view==='match3' && m3Mode==='level'
  const isM3CampaignScreen=()=>isM3Level() || (view==='map' && mapGame==='match3')
  function persistMatch3Levels(){ saveMatch3Levels(storage,m3Campaign) }
  const activeSound=()=>{
    if(isM3Endless() && m3Endless) return m3Endless.sound
    if(isM3CampaignScreen() && typeof m3Campaign.sound==='boolean') return m3Campaign.sound
    return endless.sound
  }
  const soundButton=()=>round('sound',activeSound()?'Sound on':'Sound off',activeSound()?'speaker':'mute')
  function persistMatch3Endless(){ if(m3Endless) saveMatch3Endless(storage,m3Endless) }
  function setMenuTools(open){ const t=find('[data-action=menu-tools]'); if(t) t.setAttribute('aria-expanded',String(Boolean(open))) }
  const placeholderButton=()=>'<button class="round placeholder" data-action="placeholder" aria-label="Coming soon" disabled>'+svg('placeholder')+'</button>'
  const switchButton=game=>game==='match3'
    ? '<button class="game-switch" data-action="switch-game" data-to="burst" data-back="" aria-label="Back to Burst Grid"><span class="disc">'+svg('chevronLeft')+'</span></button>'
    : '<button class="game-switch" data-action="switch-game" data-to="match3" aria-label="Switch to Burst Match"><span class="disc">'+svg('chevronRight')+'</span></button>'
  function applyHomeGame(next,announce=true){
    const target=next==='match3'?'match3':'burst'
    const changed=target!==homeGame
    homeGame=target
    const launch=find('.launch')
    if(!launch) return
    launch.dataset.game=homeGame
    launch.classList.remove('swiping')
    launch.removeAttribute('data-mouse')
    launch.style.setProperty('--m3',homeGame==='match3'?'1':'0')
    const heading=launch.querySelector('h1 span')
    if(heading) heading.textContent=homeGame==='match3'?'Burst Match':'Burst Grid'
    const outline=launch.querySelector('.mode.endless .mode-outline')
    if(outline) outline.innerHTML=outlineMarkup(homeGame==='match3'?'match3':'endless')
    for(const logo of launch.querySelectorAll('h1 picture[data-game]')){
      logo.classList.toggle('menu-logo',logo.dataset.game===homeGame)
    }
    const sw=launch.querySelector('.game-switch')
    if(sw){
      sw.dataset.to=homeGame==='match3'?'burst':'match3'
      if(homeGame==='match3') sw.setAttribute('data-back','')
      else sw.removeAttribute('data-back')
      sw.setAttribute('aria-label',homeGame==='match3'?'Back to Burst Grid':'Switch to Burst Match')
      sw.innerHTML='<span class="disc">'+svg(homeGame==='match3'?'chevronLeft':'chevronRight')+'</span>'
    }
    if(announce){
      const live=launch.querySelector('.sr-live')
      if(live) live.textContent=homeGame==='match3'?'Burst Match':'Burst Grid'
    }
    if(changed && !weakDevice && !reducedMotion.matches) replay(root,'pass')
  }
  function finishHomeSwipe(e,commit){
    if(!homeSwipe || homeSwipe.id!==e.pointerId) return
    const s=homeSwipe
    homeSwipe=null
    const launch=find('.launch')
    if(s.locked){
      try{ if(launch?.hasPointerCapture?.(e.pointerId)) launch.releasePointerCapture(e.pointerId) }catch{}
      launch?.classList.remove('swiping')
      if(commit){
        const dx=e.clientX-s.x
        const dt=Math.max(1,performance.now()-s.t)
        const threshold=Math.max(48,s.width*.18)
        const fast=Math.abs(dx)>=24 && Math.abs(dx)/dt>=.45
        if((Math.abs(dx)>=threshold || fast) && dx<0 && homeGame==='burst') applyHomeGame('match3')
        else if((Math.abs(dx)>=threshold || fast) && dx>0 && homeGame==='match3') applyHomeGame('burst')
        else applyHomeGame(homeGame,false)
      } else applyHomeGame(homeGame,false)
      if(swipeClearTimer!==null) clock.clearTimeout(swipeClearTimer)
      swipeClearTimer=clock.setTimeout(()=>{
        swipeConsumed=false
        swipeClearTimer=null
      },50)
    }
  }
  function syncAudio(){
    const enabled=unlocked && !hidden && activeSound()
    uiAudio.setSound(enabled)
    uiAudio.setVoice?.(voice)
    fx?.setVoice?.(voice)
    m3?.setVoice?.(voice)
    uiAudio.menu?.(enabled && bgm!=='off' && (view==='home'||view==='map'),bgm==='half' ? .5 : 1)
  }
  function unlock(){
    if(hidden || root.inert) return
    if(unlocked){
      if(activeSound()) uiAudio.prime?.()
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
  let hintTimer=null, hintHideTimer=null, hintNode=null
  function cancelHint(){
    if(hintTimer!==null){ clock.clearTimeout(hintTimer); hintTimer=null }
    if(hintHideTimer!==null){ clock.clearTimeout(hintHideTimer); hintHideTimer=null }
    hintNode?.remove()
    hintNode=null
  }
  function scheduleBurstHint(delayMs){
    cancelHint()
    if(!dragHint.shouldShow() || hidden || disposed || drag || find('.shade')) return
    const s=current()
    if(!s || s.over) return
    const moveOne=view==='endless' ? (s.score===0 && !s.board.some(Boolean)) : (view==='level' && s.moves.length===0)
    if(!moveOne) return
    hintTimer=clock.setTimeout(()=>{
      hintTimer=null
      if(disposed || hidden || drag || find('.shade') || (view!=='endless' && view!=='level')) return
      if(!dragHint.shouldShow()) return
      const state=current()
      if(!state || state.over) return
      const stillMoveOne=view==='endless' ? (state.score===0 && !state.board.some(Boolean)) : state.moves.length===0
      if(!stillMoveOne) return
      const target=findBurstHint(state,preview)
      if(!target) return
      const staticMode=reducedMotion.matches || weakDevice
      hintNode=mountBurstHint(root,target,{staticMode})
      if(!hintNode) return
      dragHint.markShown()
      if(!staticMode){
        hintHideTimer=clock.setTimeout(()=>{
          hintHideTimer=null
          hintNode?.remove()
          hintNode=null
        },HINT_CLEANUP_MS)
      }
    },delayMs)
  }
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
    cancelHint()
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
    fx.setVoice?.(voice)
  }
  const weakDevice=(navigator.deviceMemory??Infinity)<=2 || (navigator.hardwareConcurrency??Infinity)<=4
  let routes
  function screen(name,html){
    homeSwipe=null
    routes?.disconnect()
    routes=null
    cancel()
    silence()
    m3?.dispose()
    m3=null
    m3Ending=false
    m3ResultSnapshot=null
    poster=null
    view=name
    resetShell(root)
    root.className=name
    if((name==='map' || name==='home') && weakDevice) root.classList.add('still')
    root.innerHTML=sky(name)+html
    if(name==='home'){
      for(const logo of root.querySelectorAll('.launch h1 picture[data-game]')){
        logo.classList.toggle('menu-logo',logo.dataset.game===homeGame)
      }
    }
    if(name==='home' || name==='map'){
      if(weakDevice) for(const s of root.querySelectorAll('.menu-logo source')) s.remove()
      for(const logo of root.querySelectorAll('.menu-logo img')){
        logo.onerror=()=>logo.previousElementSibling?.remove()
      }
      if(!weakDevice){
        const dust=document.createElement('div')
        dust.className='wind'
        dust.setAttribute('aria-hidden','true')
        if(name==='home'){
          HOME_MOTES.forEach(([left,top,restO],i)=>{
            const mote=document.createElement('i')
            mote.style.cssText=`left:${left}%;top:${top}%;--delay:${Math.round(i*600/9)}ms;--rest-o:${restO}`
            dust.append(mote)
          })
        }else{
          for(let i=0;i<26;i++){
            const mote=document.createElement('i')
            mote.style.cssText=`left:${(i*47+9)%99}%;top:${(i*31+12)%98}%;--phase:-${i*.83}s;--speed:${4+i%6}s`
            dust.append(mote)
          }
        }
        root.append(dust)
        if(name==='home' && !reducedMotion.matches) root.classList.add('pass')
      }
    }
    syncAudio()
  }
  function home(){
    screen('home',menuMarkup(title(homeGame,true),sound()+musicButton()+voiceButton()+placeholderButton(),btn,dotsButton(),homeGame,switchButton(homeGame)))
    platform.addPrivacy?.(root)
    platform.addUpdateCheck?.(root,clock)
  }
  function match3(mode='level',levelId=null,resume=false){
    if(mode==='endless'){
      m3Mode='endless'
      if(!m3Endless){
        m3Endless={...freshEndless(Math.random,0),sound:endless.sound}
        persistMatch3Endless()
      }else if(typeof m3Endless.sound!=='boolean'){
        m3Endless={...m3Endless,sound:endless.sound}
        persistMatch3Endless()
      }
      const restoredLost=m3Endless.phase==='lost'
      view='match3'
      screen('match3',`<section class="m3 game-shell" data-mode="endless" data-has-tray="false">${shellUtilities({home:round('home','Home'),brand:'match3',tools:soundButton()+round('restart','Restart'),toolsClass:'m3-tools'})}<header class="m3-top"><strong class="level-title">ENDLESS</strong></header></section>`)
      root.classList.add('game-screen')
      m3=openMatch3(find('.m3'),{
        createAudio:platform.createAudio,
        sound:m3Endless.sound,
        voice,
        reducedMotion:reducedMotion.matches,
        still:weakDevice,
        clock,
        hint:restoredLost?null:m3Hint,
        mode:'endless',
        state:m3Endless,
        crownSvg:svg('crown'),
        onCommit:next=>{
          m3Endless={...next,sound:m3Endless?.sound ?? next.sound ?? endless.sound}
          persistMatch3Endless()
        },
        onLost:next=>{
          if(disposed || !isM3Endless()) return
          m3Ending=true
          m3Endless={...next,sound:m3Endless?.sound ?? next.sound ?? endless.sound}
          persistMatch3Endless()
          showOutcome(false,0,m3Endless,'match3')
        }
      })
      fitShell(root)
      m3.refit?.()
      if(restoredLost){
        results(m3Endless,'match3')
        celebrate(m3Endless)
      }
      return
    }
    const targetId=levelId ?? (resume && m3Campaign.active ? m3Campaign.active.levelId : 1)
    const cfg=getMatch3Level(targetId)
    if(!cfg || (cfg.id>1 && !m3Campaign.passed[cfg.id-2])) return
    m3Mode='level'
    m3LevelId=cfg.id
    view='match3'
    let initial
    if(resume && m3Campaign.active && m3Campaign.active.levelId===cfg.id){
      initial=m3Campaign.active
    }else{
      initial=freshLevel(cfg,Math.random)
      m3Campaign={...m3Campaign,active:initial}
      persistMatch3Levels()
    }
    screen('match3',`<section class="m3 game-shell" data-has-tray="false">${shellUtilities({home:round('home','Home'),brand:'match3',tools:soundButton()+round('restart','Restart'),toolsClass:'m3-tools'})}<header class="m3-top"><strong class="level-title">LEVEL ${cfg.id}</strong></header></section>`)
    root.classList.add('game-screen')
    m3=openMatch3(find('.m3'),{
      createAudio:platform.createAudio,
      sound:activeSound(),
      voice,
      reducedMotion:reducedMotion.matches,
      still:weakDevice,
      clock,
      hint:cfg.id===1?m3Hint:null,
      mode:'level',
      level:cfg,
      state:initial,
      intro:!resume,
      isFinal:cfg.id===MATCH3_LEVELS.length,
      onCommit(nextState){
        if(!nextState) return
        if(nextState.phase==='complete'){
          const passed=m3Campaign.passed.slice()
          passed[cfg.id-1]=true
          m3Campaign={...m3Campaign,passed,active:null}
        }else if(nextState.phase==='lost'){
          m3Campaign={...m3Campaign,active:null}
        }else{
          m3Campaign={...m3Campaign,active:nextState}
        }
        persistMatch3Levels()
      },
      onNext:cfg.id<MATCH3_LEVELS.length?()=>match3('level',cfg.id+1,false):null,
      onMap:()=>map('match3')
    })
    fitShell(root)
  }
  function map(game='burst'){
    mapGame=game==='match3'?'match3':'burst'
    const x=i=>50+29*Math.sin(i*1.33)
    // Interleave three fixed dash patterns. Non-scaling strokes keep the
    // 14px spacing and round caps even on wide or resized maps.
    const route=i=>{
      const curve=`M${x(i)} 100 Q${x(i)} 28 ${x(i+1)} 0`
      return [0,1,2].map(j=>`<g stroke-dashoffset="${-14*j}">
        ${[13,9,5].map(width=>`<path vector-effect="non-scaling-stroke" stroke-width="${width}" d="${curve}"/>`).join('')}
      </g>`).join('')
    }
    if(game==='match3'){
      const next=m3Campaign.passed.indexOf(false)
      const selected=m3Campaign.active ? m3Campaign.active.levelId : next===-1 ? MATCH3_LEVELS.length : next+1
      const islands=MATCH3_LEVELS.map((lvl,i)=>{
        const passed=m3Campaign.passed[i]
        const locked=i>0 && !m3Campaign.passed[i-1]
        const trail=i===MATCH3_LEVELS.length-1?'':`<svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${route(i)}</svg>`
        const sparks=locked?'':Array.from({length:14},(_,j)=>
          `<i aria-hidden="true" class="spark" style="--angle:${j*360/14}deg;--lag:${j%4*65}ms;--reach:${81+j%3*12}"></i>`
        ).join('')
        const crown=lvl.boss?`<span class="boss-crown" aria-hidden="true">${svg('crown')}</span>`:''
        const cls=[i+1===selected?'selected':'',lvl.boss?'boss':''].filter(Boolean).join(' ')
        return `<div class="stage">${trail}<div class="island" style="left:${x(i)}%">
          <button aria-label="Level ${lvl.id}" data-m3-stage="${lvl.id}"${lvl.boss?' data-boss="true"':''} ${locked?'disabled':''}
            class="${cls}"><span class="face">${lvl.id}${locked?svg('lock'):passed?svg('check'):''}${crown}</span></button><i aria-hidden="true" class="thruster"></i>${sparks}</div></div>`
      }).reverse().join('')
      view='map'
      screen('map',`<header>${round('home','Home')}${musicButton()}${title('match3')}${soundButton()}</header>
        <div class="islands">${islands}</div>${m3Campaign.active?btn('m3resume','Resume'):btn('m3start','▶  Play Level '+selected,'action','Play Level '+selected)}`)
      find('[data-action="m3start"]')?.setAttribute('data-start',String(selected))
      find('.selected')?.scrollIntoView({block:'center'})
      if(weakDevice)return
      routes=new IntersectionObserver(entries=>{
        for(const {target,isIntersecting} of entries)target.classList.toggle('visible',isIntersecting)
      },{root:find('.islands')})
      for(const trail of root.querySelectorAll('.trail'))routes.observe(trail)
      return
    }
    const next=campaign.passed.indexOf(false)
    const selected=level?.status==='playing'?level.id:next===-1?LEVELS.length:next+1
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
    if(node===root) void node.offsetWidth
    else void getComputedStyle(node.firstElementChild || node).animationName
    node.classList.add(name)
  }
  listen(root,'animationend',e=>{
    if(e.animationName==='prize-burst') e.target.closest('.shade')?.classList.add('rested')
    if(e.animationName==='magic-ring')e.target.classList.remove('lit')
  })
  function start(id){
    level=startLevel(id)
    play('level',true)
  }
  function play(name,intro=false){
    const isLevel=name==='level'
    screen(name,`<section class="play game-shell" data-has-tray="true">${shellUtilities({home:round('home','Home'),brand:'burst',tools:sound()+round('restart','Restart')})}<header>${isLevel?'<strong class="level-title">Level '+level.id+'</strong>':
        '<small>'+svg('crown')+svg('crown')+' <span id="best"></span></small><strong id="score"><span></span><i aria-hidden="true"></i></strong>'}${isLevel?'<div class="progress">Lines <b id="line-progress"></b><div class="meter"></div></div>':''}</header>
      <div class="well"><div id="board"></div><div id="overlay"></div><div class="projection"></div></div>
      <div class="tray"></div></section>`)
    root.classList.add('game-screen')
    paint(!current().over,true)
    connect()
    if(!isLevel) firstEndless=false
    const willIntro=Boolean(intro && !current().over && !reducedMotion.matches && !weakDevice && fx?.intro)
    if(willIntro) fx.intro(tile)
    persist()
    if(!current().over){
      scheduleBurstHint((willIntro?1200:0)+HINT_IDLE_MS)
    }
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
      fitShell(root)
    }
    else{
      find('#score span').textContent=fmt(s.score)
      find('#best').textContent=fmt(s.best)
      fitShell(root)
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
  function modal(html,outcome=null){
    cancel()
    cancelHint()
    m3?.cancelHint?.()
    find('.play,.m3').inert=true
    root.insertAdjacentHTML('beforeend',`<section class="shade"><div role="dialog" aria-modal="true">${html}</div></section>`)
    const shade=find('.shade')
    shade.classList.toggle('still',weakDevice)
    if(outcome==='finish'){
      // Results reveal their own state through the finish styles.
    }else if(outcome==='restart' || (view==='match3' && !outcome) || (!isM3Endless() && view!=='match3' && !current().over)){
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
    const run=m3ResultSnapshot ?? endless
    total.textContent=fmt(run.score)
    if(run.newRecord===true && run.score===run.best) crown(total.parentElement)
  }
  function crown(panel){
    if(panel.classList.contains('record')) return
    panel.classList.add('record')
    panel.querySelector('span').innerHTML=svg('crown')+' New best!'
  }
  function celebrate(snapshot=m3ResultSnapshot ?? endless){
    const finish=find('.finish')
    if(!finish) return
    finish.classList.add('covered')
    if(hidden) return
    finish.classList.add('entered')
    const panel=find('.stats p')
    const total=panel.querySelector('b')
    const target=snapshot.score
    const record=snapshot.newRecord===true && target===snapshot.best
    prizeAudio=platform.createAudio()
    prizeAudio.setSound(snapshot.sound)
    if(matchMedia('(prefers-reduced-motion: reduce)').matches || weakDevice){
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
  function results(snapshot=endless,kind='burst'){
    const peek=btn('peek',svg('eye'),'round peek','Peek at board').replace('<button','<button aria-pressed="false"')
    const win=level?.status==='won'
    const final=win&&level.id===LEVELS.length
    const homeButton=round('home','Home')
    if(kind==='match3' || view==='endless'){
      const run=kind==='match3'?snapshot:endless
      m3ResultSnapshot=kind==='match3'?run:null
      // Prepare locally so the share gesture need not wait for PNG encoding.
      poster=downloadPoster(run,kind).catch(()=>null)
      const action=platform.nativeShare || matchMedia('(max-width: 600px), (pointer: coarse)').matches
        ?btn('share','Share Score','action alt')
        :btn('download','Share Score','action alt','Share Score')
      const cells=kind==='match3'
        ?run.board.map(cell=>`<span class="m3-mini" data-family="${cell.family}" data-tier="${cell.tier}" style="background-position:${cell.family*25}% ${cell.tier===2?100:0}%"></span>`).join('')
        :run.board.map(tile).join('')
      const again=kind==='match3'?'m3again':'again'
      const gridClass=kind==='match3'?' m3-final-grid':''
      modal(`<h2><span>Game over</span></h2>
        <div class="stats"><p><span>Score</span><b>0</b></p>
        <p>Best ${svg('crown')}<b>${fmt(run.best)}</b></p></div>
        <div class="final-grid${gridClass}">${cells}</div>
        <div class="actions">${btn(again,svg('restart')+'Play Again','action','Play again')}${action}</div>${homeButton}${peek}`,'finish')
      find('.stats').style.setProperty('--digits',fmt(run.best).length)
      const shade=find('.shade')
      shade.classList.add('finish')
      shade.dataset.kind=kind
    }
    else modal(`<h2>${final?'Campaign complete!':win?'Level passed!':'Level failed'}</h2>
      ${win&&!final?btn('next','Next level'):''}${btn('retry','Retry')}${btn('levels','Map','action alt')}${homeButton}${peek}`)
  }
  async function share(button){
    const kind=find('.shade')?.dataset.kind==='match3'?'match3':'burst'
    const snapshot=kind==='match3'?(m3ResultSnapshot ?? m3Endless):endless
    button.disabled=true
    try{
      const blob=await poster || await downloadPoster(snapshot,kind)
      if(!blob||!button.isConnected) return
      if(button.dataset.action==='download') return platform.savePng(blob)
      const result=await platform.sharePng(blob).catch(()=>'unavailable')
      if(result==='unavailable' && button.isConnected) showPoster(root,platform,lifetime.signal,snapshot.score,blob)
    }finally{button.disabled=false}
  }
  // Exercise the real scoring and effect paths on an isolated example board.
  // A spare piece prevents a refill and keeps the live deal stream untouched.
  listen(root,'playtest-preview',({detail})=>{
    cancelHint()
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
  listen(root,'pointerdown',()=>{fx?.cancelPreview?.();cancelHint()})
  listen(root,'keydown',()=>fx?.cancelPreview?.())
  listen(root,'pointerdown',unlock)
  listen(window,'keydown',unlock)
  listen(window,'keydown',cancelHint)
  root.addEventListener('click',e=>{
    if(!swipeConsumed) return
    swipeConsumed=false
    if(swipeClearTimer!==null){ clock.clearTimeout(swipeClearTimer); swipeClearTimer=null }
    e.stopImmediatePropagation()
    e.preventDefault()
  },{capture:true,signal:lifetime.signal})
  listen(root,'click',e=>{
    // Disabled stage buttons pass pointer events to their island. Native
    // scrolling and captured map drags do not click the island.
    const locked=e.target.closest('.island')?.querySelector('button:disabled .face')
    if(locked && !hidden){
      if(activeSound())uiAudio.locked?.()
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
    if(b.dataset.action!=='sound' && !hidden && activeSound()) uiAudio.click?.()
    if(b.dataset.stage){
      const id=Number(b.dataset.stage)
      if(id===level?.id && level.status==='playing') play('level')
      else start(id)
      return
    }
    if(b.dataset.m3Stage){
      const id=Number(b.dataset.m3Stage)
      match3('level',id,m3Campaign.active?.levelId===id)
      return
    }
    switch(b.dataset.action){
      case 'peek': {
        const on=find('.shade').classList.toggle('peeking')
        b.setAttribute('aria-pressed',String(on))
        if(on){fitShell(root);m3?.refit?.()}
        break
      }
      case 'home':
        if(view==='endless' && endless.over){
          firstEndless=true
          endless=fresh(Math.random,endless.best,endless.sound)
          persist()
        }
        if(isM3Endless() && m3Endless?.phase==='lost'){
          m3Endless={...freshEndless(Math.random,m3Endless.best),sound:m3Endless.sound}
          persistMatch3Endless()
        }
        home()
        break
      case 'menu-tools':
        b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'))
        break
      case 'voice':
        voice=!voice
        try { storage.setItem(voiceKey,voice?'on':'off') } catch {}
        syncAudio()
        b.setAttribute('aria-label',voice?'Voice on':'Voice off')
        b.innerHTML=svg(voice?'voice':'voiceOff')
        break
      case 'music':
        bgm=musicModes[(musicModes.indexOf(bgm)+1)%musicModes.length]
        try { storage.setItem(musicKey,bgm) } catch {}
        syncAudio()
        b.setAttribute('aria-label','Music '+bgm)
        b.innerHTML=svg(musicIcon())
        break
      case 'sound':
        if(isM3Endless() && m3Endless){
          m3Endless={...m3Endless,sound:!m3Endless.sound}
          m3?.setSound(m3Endless.sound)
          syncAudio()
          if(m3Endless.sound) uiAudio.click?.()
          b.setAttribute('aria-label',m3Endless.sound?'Sound on':'Sound off')
          b.innerHTML=svg(m3Endless.sound?'speaker':'mute')
          persistMatch3Endless()
        }else if(isM3CampaignScreen()){
          const nextSound=!activeSound()
          m3Campaign={...m3Campaign,sound:nextSound}
          m3?.setSound(nextSound)
          syncAudio()
          if(nextSound) uiAudio.click?.()
          b.setAttribute('aria-label',nextSound?'Sound on':'Sound off')
          b.innerHTML=svg(nextSound?'speaker':'mute')
          persistMatch3Levels()
        }else{
          endless={...endless,sound:!endless.sound}
          fx?.setSound(endless.sound)
          m3?.setSound(endless.sound)
          syncAudio()
          if(endless.sound) uiAudio.click?.()
          b.setAttribute('aria-label',endless.sound?'Sound on':'Sound off')
          b.innerHTML=svg(endless.sound?'speaker':'mute')
          persist()
        }
        break
      case 'endless': if(homeGame==='match3') match3('endless'); else play('endless',firstEndless); break
      case 'levels': map(homeGame); break
      case 'switch-game': setMenuTools(false); applyHomeGame(b.dataset.to); break
      case 'm3start': match3('level',Number(b.dataset.start)||1,false); break
      case 'm3resume': match3('level',m3Campaign.active?.levelId||1,true); break
      case 'match3': match3('level',1,false); break
      case 'start': start(Number(b.dataset.start)); break
      case 'resume': play('level'); break
      case 'next': start(level.id+1); break
      case 'retry': start(level.id); break
      case 'restart':
        if(isM3Endless() && (m3Ending || m3Endless?.phase==='lost')) break
        if(isM3Level() && !m3Campaign.active) break
        modal('<h2>Restart?</h2>'+btn(view==='level'?'retry':isM3Endless()?'m3again':view==='match3'?'m3restart':'again','Restart')+btn('cancel','Cancel','action alt'),'restart')
        break
      case 'cancel': find('.shade').remove(); find('.play,.m3').inert=false; break
      case 'm3restart': {
        find('.shade')?.remove()
        find('.m3').inert=false
        const cfg=getMatch3Level(m3LevelId)
        if(cfg && isM3Level()){
          const freshState=freshLevel(cfg,Math.random)
          m3Campaign={...m3Campaign,active:freshState}
          persistMatch3Levels()
          m3?.restart(freshState)
        }else{
          m3?.restart()
        }
        break
      }
      case 'm3again':
        if(isM3Endless()){
          m3Ending=false
          cancel()
          silence()
          m3ResultSnapshot=null
          const best=m3Endless?.best ?? 0
          m3Endless={...freshEndless(Math.random,best),sound:m3Endless?.sound ?? endless.sound}
          persistMatch3Endless()
          find('.shade').remove()
          find('.m3').inert=false
          fitShell(root)
          if(m3){
            m3.restart(m3Endless)
            m3.refit?.()
          }else match3('endless')
        }
        break
      case 'again': endless=fresh(Math.random,endless.best,endless.sound); play('endless',true); break
      case 'download':
      case 'share': share(b); break
    }
  })

  listen(document,'click',e=>{
    if(view!=='home') return
    const top=find('.launch .top')
    if(top && !e.composedPath().includes(top)) setMenuTools(false)
  })
  listen(document,'focusin',e=>{
    if(view!=='home') return
    const top=find('.launch .top')
    if(top && !top.contains(e.target)) setMenuTools(false)
  })
  listen(document,'keydown',e=>{
    if(view!=='home') return
    if(e.key==='Escape'){
      const t=find('[data-action=menu-tools]')
      if(t?.getAttribute('aria-expanded')==='true'){
        setMenuTools(false)
        t.focus()
      }
      return
    }
    if(hidden || find('.shade') || document.querySelector('dialog[open]')) return
    if(e.key!=='ArrowRight' && e.key!=='ArrowLeft') return
    if(find('[data-action=menu-tools]')?.getAttribute('aria-expanded')==='true') return
    if(e.target?.closest?.('input,select,textarea,[contenteditable],#playtest,.top')) return
    if(document.activeElement?.closest?.('input,select,textarea,[contenteditable],#playtest,.top')) return
    if(e.key==='ArrowRight' && homeGame!=='match3'){
      e.preventDefault()
      applyHomeGame('match3')
    } else if(e.key==='ArrowLeft' && homeGame!=='burst'){
      e.preventDefault()
      applyHomeGame('burst')
    }
  })
  listen(root,'pointerdown',e=>{
    if(view!=='home' || hidden) return
    if(!e.isPrimary){
      if(homeSwipe) finishHomeSwipe({pointerId:homeSwipe.id},false)
      return
    }
    if(e.button!==0) return
    if(e.target.closest('.top,.game-switch,.privacy-link,[class^=update],.shade,dialog')) return
    swipeConsumed=false
    const launch=find('.launch')
    if(!launch) return
    homeSwipe={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),locked:false,width:launch.clientWidth||innerWidth,startGame:homeGame}
  })
  listen(window,'pointermove',e=>{
    if(!homeSwipe || homeSwipe.id!==e.pointerId || view!=='home') return
    const launch=find('.launch')
    if(!launch){ homeSwipe=null; return }
    const dx=e.clientX-homeSwipe.x, dy=e.clientY-homeSwipe.y
    if(!homeSwipe.locked){
      if(Math.hypot(dx,dy)<10) return
      if(Math.abs(dx)>1.5*Math.abs(dy)){
        homeSwipe.locked=true
        swipeConsumed=true
        releasePress()
        launch.classList.add('swiping')
        try{ launch.setPointerCapture?.(e.pointerId) }catch{}
      } else {
        homeSwipe=null
        return
      }
    }
    if(!reducedMotion.matches && !weakDevice){
      const span=Math.max(120,homeSwipe.width*.35)
      const progress=homeSwipe.startGame==='burst'
        ? Math.min(1,Math.max(0,-dx/span))
        : Math.min(1,Math.max(0,1-dx/span))
      launch.style.setProperty('--m3',progress.toFixed(3))
    }
  })
  listen(window,'pointerup',e=>finishHomeSwipe(e,true))
  listen(window,'pointercancel',e=>finishHomeSwipe(e,false))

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
    ripple(e.clientX,e.clientY,b.matches('.levels,[data-stage],[data-m3-stage],.action:not(.alt)'))
  })

  // Touch uses native momentum scrolling. Capture a mouse only once it
  // has travelled far enough to distinguish a grab from a stage click.
  let glide,velocity=0
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion.addEventListener?.('change',cancelHint,{signal:lifetime.signal})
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
    if(!island || hidden || !unlocked || !activeSound() || grab || velocity)return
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
    cancelHint()
    dragHint.markDone()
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
  function showOutcome(challenge,delay,snapshot=endless,kind='burst'){
    results(snapshot,kind)
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
    const lost=!challenge || level.status==='lost'
    if(lost){
      if(kind==='match3'?snapshot.sound:endless.sound) uiAudio.fail?.(delay/1000)
      notice=document.createElement('div')
      notice.className='no-moves'
      notice.setAttribute('role','status')
      notice.textContent='Out of moves'
      notice.style.fontFamily=getComputedStyle(root).fontFamily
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
      if(kind==='match3') m3Ending=false
      if(challenge){
        shade.classList.add('presented')
        if(!hidden && endless.sound){
          if(lost) uiAudio.almost?.()
          else uiAudio.levelWin?.(level.id===LEVELS.length)
        }
      }
      else celebrate(snapshot)
    },()=>{})
  }
  // CSS grid handles layout. Recreate transient layers on density changes.
  function resize(){
    cancel()
    silence()
    if(find('#board')) paint()
    else{
      fitShell(root)
      m3?.refit?.()
    }
    connect()
  }
  listen(window,'resize',resize)
  document.fonts?.ready?.then(()=>{
    if(disposed || !find('.game-shell')) return
    fitShell(root)
    m3?.refit?.()
    if(view==='endless' && find('#score')) maskScore(find('#score'))
  })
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
    if(hidden){
      releasePress();burst?.remove();cancel();silence()
      if(isM3Endless()) persistMatch3Endless()
      else if(isM3Level() && m3Campaign.active) persistMatch3Levels()
      else if(view==='endless' || view==='level') persist()
      m3?.pause()
    }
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
    if(swipeClearTimer!==null){ clock.clearTimeout(swipeClearTimer); swipeClearTimer=null }
    homeSwipe=null
    swipeConsumed=false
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
