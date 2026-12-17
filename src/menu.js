export function menuMarkup(logo,controls,btn){
  const mode=(id,label)=>btn(id,'<img class="mode-label" src="./art/'+id+'.png" alt="" draggable="false">','mode '+id,label)
  return `<section class="launch">${logo}<div class="top">${controls}</div>
      <nav>${mode('endless','Endless')}${mode('levels','Levels')}</nav></section>`
}
