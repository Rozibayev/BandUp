import{createReadStream,statSync}from'node:fs';
import{createServer}from'node:http';
import{extname,join,normalize}from'node:path';
import{fileURLToPath}from'node:url';

const HOST='127.0.0.1';
const PORT=5500;
const ROOT=fileURLToPath(new URL('.',import.meta.url));
const types={
  '.html':'text/html; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.png':'image/png',
  '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg',
  '.svg':'image/svg+xml'
};

createServer((request,response)=>{
  try{
    const url=new URL(request.url||'/',`http://${HOST}:${PORT}`);
    const requested=decodeURIComponent(url.pathname==='/'?'/BandUp-1.html':url.pathname);
    const relative=normalize(requested).replace(/^[/\\]+/,'');
    const filePath=join(ROOT,relative);
    if(!filePath.startsWith(ROOT)||!statSync(filePath).isFile())throw new Error('Not found');
    response.writeHead(200,{
      'Content-Type':types[extname(filePath).toLowerCase()]||'application/octet-stream',
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff'
    });
    createReadStream(filePath).pipe(response);
  }catch{
    response.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});
    response.end('Not found');
  }
}).listen(PORT,HOST,()=>{
  console.log(`BandUp is running at http://localhost:${PORT}/BandUp-1.html`);
  console.log('Keep this window open while testing. Press Control+C to stop.');
});
