import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest} from '../fixtures.js'

async function platform(t, methods){
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  assert.deepEqual(await page.evaluate(async methods=>{
    window.platform=(await import('./src/platform.js')).createPlatform()
    return methods.filter(name=>typeof platform[name]!=='function')
  },methods),[],'missing browser services')
  return page
}

test('worker installs a complete subpath shell and preserves unrelated caches and local data',async t=>{
  const {page,url,context}=await browserTest(t)
  await page.goto(url+'harness.html')
  const shell=['art/island-base.webp','art/voice/good.wav','art/voice/great.wav','art/voice/amazing.wav','index.html','style.css','effects.css',
    ...['audio','browser','catalog','effects','engine','hint','levels','main','markup','platform','poster','save','session'].map(name=>'src/'+name+'.js')]
  const installed=await page.evaluate(async ()=>{
    await caches.open('unrelated-app-v1')
    const state=(await import('./src/engine.js')).fresh(()=>0.1,567,false)
    localStorage.setItem('burst-grid.v1',JSON.stringify(state))
    const reg=await navigator.serviceWorker.register('./sw.js')
    const worker=reg.installing||reg.waiting||reg.active
    if(!['activated','redundant'].includes(worker.state)){
      await new Promise(resolve=>worker.addEventListener('statechange',()=>{
        if(['activated','redundant'].includes(worker.state))resolve()
      }))
    }
    const keys=await caches.keys()
    const paths=await Promise.all(keys.map(async key=>(await (await caches.open(key)).keys()).map(r=>r.url)))
    return {scope:reg.scope,state:worker.state,keys,paths:paths.flat(),save:state}
  })
  assert.equal(installed.scope,url)
  assert.equal(installed.state,'activated')
  assert.ok(installed.keys.includes('unrelated-app-v1'))
  for(const file of shell) assert.ok(installed.paths.includes(url+file),'missing precache '+file)
  await context.setOffline(true)
  await page.goto(url)
  assert.equal(await page.title(),'Burst Grid')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('burst-grid.v1'))),installed.save)
  assert.deepEqual(await page.evaluate(async shell=>{
    const results=await Promise.all(shell.map(async f=>{
      const response=await fetch(f)
      const ok=f.endsWith('.wav') ? (await response.arrayBuffer()).byteLength>0 : (await response.text()).length>0
      return response.ok && ok ? null:f
    }))
    return results.filter(Boolean)
  },shell),[])
})

test('browser services register the worker relative to the game and persist through browser storage',async t=>{
  const page=await platform(t,['registerOffline','createAudio'])
  const data=await page.evaluate(async ()=>{
    platform.storage.setItem('example','value')
    await platform.registerOffline()
    const reg=await navigator.serviceWorker.getRegistration()
    return [platform.storage.getItem('example'),localStorage.getItem('example'),reg?.scope]
  })
  assert.deepEqual(data,['value','value',new URL('.',page.url()).href])
})

test('lifecycle observes both event sources and unsubscribe detaches both',async t=>{
  const page=await platform(t,['onVisibility'])
  const events=await page.evaluate(()=>{
    const seen=[]
    const off=platform.onVisibility(value=>seen.push(value))
    seen.length=0
    function cycle(){
      for(const hidden of [true,false]){
        Object.defineProperty(document,'hidden',{configurable:true,value:hidden})
        Object.defineProperty(document,'visibilityState',{configurable:true,value:hidden?'hidden':'visible'})
        document.dispatchEvent(new Event('visibilitychange'))
      }
      for(const name of ['pagehide','pageshow'])window.dispatchEvent(new PageTransitionEvent(name))
    }
    cycle()
    off()
    cycle()
    return seen
  })
  assert.deepEqual(events,[false,true,false,true])
})

test('native share passes the PNG once and distinguishes cancellation from failure',async t=>{
  const page=await platform(t,['sharePng','savePng'])
  const result=await page.evaluate(async ()=>{
    const blob=await new Promise(resolve=>document.createElement('canvas').toBlob(resolve))
    const calls=[]
    let error
    navigator.canShare=()=>true
    navigator.share=async ({files})=>{
      calls.push([files.length,files[0] instanceof File,files[0].type,files[0].size===blob.size])
      if(error)throw new DOMException('',error)
    }
    const statuses=[]
    for(error of [null,'AbortError','NotAllowedError'])statuses.push(await platform.sharePng(blob))
    navigator.canShare=()=>false
    statuses.push(await platform.sharePng(blob))
    return {statuses,calls}
  })
  assert.deepEqual(result.statuses,['shared','canceled','unavailable','unavailable'])
  assert.deepEqual(result.calls,Array(3).fill([1,true,'image/png',true]))
})

test('denied storage, missing sharing and worker support degrade safely and vibration errors are harmless',async t=>{
  const {page,url}=await browserTest(t)
  await page.goto(url+'harness.html')
  const status=await page.evaluate(async ()=>{
    for(const key of ['share','canShare','serviceWorker'])Object.defineProperty(navigator,key,{value:undefined})
    Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})
    navigator.vibrate=()=>{throw Error('unexpected vibration')}
    const p=(await import('./src/platform.js')).createPlatform()
    if(!p.storage)return 'missing storage adapter'
    p.storage.setItem('example','data')
    p.storage.getItem('example')
    await p.registerOffline()
    p.haptic('placement')
    p.haptic('clear')
    return p.sharePng(new Blob([],{type:'image/png'}))
  })
  assert.equal(status,'unavailable')
})
