import {build,context} from 'esbuild'
import {readFile,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const dev=process.argv.includes('--dev')
const outdir=dev?'desktop/dev':'desktop/dist'
const assets=[
  'style.css','effects.css','src/match3/match3.css','manifest.webmanifest','art/video/intro.mp4','art/video/intro transition.mp4',
  'art/poster.webp','art/poster-match3.webp','art/sky.webp','art/scenery.webp','art/burst-grid.png','art/burst-grid.webp','art/burst-match.webp','art/burst-match-top.webp',
  'art/endless.png','art/levels.png','art/island-base.webp','art/results.webp','art/tiles.webp','art/match3-discs.png',
  'art/voice/good.wav','art/voice/great.wav','art/voice/amazing.wav',
  'art/icons/logo.png','art/icons/icon-192.png','art/icons/apple-touch-icon.png'
]
// Use copy entries so changes to CSS, videos and artwork trigger the same reload as JS.
const options={
  entryPoints:[{in:'src/browser.js',out:'app'},'index.html',...assets],
  outdir,outbase:'.',bundle:true,format:'esm',target:'edge110',minifySyntax:true,
  define:{'import.meta.desktop':'true','import.meta.desktopRelease':String(!dev),'import.meta.android':'false'},
  loader:Object.fromEntries(['.css','.png','.mp4','.webmanifest','.webp','.wav'].map(ext=>[ext,'copy'])),
  plugins:[{name:'desktop-html',setup(ctx){
    ctx.onLoad({filter:/index\.html$/},async ({path})=>({
      contents:(await readFile(path,'utf8')).replace('./src/browser.js','./app.js'),
      loader:'copy',watchFiles:[path]
    }))
  }}]
}
if(dev){
  options.banner={js:"new EventSource('/esbuild').addEventListener('change',()=>location.reload());"}
  const runner=await context(options)
  await runner.watch()
  const {port}=await runner.serve({host:'127.0.0.1',port:4187,servedir:outdir})
  console.log('Burst Grid live preview on http://127.0.0.1:'+port)
}else{
  await rm(outdir,{recursive:true,force:true})
  await build(options)
}
