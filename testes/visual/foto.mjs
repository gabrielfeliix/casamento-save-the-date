// Fotografa uma página em instantes escolhidos, com ações no meio (precisa do estudio.mjs ligado).
// Uso: node testes/visual/foto.mjs <saida> <largura>x<altura>[@dpr] <caminho> passo passo ...
// Passos: 0.8 espera e fotografa | js:codigo executa | y:1200 rola | risco:x1,y1,x2,y2,... pinta com o mouse | dedo:x1,y1,... pinta com o dedo
import { chromium } from 'playwright-core';
import sharp from 'sharp';
const [saida, medida, caminho, ...passos] = process.argv.slice(2);
const [, l, a, , d] = medida.match(/(\d+)x(\d+)(@([\d.]+))?/);
const nav = await chromium.connectOverCDP('http://127.0.0.1:9344');
const ctx = await nav.newContext({ viewport: { width: +l, height: +a }, deviceScaleFactor: +(d ?? 1), hasTouch: +l < 800, isMobile: +l < 800, reducedMotion: process.env.PARADA ? 'reduce' : 'no-preference' });
const fotos = [];
try {
  const pag = await ctx.newPage();
  pag.setDefaultTimeout(20000);
  pag.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(m.type(), m.text().slice(0, 900)); });
  pag.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 900)));
  await pag.goto(`${process.env.BASE ?? 'http://127.0.0.1:5321'}/${caminho === '/' ? '' : caminho}`);
  if (caminho.includes('testes/')) await pag.waitForFunction(() => window.cena !== undefined);
  for (const p of passos) {
    const [, tipo, resto] = p.match(/^(js|y|risco|dedo|clique|segura|solta|tecla|ate):(.*)$/s) ?? [];
    if (tipo === 'js') { const r = await pag.evaluate(resto); if (r !== undefined && r !== null) console.log(typeof r === 'object' ? JSON.stringify(r) : r); }
    else if (tipo === 'y') await pag.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +resto);
    else if (tipo === 'clique') await pag.click(resto);
    else if (tipo === 'segura') { const b = await (await pag.$(resto)).boundingBox(); await pag.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await pag.mouse.down(); }
    else if (tipo === 'solta') await pag.mouse.up();
    else if (tipo === 'tecla') { const [k, ms] = resto.split(','); await pag.keyboard.down(k); await pag.waitForTimeout(+ms); await pag.keyboard.up(k); }
    else if (tipo === 'ate') await pag.waitForFunction(resto);
    else if (tipo) {
      const n = resto.split(',').map(Number), pts = [];
      for (let i = 0; i + 3 < n.length; i += 2) for (let j = 0; j < 9; j++) pts.push([n[i] + (n[i + 2] - n[i]) * j / 9, n[i + 1] + (n[i + 3] - n[i + 1]) * j / 9]);
      pts.push(n.slice(-2));
      if (tipo === 'risco') { await pag.mouse.move(...pts[0]); await pag.mouse.down(); for (const q of pts) { await pag.mouse.move(...q); await pag.waitForTimeout(11); } await pag.mouse.up(); }
      else {
        const c = await ctx.newCDPSession(pag), toque = (type, q) => c.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
        await toque('touchStart', pts[0]); for (const q of pts) { await toque('touchMove', q); await pag.waitForTimeout(11); } await toque('touchEnd');
      }
    } else { await pag.waitForTimeout(+p * 1000); fotos.push(await pag.screenshot({ type: 'png' })); }
  }
} finally { await ctx.close(); await nav.close(); }
// lado a lado, para ver a sequência de uma vez
if (fotos.length) {
  const m = await sharp(fotos[0]).metadata(), C = +(process.env.COLUNAS ?? 6), R = Math.ceil(fotos.length / C), w = m.width + 8, h = m.height + 8;
  await sharp({ create: { width: Math.min(C, fotos.length) * w, height: R * h, channels: 3, background: '#0a6' } }).composite(fotos.map((f, i) => ({ input: f, left: (i % C) * w, top: Math.floor(i / C) * h }))).png().toFile(saida);
}
process.exit(0);
