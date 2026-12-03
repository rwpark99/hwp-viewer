import puppeteer from 'puppeteer-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const D='dist/hwp-viewer', OUT='/workspace/rhwp-preview-shots', port=+process.argv[2]||8791, files=process.argv.slice(3);
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(D,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));}).listen(port);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],headless:'new'});
for (const [i,file] of files.entries()) {
 const pg=await b.newPage(); await pg.setViewport({width:1000,height:1300});
 const errs=[],ext=[]; pg.on('pageerror',e=>errs.push('pageerror '+e.message)); pg.on('console',m=>m.type()==='error'&&errs.push('console '+m.text()));
 pg.on('request',q=>{const u=q.url(); if(!u.startsWith('http://localhost')&&!u.startsWith('data:')&&!u.startsWith('blob:'))ext.push(u.slice(0,80));});
 await pg.goto(`http://localhost:${port}/`,{waitUntil:'networkidle0'});
 const [inp]=await pg.$$('#pick'); await inp.uploadFile(file);
 await pg.waitForFunction(()=>!document.querySelector('#page').hidden&&document.querySelector('#status').hidden,{timeout:60000});
 const tag='s'+i; await pg.screenshot({path:`${OUT}/${tag}-text.png`});
 const t0=Date.now(); await pg.click('#viewbtn');
 await pg.waitForFunction(()=>document.body.classList.contains('origview')&&document.querySelector('#status').hidden||document.querySelector('#status').textContent.includes('못했'),{timeout:120000}).catch(e=>errs.push('timeout'));
 await new Promise(r=>setTimeout(r,1500));
 const info=await pg.evaluate(()=>({pages:document.querySelectorAll('#orig .opg').length,st:document.querySelector('#status').textContent,fonts:[...document.fonts].filter(f=>f.status==='loaded').length,fam:[...new Set([...document.querySelectorAll('#orig svg text')].slice(0,400).map(t=>t.getAttribute('font-family')))].slice(0,8)}));
 console.log(path.basename(file),JSON.stringify(info),'ms',Date.now()-t0,'errs',JSON.stringify(errs.slice(0,3)),'ext',JSON.stringify([...new Set(ext)].slice(0,4)));
 await pg.screenshot({path:`${OUT}/${tag}-orig.png`}); await pg.screenshot({path:`${OUT}/${tag}-orig-full.png`,fullPage:true,captureBeyondViewport:true}).catch(()=>{});
 await pg.close();
}
await b.close(); srv.close();
