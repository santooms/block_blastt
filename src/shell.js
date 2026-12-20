// Shared capability-driven gameplay layout shell (AC40).
// Future modes plug into this shell via data-has-tray and brandMarkup() with zero per-mode breakpoints.

export function brandMarkup(kind){
  if(kind==='burst') return '<img src="art/burst-grid.png" alt="" draggable="false">'
  if(kind==='match3') return '<img src="art/burst-match.webp" alt="BURST MATCH" draggable="false">'
  return ''
}

export function shellUtilities({home,brand,tools,toolsClass=''}){
  const cls=toolsClass?`shell-tools ${toolsClass}`:'shell-tools'
  return `<div class="shell-utilities">${home}<div class="shell-banner" hidden aria-hidden="true">${brandMarkup(brand)}</div><div class="${cls}">${tools}</div></div>`
}

const STATE=['game-screen','square','rail','short-rail','vertical','inline','no-tray']
const VARS=['size','top','btn','rail','hero','space','sub','dock','above','below','brandW','brandH','toolWidth','toolTop','toolLeft','bestSize','unit-text','col-gap']

// Leaving gameplay restores menus and dialogs to their own untouched layout.
export function resetShell(root){
  root.classList.remove(...STATE)
  for(const name of VARS) root.style.removeProperty('--'+name)
}

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))

// Keep the same nodes when a phone rotates. CSS owns their placement.
function railHeader(shell,active){
  const header=shell.querySelector('header')
  const utilities=shell.querySelector('.shell-utilities')
  const slot=header.querySelector('.rail-center')
  if(active&&!slot){
    const center=document.createElement('div'), pair=document.createElement('div')
    center.className='rail-center'
    pair.className='rail-actions'
    center.append(...header.querySelectorAll('small,.level-title'))
    pair.append(utilities.querySelector('.shell-tools'))
    header.prepend(utilities.querySelector('[data-action=home]'),center,pair)
  }else if(!active&&slot){
    const pair=header.querySelector('.rail-actions')
    utilities.prepend(header.querySelector('[data-action=home]'))
    utilities.append(pair.querySelector('.shell-tools'))
    pair.remove()
    slot.replaceWith(...slot.childNodes)
    header.querySelector('small')?.style.removeProperty('font-size')
  }
}

export function fitShell(root){
  const shell=root.querySelector('.game-shell')
  if(!shell) return
  const hasTray=shell.dataset.hasTray==='true'
  const style=getComputedStyle(root)
  const W=root.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)
  const H=root.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)
  if(!(W>0&&H>0)) return
  const ratio=W/H
  const square=hasTray&&H<=550&&ratio>=.95&&ratio<=1.25
  const shortRail=ratio>1.25&&H<=578
  const largeStack=!shortRail&&!square&&W>=600&&ratio>=.65
  const wide=largeStack&&W>=H
  const tall=ratio<.65&&!shortRail
  railHeader(shell,shortRail)
  root.classList.toggle('game-screen',true)
  root.classList.toggle('no-tray',!hasTray)
  root.classList.toggle('square',square)
  root.classList.toggle('rail',shortRail)
  root.classList.toggle('short-rail',shortRail)

  const colGap=shortRail?21:16
  const side=shortRail?clamp(W*.36,192,370):0
  const maxB=square?W-26-clamp(W*.24,92,150):shortRail?Math.min(H-20,W-side-colGap-10,710):Math.min(W-10,710)
  const btn=clamp((shortRail?side:W)*.11,36,52)
  function budget(b,noDock=false){
    const unit=shortRail?side:b
    const label=clamp(unit*.10,24,46)
    const hero=largeStack?Math.max(btn,label*1.18):square?Math.max(40,label*1.3):label*(H<=500?1.28:1.55)
    const sub=wide?clamp(unit*.095,38,56):clamp(unit*.122,38,66)
    const dock=clamp(unit*(wide?.21:.28),66,148)
    const above=Math.max(14,b*.03)
    const below=Math.max(14,b*.05)
    const space=unit*(wide||H<=500?.018:.035)+(largeStack&&!wide?label*.37:0)
    const total=hero+space+sub+above+b+(square?12:noDock?12:below+dock)
    return {label,hero,sub,dock,above,below,space,total}
  }
  const natural=Math.min(maxB,H*.525)
  // Tray and tray-less modes share one verdict so their boards match on tall phones.
  const enough=tall&&H-budget(natural).total>=btn*2+18&&H>W
  const noDock=!hasTray&&!shortRail&&!enough
  const vertical=enough
  const show=enough
  root.classList.toggle('vertical',vertical)
  const banner=shell.querySelector('.shell-banner')
  if(banner) banner.hidden=!show
  const toolWidth=shortRail?side:W
  const room=toolWidth-2*(vertical?btn+8:btn*2+10)
  const brandW=Math.min(Math.max(0,room),clamp(natural*.68,120,275))
  const brandH=show?Math.min(brandW*.54,128):0
  const inline=!shortRail&&!show&&!enough
  root.classList.toggle('inline',inline)
  const reserve=inline?0:Math.max(vertical?btn*2+7:btn,brandH)+8
  let b=maxB
  if(!shortRail){
    let lo=0,hi=maxB
    if(largeStack&&noDock) hi=Math.min(hi,W*.92,H*.79)
    else if(wide) hi=Math.min(hi,Math.max(470,H*.63))
    for(let i=0;i<20;i++){
      const mid=(lo+hi)/2
      const test=budget(mid,noDock)
      if(test.total+reserve<=H) lo=mid
      else hi=mid
    }
    b=Math.floor(lo*10+.01)/10
  }
  const q=budget(b,noDock)
  const top=inline?0:shortRail?reserve:reserve+Math.max(0,H-reserve-q.total)*.5
  const dock=square?q.sub+q.above+b:noDock?0:shortRail?H-reserve-q.hero-q.space-q.sub-12:q.dock
  const width=shortRail?side:b
  const button=inline?Math.min(btn,b*.115,q.hero):btn
  const railW=square?W-b-26:side
  const shellW=square?b+16+railW:shortRail?b+colGap+side:b
  // Utilities live inside the centred shell, so offset them back to the content edge.
  const toolLeft=inline&&!square?0:shortRail?0:-(W-shellW)/2
  const vars={size:b,top,btn:button,rail:railW,hero:q.hero,space:q.space,sub:q.sub,dock,
    above:q.above,below:noDock?12:q.below,brandW,brandH,
    toolWidth:square?W:inline?b:toolWidth,
    toolTop:inline?top+(largeStack?(q.hero-button)/2:Math.min(2,(q.hero-button)/2)):0,
    toolLeft,
    bestSize:Math.min(q.sub*.78,clamp(width*.065,16,32)),
    'unit-text':clamp(width*.042,12,21),'col-gap':colGap}
  for(const [k,v] of Object.entries(vars)) root.style.setProperty('--'+k,v+'px')

  // Title and score fit their room without a hardcoded transform, so --layout-scale still applies.
  const title=shell.querySelector('header strong')
  if(!title) return
  const slot=shell.querySelector('.rail-center')
  const best=slot?.querySelector('small')
  const roomTitle=slot?.contains(title)?slot.clientWidth:inline?(square?W:width)-4*button-36:width-10
  const isScore=title.id==='score'
  const base=q.label*(isScore?1.26:1)
  const punch=isScore&&enough?1.5:1
  title.style.setProperty('--hero-punch',String(punch))
  title.style.fontSize=base+'px'
  title.style.fontSize=base*Math.min(1,roomTitle/(title.offsetWidth+base*.23)/punch)+'px'
  if(best){
    best.style.removeProperty('font-size')
    if(best.offsetWidth>slot.clientWidth) best.style.fontSize=vars.bestSize*slot.clientWidth/best.offsetWidth+'px'
  }
}
