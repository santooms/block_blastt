import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'

const button=(page,name)=>page.getByRole('button',{name,exact:true})
const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height

async function open(t){
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block'})
  page.setDefaultTimeout(2500)
  await page.clock.install({time:new Date('2025-01-01T12:00Z')})
  await page.goto(url)
  await skipIntro(page)
  return {page,url}
}

test('Match-3 is a round Home button that leaves the logo, Endless and Levels untouched',async t=>{
  const {page}=await open(t)
  async function check(wide){
    for(const name of ['Endless','Levels']) assert.ok(await button(page,name).isVisible(),name+' is visible')
    if(wide){
      assert.equal(await button(page,'Home controls').isVisible(),false,'Home controls hidden on wide')
      const names=['Sound on','Music on','Voice on','Match-3']
      const boxes=[]
      for(const name of names){
        assert.ok(await button(page,name).isVisible(),name+' is visible on wide')
        boxes.push(await button(page,name).boundingBox())
      }
      for(let i=0;i<boxes.length;i++){
        assert.ok(Math.abs(boxes[i].y-boxes[0].y)<1,'wide row aligned '+names[i])
        for(let j=i+1;j<boxes.length;j++){
          assert.equal(overlap(boxes[i],boxes[j]),false,names[i]+' overlaps '+names[j])
        }
      }
    }else{
      assert.ok(await button(page,'Home controls').isVisible(),'Home controls visible on portrait')
      assert.equal(await button(page,'Match-3').isVisible(),false,'Match-3 collapsed before tap')
      await button(page,'Home controls').click()
      assert.ok(await button(page,'Match-3').isVisible(),'Match-3 visible after opening Home controls')
    }
    const match3=await button(page,'Match-3').boundingBox()
    for(const selector of ['.endless .mode-label','.levels .mode-label','.menu-logo']){
      const box=await page.locator(selector).boundingBox()
      assert.equal(overlap(match3,box),false,'Match-3 overlaps '+selector)
    }
    const opacities=await button(page,'Match-3').locator('svg path').evaluateAll(ps=>ps.map(p=>p.getAttribute('opacity')))
    assert.deepEqual(opacities,['0.48','1','0.48'],'Match-3 uses Option C 3-row icon')
    const endless=await button(page,'Endless').boundingBox()
    const levels=await button(page,'Levels').boundingBox()
    assert.ok(Math.abs(endless.height-levels.height)<1,'Endless and Levels keep equal halves')
    if(!wide) await button(page,'Home controls').click()
  }
  await check(false)
  await page.setViewportSize({width:360,height:646})
  await page.clock.runFor(300)
  await check(false)
  await page.setViewportSize({width:1366,height:768})
  await page.clock.runFor(300)
  await check(true)
})

test('Match-3 opens LEVEL 1, restarts, returns Home and leaves saves untouched',async t=>{
  const {page}=await open(t)
  const before=await page.evaluate(()=>[localStorage.getItem('burst-grid.v1'),localStorage.getItem('burst-grid.levels.v1')])
  await button(page,'Home controls').click()
  await button(page,'Match-3').click()
  const title=page.locator('.m3-top strong.level-title')
  assert.equal(await title.innerText(),'LEVEL 1')
  assert.ok(await title.isVisible())
  assert.equal(overlap(await title.boundingBox(),await page.locator('.m3-tools').boundingBox()),false)
  assert.ok(await page.getByLabel('Match-3 board').isVisible())
  assert.equal(await page.locator('.m3-token').count(),64)
  const m3Box=await page.locator('.m3-board').boundingBox()
  assert.ok(Math.abs(m3Box.width-m3Box.height)<=1,'Match-3 board is square')
  await button(page,'Restart').click()
  assert.ok(await page.getByText('Restart?',{exact:true}).first().isVisible())
  await page.locator('.shade').getByRole('button',{name:'Restart',exact:true}).click()
  assert.equal(await page.locator('.m3-token').count(),64)
  assert.equal(await page.locator('.m3-moves').getAttribute('data-left'),'20')
  await button(page,'Home').click()
  assert.ok(await button(page,'Endless').isVisible())
  const after=await page.evaluate(()=>[localStorage.getItem('burst-grid.v1'),localStorage.getItem('burst-grid.levels.v1')])
  assert.deepEqual(after,before)
  await button(page,'Endless').click()
  assert.ok(await page.locator('#board').isVisible())
})

test('M3-13 1-move emphasis, safe reset, and Resolving… label size hold inside the unified shell',async t=>{
  const {page}=await open(t)
  await button(page,'Home controls').click()
  await button(page,'Match-3').click()
  assert.equal(await page.locator('#app.game-screen .m3-moves').getAttribute('data-left'),'20')
  const size=sel=>page.locator(sel).evaluate(e=>parseFloat(getComputedStyle(e).fontSize))
  const normal=await size('.m3-moves b')
  await page.locator('.m3-moves').evaluate(e=>e.setAttribute('data-left','1'))
  assert.ok(await size('.m3-moves b')>normal+1,'1-move emphasis is larger')
  await page.locator('.m3-moves').evaluate(e=>e.classList.add('safe'))
  assert.ok(Math.abs(await size('.m3-moves b')-normal)<=.5,'safe resets size')
  await page.locator('.m3-moves').evaluate(e=>{e.classList.remove('safe');e.setAttribute('data-left','0');e.classList.add('resolving');e.querySelector('b').textContent='Resolving\u2026'})
  const label=await size('.m3-moves-label')
  assert.ok(Math.abs(await size('.m3-moves b')-label)<=.5,'Resolving matches label size')
  const r=await page.evaluate(()=>({b:document.querySelector('.m3-moves b').getBoundingClientRect().right,h:document.querySelector('.m3-moves').getBoundingClientRect().right}))
  assert.ok(r.b<=r.h+1,'Resolving is not clipped')
})

test('Match-3 module files are served and precached',async t=>{
  const {page,url}=await browserTest(t,{viewport:{width:390,height:844},serviceWorkers:'block'})
  const res=await page.request.get(url+'src/match3/match3.css')
  assert.equal(res.status(),200)
  assert.ok((res.headers()['content-type']??'').startsWith('text/css'))
  const sw=await (await page.request.get(url+'sw.js')).text()
  for(const entry of ["'src/match3/match3.css'","'match3/index'","'match3/engine'","'match3/view'","'match3/audio'"]) assert.ok(sw.includes(entry),entry)
})
