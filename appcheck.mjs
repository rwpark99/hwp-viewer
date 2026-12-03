// usage: node appcheck.mjs <baseUrl> <tag> [localDir]
import puppeteer from 'puppeteer-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {execSync} from 'node:child_process';
let [base,tag,dir]=process.argv.slice(2); const OUT='/workspace/rhwp-preview-shots';
let srv; if(dir){ const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.json':'application/json'};
 srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(dir,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));}).listen(+base); base=`http://localhost:${base}/`; }
const HWP='/workspace/icd/src2/KCD morbidity coding 거버넌스 확립 방안.hwp', HWPX='/workspace/icd/src2/별첨 1 (KCD).hwpx';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],headless:'new'});
const ctx=await b.createBrowserContext(); const pg=await ctx.newPage();
await pg.emulate({viewport:{width:412,height:915,deviceScaleFactor:2,isMobile:true,hasTouch:true},userAgent:'Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
await pg.goto(base,{waitUntil:'networkidle0'});
await pg.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.controller,{timeout:20000}).catch(()=>{});
await new Promise(r=>setTimeout(r,1500));
const ui=await pg.evaluate(()=>({ver:(document.body.innerText.match(/버전 [\w.]+/)||[])[0],hdr:document.querySelector('#fn').textContent,btn:[...document.querySelectorAll('header label')].map(l=>l.textContent.trim()),doc:document.querySelector('#pick').accept.slice(0,40),af:!!document.querySelector('#afbtn'),beacon:document.querySelector('script[data-cf-beacon]')?.getAttribute('data-cf-beacon')}));
console.log(tag,'UI',JSON.stringify(ui)); await pg.screenshot({path:`${OUT}/${tag}-home.png`});
// unsupported
const pptx='/workspace/rhwp-preview-shots/sample.pptx'; let [inp]=await pg.$$('#pick'); await inp.uploadFile(pptx);
await pg.waitForFunction(()=>(document.querySelector('#status')||{}).textContent?.includes('지원하지 않는'),{timeout:15000}); console.log(tag,'unsupported:',await pg.evaluate(()=>document.querySelector('#status').textContent));
await new Promise(r=>setTimeout(r,4500));
// HWP -> orig default
[inp]=await pg.$$('#pick'); await inp.uploadFile(HWP);
await pg.waitForFunction(()=>document.body.classList.contains('origview'),{timeout:120000});
await new Promise(r=>setTimeout(r,800));
console.log(tag,'orig',JSON.stringify(await pg.evaluate(()=>({pages:document.querySelectorAll('#orig .opg').length,btn:document.querySelector('#viewbtn').textContent,af:!!document.querySelector('#afbtn')&&getComputedStyle(document.querySelector('#afbtn')).display!=='none'}))));
await pg.screenshot({path:`${OUT}/${tag}-orig.png`});
await pg.click('#viewbtn'); await new Promise(r=>setTimeout(r,500));
console.log(tag,'text',JSON.stringify(await pg.evaluate(()=>({orig:document.body.classList.contains('origview'),chars:document.querySelector('#doc').innerText.length,btn:document.querySelector('#viewbtn').textContent}))));
await pg.screenshot({path:`${OUT}/${tag}-text.png`});
// offline reload then open hwpx
await pg.evaluate(()=>localStorage.removeItem('hwpview-orig-view'));
await pg.setOfflineMode(true);
await pg.reload({waitUntil:'load'}); await new Promise(r=>setTimeout(r,1500));
console.log(tag,'offline ver',await pg.evaluate(()=>(document.body.innerText.match(/버전 [\w.]+/)||[])[0]));
[inp]=await pg.$$('#pick'); await inp.uploadFile(HWPX);
await pg.waitForFunction(()=>document.body.classList.contains('origview')||(document.querySelector('#status')||{}).textContent?.includes('텍스트로'),{timeout:120000});
console.log(tag,'offline open',JSON.stringify(await pg.evaluate(()=>({orig:document.body.classList.contains('origview'),pages:document.querySelectorAll('#orig .opg').length}))));
await pg.screenshot({path:`${OUT}/${tag}-offline.png`});
console.log(tag,'errs',errs.slice(0,3)); await b.close(); srv&&srv.close();
