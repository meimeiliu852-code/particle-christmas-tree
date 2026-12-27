import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {publicFiles} from './files.mjs'
import {extname} from 'node:path'
const mime={'.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.html':'text/html; charset=UTF-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.wasm':'application/wasm','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg'}
const server=createServer(async(req,res)=>{
 const path=req.url.split('?')[0].replace(/^\/$/,'/index.html')
 if (!['GET','HEAD'].includes(req.method)||!publicFiles.includes(path.slice(1))){res.writeHead(404);res.end();return}
 try{
 const body=await readFile(new URL('..'+path,import.meta.url))
 res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Cache-Control':'no-cache','Permissions-Policy':'camera=(self), microphone=()'})
 res.end(body)
 }catch{res.writeHead(404);res.end()}
})
server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'))
