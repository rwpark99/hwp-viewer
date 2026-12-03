import puppeteer from 'puppeteer-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const D='dist/hwp-viewer', OUT='/workspace/rhwp-preview-shots', port=8892;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(D,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));}).listen(port);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'});
const ctx=await b.createBrowserContext(); // isolated localStorage
const pg=await ctx.newPage(); await pg.setViewport({width:1000,height:1300});
const logs=[]; pg.on('pageerror',e=>logs.push('pe '+e.message)); pg.on('console',m=>m.type()==='error'&&logs.push('c '+m.text()));
await pg.setRequestInterception(true);
pg.on('request',q=>/rhwp_bg\.wasm|\/rhwp\//.test(q.url())?q.abort():q.continue());
await pg.goto(`http://localhost:${port}/`,{waitUntil:'domcontentloaded'});
await pg.evaluate(()=>localStorage.removeItem('hwpview-orig-view'));
const [inp]=await pg.$$('#pick'); await inp.uploadFile('/workspace/icd/src2/별첨 1 (KCD).hwpx');
try {
  await pg.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('텍스트로 보여')||document.body.classList.contains('origview')||(document.querySelector('#status')?.textContent||'').startsWith('오류'),{timeout:45000});
} catch(e){ logs.push('timeout'); }
await new Promise(r=>setTimeout(r,500));
console.log(JSON.stringify(await pg.evaluate(()=>({orig:document.body.classList.contains('origview'),pageHidden:document.querySelector('#page').hidden,docChars:(document.querySelector('#doc')?.innerText||'').slice(0,40),btn:document.querySelector('#viewbtn')?.textContent,st:document.querySelector('#status')?.textContent,hidden:document.querySelector('#status')?.hidden,pref:localStorage.getItem('hwpview-orig-view')}))), 'logs', logs.slice(0,6));
await pg.screenshot({path:`${OUT}/v36-fallback-text.png`});
await b.close(); srv.close();
