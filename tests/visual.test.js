import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {browserTest,skipIntro} from '../fixtures.js'

const evidence=process.env.BURST_EVIDENCE
const button=(page,name)=>page.getByRole('button',{name,exact:true})
async function desktop(t,reducedMotion='no-preference'){
  const fixture=await browserTest(t,{serviceWorkers:'block',viewport:{width:1280,height:900},reducedMotion})
  const {page}=fixture
  page.setDefaultTimeout(5000)
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  return fixture
}

for(const [score,best,name] of [[57,266,'download.png'],[1234567890123456,2345678901234567,'large.png']]){
  test('desktop picture uses only final score '+score+' above the saved board on a continuous background',async t=>{
    const {page,url}=await desktop(t)
    const board=Array.from({length:64},(_,i)=>(i+(i>>3))%2?1+i%5:0)
    await page.addInitScript(state=>{
      localStorage.setItem('burst-grid.v1',JSON.stringify(state))
      window.labels=[]
      const proto=CanvasRenderingContext2D.prototype
      const fill=proto.fillText
      proto.fillText=function(text,x,y,...args){
        // Record only the 1024x1536 score picture, not other canvases such as the score mask.
        if(this.canvas.width===1024 && this.canvas.height===1536) window.labels.push({text:String(text),y})
        return fill.call(this,text,x,y,...args)
      }
    },{version:1,score,best,board,tray:[null,{shape:'box',color:1},null],sound:true,over:true,streak:0})
    await page.goto(url)
    await skipIntro(page)
    await button(page,'Endless').click()
    const [download]=await Promise.all([page.waitForEvent('download'),button(page,'Share Score').click()])
    const bytes=await readFile(await download.path())
    if(evidence) await writeFile(join(evidence,name),bytes)
    const {labels,size,centers,seam}=await page.evaluate(async data=>{
      const image=new Image()
      image.src='data:image/png;base64,'+data
      await image.decode()
      const canvas=document.createElement('canvas')
      const w=canvas.width=image.width,h=canvas.height=image.height
      const ctx=canvas.getContext('2d')
      ctx.drawImage(image,0,0)
      const pixels=ctx.getImageData(0,0,w,h).data
      const rgb=(x,y)=>Array.from(pixels.slice((y*w+x)*4,(y*w+x)*4+3))
      const centers=Array.from({length:64},(_,i)=>rgb(176+i%8*96,704+(i>>3)*96))
      // A cut spanning the image will affect both margins, unlike centered lettering.
      let seam=0
      for(let y=Math.floor(h*.39);y<=h*.41;y++){
        let jumps=0
        for(let x=0;x<w;x++){
          if(x>=w*.1 && x<w*.9) continue
          const a=rgb(x,y),b=rgb(x,y-1)
          if(a.some((v,i)=>Math.abs(v-b[i])>10)) jumps++
        }
        seam=Math.max(seam,jumps/(w*.2))
      }
      return {labels:window.labels,size:[w,h],centers,seam}
    },bytes.toString('base64'))
    const final=score.toLocaleString('en-US')
    const texts=labels.map(l=>l.text)
    assert.ok(!texts.some(s=>/best/i.test(s)||s.includes(best.toLocaleString('en-US'))),texts.join(' | '))
    assert.deepEqual(texts.filter(s=>/\d|score|beat/i.test(s)),['FINAL SCORE',final,'Think you can beat '+final+'?'])
    assert.ok(labels.every(l=>l.y>0 && l.y<656))
    assert.deepEqual(size,[1024,1536])
    assert.ok(seam<.5,'abrupt background change near 40% of image height')
    const palette=new Map()
    for(const [i,color] of board.entries()){
      const sample=centers[i]
      if(!palette.has(color)) palette.set(color,sample)
      const reference=palette.get(color)
      assert.ok(sample.every((v,j)=>Math.abs(v-reference[j])<15),'wrong tile at '+i)
    }
    assert.equal(new Set([...palette.values()].map(rgb=>rgb.join())).size,palette.size)
    assert.ok([...palette.values()].slice(1).every(rgb=>Math.max(...rgb)>Math.max(...palette.get(0))))
  })
}

async function snapshot(island){
  return island.evaluate(el=>{
    for(const a of el.getAnimations({subtree:true})){
      a.pause()
      const {duration,delay}=a.effect.getComputedTiming()
      a.currentTime=delay+duration*.4
    }
    function pose(node,pseudo){
      const s=getComputedStyle(node,pseudo)
      return [s.transform,s.translate,s.scale,s.rotate,s.top,s.left]
    }
    const sparks=[...el.querySelectorAll('.spark')].filter(s=>
      s.checkVisibility({opacityProperty:true,visibilityProperty:true}) && s.getBoundingClientRect().width>0)
    return {pose:[pose(el),pose(el,'::before'),pose(el.querySelector('button'))],sparks:sparks.length}
  })
}

for(const input of ['hover','keyboard','reduced']){
  test('island feedback on '+input+' respects locks and motion preferences',async t=>{
    const {page,url}=await desktop(t,input==='reduced'?'reduce':'no-preference')
    await page.addInitScript(()=>{
      for(const key of ['hardwareConcurrency','deviceMemory'])Object.defineProperty(navigator,key,{value:8})
    })
    await page.goto(url)
    await skipIntro(page)
    await button(page,'Levels').click()
    const locked=page.locator('.island:has([data-stage="2"])')
    const open=page.locator('.island:has([data-stage="1"])')
    const still=await snapshot(locked)
    await locked.hover()
    await page.clock.runFor(80)
    assert.deepEqual(await snapshot(locked),still)
    assert.equal(still.sparks,0)
    const idle=await snapshot(open)
    assert.equal(idle.sparks,0)
    if(input==='keyboard'){
      for(let i=0;i<6 && !await open.locator('button:focus-visible').count();i++) await page.keyboard.press('Tab')
      assert.equal(await open.locator('button:focus-visible').count(),1)
    }else await open.hover()
    await page.clock.runFor(80)
    const active=await snapshot(open)
    if(input==='reduced') return assert.deepEqual(active,idle)
    assert.notDeepEqual(active.pose,idle.pose,'unlocked island should move')
    assert.ok(active.sparks>=3,'visible burst on unlocked island')
    if(input==='hover' && evidence) await page.screenshot({path:join(evidence,'hover.png')})
  })
}

test('one stationary menu scene with independently highlighted destinations',async t=>{
  const {page,url}=await desktop(t)
  await page.goto(url)
  await skipIntro(page)
  const scene=page.locator('.menu-scene')
  assert.equal(await scene.count(),1)
  const frame=()=>scene.evaluate(node=>{
    const css=getComputedStyle(node)
    return [node.getBoundingClientRect().toJSON(),css.transform,css.backgroundPosition,css.backgroundSize]
  })
  const initial=await frame()
  const widths=()=>page.locator('.mode-label').evaluateAll(labels=>{
    for(const a of document.getAnimations())if(a instanceof CSSTransition)a.finish()
    return labels.map(label=>label.getBoundingClientRect().width)
  })
  const idle=await widths()
  for(const [index,mode] of ['endless','levels'].entries()){
    const button=page.locator('.mode.'+mode)
    const outline=button.locator('.mode-outline')
    assert.equal(await outline.count(),1)
    await button.hover()
    await page.clock.runFor(500)
    const active=await widths()
    assert.deepEqual(await frame(),initial)
    assert.ok(active[index]>idle[index]*1.05 && active[index]<idle[index]*1.16)
    assert.ok(Math.abs(active[1-index]-idle[1-index])<1)
    assert.ok(await outline.evaluate(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})
      && el.getAnimations({subtree:true}).some(a=>a.playState==='running')))
    if(evidence)await page.screenshot({path:join(evidence,'menu-hover-'+mode+'.png')})
  }
  await button(page,'Switch to Burst Match').click()
  await page.clock.runFor(300)
  assert.equal(await scene.count(),1)
  assert.deepEqual(await frame(),initial)
  const matchEndless=page.locator('.mode.endless')
  const matchOutline=matchEndless.locator('.mode-outline')
  await matchEndless.hover()
  await page.clock.runFor(500)
  assert.ok(await matchOutline.evaluate(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
    el.getAnimations({subtree:true}).some(a=>a.playState==='running')),'Burst Match endless outline runs on hover')
  assert.deepEqual(await frame(),initial)
})

test('menu outline traces are paused at rest and run on hover',async t=>{
  const {page,url}=await desktop(t)
  await page.goto(url)
  await skipIntro(page)
  const states=selector=>page.locator(selector).evaluateAll(nodes=>nodes.flatMap(node=>node.getAnimations({subtree:true})).map(a=>a.playState))
  const rest=await states('.mode-outline .trace')
  assert.ok(rest.length>0)
  assert.ok(rest.every(state=>state==='paused'))
  await page.locator('.mode.endless').hover()
  await page.clock.runFor(500)
  const active=await states('.mode.endless .mode-outline .trace')
  assert.ok(active.length>0)
  assert.ok(active.every(state=>state==='running'))
})
