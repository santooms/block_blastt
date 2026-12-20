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

async function registerOffline(){
  const workers=navigator.serviceWorker
  if(!workers) return
  // AC37: only a worker replacing an existing one is an update. The first install is not.
  const hadController=!!workers.controller
  workers.addEventListener('controllerchange',()=>{
    if(hadController) dispatchEvent(new Event('burst-update'))
  })
  try {
    await workers.register('./sw.js',{scope:'./'})
  } catch {
    // Private browsing or disabled service workers leave online play available.
  }
}

function haptic(kind){
  const duration={placement:8,clear:18,combo:28}[kind]
  if(!duration || document.hidden) return
  try { navigator.vibrate?.(duration) } catch {}
}

export function createPlatform(){
  return {storage,createAudio,sharePng,savePng,haptic,onVisibility,registerOffline}
}
