import {installLayout,installPlaytest} from './playtest.js'
import {mount} from './main.js'
import {createPlatform} from './platform.js'

// The Android bundler injects the native adapter and removes the browser-only branch.
const platform=import.meta.android?createAndroidPlatform():createPlatform()
// AC37: offer a newly installed version without forcing it. Later keeps playing this version.
function offerUpdate(){
  if(document.querySelector('.update-offer')) return
  const intro=document.querySelector('#intro')
  if(intro){
    // Wait for the main menu: show the offer only after the launch intro is gone.
    new MutationObserver((_,watch)=>{
      if(intro.isConnected) return
      watch.disconnect()
      offerUpdate()
    }).observe(intro.parentNode,{childList:true})
    return
  }
  const offer=document.createElement('div')
  offer.className='update-offer'
  offer.setAttribute('role','status')
  offer.innerHTML='<p>New update available</p><div><button class="action" data-update="now">Update</button>'+
    '<button class="action alt" data-update="later">Later</button></div>'
  offer.onclick=e=>{
    const choice=e.target.closest('[data-update]')?.dataset.update
    if(choice==='now'){
      e.target.closest('button').disabled=true
      platform.applyUpdate ? platform.applyUpdate() : location.reload()
    } else if(choice==='later') offer.remove()
  }
  document.body.append(offer)
}
addEventListener('burst-update',offerUpdate)
if(!import.meta.desktop) platform.registerOffline?.()
if(!import.meta.android && !import.meta.desktop){
  platform.addUpdateCheck=(root,clock=window)=>{
    const button=document.createElement('button')
    button.type='button'
    button.className='update-check'
    button.setAttribute('aria-label','Check for update')
    button.title='Check for update'
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66L20 9M20 4v5h-5"/></svg>'
    const status=document.createElement('div')
    status.className='update-status'
    status.setAttribute('role','status')
    status.setAttribute('aria-live','polite')
    status.hidden=true
    let clearTimer=null
    function showStatus(text){
      if(clearTimer!==null){ clock.clearTimeout(clearTimer); clearTimer=null }
      if(!status.isConnected) return
      if(!text){ status.hidden=true; status.textContent=''; return }
      status.textContent=text
      status.hidden=false
      clearTimer=clock.setTimeout(()=>{
        clearTimer=null
        if(!status.isConnected) return
        status.hidden=true
        status.textContent=''
      },3000)
    }
    button.onclick=async()=>{
      if(button.disabled) return
      button.disabled=true
      button.setAttribute('aria-busy','true')
      button.classList.add('checking')
      showStatus('')
      let result='offline'
      try {
        result=await platform.checkForUpdate({clock})
      } catch {
        result='offline'
      } finally {
        if(button.isConnected){
          button.disabled=false
          button.removeAttribute('aria-busy')
          button.classList.remove('checking')
        }
      }
      if(!button.isConnected || result==='update') return
      const message=result==='current' ? 'Up to date'
        : result==='downloading' ? 'Downloading update…'
        : result==='unsupported' ? (!window.isSecureContext ? 'Updates need HTTPS' : 'Updates unavailable')
        : navigator.onLine===false ? 'Offline' : 'Could not check'
      showStatus(message)
    }
    root.append(button,status)
  }
}

const intro=document.querySelector('#intro')
const REQUIRE_TAP_TO_START=false
const [developer,transition]=intro.querySelectorAll('video')
const audio=platform.createAudio()
audio.warm?.()
const app=document.querySelector('#app')
const warm=['scenery.webp','endless.png','levels.png','burst-grid.png']
if(matchMedia('(prefers-reduced-motion: no-preference)').matches) warm.push('burst-grid.webp')
const ready=Promise.allSettled(warm.map(file=>{
  const image=new Image()
  image.src='./art/'+file
  return image.decode()
}))
let warmTiles
ready.then(()=>{
  warmTiles=['./art/tiles.webp','./art/burst-match.webp','./art/burst-match-top.webp','./art/match3-discs.png'].map(src=>{
    const img=new Image()
    img.src=src
    img.decode().catch(()=>{})
    return img
  })
})

function launch(clock){
  let active=developer, waiting=REQUIRE_TAP_TO_START
  let hidden=document.hidden, gesture=false, press, attempt=0
  let watchdog, fadeFrame, lastTime
  const stopWatching=platform.onVisibility(visible=>{
    if(!active || hidden===!visible) return
    hidden=!visible
    if(hidden){
      attempt++
      clock.clearTimeout(watchdog)
      cancelAnimationFrame(fadeFrame)
      active.pause()
    } else if(!waiting) play()
  })
  function release(video){
    video.onerror=video.onended=video.ontimeupdate=null
    video.pause()
    video.removeAttribute('src')
    video.load()
  }
  function finish(failed=false){
    if(!active) return
    active=null
    attempt++
    stopWatching()
    clock.clearTimeout(watchdog)
    cancelAnimationFrame(fadeFrame)
    developer.pause()
    transition.pause()
    intro.disabled=true
    app.inert=true
    let startMusic, deadline, observer
    mount(app,platform,{audio,hidden,onReady:start=>{startMusic=start}})
    if(import.meta.android || import.meta.desktopRelease) installLayout(app)
    else installPlaytest(app)
    function reveal(){
      if(!intro.isConnected) return
      clock.clearTimeout(deadline)
      observer?.disconnect()
      intro.remove()
      release(developer)
      release(transition)
      app.inert=false
      if(gesture || import.meta.android) startMusic()
    }
    if(failed) return reveal()
    deadline=clock.setTimeout(reveal,500)
    ready.then(()=>{
      if(!intro.isConnected) return
      // Reveal at the next layout after decoding, even with a paused animation clock.
      observer=new ResizeObserver(reveal)
      observer.observe(app)
    })
  }
  function fade(){
    if(active!==transition || hidden) return
    const remaining=transition.duration-transition.currentTime
    if(remaining<1.5){
      const t=Math.max(0,remaining/1.5)
      transition.volume=t*t*(3-2*t)
    }
    fadeFrame=requestAnimationFrame(fade)
  }
  function play(){
    if(hidden) return
    const video=active, id=++attempt
    function arm(){
      lastTime=video.currentTime
      clock.clearTimeout(watchdog)
      watchdog=clock.setTimeout(()=>{
        if(id!==attempt) return
        if(video.currentTime>lastTime) arm()
        else finish(true)
      },5000)
    }
    arm()
    video.ontimeupdate=()=>{
      if(id===attempt && video.currentTime>lastTime) arm()
    }
    video.muted=!(import.meta.android || gesture)
    const show=()=>{
      if(id!==attempt || video!==transition || !developer.hasAttribute('src')) return
      developer.hidden=true
      release(developer)
    }
    if(video===transition && video.requestVideoFrameCallback) video.requestVideoFrameCallback(show)
    video.play().then(()=>{
      if(id!==attempt || video!==transition) return
      fade()
      if(!video.requestVideoFrameCallback && video.readyState>=2){
        requestAnimationFrame(()=>requestAnimationFrame(show))
      }
    }).catch(()=>{if(id===attempt) finish(true)})
  }
  function advance(video){
    if(!active || video!==active) return
    if(video===transition) return finish()
    active=transition
    attempt++
    developer.pause()
    intro.setAttribute('aria-label','Skip transition')
    play()
  }
  intro.onpointerdown=()=>{press=active}
  intro.onpointercancel=()=>{press=null}
  intro.onkeydown=event=>{
    if(event.key!=='Enter' && event.key!==' ') return
    if(event.repeat) event.preventDefault()
    else press=active
  }
  intro.onclick=event=>{
    if(!active) return
    if(event.isTrusted){
      gesture=true
      audio.prime()
    }
    const stage=press ?? active
    press=null
    if(waiting){
      waiting=false
      intro.querySelector('span').hidden=true
      intro.setAttribute('aria-label','Skip intro')
      play()
    } else advance(stage)
  }
  platform.connect?.(()=>finish(true))
  for(const video of [developer,transition]){
    video.onerror=()=>finish(true)
    video.onended=()=>advance(video)
  }
  developer.src='./art/video/intro.mp4'
  transition.src='./art/video/intro transition.mp4'
  if(waiting){
    intro.querySelector('span').hidden=false
    intro.setAttribute('aria-label','Play intro')
  } else play()
}
launch(window)
