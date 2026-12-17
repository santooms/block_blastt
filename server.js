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
        if(host!=='127.0.0.1' && file==='harness.html') throw Error()
        if(!/^(?:index\.html|(?:effects|style)\.css|sw\.js|src\/[a-z]+\.js|harness\.html|art\/(?:sky|tiles|map|scenery|burst-grid|endless|levels|poster|results)\.png)$/.test(file)) throw Error()
        const data=await readFile(new URL(file,import.meta.url))
        res.setHeader('Content-Type',({png:'image/png','html':'text/html','css':'text/css','js':'text/javascript'})[file.split('.').pop()]+'; charset=utf-8')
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
