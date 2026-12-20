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

const getWorkers=()=>navigator.serviceWorker
let hadController=!!getWorkers()?.controller
let registration=null
let regPromise=null
let offered=null
let reloading=false
let checking=null

function announce(worker,force=false){
  const sw=getWorkers()
  if(!worker || !sw?.controller || worker===sw.controller) return false
  hadController=true
  if(!force && worker===offered) return false
  offered=worker
  dispatchEvent(new Event('burst-update'))
  return true
}

async function registerOffline(){
  const sw=getWorkers()
  if(!sw) return
  // AC37: only a worker replacing an existing one is an update. The first install is not.
  sw.addEventListener('controllerchange',()=>{
    const container=getWorkers()
    const replaced=hadController
    hadController=!!container?.controller
    if(replaced && !reloading){
      reloading=true
      location.reload()
    }
  })
  regPromise=sw.register('./sw.js',{scope:'./'}).then(reg=>{
    registration=reg
    if(getWorkers()?.controller) hadController=true
    // A waiting worker left from an earlier Later is still an update offer.
    if(reg.waiting) announce(reg.waiting)
    const watch=w=>{
      if(!w) return
      if(w.state==='installed') announce(reg.waiting || w)
      else w.addEventListener('statechange',()=>{
        if(w.state==='installed') announce(reg.waiting || w)
      })
    }
    watch(reg.installing)
    reg.addEventListener('updatefound',()=>watch(reg.installing))
    return reg
  }).catch(()=>null)
  await regPromise
}

function checkForUpdate({clock=window,timeout=8000}={}){
  if(checking) return checking
  checking=(async()=>{
    const sw=getWorkers()
    if(!window.isSecureContext || !sw) return 'unsupported'
    let reg=registration
    if(!reg && regPromise) reg=await regPromise
    if(!reg){
      try { reg=await sw.getRegistration?.() } catch { reg=null }
    }
    if(!reg) return 'unsupported'
    registration=reg
    if(sw.controller) hadController=true
    // Re-open an already downloaded update before the offline check, so Later still works offline.
    if(reg.waiting && sw.controller){
      announce(reg.waiting,true)
      return 'update'
    }
    if(navigator.onLine===false) return 'offline'
    let observed=null
    let watched=null
    let timer=null
    let onState=null
    let expire
    const deadline=new Promise(resolve=>{ expire=resolve })
    timer=clock.setTimeout(expire,timeout)
    const onUpdateFound=()=>{ observed=reg.installing || observed }
    reg.addEventListener('updatefound',onUpdateFound)
    try {
      let updateFailed=false
      const updated=await Promise.race([
        Promise.resolve().then(()=>reg.update()).then(()=>true,()=>{ updateFailed=true; return false }),
        deadline.then(()=>false)
      ])
      if(!updated || updateFailed) return 'offline'
      if(reg.waiting && sw.controller){
        announce(reg.waiting,true)
        return 'update'
      }
      const installing=reg.installing || observed
      if(!installing) return 'current'
      if(installing.state==='installed'){
        if(sw.controller){
          announce(reg.waiting || installing,true)
          return 'update'
        }
        // AC37: a first install is not an update offer.
        return 'current'
      }
      if(installing.state==='activating' || installing.state==='activated') return 'current'
      if(installing.state==='redundant') return 'offline'
      watched=installing
      return await new Promise(resolve=>{
        let done=false
        const settle=result=>{
          if(done) return
          done=true
          if(onState) installing.removeEventListener('statechange',onState)
          resolve(result)
        }
        onState=()=>{
          if(installing.state==='installed'){
            if(getWorkers()?.controller){
              announce(reg.waiting || installing,true)
              settle('update')
            } else settle('current')
          } else if(installing.state==='activating' || installing.state==='activated'){
            settle('current')
          } else if(installing.state==='redundant'){
            settle('offline')
          }
        }
        installing.addEventListener('statechange',onState)
        deadline.then(()=>settle('downloading'))
        onState()
      })
    } finally {
      reg.removeEventListener('updatefound',onUpdateFound)
      if(onState && watched) watched.removeEventListener('statechange',onState)
      if(timer!==null) clock.clearTimeout(timer)
    }
  })().finally(()=>{ checking=null })
  return checking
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
  return {storage,createAudio,sharePng,savePng,haptic,onVisibility,registerOffline,applyUpdate,checkForUpdate}
}
