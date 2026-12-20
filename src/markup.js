import {SHAPES} from './catalog.js'

export const fmt= n=>n.toLocaleString('en-US')
export const icons={
  music:'M9 17V6L20 3V14 M9 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M20 14a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  quiet:'M9 17V6L20 3V14 M9 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M3 3L21 21',
  home:'M3 11 12 3 21 11 V21H15V14H9V21H3Z',
  speaker:'M3 9H7L12 5V19L7 15H3Z M16 9Q19 12 16 15 M19 5Q25 12 19 19',
  mute:'M3 9H7L12 5V19L7 15H3Z M16 10L21 15M21 10L16 15',
  restart:'M4 10A8 8 0 1 1 5 17M4 4V10H10',
  lock:'M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10',
  crown:'M4 17 2 6 8 11 12 4 16 11 22 6 20 17Z M5 21H19',
  check:'M4 12 10 18 21 6',
  eye:'M2 12Q12 3 22 12Q12 21 2 12Z M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6',
  voice:'M3 4h18v13H10l-5 4v-4H3z M8 10v2 M12 7v7 M16 9v3',
  voiceOff:'M3 4h18v13H10l-5 4v-4H3z M3 3L21 21',
  dots:'M3 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M10 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M17 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  chevronRight:'M9 5l7 7-7 7',
  chevronLeft:'M15 5l-7 7 7 7',
  placeholder:'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z'
}
export const svg=name=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`
export const btn=(id,text,cls='action',label=text)=>`<button class="${cls}" data-action="${id}" aria-label="${label}">${text}</button>`
export const round=(id,label,icon=id)=>btn(id,svg(icon),'round',label)
export function dimensions(shape){
  return [1,0].map(axis=>1+Math.max(...SHAPES[shape].map(p=>p[axis])))
}
export function piece({shape,color}){
  const [w,h]=dimensions(shape)
  return `<div class="piece" style="--w:${w};--h:${h}">${SHAPES[shape].map(([r,c])=>
    `<span style="grid-area:${r+1}/${c+1}">${tile(color)}</span>`).join('')}</div>`
}

// Reuse the supplied atlas regions for both the live tiles and result cards.
export const sprites=[[76,254,100,102],[185,366,105,107],[405,252,105,108],
  [735,366,106,107],[185,975,106,107],[295,478,105,107],[405,252,105,108]]
export const tile=color=>{
  const [x,y,w,h]=sprites[color]
  return `<i class="gem c${color}" style="--x:${x};--y:${y};--w0:${w};--h0:${h}"></i>`
}
export function sky(name){
  if(name==="map" || name==="home") return '<div class="sky" aria-hidden="true"></div>'
  const stars=Array.from({length:180},(_,i)=>{
    const size=1+i%3
    return `<b style="left:${i*137%181/1.81}%;top:${(i*i*59+i)%197/1.97}%;width:${size}px;height:${size}px;opacity:${.2+(i%7)/9}"></b>`
  }).join('')
  return '<div class="sky" aria-hidden="true">'+stars+'</div>'
}
export function title(game='burst',both=false){
  const label=game==='match3'?'Burst Match':'Burst Grid'
  const burst=`<picture class="menu-logo" data-game="burst">
    <source media="(prefers-reduced-motion: no-preference)" type="image/webp" srcset="./art/burst-grid.webp">
    <img src="./art/burst-grid.png" alt="" draggable="false">
  </picture>`
  const match3=`<picture class="menu-logo" data-game="match3">
    <img src="./art/burst-match.webp" alt="" draggable="false">
  </picture>`
  return `<h1><span>${label}</span>${both?burst+match3:game==='match3'?match3:burst}</h1>`
}
