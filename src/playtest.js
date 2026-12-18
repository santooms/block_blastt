import {defaults,tuning,initialLayout} from './tuning.js'
import {updateMix} from './audio.js'

// Label, minimum, maximum, step, display unit, optional CSS conversion.
const ratio=value=>value/100
const seconds=value=>value+'s'
const groups={
  Audio:{
    master:['Master',0,100,1,'%'],
    music:['Menu music',0,125,1,'%'],
    effects:['Sound effects',0,125,1,'%']
  },
  Motion:{
    shake:['Clear shake',0,200,5,'%'],
    settle:['Tile settle',0,400,5,'ms'],
    edge:['Edge orbit',2,20,.1,'s',seconds],
    rainbow:['Score rainbow',2,30,.5,'s',seconds]
  },
  Lighting:{
    glow:['Board glow blur',0,50,1,'px',value=>value+'px'],
    lights:['Edge lights',0,100,1,'%',ratio],
    preview:['Drag preview',20,100,1,'%',ratio],
    sparkles:['Menu sparkles',0,100,1,'%',ratio]
  },
  Scale:{
    tray:['Tray pieces',60,115,1,'%',ratio],
    scenery:['Menu scenery',100,130,.5,'%',ratio],
    praise:['Praise text',60,115,1,'%',ratio],
    pop:['Clear score pop',100,140,1,'%']
  },
  Particles:{
    shards:['Shard limit',0,96,1,''],
    spray:['Drop density',0,160,5,'%'],
    droplets:['Drop size',25,200,5,'%']
  }
}

const elements={
  logo:['Burst Grid logo','.launch .menu-logo'],
  endless:['Endless label','.mode.endless .mode-label'],
  levels:['Levels label','.mode.levels .mode-label'],
  menuSound:['Sound','.launch [data-action=sound]'],
  menuMusic:['Music','.launch [data-action=music]'],
  score:['Score','#score'],
  best:['Best score','.play header small'],
  title:['Level title','.level-title'],
  progress:['Line progress','.play .progress'],
  home:['Home','.play [data-action=home]'],
  sound:['Sound','.play [data-action=sound]'],
  restart:['Restart','.play [data-action=restart]'],
  map:['Level map','.islands'],
  islands:['Level islands','.island'],
  mapLogo:['Burst Grid logo','header .menu-logo'],
  mapHome:['Home','header:has(.menu-logo) [data-action=home]'],
  mapSound:['Sound','header:has(.menu-logo) [data-action=sound]'],
  mapMusic:['Music','header [data-action=music]'],
  start:['Play / Resume',':is([data-action=start],[data-action=resume])'],
  dialogTitle:['Dialog title','.shade h2'],
  dialogActions:['Dialog buttons','.shade .action'],
  dialogHome:['Dialog home','.shade .round']
}
const layoutDefaults={scale:100,x:0,y:0,opacity:100}
const layoutControls={
  scale:['Scale',40,180,1,'%'],
  x:['X offset',-200,200,1,'px'],
  y:['Y offset',-200,200,1,'px'],
  opacity:['Opacity',0,100,1,'%']
}

// Scoped rules follow the game when it replaces a button or redraws a view.
function applyLayout(sheet,layout){
  sheet.textContent=Object.entries(layout).map(([key,{scale,x,y,opacity}])=>{
    const selector=elements[key][1]
    const horizontal=selector.endsWith('.mode-label')?`calc(-50% + ${x}px)`:`${x}px`
    const vertical=key==='logo' || selector.startsWith('.play ')
      ? `max(${y}px,var(--min-offset,-200px))` : `${y}px`
    const size=['score','title','islands'].includes(key)?'--layout-scale':'scale'
    return `#app ${selector}{
      translate:${horizontal} ${vertical};
      ${size}:${scale/100};
      opacity:${opacity/100}!important
    }`
  }).join('\n')
}

const styles=`
  :host {
    position:fixed;z-index:10000;bottom:max(8px,env(safe-area-inset-bottom));
    left:max(8px,env(safe-area-inset-left));color:#f5faff;
    font:500 14px/1.3 system-ui,sans-serif;color-scheme:dark;
    --space:calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right))
  }
  :host([right]){left:auto;right:max(8px,env(safe-area-inset-right))}
  :host([floating][open]){
    right:auto;bottom:auto;
    left:clamp(max(8px,env(safe-area-inset-left)),var(--x),calc(100% - var(--width) - max(8px,env(safe-area-inset-right))));
    top:clamp(max(8px,env(safe-area-inset-top)),var(--y),calc(100% - var(--height) - max(8px,env(safe-area-inset-bottom))))
  }
  [hidden]{display:none!important}
  section,#toggle {
    background:#08152bf7;border:1px solid #4d739d;border-radius:16px;
    box-shadow:0 6px 24px #01072577
  }
  section {
    box-sizing:border-box;width:min(318px,var(--space));padding:12px;
    max-height: min(80vh,calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom)));
    overflow:auto;overscroll-behavior:contain
  }
  header,footer,label{display:flex;gap:6px;align-items:center}
  header{position:sticky;top:-12px;background:#08152b;z-index:1}
  strong{flex:1;letter-spacing:.03em;font-size:16px;line-height:36px;cursor:grab;touch-action:none}
  strong:active{cursor:grabbing}
  strong:before{content:'⠿';color:#54f3cc;margin-right:7px}
  button,select {
    cursor:pointer;min-height:36px;padding:0 10px;font:600 13px system-ui;
    border:1px solid #355172;background:#182d4a;color:inherit;border-radius:9px
  }
  button:hover{background:#244567}
  select{width:100%;margin:10px 0;color:#70e9ff;font-size:16px}
  label{flex-wrap:wrap;justify-content:space-between;gap:0}
  output{font-variant-numeric:tabular-nums;color:#7af1ff}
  input{width:100%;height:30px;margin:0 0 5px;accent-color:#4adcff;cursor:pointer;touch-action:pan-y}
  #element{margin:0 0 6px;background:#10223c;color:#fff}
  #element~label{display:grid;grid-template-columns:66px 1fr 58px;font-size:13px;min-height:42px}
  #element~label input{grid-area:1/2;min-width:0;margin:0}
  #element~label output{text-align:right}
  #previews{display:flex;gap:6px;margin:2px 0 10px}
  #previews button{flex:1;padding:0 4px;color:#7af1ff;background:#133451}
  #previews button:disabled{cursor:default;opacity:.5}
  #previews button:hover:enabled{background:#20527c}
  footer{border-top:1px solid #294260;padding-top:10px}
  footer button{flex:auto;padding:0 6px}
  small{display:block;color:#acc3df;margin:8px 0 0}
  :focus-visible{outline:2px solid #ffdd72;outline-offset:1px}
`

function enableDragging(host,handle,section,dock){
  let drag
  function measure(){
    if(section.hidden)return
    const {width,height}=section.getBoundingClientRect()
    host.style.setProperty('--width',width+'px')
    host.style.setProperty('--height',height+'px')
  }
  new ResizeObserver(measure).observe(section)
  handle.onpointerdown=event=>{
    if(drag || !event.isPrimary || event.button!==0)return
    event.preventDefault()
    const rect=host.getBoundingClientRect()
    measure()
    drag={id:event.pointerId,x:event.clientX-rect.left,y:event.clientY-rect.top}
    handle.setPointerCapture(event.pointerId)
  }
  handle.onpointermove=event=>{
    if(event.pointerId!==drag?.id)return
    host.style.setProperty('--x',event.clientX-drag.x+'px')
    host.style.setProperty('--y',event.clientY-drag.y+'px')
    host.setAttribute('floating','')
  }
  handle.onlostpointercapture=()=>{drag=null}
  dock.onclick=()=>{
    const rect=host.getBoundingClientRect()
    host.toggleAttribute('right',rect.left+rect.width/2<=innerWidth/2)
    host.removeAttribute('floating')
  }
}

function panel(app,keepButton,sheet){
  const host=document.createElement('div')
  host.id='playtest'
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>${styles}</style>
    <button id="toggle" aria-label="Open playtest">Tune</button>
    <section aria-label="Playtest">
      <header><strong title="Drag to move">Playtest</strong>
        <button id="dock" aria-label="Switch sides">&#8644;</button>
        <button id="close">Hide</button>
      </header>
      <select aria-label="Parameter group"></select>
      <div id="controls"></div>
      <div id="previews" role="group" aria-label="Preview effects" hidden>
        <button data-effect="placement" aria-label="Preview placement">Placement</button>
        <button data-effect="clear" aria-label="Preview clear">Clear</button>
        <button data-effect="combo" aria-label="Preview combo">Combo</button>
      </div>
      <footer><button id="reset">Reset group</button><button id="all">Reset all</button>
        <button id="export">Save JSON</button></footer>
      <small></small>
    </section>`
  const find=selector=>root.querySelector(selector)
  const select=find('select')
  for(const name of Object.keys(groups)) select.add(new Option(name,name))
  select.add(new Option('UI layout','layout'))
  let layout={...initialLayout}
  const picker=document.createElement('select')
  picker.id='element'
  picker.setAttribute('aria-label','UI element')
  picker.onchange=render
  function refreshTargets(){
    const previous=picker.value
    picker.replaceChildren()
    for(const [key,[name,selector]] of Object.entries(elements)){
      if(app.querySelector(selector))picker.add(new Option(name,key,false,key===previous))
    }
    render()
  }
  const previews=find('#previews')
  const preview=detail=>app.dispatchEvent(new CustomEvent('playtest-preview',{detail}))
  for(const button of previews.children)button.onclick=()=>preview(button.dataset.effect)
  function refreshPreviews(){
    previews.hidden=!['Motion','Particles'].includes(select.value)
    if(previews.hidden)return
    const playable=!!app.querySelector('.play:not([inert]) #board') && !app.querySelector('.shade')
    for(const button of previews.children)button.disabled=!playable
    find('small').textContent=playable?'Preview effects without changing your score or board.':'Open a game board to preview effects.'
  }
  new MutationObserver(records=>{
    if(!previews.hidden)refreshPreviews()
    if(select.value==='layout' && records.some(record=>
      [...record.addedNodes,...record.removedNodes].some(node=>node.matches?.('.launch,.play,.islands,.shade'))
    ))refreshTargets()
  }).observe(app,{childList:true})
  function render(){
    const controls=find('#controls')
    const editing=select.value==='layout'
    const target=picker.value
    const values=editing?{...layoutDefaults,...layout[target]}:tuning
    const fields=editing?layoutControls:groups[select.value]
    find('#reset').textContent=editing?'Reset item':'Reset group'
    find('small').textContent=editing?'Session only · Offsets are relative to the original position.':'Session only · One-shot effects change on the next move.'
    refreshPreviews()
    if(editing)controls.replaceChildren(picker)
    else controls.replaceChildren()
    for(const [key,[name,min,max,step,unit,css]] of Object.entries(fields)){
      const label=document.createElement('label')
      label.innerHTML=`${name}<output></output><input type="range" aria-label="${name}" min="${min}" max="${max}" step="${step}">`
      const input=label.querySelector('input')
      const output=label.querySelector('output')
      input.value=values[key]
      output.value=input.value+unit
      input.oninput=()=>{
        values[key]=input.valueAsNumber
        output.value=input.value+unit
        if(editing){
          layout[target]=values
          applyLayout(sheet,layout)
          return
        }
        if(css)app.style.setProperty('--'+key,css(tuning[key]))
        if(select.value==='Audio')updateMix()
      }
      controls.append(label)
    }
  }
  function reset(keys){
    for(const key of keys){
      tuning[key]=defaults[key]
      app.style.removeProperty('--'+key)
    }
    updateMix()
    render()
  }
  select.onchange=()=>select.value==='layout'?refreshTargets():render()
  find('#reset').onclick=()=>{
    if(select.value!=='layout')return reset(Object.keys(groups[select.value]))
    const key=picker.value
    if(initialLayout[key])layout[key]=initialLayout[key]
    else delete layout[key]
    applyLayout(sheet,layout)
    render()
  }
  find('#all').onclick=()=>{
    layout={...initialLayout}
    applyLayout(sheet,layout)
    reset(Object.keys(defaults))
  }
  find('#export').onclick=()=>{
    const link=document.createElement('a')
    link.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({...tuning,layout},null,2))
    link.download='burst-grid-tuning.json'
    link.click()
  }
  const section=find('section'),toggle=find('#toggle')
  enableDragging(host,find('strong'),section,find('#dock'))
  function show(open){
    if(!open)preview('cancel')
    host.toggleAttribute('open',open)
    section.hidden=!open
    toggle.hidden=open || !keepButton
    if(open)select.focus()
    else if(keepButton)toggle.focus()
  }
  toggle.onclick=()=>show(true)
  find('#close').onclick=()=>show(false)
  document.body.append(host)
  render()
  show(true)
  return event=>{
    if(event.key==='F2')show(section.hidden)
    else if(event.key==='Escape' && !section.hidden)show(false)
  }
}

export function installLayout(app){
  // Use the unshifted parent so changing a slider never changes its own limit.
  let anchor
  function fitHeader(){
    const next=app.querySelector('.launch h1,.play header')
    if(next!==anchor){
      if(anchor)bounds.unobserve(anchor)
      anchor=next
      if(anchor)bounds.observe(anchor)
    }
    if(!anchor)return
    const safeTop=parseFloat(getComputedStyle(app).paddingTop)
    anchor.style.setProperty('--min-offset',Math.min(0,safeTop-anchor.getBoundingClientRect().top)+'px')
  }
  const bounds=new ResizeObserver(fitHeader)
  bounds.observe(app)
  new MutationObserver(fitHeader).observe(app,{attributeFilter:['class']})
  fitHeader()
  const sheet=document.createElement('style')
  document.head.append(sheet)
  applyLayout(sheet,initialLayout)
  return sheet
}
export function installPlaytest(app){
  const sheet=installLayout(app)
  const debug=new URLSearchParams(location.search).has('debug')
  let handle=debug?panel(app,true,sheet):null
  window.addEventListener('keydown',event=>{
    if(event.repeat)return
    if(event.key==='F2'){
      event.preventDefault()
      if(!handle){
        handle=panel(app,false,sheet)
        return
      }
    }
    handle?.(event)
  })
}
