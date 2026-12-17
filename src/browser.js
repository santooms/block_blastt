import {mount} from './main.js'
import {createPlatform} from './platform.js'

const platform=createPlatform()
platform.registerOffline()

const intro=document.querySelector('#intro')
const clip=intro.querySelector('video')
function start(){
  if(!intro.isConnected)return
  intro.remove()
  clip.pause()
  clip.removeAttribute('src')
  clip.load()
  mount(document.querySelector('#app'),platform)
}
intro.onclick=start
clip.onended=clip.onerror=start
clip.src='./gemini_generated_video_3710bebe.mp4'
clip.play().catch(start)
