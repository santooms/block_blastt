import {build} from 'esbuild'
import {copyFile,mkdir,readFile,rm,writeFile} from 'node:fs/promises'
import {dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gitVersion} from '../scripts/version.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const files=[
  'style.css','effects.css','src/match3/match3.css','manifest.webmanifest','art/video/intro.mp4','art/video/intro transition.mp4',
  'art/poster.webp','art/poster-match3.webp','art/sky.webp','art/scenery.webp','art/burst-grid.png','art/burst-grid.webp','art/burst-match.webp','art/burst-match-top.webp',
  'art/endless.png','art/levels.png','art/island-base.webp','art/results.webp','art/tiles.webp','art/match3-discs.png',
  'art/voice/good.wav','art/voice/great.wav','art/voice/amazing.wav',
  'art/icons/logo.png','art/icons/icon-192.png','art/icons/apple-touch-icon.png'
]
// www is generated exclusively for Capacitor. Never carry over stale debug files.
await rm('www',{recursive:true,force:true})
for(const file of files){
  await mkdir(dirname('www/'+file),{recursive:true})
  await copyFile(file,'www/'+file)
}
const html=await readFile('index.html','utf8')
await writeFile('www/index.html',html.replace('./src/browser.js','./app.js'))
await build({
  entryPoints:['src/browser.js'],inject:['./mobile/platform.js'],bundle:true,define:{'import.meta.android':'true','import.meta.appVersion':JSON.stringify(gitVersion().name)},
  loader:{'.html':'text'},outfile:'www/app.js',format:'esm',target:'chrome100',minifySyntax:true
})
