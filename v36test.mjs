import puppeteer from 'puppeteer-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const D='dist/hwp-viewer', OUT='/workspace/rhwp-preview-shots', port=8891;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(D,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));}).listen(port);
const chrome={executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],headless:'new'};
const HWP='/workspace/icd/src2/KCD morbidity coding 거버넌스 확립 방안.hwp';
const HWPX='/workspace/icd/src2/별첨 1 (KCD).hwpx';

const b=await puppeteer.launch(chrome);
// 1) default opens in 원본 모양
const pg=await b.newPage(); await pg.setViewport({width:1000,height:1300});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
await pg.goto(`http://localhost:${port}/`,{waitUntil:'networkidle0'});
const acc=await pg.evaluate(()=>[...document.querySelectorAll('input[type=file]')].map(i=>i.accept));
console.log('accept', JSON.stringify(acc));
console.log('hancom leftover', acc.some(a=>/hancom|x-hwp|hwp\+zip|x-zip-compressed/.test(a)));
const [inp]=await pg.$$('#pick'); await inp.uploadFile(HWP);
await pg.waitForFunction(()=>document.body.classList.contains('origview')||(document.querySelector('#status')&&document.querySelector('#status').textContent.includes('텍스트로 보여')),{timeout:120000});
await new Promise(r=>setTimeout(r,1500));
const info=await pg.evaluate(()=>({orig:document.body.classList.contains('origview'),pages:document.querySelectorAll('#orig .opg').length,btn:document.querySelector('#viewbtn')?.textContent,st:document.querySelector('#status')?.hidden?'':document.querySelector('#status').textContent,pref:localStorage.getItem('hwpview-orig-view')}));
console.log('default-open', JSON.stringify(info), 'errs', errs.slice(0,2));
await pg.screenshot({path:`${OUT}/v36-default-orig.png`});

// toggle to text
await pg.click('#viewbtn');
await new Promise(r=>setTimeout(r,400));
console.log('after-toggle-text', await pg.evaluate(()=>({orig:document.body.classList.contains('origview'),btn:document.querySelector('#viewbtn')?.textContent,pref:localStorage.getItem('hwpview-orig-view')})));
await pg.close();

// 2) fallback: block wasm
const pg2=await b.newPage();
await pg2.setRequestInterception(true);
pg2.on('request',q=>/rhwp_bg\.wasm/.test(q.url())?q.abort():q.continue());
await pg2.goto(`http://localhost:${port}/`,{waitUntil:'networkidle0'});
const [inp2]=await pg2.$$('#pick'); await inp2.uploadFile(HWPX);
await pg2.waitForFunction(()=>!document.querySelector('#page').hidden&&(document.querySelector('#status').textContent.includes('텍스트로 보여')||document.body.classList.contains('origview')),{timeout:60000});
await new Promise(r=>setTimeout(r,800));
const fb=await pg2.evaluate(()=>({orig:document.body.classList.contains('origview'),docChars:(document.querySelector('#doc')?.innerText||'').length,btn:document.querySelector('#viewbtn')?.textContent,st:document.querySelector('#status')?.textContent,hidden:document.querySelector('#status')?.hidden}));
console.log('fallback', JSON.stringify(fb));
await pg2.screenshot({path:`${OUT}/v36-fallback-text.png`});
await pg2.close();

// 3) android UA should not use showOpenFilePicker path (canPicker false) — just check hook presence via evaluate of accept still set
const pg3=await b.newPage();
await pg3.emulate({viewport:{width:412,height:915,deviceScaleFactor:2,isMobile:true,hasTouch:true},userAgent:'Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'});
await pg3.goto(`http://localhost:${port}/`,{waitUntil:'networkidle0'});
console.log('android', await pg3.evaluate(()=>({and:!!window.__and,ios:!!window.__ios,hasPicker:typeof window.showOpenFilePicker==='function',accept:document.querySelector('#pick').accept.slice(0,80)})));
await pg3.close();

await b.close(); srv.close();
