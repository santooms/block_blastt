import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest} from '../fixtures.js'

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
    if(width/height<1.6){
      await inside(button(page,'Home controls'),width,height)
      await button(page,'Home controls').tap()
    }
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
