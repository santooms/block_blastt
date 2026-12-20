// Shared capability-driven gameplay layout shell (AC40).
// Future modes plug into this shell via data-has-tray and brandMarkup() with zero per-mode breakpoints.

export function brandMarkup(kind){
  if(kind==='burst') return '<img src="art/burst-grid.png" alt="" draggable="false">'
  if(kind==='match3') return '<b>MATCH 3</b>'
  return ''
}

export function shellUtilities({home,brand,tools,toolsClass=''}){
  const cls=toolsClass?`shell-tools ${toolsClass}`:'shell-tools'
  return `<div class="shell-utilities">${home}<div class="shell-banner" hidden aria-hidden="true">${brandMarkup(brand)}</div><div class="${cls}">${tools}</div></div>`
}

export function fitShell(){
  // Implemented in Slice A.
}
