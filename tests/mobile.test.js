import test from 'node:test'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {browserTest,skipIntro} from '../fixtures.js'

const evidence=process.env.BURST_EVIDENCE
const capture=async(page,name)=>{
  if(evidence) await page.screenshot({path:join(evidence,name+'.png')})
}
async function phone(t,over=false){
  const fixture=await browserTest(t,{viewport:{width:360,height:646},deviceScaleFactor:2,
    isMobile:true,hasTouch:true,serviceWorkers:'block'})
  const {page}=fixture
  page.setDefaultTimeout(4000)
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  await page.addInitScript(over=>{
    const board=Array.from({length:64},(_,i)=>(i+(i>>3))%2?1+i%5:0)
    const tray=[over?null:{shape:'dot',color:2},{shape:'box',color:3},null]
    localStorage.setItem('burst-grid.v1',JSON.stringify({
      version:1,board,tray,score:over?57:345,best:2660,streak:0,over,sound:false
    }))
  },over)
  return fixture
}

test('AC7/16 portrait art keeps its ratio and 345 stays legible across phone sizes',async t=>{
  const {page,url}=await phone(t)
  const issues=[]
  for(const [width,height] of [[320,568],[360,646],[390,844],[430,932],[412,915],[768,1024],[844,390]]){
    await page.setViewportSize({width,height})
    await page.goto(url)
    await skipIntro(page)
    if(width<height){
      // A full-art background stretched independently along both axes deforms
      // the circular speaker and blocks. Auto/cover/contain preserve proportions.
      const ratios=await page.evaluate(()=>{
        const values=[]
        for(const el of document.querySelectorAll('.launch,.mode,.menu-scene')){
          for(const pseudo of [null,'::before','::after']){
            const css=getComputedStyle(el,pseudo)
            if(!css.backgroundImage.includes('scenery.webp'))continue
            const sizes=css.backgroundSize.split(' ')
            if(sizes.length!==2||sizes.includes('auto'))continue
            const px=(v,base)=>v.endsWith('%')?parseFloat(v)*base/100:v.endsWith('px')?parseFloat(v):NaN
            const ratio=px(sizes[0],parseFloat(css.width))/px(sizes[1],parseFloat(css.height))
            if(Number.isFinite(ratio))values.push(ratio)
          }
        }
        return values
      })
      if(ratios.some(r=>Math.abs(1-r*1.5)>.04)) issues.push({width,ratios})
    }
    if([320,360,430,768].includes(width))await capture(page,'menu-'+width)
    await page.locator('.mode.endless').tap()
    await page.clock.runFor(800)
    const hud=await page.evaluate(()=>{
      const score=document.querySelector('#score')
      if(!score)return {missing:true}
      const css=getComputedStyle(score)
      const boxes=[...document.querySelectorAll('.round,.play small,#score,#board,[data-slot]')].map(el=>{
        const {x,y,width,height}=el.getBoundingClientRect()
        return {x,y,width,height,square:el.matches('.round,#board')}
      })
      return {score:score.textContent,spacing:parseFloat(css.letterSpacing)||0,boxes}
    })
    if(hud.score!=='345'||hud.spacing<0||hud.boxes.some(b=>b.x<0||b.y<0||b.x+b.width>width+1||
      b.y+b.height>height+1||(b.square&&Math.abs(b.width-b.height)>1))) issues.push({width,hud})
    if([320,360,430,768].includes(width))await capture(page,'score345-'+width)
  }
  assert.deepEqual(issues,[])
})

test('AC20 touch lights the pressed mode and fast taps leave visible arrival feedback',async t=>{
  const {page,url,context}=await phone(t)
  const session=await context.newCDPSession(page)
  const issues=[]
  for(const mode of ['endless','levels']){
    await page.goto(url)
    await skipIntro(page)
    const choice=page.locator('.mode.'+mode)
    const box=await choice.boundingBox()
    const feedback=()=>choice.evaluate(el=>[null,'::before','::after'].map(p=>{
      const s=getComputedStyle(el,p)
      return [s.animationName,s.scale,s.transform,s.filter,s.backgroundImage].join('|')
    }).join(' '))
    const idle=await feedback()
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{
      x:box.x+box.width/2,y:box.y+box.height/2,id:1}]})
    await page.clock.runFor(100)
    if(await feedback()===idle)issues.push('press '+mode)
    await capture(page,'pressed-'+mode)
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await page.goto(url)
    await skipIntro(page)
    await choice.tap()
    await page.clock.runFor(40)
    const arrival=await page.evaluate(()=>document.getAnimations().some(a=>{
      const el=a.effect.target
      const timing=a.effect.getTiming()
      return !el.closest('.tray,.gem') && a.playState==='running' && timing.iterations===1 &&
        timing.duration>=100 && !(a instanceof CSSTransition)
    }))
    if(!arrival)issues.push('arrival '+mode)
  }
  assert.deepEqual(issues,[])
})

test('AC12 native phone file uses latest score poster',async t=>{
  const {page,url}=await phone(t,true)
  await page.addInitScript(()=>{
    window.words=[]
    const fill=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
      words.push(String(text))
      return fill.call(this,text,...args)
    }
    Object.defineProperty(navigator,'canShare',{value:()=>true})
    Object.defineProperty(navigator,'share',{value:async({files})=>{window.sharedFile=files[0]}})
  })
  await page.goto(url)
  await skipIntro(page)
  await page.locator('.mode.endless').tap()
  await page.clock.runFor(2400)
  const action=page.getByRole('button',{name:'Share Score',exact:true})
  assert.equal(await action.count(),1)
  await page.clock.resume()
  await action.tap()
  const available=await page.waitForFunction(()=>!!window.sharedFile,null,{polling:50,timeout:2000}).catch(()=>null)
  assert.ok(available,'file should reach native sharing')
  const {data,size,words}=await page.evaluate(async()=>{
    const image=await createImageBitmap(window.sharedFile)
    const data=await new Promise(resolve=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.readAsDataURL(window.sharedFile)
    })
    return {data,size:[image.width,image.height],words:window.words}
  })
  if(evidence)await writeFile(join(evidence,'phone-poster.png'),Buffer.from(data,'base64'))
  assert.deepEqual(size,[1024,1536])
  assert.ok(words.includes('57')&&words.includes('Think you can beat 57?')&&words.includes('FINAL SCORE'))
  assert.doesNotMatch(words.join(' '),/2,?660|personal best/i)
})
