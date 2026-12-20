import test from 'node:test'
import assert from 'node:assert/strict'
import {browserTest,skipIntro} from '../fixtures.js'

const button=(page,name)=>page.getByRole('button',{name,exact:true})
const controlled=page=>page.waitForFunction(()=>navigator.serviceWorker.controller!==null)

test('AC37 offers an update the player can ignore',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'block'})
  await page.goto(url)
  await skipIntro(page)
  await page.evaluate(()=>dispatchEvent(new Event('burst-update')))
  await page.evaluate(()=>dispatchEvent(new Event('burst-update')))
  const offer=page.locator('.update-offer')
  assert.equal(await offer.count(),1)
  assert.ok(await offer.isVisible())
  assert.match(await offer.innerText(),/New update available/)
  assert.ok(await button(page,'Update').isVisible())
  assert.ok(await button(page,'Later').isVisible())
  await button(page,'Later').click()
  assert.equal(await offer.count(),0)
  assert.ok(await button(page,'Endless').isVisible())
  assert.ok(await button(page,'Levels').isVisible())
})

test('AC37 Update reloads the page',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'block'})
  await page.goto(url)
  await skipIntro(page)
  await page.evaluate(()=>dispatchEvent(new Event('burst-update')))
  await Promise.all([page.waitForEvent('load'),button(page,'Update').click()])
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('navigation')[0].type),'reload')
})

test('AC37 the first install does not offer an update',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'allow'})
  await page.goto(url)
  await skipIntro(page)
  await controlled(page)
  assert.equal(await page.locator('.update-offer').count(),0)
})

test('AC37 waits for the main menu before offering an update',async t=>{
  const {page,url}=await browserTest(t,{serviceWorkers:'block'})
  await page.goto(url)
  await page.locator('#intro').waitFor()
  await page.evaluate(()=>dispatchEvent(new Event('burst-update')))
  assert.equal(await page.locator('.update-offer').count(),0)
  await skipIntro(page)
  const offer=page.locator('.update-offer')
  await offer.waitFor()
  assert.equal(await offer.count(),1)
  assert.ok(await button(page,'Endless').isVisible())
})
