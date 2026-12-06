import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const base = resolve(dirname(fileURLToPath(import.meta.url)),'../dist');
if(!existsSync(resolve(base,'index.html'))) {
  console.error('Production build is missing. Run pnpm build.');
  process.exit(1);
}
const formats = new Map([
  ['.html','text/html; charset=utf-8'],['.js','text/javascript; charset=utf-8'],['.css','text/css; charset=utf-8'],
  ['.svg','image/svg+xml'],['.webp','image/webp'],['.woff2','font/woff2'],['.json','application/json; charset=utf-8'],
  ['.txt','text/plain; charset=utf-8'],['.png','image/png'],['.webmanifest','application/manifest+json'],
]);
const server = createServer(async (req,res)=>{
  try {
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
    const url=new URL(req.url,'http://127.0.0.1');
    const pathname=decodeURIComponent(url.pathname);
    if(pathname.includes('\\')||pathname.includes('\0')){res.writeHead(400).end();return;}
    const path=resolve(base,'.'+(pathname==='/'?'/index.html':pathname));
    if(!path.startsWith(base+sep)){res.writeHead(404).end();return;}
    const info=await stat(path);
    if(!info.isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':formats.get(extname(path))??'application/octet-stream',
      'Content-Length':info.size,'X-Content-Type-Options':'nosniff',
      'Cache-Control':pathname.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'});
    if(req.method==='HEAD'){res.end();return;}
    const source=createReadStream(path);
    source.on('error',()=>res.destroy());
    res.on('close',()=>source.destroy());
    source.pipe(res);
  }catch{if(!res.headersSent)res.writeHead(404).end();else res.destroy();}
});
let port=Number(process.env.WRAPPED_PORT??4173);
const pinned=!!process.env.WRAPPED_PORT;
server.on('error',error=>{
  if(error.code==='EADDRINUSE'&&!pinned&&port<4183){server.listen(++port,'127.0.0.1');return;}
  console.error(error.message);process.exit(1);
});
server.on('listening',()=>{
  const url='http://127.0.0.1:'+port+'/';
  console.log('Telegram Wrapped · '+url);
  if(process.argv.includes('--no-open'))return;
  const browser=process.platform==='win32'?['rundll32.exe',['url.dll,FileProtocolHandler',url]]:
    process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];
  const child=spawn(browser[0],browser[1],{stdio:'ignore',detached:true,windowsHide:true});
  child.on('error',()=>{});child.unref();
});
server.listen(port,'127.0.0.1');
