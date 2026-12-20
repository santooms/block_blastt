import {createAudio} from './audio.js'

const storage={
  getItem(key){
    try { return localStorage.getItem(key) } catch { return null }
  },
  setItem(key,value){
    try { localStorage.setItem(key,value); return true } catch { return false }
  }
}

const filename='burst-grid.png'
async function sharePng(blob){
  try {
    const data={files:[new File([blob],filename,{type:'image/png'})]}
    if(!navigator.canShare?.(data) || !navigator.share) return 'unavailable'
    await navigator.share(data)
    return 'shared'
  } catch(error){
    return error?.name==='AbortError' ? 'canceled' : 'unavailable'
  }
}

function savePng(blob){
  const link=document.createElement('a')
  link.download=filename
  link.href=URL.createObjectURL(blob)
  try { link.click() } finally {
    requestAnimationFrame(()=>URL.revokeObjectURL(link.href))
  }
}

function onVisibility(callback){
  const events=[
    [document,'visibilitychange',()=>callback(!document.hidden)],
    [window,'pagehide',()=>callback(false)],
    [window,'pageshow',()=>callback(!document.hidden)]
  ]
  for(const [target,type,handler] of events) target.addEventListener(type,handler)
  return ()=>{
    for(const [target,type,handler] of events) target.removeEventListener(type,handler)
  }
}

const workers=navigator.serviceWorker
let hadController=!!workers?.controller
let registration
let offered=null
let reloading=false

function announce(worker){
  if(!worker || !workers?.controller || worker===workers.controller || worker===offered) return
  offered=worker
  dispatchEvent(new Event('burst-update'))
}

async function registerOffline(){
  if(!workers) return
  // AC37: only a worker replacing an existing one is an update. The first install is not.
  workers.addEventListener('controllerchange',()=>{
    const replaced=hadController
    hadController=!!workers.controller
    if(replaced && !reloading){
      reloading=true
      location.reload()
    }
  })
  try {
    registration=await workers.register('./sw.js',{scope:'./'})
    // A waiting worker left from an earlier Later is still an update offer.
    if(registration.waiting) announce(registration.waiting)
    const watch=w=>{
      if(!w) return
      if(w.state==='installed') announce(registration.waiting || w)
      else w.addEventListener('statechange',()=>{
        if(w.state==='installed') announce(registration.waiting || w)
      })
    }
    watch(registration.installing)
    registration.addEventListener('updatefound',()=>watch(registration.installing))
  } catch {
    // Private browsing or disabled service workers leave online play available.
  }
}

function applyUpdate(){
  const waiting=registration?.waiting
  if(!waiting || !hadController) return location.reload()
  waiting.postMessage({type:'SKIP_WAITING'})
}

function haptic(kind){
  const duration={placement:8,clear:18,combo:28}[kind]
  if(!duration || document.hidden) return
  try { navigator.vibrate?.(duration) } catch {}
}

export function createPlatform(){
  return {storage,createAudio,sharePng,savePng,haptic,onVisibility,registerOffline,applyUpdate}
}
