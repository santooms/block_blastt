import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {browserTest} from '../fixtures.js'

const evidence=process.env.BURST_EVIDENCE
const moving=(page,selector)=>page.locator(selector).evaluateAll(nodes=>nodes.some(el=>
  el.getAnimations({subtree:true}).some(a=>a.playState==='running' && !a.effect.target.closest('.gem,#overlay'))))

async function start(t,options={}){
  const {page,url}=await browserTest(t,{viewport:{width:1366,height:768},serviceWorkers:'block',...options})
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  await page.goto(url)
  return page
}

test('fresh deal, board edge and crown move independently of gem polish on a phone',async t=>{
  const page=await start(t,{viewport:{width:360,height:640},hasTouch:true})
  await page.getByRole('button',{name:'Endless',exact:true}).tap()
  const state=async()=>({
    board:await moving(page,'.well'),
    tray:await moving(page,'.tray'),
    crown:await moving(page,'small')
  })
  const fresh=await state()
  await page.clock.runFor(850)
  if(evidence) await page.screenshot({path:join(evidence,'phone-endless.png')})
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.deepEqual(await state(),{board:false,tray:false,crown:false})
  assert.deepEqual(fresh,{board:true,tray:true,crown:true})
})

test('snapped line preview and progress have independent motion without committing a drag',async t=>{
  const page=await start(t)
  await page.getByRole('button',{name:'Levels',exact:true}).click()
  await page.getByRole('button',{name:'Play Level 1'}).click()
  const meter=await moving(page,'.progress')
  const b=await page.locator('#board').boundingBox()
  await page.locator('[data-slot="0"]').hover()
  await page.mouse.down()
  await page.mouse.move(b.x+b.width/8,b.y+7*b.height/8)
  await page.mouse.up()
  await page.locator('[data-slot="1"]').hover()
  await page.mouse.down()
  await page.mouse.move(b.x+3*b.width/8,b.y+7*b.height/8)
  assert.equal(await page.locator('.projection .lit').count(),8)
  const sweep=await moving(page,'.projection')
  if(evidence) await page.screenshot({path:join(evidence,'line-preview.png')})
  await page.mouse.move(0,0)
  await page.mouse.up()
  assert.equal(await page.locator('.projection > div').count(),0)
  assert.equal(await page.locator('#line-progress').textContent(),'0 / 2')
  assert.deepEqual({meter,sweep},{meter:true,sweep:true})
})
