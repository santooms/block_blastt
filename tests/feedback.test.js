import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'

test('AC20 portrait menu illustration reaches every edge without flat strips',async t=>{
  const {page,url}=await browserTest(t,{reducedMotion:'reduce',serviceWorkers:'block'})
  for(const [width,height] of [[360,646],[390,844],[768,1024]]){
    await page.setViewportSize({width,height})
    await page.goto(url)
    await skipIntro(page)
    await page.locator('.mode.levels').waitFor()
    // The edge check is about the painting, not its download time.
    await page.evaluate(async()=>{
      const art=new Image()
      art.src=new URL('art/scenery.webp',document.baseURI).href
      await art.decode()
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    })
    const edges=await page.evaluate(async png=>{
      const image=new Image()
      image.src='data:image/png;base64,'+png
      await image.decode()
      const {width:w,height:h}=image
      const ctx=new OffscreenCanvas(w,h).getContext('2d')
      ctx.drawImage(image,0,0)
      const data=ctx.getImageData(0,0,w,h).data
      // Look for a sudden full-width or full-height transition in the outer
      // few pixels. Median differences ignore isolated stars and highlights.
      function edge(length,offset){
        let jump=0,range=0
        for(let d=0;d<6;d++){
          const deltas=[],colors=[]
          for(let i=0;i<length;i++){
            const a=4*offset(i,d),b=4*offset(i,d+1)
            deltas.push(Math.max(...[0,1,2].map(c=>Math.abs(data[a+c]-data[b+c]))))
            colors.push(data[a]+data[a+1]+data[a+2])
          }
          deltas.sort((a,b)=>a-b)
          colors.sort((a,b)=>a-b)
          jump=Math.max(jump,deltas[length>>1])
          if(!d) range=colors[Math.floor(length*.9)]-colors[Math.floor(length*.1)]
        }
        return {jump,range}
      }
      return {top:edge(w,(x,d)=>d*w+x),bottom:edge(w,(x,d)=>(h-1-d)*w+x),
        left:edge(h,(y,d)=>y*w+d),right:edge(h,(y,d)=>y*w+w-1-d)}
    },(await page.screenshot()).toString('base64'))
    for(const [side,{jump,range}] of Object.entries(edges)){
      assert.ok(jump<36 && range>16,width+' '+side+' edge '+JSON.stringify(edges))
    }
  }
})
