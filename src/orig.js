// '원본 모양' 보기: rhwp(MIT, WebAssembly)로 HWP/HWPX 를 원본 배치에 가깝게 SVG 로 그린다. 기기 안에서만 동작, 처음 쓸 때만 내려받음.
const PARTS = 12; let rh = null, ctx = null, lastFont = '', cur = null;
async function loadRhwp(st) {
  if (rh) return rh;
  let c = null; globalThis.measureTextWidth = (font, text) => { if (!c) c = document.createElement('canvas').getContext('2d'); if (font !== lastFont) { c.font = font; lastFont = font; } return c.measureText(text).width; };
  const base = new URL('rhwp/', location.href).href;
  if (!document.querySelector('link[data-rhwp-fonts]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('fonts/fonts.css', location.href).href; l.dataset.rhwpFonts = '1'; document.head.appendChild(l); }
  st('원본 모양 엔진을 준비하는 중… 처음에는 약 10MB를 받아요. 가능하면 Wi-Fi를 이용해 주세요.');
  const [mod, bytes] = await Promise.all([import(base + 'rhwp.js'), (async () => {
    // 여러 조각을 동시에 받아 이어 붙임 (파일 하나당 크기 제한을 피하려고 나눠 둠)
    let done = 0;
    const bs = await Promise.all(Array.from({ length: PARTS }, async (_, i) => { const r = await fetch(base + 'rhwp_bg.wasm.p' + String(i).padStart(2, '0')); if (!r.ok) throw new Error('엔진 파일을 받지 못했어요'); const b = new Uint8Array(await r.arrayBuffer()); done++; st('원본 모양 엔진을 받는 중… ' + done + '/' + PARTS + ' (처음 한 번만, 약 10MB · Wi-Fi 권장)'); return b; }));
    let n = 0; for (const b of bs) n += b.length;
    const all = new Uint8Array(n); let o = 0; for (const b of bs) { all.set(b, o); o += b.length; } return all; })()]);
  await mod.default({ module_or_path: bytes }); rh = mod; return rh;
}
export function freeOrig() { if (cur) { try { cur.free(); } catch (e) {} cur = null; } }
// buf: HWP/HWPX 원본 바이트, box: 그림 넣을 요소, sample: 글자 모양 미리 불러올 본문 글자
export async function renderOrig(buf, box, sample, st) {
  const m = await loadRhwp(st); freeOrig();
  st('글꼴 준비 중…');
  const chars = [...new Set((sample || '').replace(/\s/g, ''))].join('').slice(0, 4000);
  try { await Promise.all([400, 700].flatMap(w => ['Noto Sans KR', 'Noto Serif KR'].map(f => document.fonts.load(`${w} 16px "${f}"`, chars || '가')))); } catch (e) {}
  st('원본 모양을 그리는 중…');
  const doc = new m.HwpDocument(new Uint8Array(buf)); cur = doc; const n = doc.pageCount();
  box.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div'); d.className = 'opg'; d.innerHTML = doc.renderPageSvg(i); box.appendChild(d);
    const s = d.querySelector('svg'); if (s && !i) { const vb = (s.getAttribute('viewBox') || '').split(/\s+/).map(Number); box.dataset.pw = vb[2] || s.getAttribute('width') || ''; box.dataset.ph = vb[3] || s.getAttribute('height') || ''; }
    if (i % 3 === 2) { st(`원본 모양을 그리는 중… ${i + 1}/${n}쪽`); await new Promise(r => setTimeout(r)); }
  }
  return n;
}
