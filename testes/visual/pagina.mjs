// Fotografa a página inteira em passos de meia tela, já pintada: node testes/visual/pagina.mjs <saida> <LxA[@dpr]> [de] [ate] [passo]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
const [saida, medida, de = 0, ate = 1e9, passo = 0.5] = process.argv.slice(2), [, l, a, , d] = medida.match(/(\d+)x(\d+)(@([\d.]+))?/);
const nav = await chromium.connectOverCDP('http://127.0.0.1:9344'), fotos = [];
const ctx = await nav.newContext({ viewport: { width: +l, height: +a }, deviceScaleFactor: +(d ?? 1), hasTouch: +l < 800, isMobile: +l < 800, reducedMotion: process.env.PARADA ? 'reduce' : 'no-preference' });
try {
  await ctx.addInitScript(() => sessionStorage.setItem('pintou', 'sim'));
  const pag = await ctx.newPage();
  pag.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(m.type(), m.text().slice(0, 500)); }); pag.on('pageerror', (e) => console.log('pageerror', e.stack?.slice(0, 600)));
  await pag.goto(process.env.BASE ?? 'http://127.0.0.1:5321/'); await pag.waitForTimeout(1200);
  const { alt, w, c } = await pag.evaluate(() => ({ alt: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
  console.log('altura', alt, 'largura', w, c);
  const cdp = await ctx.newCDPSession(pag); let y = await pag.evaluate(() => scrollY);
  const paradas = []; for (let v = +de * a; v < Math.min(+ate * a, alt - a); v += passo * a) paradas.push(v); if (+ate * a >= alt - a) paradas.push(alt - a);
  for (const alvo of paradas) {
    // rola em passos curtos, como uma pessoa, para os personagens andarem
    for (let k = 1; k <= 8; k++) { await pag.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y + (alvo - y) * k / 8); await pag.waitForTimeout(45); }
    y = alvo; await pag.waitForTimeout(+(process.env.ESPERA ?? 650));
    fotos.push(Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 86 })).data, 'base64'));
  }
} finally { await ctx.close(); await nav.close(); }
const m = await sharp(fotos[0]).metadata(), C = +(process.env.COLUNAS ?? 6), R = Math.ceil(fotos.length / C), w = m.width + 10, h = m.height + 10;
await sharp({ create: { width: Math.min(C, fotos.length) * w, height: R * h, channels: 3, background: '#0a6' } }).composite(fotos.map((f, i) => ({ input: f, left: (i % C) * w, top: Math.floor(i / C) * h }))).jpeg({ quality: 84 }).toFile(saida);
console.log(fotos.length, 'fotos'); process.exit(0);
