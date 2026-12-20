import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {serve} from './server.js'
export function memory(){
  const map=new Map()
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
}
export async function browserTest(t,options={}){
  const {freshHints=false,...contextOptions}=options
  const server=await serve()
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port+'/game/'
  const browser=await chromium.launch(existsSync(chromium.executablePath())?{}:{channel:'chrome'})
  t.after(()=>browser.close())
  const context=await browser.newContext(contextOptions)
  if(!freshHints) await context.addInitScript(()=>{
    try{
      if(localStorage.getItem('burst-grid.drag-hint.v1')===null) localStorage.setItem('burst-grid.drag-hint.v1','done')
      if(localStorage.getItem('burst-grid.m3-hint.v1')===null) localStorage.setItem('burst-grid.m3-hint.v1','done')
    }catch{}
  })
  await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort())
  const page=await context.newPage()
  return {page,context,url,browser}
}

// Follow the actual launch controls even with a paused animation clock.
export async function skipIntro(page,method='click'){
  const button=page.locator('#intro')
  for(const name of ['Skip intro','Skip transition']){
    if(await button.evaluateAll(nodes=>nodes[0]?.getAttribute('aria-label'))!==name) continue
    try { await button[method]() }
    catch(error){
      if(await button.count()) throw error
    }
  }
  await button.waitFor({state:'detached'})
  await page.getByRole('button',{name:'Endless',exact:true}).waitFor()
}
