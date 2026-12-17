import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {browserTest,skipIntro} from '../fixtures.js'

const evidence=process.env.BURST_EVIDENCE
const animated=(page,selector)=>page.locator(selector).evaluateAll(nodes=>nodes.length>0 && nodes.every(
  el=>el.getAnimations({subtree:true}).some(a=>a.playState==='running' && a.effect.getTiming().iterations===Infinity)
))

for(const [device,width,height] of [['desktop',1366,768],['touch',390,844],['landscape',844,390]]){
  test(device+' scene lighting, moving route and dialog motion',async t=>{
    const {page,url}=await browserTest(t,{viewport:{width,height},hasTouch:device!=='desktop',serviceWorkers:'block'})
    await page.clock.install({time:new Date('2026-01-01T00:00Z')})
    await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
    const activate=name=>page.getByRole('button',{name,exact:true})[device==='desktop'?'click':'tap']()
    const capture=async name=>{
      if(evidence) await page.screenshot({path:join(evidence,device+'-'+name+'.png')})
    }
    await page.goto(url)
    await skipIntro(page)
    const modes=await animated(page,'.mode')
    await capture('menu')
    await page.emulateMedia({reducedMotion:'reduce'})
    assert.equal(await animated(page,'.mode'),false)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await activate('Levels')
    const route=await animated(page,'.trail')
    const action=await animated(page,'.map .action')
    await capture('map')
    await page.emulateMedia({reducedMotion:'reduce'})
    assert.equal(await animated(page,'.trail'),false)
    assert.equal(await animated(page,'.map .action'),false)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await activate('Play Level 1')
    await capture('level')
    await activate('Restart')
    const dialog=await page.locator('[role=dialog]').evaluate(el=>el.getAnimations({subtree:true})
      .some(a=>!a.effect.target.closest('button') && a.playState==='running'))
    await page.clock.runFor(750)
    await capture('restart')
    await activate('Cancel')
    assert.deepEqual({modes,route,action,dialog},{modes:true,route:true,action:true,dialog:true})
  })
}

test('level win has its own animated reveal and reachable next stage',async t=>{
  const {page,url}=await browserTest(t,{viewport:{width:844,height:390},serviceWorkers:'block'})
  await page.clock.install({time:new Date('2026-01-01T00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01Z'))
  await page.addInitScript(()=>localStorage.setItem('burst-grid.levels.v1',JSON.stringify({
    version:1,passed:Array(15).fill(false),active:{id:1,moves:[[0,7,0],[1,6,0],[2,6,3]]}
  })))
  await page.goto(url)
  await skipIntro(page)
  await page.getByRole('button',{name:'Levels',exact:true}).click()
  await page.getByRole('button',{name:'Resume'}).click()
  await page.locator('[data-slot="0"]').hover()
  await page.mouse.down()
  const b=await page.locator('#board').boundingBox()
  await page.mouse.move(b.x+7*b.width/8,b.y+7*b.height/8)
  await page.mouse.up()
  await page.clock.runFor(1500)
  const next=page.getByRole('button',{name:'Next level'})
  assert.ok(await next.isVisible())
  await page.locator('.shade.presented').waitFor()
  await page.evaluate(()=>Promise.all(document.getAnimations()
    .filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))))
  if(evidence) await page.screenshot({path:join(evidence,'victory.png')})
  const panel=page.locator('[role=dialog]')
  assert.ok(await panel.evaluate(el=>el.getAnimations({subtree:true}).some(a=>
    !a.effect.target.closest('button') && a.playState==='running')),'win panel should animate beyond button feedback')
  await next.click()
  assert.equal(await page.locator('.level-title').textContent(),'Level 2')
})
