import {spawn} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import {dirname,extname,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../out');
const port=Number(process.env.PORT||3000);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.txt':'text/plain; charset=utf-8','.ttf':'font/ttf','.ico':'image/x-icon','.svg':'image/svg+xml'};
await stat(root).catch(()=>{throw new Error('Build the application with npm run build before starting.');});
createServer(async (req,res)=>{
 try{
   const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   let path=resolve(root,'.'+pathname);
   const child=relative(root,path);
   if(child==='..'||child.startsWith('..'+sep)||child.includes(':')){res.writeHead(403).end();return;}
   if((await stat(path)).isDirectory())path=resolve(path,'index.html');
   const file=await stat(path);
   if(!file.isFile()){res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Content-Length':file.size});
   if(req.method==='HEAD'){res.end();return;}
   createReadStream(path).on('error',()=>res.destroy()).pipe(res);
 }catch{res.writeHead(404).end('Not found');}
}).listen(port,'127.0.0.1',()=>{
 const url='http://127.0.0.1:'+port;
 console.log('LessonRecovery: '+url);
 if(process.platform==='win32'&&process.argv.includes('--open')){
   const browser=spawn('explorer.exe',[url],{detached:true,stdio:'ignore',windowsHide:true});
   browser.on('error',()=>console.log(url));
   browser.unref();
 }
});
