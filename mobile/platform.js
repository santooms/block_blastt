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
  const PRIVACY_URL='https://santooms.github.io/burst-grid-privacy/privacy.html'
  // Dialog first: the offline copy works without a browser or connection, and
  // the online policy opens outside the app only from a deliberate tap.
  const link=document.createElement('button')
  link.type='button'
  link.className='privacy-link'
  link.textContent='Privacy'
  link.onclick=()=>{
    if(document.querySelector('dialog.privacy-dialog[open]')) return
    const dialog=document.createElement('dialog')
    dialog.className='privacy-dialog'
    dialog.setAttribute('aria-label','Burst Grid privacy policy')
    dialog.innerHTML='<small class="privacy-version">Version '+import.meta.appVersion+'</small>'+privacy
    const online=document.createElement('a')
    online.className='privacy-online'
    online.href=PRIVACY_URL
    online.rel='noreferrer'
    const sync=()=>{
      const available=navigator.onLine
      online.classList.toggle('offline',!available)
      if(available) online.removeAttribute('aria-disabled')
      else online.setAttribute('aria-disabled','true')
      online.textContent=available?'Open online policy':'Offline copy'
    }
    online.onclick=event=>{
      if(!navigator.onLine){
        event.preventDefault()
        sync()
        return
      }
      dialog.close()
    }
    const form=dialog.querySelector('form')
    if(form) form.before(online)
    else dialog.append(online)
    sync()
    dialog.onclose=()=>dialog.remove()
    document.body.append(dialog)
    dialog.showModal()
    // showModal focuses the online link near the bottom; start at the heading.
    dialog.scrollTop=0
  }
  root.append(link)
}

function connect(skip){
  App.addListener('pause',()=>window.dispatchEvent(new Event('pagehide')))
  App.addListener('resume',()=>window.dispatchEvent(new Event('pageshow')))
  App.addListener('backButton',()=>{
    const dialog=document.querySelector('dialog[open]')
    if(dialog) return dialog.close()
    if(document.querySelector('#intro')) return skip()
    const target=document.querySelector('.shade [data-action="cancel"]') ||
      document.querySelector('.shade [data-action="home"]') ||
      document.querySelector('#app [data-action="home"]') ||
      document.querySelector('#app [data-back]')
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
