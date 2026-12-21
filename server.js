import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {BlockList} from 'node:net'
import {networkInterfaces} from 'node:os'
export function serve(port=0,host='127.0.0.1'){
  const local=new BlockList()
  if(host!=='127.0.0.1'){
    const nic=Object.values(networkInterfaces()).flat().find(n=>n.address===host && n.family==='IPv4')
    if(!nic?.cidr || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) throw Error('Choose a private LAN IPv4 address')
    local.addSubnet(host,Number(nic.cidr.split('/')[1]))
  }
  return new Promise((resolve,reject)=>{
    const server=createServer(async(req,res)=>{
      try{
        if(host!=='127.0.0.1' && !local.check(req.socket.remoteAddress)) throw Error()
        const file=new URL(req.url,'http://localhost').pathname.replace(/^\/(?:game\/)?/,'')||'index.html'
        if(file==='art/video/intro.mp4' || file==='art/video/intro%20transition.mp4'){
          const data=await readFile(new URL(file,import.meta.url))
          const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??'')
          const start=range?Number(range[1]):0
          const end=range?.[2]?Math.min(Number(range[2]),data.length-1):data.length-1
          if(start>end){
            res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end()
            return
          }
          res.setHeader('Accept-Ranges','bytes')
          res.setHeader('Content-Type','video/mp4')
          res.setHeader('Content-Length',end-start+1)
          if(range){
            res.statusCode=206
            res.setHeader('Content-Range',`bytes ${start}-${end}/${data.length}`)
          }
          res.end(data.subarray(start,end+1))
          return
        }
        if(host!=='127.0.0.1' && file==='harness.html') throw Error()
        const branding=['manifest.webmanifest','art/icons/logo.png','art/icons/icon-192.png','art/icons/apple-touch-icon.png']
        if(!branding.includes(file) && !/^(?:index\.html|(?:effects|style)\.css|sw\.js|src\/(?:match3\/)?[a-z]+\.js|src\/match3\/match3\.css|harness\.html|art\/(?:burst-grid|burst-match|burst-match-top|island-base|scenery|sky|poster|poster-match3|results|tiles)\.webp|art\/(?:match3-discs|burst-grid|endless|levels)\.png|art\/voice\/(?:good|great|amazing)\.wav)$/.test(file)) throw Error()
        const data=await readFile(new URL(file,import.meta.url))
        const ext=file.split('.').pop()
        res.setHeader('Content-Type',ext==='wav'?'audio/wav':({webmanifest:'application/manifest+json',webp:'image/webp',png:'image/png','html':'text/html','css':'text/css','js':'text/javascript'})[ext]+'; charset=utf-8')
        res.end(data)
      }catch{res.writeHead(404).end()}
    }).once('error',reject).listen(port,host,()=>resolve(server))
  })
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const host=process.argv[2]??'127.0.0.1'
  const s=await serve(Number(process.env.PORT??4173),host)
  console.log('http://'+host+':'+s.address().port+'/')
}
