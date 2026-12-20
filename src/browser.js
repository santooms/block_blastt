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
    if(choice==='now') location.reload()
    else if(choice==='later') offer.remove()
  }
  document.body.append(offer)
}
addEventListener('burst-update',offerUpdate)
if(!import.meta.desktop) platform.registerOffline?.()

const intro=document.querySelector('#intro')
const clip=intro.querySelector('video')
let fadeFrame
let transition=false
function fade(){
  const remaining=clip.duration-clip.currentTime
  if(remaining<1.5){
    const t=Math.max(0,remaining/1.5)
    clip.volume=t*t*(3-2*t)
  }
  fadeFrame=requestAnimationFrame(fade)
}
function start(){
  if(!intro.isConnected)return
  cancelAnimationFrame(fadeFrame)
  intro.remove()
  clip.pause()
  clip.removeAttribute('src')
  clip.load()
  const app=document.querySelector('#app')
  mount(app,platform)
  if(import.meta.android || import.meta.desktopRelease) installLayout(app)
  else installPlaytest(app)
}
platform.connect?.(start)
intro.onclick=()=>{
  intro.querySelector('span').hidden=true
  intro.setAttribute('aria-label','Skip intro')
  intro.onclick=start
  clip.play().catch(start)
}
clip.onerror=start
clip.onended=()=>{
  if(transition) return start()
  // Reuse the element authorized by the first tap for mobile playback.
  transition=true
  clip.src='./art/video/intro transition.mp4'
  clip.play().then(()=>{
    if(intro.isConnected) fade()
  }).catch(start)
}
clip.src='./art/video/intro.mp4'
