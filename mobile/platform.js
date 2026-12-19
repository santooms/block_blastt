import {App} from '@capacitor/app'
import {registerPlugin} from '@capacitor/core'
import {createPlatform} from '../src/platform.js'
import privacy from './privacy.html'

const poster=registerPlugin('ScorePoster')
function png(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve({data:reader.result.split(',')[1]})
    reader.onerror=()=>reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function addPrivacy(root){
  // Capacitor hands external HTTPS navigation to Android's browser.
  const link=document.createElement('a')
  link.href='https://santooms.github.io/burst-grid-privacy/privacy.html'
  link.rel='noreferrer'
  link.textContent='Privacy'
  link.style.cssText='position:absolute;bottom:4px;left:4px;z-index:5;padding:10px;background:#001646de;color:white;font:14px sans-serif;border-radius:14px;text-decoration:none'
  link.onclick=event=>{
    if(!navigator.onLine) event.preventDefault()
    // Android may have no browser, or a connection without internet access.
    // Keep a readable copy available even if the browser cannot load the page.
    const dialog=document.createElement('dialog')
    dialog.style.cssText='max-width:min(90vw,440px);max-height:85dvh;overflow:auto;background:#081c46;color:white;font:16px/1.4 sans-serif;border:1px solid cyan;border-radius:16px'
    dialog.innerHTML='<small>Offline copy included with version '+import.meta.appVersion+'</small>'+privacy
    dialog.onclose=()=>dialog.remove()
    document.body.append(dialog)
    dialog.showModal()
  }
  root.append(link)
}

function connect(skip){
  let resumeIntro=false
  App.addListener('pause',()=>{
    const video=document.querySelector('#intro video')
    if(video && !video.paused){resumeIntro=true;video.pause()}
    window.dispatchEvent(new Event('pagehide'))
  })
  App.addListener('resume',()=>{
    window.dispatchEvent(new Event('pageshow'))
    if(resumeIntro) document.querySelector('#intro video')?.play().catch(skip)
    resumeIntro=false
  })
  App.addListener('backButton',()=>{
    const dialog=document.querySelector('dialog[open]')
    if(dialog) return dialog.close()
    if(document.querySelector('#intro')) return skip()
    const target=document.querySelector('.shade [data-action="cancel"]') ||
      document.querySelector('.shade [data-action="home"]') ||
      document.querySelector('#app [data-action="home"]')
    if(target) target.click()
    else App.exitApp()
  })
}

export function createAndroidPlatform(){
  const {storage,createAudio,haptic,onVisibility}=createPlatform()
  return {storage,createAudio,haptic,onVisibility,connect,addPrivacy,nativeShare:true,
    async sharePng(blob){return (await poster.share(await png(blob))).status},
    async savePng(blob){
      try{if((await poster.save(await png(blob))).status==='unavailable') throw Error('Save failed')}
      catch{alert('Could not save the image. Please try again.')}
    }
  }
}
