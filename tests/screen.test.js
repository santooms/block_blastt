import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {browserTest,skipIntro} from '../fixtures.js'
import {SHAPES} from '../src/catalog.js'
import {LEVELS} from '../src/levels.js'

const button = (page,name)=>page.getByRole('button',{name,exact:true})
const sizes = [[360,640],[390,844],[844,390],[1366,768]]

async function inside(locator,width,height){
  const box = await locator.boundingBox({timeout:1500})
  assert.ok(box && box.width>0 && box.height>0, 'visible '+locator)
  assert.ok(box.x>=11 && box.y>=11 && box.x+box.width<=width-11 &&
    box.y+box.height<=height-11, locator+' outside safe area '+JSON.stringify(box))
  return box
}

for(const density of [1,3]) test('AC7/16/20 menu and Endless controls fit safe viewport at '+density+'x',async t=>{
  const {page,url}=await browserTest(t,{deviceScaleFactor:density,hasTouch:true})
  await page.clock.install({time:new Date('2025-01-01T12:00Z')})
  // Load the production shell without auto-starting the second (browser) mount.
  await page.route(url,async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:(await response.text()).replace(/<script[^>]*><\/script>/,'')})
  })
  await page.route('**/style.css',async route=>{
    const response=await route.fetch()
    const css=(await response.text()).replace(/env\(\s*safe-area-inset-[^)]*\)/g,'12px')
    await route.fulfill({response,body:css})
  })
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.goto(url)
    await page.evaluate(async()=>{
      document.querySelector('#intro')?.remove()
      const {mount}=await import('./src/main.js')
      window.stopGame=mount(document.querySelector('#app'),{
        storage:{getItem:()=>null,setItem(){}},
        createAudio:()=>({play(){},setSound(){},dispose(){}}),
        onVisibility:cb=>{window.notify=cb;return ()=>{window.notify=null}},
        haptic(){},registerOffline(){},sharePng:async()=>'unavailable',savePng(){}
      })
    })
    assert.ok(await button(page,'Endless').isVisible(),'Endless choice on mount')
    for(const name of ['Endless','Levels']) await inside(button(page,name),width,height)
    await inside(button(page,'Home controls'),width,height)
    await button(page,'Home controls').tap()
    await inside(button(page,'Sound on'),width,height)
    assert.match(await page.locator('#app').innerText(),/burst\s*grid/i)
    await button(page,'Sound on').tap()
    assert.ok(await button(page,'Sound off').isVisible())
    await button(page,'Endless').press('Enter')
    assert.equal(await page.locator('#score').innerText({timeout:1500}),'0')
    for(const name of ['Home','Sound off','Restart']) await inside(button(page,name),width,height)
    const board=await inside(page.locator('#board'),width,height)
    assert.ok(Math.abs(board.width-board.height)<1)
    const overlay=await inside(page.locator('#overlay'),width,height)
    for(const key in board) assert.ok(Math.abs(board[key]-overlay[key])<1.1,key)
    assert.equal(await page.locator('#overlay').evaluate(e=>getComputedStyle(e).pointerEvents),'none')
    assert.equal(await page.locator('[data-slot]').count(),3)
    for(const slot of await page.locator('[data-slot]').all()){
      const box=await inside(slot,width,height)
      if(height===390) assert.ok(box.x>=board.x+board.width-1 || box.x+box.width<=board.x+1)
      else assert.ok(box.y>=board.y+board.height-1)
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight &&
      document.documentElement.scrollWidth<=innerWidth))
    await page.evaluate(()=>{notify(false);notify(true)})
    await button(page,'Home').click()
    assert.ok(await button(page,'Levels').isVisible())
    await page.evaluate(()=>stopGame())
    assert.equal(await page.evaluate(()=>window.notify),null)
  }
})

// AC40: one responsive gameplay shell across real-world screen classes.
const shapeNames=Object.keys(SHAPES)
const endlessSave=best=>({version:1,board:Array(64).fill(0),tray:[0,1,2].map(i=>({shape:shapeNames[i%shapeNames.length],color:1+i})),
  score:128450,best,streak:0,over:false,sound:true})
const levelsSave=()=>({version:1,passed:LEVELS.map((_,i)=>i<LEVELS.length-1),active:null})
const tall=[[412,915],[390,844]]
const classes=[
  ...tall.map(size=>({size,kind:'tall'})),
  ...[[360,640],[320,533]].map(size=>({size,kind:'compact'})),
  ...[[768,1024],[1024,768],[1366,768]].map(size=>({size,kind:'wide'})),
  {size:[500,500],kind:'square'},
  {size:[844,390],kind:'landscape'}
]
const sel='.round,.shell-banner,strong,.play small,.progress,.m3-hud,.well,.tray'

async function seed(page,url,best){
  await page.goto(url)
  await page.evaluate(({endless,levels,best})=>{
    localStorage.setItem('burst-grid.v1',JSON.stringify(endless))
    localStorage.setItem('burst-grid.levels.v1',JSON.stringify(levels))
  },{endless:endlessSave(best),levels:levelsSave(),best})
  await page.reload()
  await skipIntro(page)
}

async function backToMenu(page){
  for(let i=0;i<3&&!await button(page,'Endless').isVisible();i++) await button(page,'Home').click()
  await button(page,'Endless').waitFor()
}

async function layout(page,width,height,label){
  const info=await page.evaluate(({sel,width,height})=>{
    const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}
    const items=[...document.querySelectorAll(sel)].filter(el=>{
      const r=el.getBoundingClientRect()
      return !el.hidden&&r.width>0&&r.height>0&&getComputedStyle(el).visibility!=='hidden'&&getComputedStyle(el).display!=='none'
    }).map(el=>({el,name:el.className||el.tagName,box:rect(el)}))
    const bad=[]
    for(const a of items){
      const b=a.box
      if(b.x<-.5||b.y<-.5||b.x+b.width>width+.5||b.y+b.height>height+.5) bad.push('clipped '+a.name+' '+JSON.stringify(b))
    }
    for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
      const a=items[i],b=items[j]
      if(a.el.contains(b.el)||b.el.contains(a.el)) continue
      const x=Math.min(a.box.x+a.box.width,b.box.x+b.box.width)-Math.max(a.box.x,b.box.x)
      const y=Math.min(a.box.y+a.box.height,b.box.y+b.box.height)-Math.max(a.box.y,b.box.y)
      if(x>.5&&y>.5) bad.push('overlap '+a.name+' / '+b.name)
    }
    const d=document.documentElement
    return {bad,overflow:d.scrollWidth>innerWidth||d.scrollHeight>innerHeight}
  },{sel,width,height})
  assert.equal(info.overflow,false,label+' viewport overflow')
  assert.deepEqual(info.bad,[],label+' clipping or overlap')
}

const home=page=>button(page,'Home').boundingBox()
const box=locator=>locator.boundingBox()
const soundButton=page=>page.getByRole('button',{name:/^Sound (on|off)$/})

async function banner(page,kind,label){
  const el=page.locator('.shell-banner')
  const visible=await el.count()>0&&await el.first().isVisible()&&(await el.first().boundingBox())?.width>0
  assert.equal(visible,kind==='tall',label+' banner '+(kind==='tall'?'visible':'hidden'))
  if(kind!=='tall') return
  const fit=await el.first().evaluate(node=>{
    const pb=node.getBoundingClientRect()
    const bad=[]
    if(node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1){
      bad.push(`banner scroll overflow ${node.scrollWidth}x${node.scrollHeight} > ${node.clientWidth}x${node.clientHeight}`)
    }
    for(const child of node.children){
      const cb=child.getBoundingClientRect()
      if(cb.width<=0||cb.height<=0) bad.push(`zero-size child ${child.tagName}`)
      if(cb.left<pb.left-1||cb.right>pb.right+1||cb.top<pb.top-1||cb.bottom>pb.bottom+1){
        bad.push(`child ${child.tagName} overflows banner`)
      }
      if(child.scrollWidth>child.clientWidth+1||child.scrollHeight>child.clientHeight+1){
        bad.push(`child ${child.tagName} text clipped ${child.scrollWidth}x${child.scrollHeight} > ${child.clientWidth}x${child.clientHeight}`)
      }
      if(child.tagName==='IMG'&&(!child.complete||child.naturalWidth===0)){
        bad.push(`img not loaded ${child.getAttribute('src')}`)
      }
    }
    return bad
  })
  assert.deepEqual(fit,[],label+' banner inner content clipped or unloaded')
}

async function top(page,kind,label){
  if(kind!=='tall') return
  const homeBox=await home(page)
  assert.ok(homeBox.y<=22,label+' top utility button hugs the top edge, y='+homeBox.y)
  const restart=await button(page,'Restart').boundingBox()
  const sound=await soundButton(page).boundingBox()
  assert.ok(restart.y+restart.height<=sound.y+1,label+' Restart sits above Sound')
}

for(const {size:[width,height],kind} of classes) test('AC40 unified responsive gameplay shell across real-world screen classes '+width+'x'+height,async t=>{
  const {page,url}=await browserTest(t,{viewport:{width,height},serviceWorkers:'block',hasTouch:true})
  page.setDefaultTimeout(4000)
  await page.clock.install({time:new Date('2025-01-01T12:00Z')})
  await seed(page,url,999999)
  const widths={}

  // Endless
  await button(page,'Endless').click()
  await page.locator('#board').waitFor()
  let label='Endless '+width+'x'+height
  await layout(page,width,height,label)
  await banner(page,kind,label)
  await top(page,kind,label)
  const board=await box(page.locator('#board'))
  widths.endless=board.width
  assert.ok(Math.abs(board.width-board.height)<=1,label+' board square')
  const homeBox=await home(page)
  if(kind==='landscape'){
    assert.ok(board.x<width/2,label+' board on the left')
    assert.ok(homeBox.x-(board.x+board.width)>=19,label+' right rail keeps the extra gap, got '+(homeBox.x-(board.x+board.width)))
    const best=await box(page.locator('.play small'))
    assert.ok(Math.abs(best.y+best.height/2-(homeBox.y+homeBox.height/2))<=10,label+' Best inline with Home')
    assert.ok((await box(page.locator('#score'))).y>=homeBox.y+homeBox.height-2,label+' score below Home')
  }
  if(kind==='square'){
    const well=await box(page.locator('.well')),tray=await box(page.locator('.tray'))
    assert.ok(well.x+well.width<=tray.x+1,label+' well left of tray')
    for(const b of [homeBox,await box(button(page,'Restart')),await box(soundButton(page))])
      assert.ok(b.y+b.height<=board.y+1,label+' header above board')
    assert.ok(homeBox.x<width*.2&&(await box(button(page,'Restart'))).x+(await box(button(page,'Restart'))).width>width*.8,label+' header spans full width')
  }
  if(width===390&&height===844){
    for(const best of [655,999999]){
      await page.evaluate(best=>{
        const s=JSON.parse(localStorage.getItem('burst-grid.v1'));s.best=best;localStorage.setItem('burst-grid.v1',JSON.stringify(s))
      },best)
      await page.reload()
      await skipIntro(page)
      await button(page,'Endless').click()
      await page.locator('#board').waitFor()
      const b=await box(page.locator('.play small')),bb=await box(page.locator('#board'))
      assert.ok(Math.abs(b.x-bb.x)<=6,'Endless Best flush left of board corner with best '+best+', drift '+(b.x-bb.x))
    }
  }
  await backToMenu(page)

  // Levels 1 and 50
  for(const id of [1,50]){
    await button(page,'Levels').click()
    await button(page,'Level '+id).click()
    await page.locator('#board').waitFor()
    label='Level '+id+' '+width+'x'+height
    await layout(page,width,height,label)
    await banner(page,kind,label)
    await top(page,kind,label)
    const lb=await box(page.locator('#board'))
    widths['level'+id]=lb.width
    assert.ok(Math.abs(lb.width-lb.height)<=1,label+' board square')
    const hb=await home(page)
    if(kind==='landscape'){
      assert.ok(hb.x-(lb.x+lb.width)>=19,label+' right rail gap')
      const title=await box(page.locator('.level-title'))
      assert.ok(Math.abs(title.y+title.height/2-(hb.y+hb.height/2))<=10,label+' title aligned with Home')
    }
    if(kind==='square'){
      const well=await box(page.locator('.well')),tray=await box(page.locator('.tray'))
      assert.ok(well.x+well.width<=tray.x+1,label+' well left of tray')
      assert.ok(hb.y+hb.height<=lb.y+1,label+' header above board')
    }
    await backToMenu(page)
  }

  // Match-3
  await button(page,'Switch to Burst Match').click()
  await button(page,'Levels').click()
  await button(page,'Level 1').click()
  await page.locator('.m3-board').waitFor()
  label='Match-3 '+width+'x'+height
  await layout(page,width,height,label)
  await banner(page,kind,label)
  if(kind==='tall'){
    const img=page.locator('.shell-banner img')
    assert.equal(await img.getAttribute('alt'),'BURST MATCH',label+' banner alt reads BURST MATCH')
    assert.ok((await img.getAttribute('src')??'').endsWith('art/burst-match.webp'),label+' banner uses burst-match.webp')
  }
  await top(page,kind,label)
  const m3=await box(page.locator('.m3-board'))
  widths.match3=m3.width
  assert.equal(await page.locator('.m3-token').count(),64,label+' renders 64 tokens')
  assert.ok(Math.abs(m3.width-m3.height)<=1,label+' board square')
  const mh=await home(page)
  if(kind==='landscape'){
    assert.ok(m3.x<width/2,label+' board on the left')
    assert.ok(mh.x-(m3.x+m3.width)>=19,label+' right rail gap')
    const title=await box(page.locator('.level-title'))
    assert.ok(Math.abs(title.y+title.height/2-(mh.y+mh.height/2))<=10,label+' title aligned with Home')
  }
  if(kind==='square'){
    assert.ok(Math.abs(m3.x+m3.width/2-width/2)<=3,label+' board centred')
    assert.ok((await box(page.locator('.m3-hud'))).y+(await box(page.locator('.m3-hud'))).height<=m3.y+1,label+' HUD above board')
  }
  if(kind==='tall'){
    const values=Object.values(widths)
    assert.ok(Math.max(...values)-Math.min(...values)<=2,label+' board widths equal across modes '+JSON.stringify(widths))
  }
})

test('AC40 service worker cache is versioned for the shared shell',()=>{
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8')
  assert.ok(sw.includes('shell'))
  assert.ok(sw.includes('v28-qol20'))
})
