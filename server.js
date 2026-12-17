import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
export function serve(port=0){
  return new Promise(resolve=>{
    const server=createServer(async(req,res)=>{
      const file=new URL(req.url,'http://localhost').pathname.replace(/^\/(?:game\/)?/,'')||'index.html'
      try{
        if(!/^(?:index\.html|(?:effects|style)\.css|sw\.js|src\/[a-z]+\.js|harness\.html|art\/(?:sky|tiles|map|menu|poster|results)\.png)$/.test(file)) throw Error()
        const data=await readFile(new URL(file,import.meta.url))
        res.setHeader('Content-Type',({png:'image/png','html':'text/html','css':'text/css','js':'text/javascript'})[file.split('.').pop()]+'; charset=utf-8')
        res.end(data)
      }catch{res.writeHead(404).end()}
    }).listen(port,'127.0.0.1',()=>resolve(server))
  })
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const s=await serve(Number(process.env.PORT??4173))
  console.log('http://127.0.0.1:'+s.address().port+'/')
}
