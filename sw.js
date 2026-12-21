const scope=self.registration.scope
const prefix='burst-grid:'+scope+':'
const cacheName=prefix+'v28-qol24'
const shell=['art/poster.webp','art/sky.webp','art/scenery.webp','art/burst-grid.png','art/endless.png','art/levels.png','art/island-base.webp','art/results.webp','art/tiles.webp','index.html','style.css','effects.css','src/match3/match3.css',
  'art/burst-grid.webp','art/burst-match.webp','art/burst-match-top.webp','art/poster-match3.webp','art/match3-discs.png',
  'art/voice/good.wav','art/voice/great.wav','art/voice/amazing.wav',
  'manifest.webmanifest','art/icons/logo.png','art/icons/icon-192.png','art/icons/apple-touch-icon.png',
  ...['audio','browser','catalog','effects','engine','hint','levels','main','markup','menu','match3/index','match3/engine','match3/view','match3/audio','match3/payoffs','match3/levels','platform','poster','shell','save','session','tuning','playtest']
    .map(name=>'src/'+name+'.js')]

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)))
})

self.addEventListener('message',event=>{
  if(event.data?.type==='SKIP_WAITING') event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys()
    await Promise.all(keys.filter(key=>key.startsWith(prefix) && key!==cacheName)
      .map(key=>caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch',event=>{
  const {request}=event
  if(request.method!=='GET' || !request.url.startsWith(scope)) return
  const path=new URL(request.url).pathname.slice(new URL(scope).pathname.length) || 'index.html'
  if(!shell.includes(path)) return
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    return await cache.match(new URL(path,scope).href) || fetch(request)
  })())
})
