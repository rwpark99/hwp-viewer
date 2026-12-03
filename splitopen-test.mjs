import puppeteer from 'puppeteer-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const D='dist/hwp-viewer', OUT='/workspace/rhwp-preview-shots', port=8896;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(D,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));}).listen(port);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],headless:'new'});
const pg=await b.newPage(); await pg.setViewport({width:412,height:915,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await pg.goto(`http://localhost:${port}/`,{waitUntil:'networkidle0'});
const ui=await pg.evaluate(()=>{
  const labs=[...document.querySelectorAll('header label, #welcome label')].map(l=>({text:l.textContent.trim(), for:l.getAttribute('for'), acc:l.querySelector('input')?.accept||null, id:l.querySelector('input')?.id||null}));
  const ins=[...document.querySelectorAll('input[type=file]')].map(i=>({id:i.id, open:i.dataset.open, acc:i.accept, multiple:i.multiple}));
  return {labs,ins,order:[...document.querySelectorAll('header label')].map(l=>l.textContent.trim()), worder:[...document.querySelectorAll('#welcome label')].map(l=>l.textContent.trim())};
});
console.log('ui', JSON.stringify(ui,null,0));
await pg.screenshot({path:`${OUT}/v36-split-welcome.png`});

// unsupported pptx
const [inp]=await pg.$$('#pick');
await inp.uploadFile('/workspace/rhwp-preview-shots/sample.pptx');
await pg.waitForFunction(()=>(document.querySelector('#status')||{}).textContent?.includes('지원하지 않는'),{timeout:15000});
const uns=await pg.evaluate(()=>({st:document.querySelector('#status').textContent, pageHidden:document.querySelector('#page').hidden, welcome:!document.querySelector('#welcome').hidden}));
console.log('unsupported', uns);
await pg.screenshot({path:`${OUT}/v36-split-unsupported.png`});

// images via #pickimg, two pngs
await pg.reload({waitUntil:'networkidle0'});
const [im]=await pg.$$('#pickimg');
await im.uploadFile('/workspace/cute_open.png','/workspace/cute_closed.png');
await pg.waitForFunction(()=>document.body.classList.contains('docopen')&&document.querySelector('#doc').classList.contains('imgs')||document.querySelectorAll('#doc img').length>=1||document.querySelector('#status')?.textContent,{timeout:20000});
await new Promise(r=>setTimeout(r,600));
console.log('images', await pg.evaluate(()=>({fn:document.querySelector('#fn')?.textContent, imgs:document.querySelectorAll('#doc img').length, hasPdfBtn:!!document.querySelector('.imgpdf'), classes:document.querySelector('#doc')?.className})));
await pg.screenshot({path:`${OUT}/v36-split-images.png`});

await b.close(); srv.close();
