import {installPlaytest} from './playtest.js'
import {mount} from './main.js'
import {createPlatform} from './platform.js'

const platform=createPlatform()
platform.registerOffline()

const intro=document.querySelector('#intro')
const clip=intro.querySelector('video')
let fadeFrame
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
  installPlaytest(app)
}
intro.onclick=()=>{
  intro.querySelector('span').hidden=true
  intro.setAttribute('aria-label','Skip intro')
  intro.onclick=start
  fade()
  clip.play().catch(start)
}
clip.onended=clip.onerror=start
clip.src='./gemini_generated_video_3710bebe.mp4'
