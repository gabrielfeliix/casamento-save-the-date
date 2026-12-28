// Conferência do site montado na 5320 (testes/servir.mjs), com o Chromium do estudio.mjs. Cada parte roda em paralelo.
import { chromium } from 'playwright-core';
const BASE = process.env.BASE ?? 'http://127.0.0.1:5320', PASTA = process.env.PASTA, nav = await chromium.connectOverCDP('http://127.0.0.1:9344');
async function parte(nome, op, f) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, ...op }), p = await ctx.newPage(), erros = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) erros.push(m.text().slice(0, 220)); }); p.on('pageerror', (e) => erros.push(`ERRO ${e.message}`)); p.on('response', (r) => { if (r.status() >= 400) erros.push(`${r.status()} ${r.url()}`); });
  try { console.log(nome, JSON.stringify(await f(p, ctx)), 'console:', JSON.stringify([...new Set(erros)])); } catch (e) { console.log(nome, 'FALHOU', e.message.slice(0, 300), erros); } finally { await ctx.close(); }
}
const pintou = (ctx) => ctx.addInitScript(() => sessionStorage.setItem('pintou', 'sim')), ir = (p, y) => p.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y), foto = (p, n) => PASTA && p.screenshot({ path: `${PASTA}/${n}.png` });
const largura = (p) => p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
await Promise.all([
  parte('primeira carga', {}, async (p, ctx) => {
    const c = await ctx.newCDPSession(p), por = {}; await c.send('Network.enable'); let total = 0; const nomes = new Map(); let fechado = false;
    c.on('Network.responseReceived', (e) => nomes.set(e.requestId, e.response.url)); c.on('Network.loadingFinished', (e) => { if (fechado) return; total += e.encodedDataLength; const n = (nomes.get(e.requestId) ?? '').split('/').pop(); por[n] = Math.round(e.encodedDataLength / 1024); });
    await p.goto(BASE); await p.waitForSelector('.abertura.visivel'); await p.waitForTimeout(60); const ate = Math.round(total / 1024), lista = { ...por }; await p.waitForTimeout(3500); fechado = true;
    return { ateAparecer: ate, comTresSegundos: Math.round(total / 1024), lista };
  }),
  ...[['390x844', 390, 844], ['360x640', 360, 640], ['430x932', 430, 932], ['768x1024', 768, 1024], ['1440x900', 1440, 900], ['1920x1080', 1920, 1080], ['844x390', 844, 390]].map(([n, width, height]) => parte(`ir e voltar ${n}`, { viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000, deviceScaleFactor: 1 }, async (p, ctx) => {
    await pintou(ctx); await p.goto(BASE); await p.waitForSelector('.abertura.visivel'); await p.waitForTimeout(500);
    const alt = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let i = 1; i <= 10; i++) { await ir(p, alt * i / 10); await p.waitForTimeout(110); } await p.waitForTimeout(500);
    const fim = await largura(p); await ir(p, 0); await p.waitForTimeout(900);
    const topo = await p.evaluate(() => ({ veio: document.querySelectorAll('.veio').length, chama: getComputedStyle(document.querySelector('.role')).opacity, barra: document.querySelector('.barra')?.classList.contains('visto') }));
    if (['844x390', '768x1024'].includes(n)) await foto(p, `topo-${n}`);
    return { larguras: [fim, await largura(p)], topo };
  })),
  parte('girar', { deviceScaleFactor: 1 }, async (p, ctx) => { await pintou(ctx); await p.goto(BASE); await p.waitForSelector('.abertura.visivel'); await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(1300); await foto(p, 'girado'); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1300); await foto(p, 'desgirado'); return await largura(p); }),
  parte('tudo parado', { reducedMotion: 'reduce', deviceScaleFactor: 1 }, async (p) => { await p.goto(BASE); await p.waitForTimeout(1200); await foto(p, 'parado'); const r = await p.evaluate(() => ({ foto: document.querySelector('.abertura-foto').src, escondidos: [...document.querySelectorAll('.surge, .escreve')].filter((e) => getComputedStyle(e).opacity !== '1' && !e.hidden).length, telas: document.querySelectorAll('canvas:not([hidden])').length })); await ir(p, 2100); await p.waitForTimeout(700); await foto(p, 'parado2'); return r; }),
  parte('sem WebGL', { deviceScaleFactor: 1 }, async (p, ctx) => { await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); }; }); await p.goto(BASE); await p.waitForTimeout(1800); await foto(p, 'semgl'); return await p.evaluate(() => document.querySelector('.abertura-foto').src); }),
  parte('sem JavaScript', { javaScriptEnabled: false, deviceScaleFactor: 1 }, async (p) => { await p.goto(BASE); await foto(p, 'semjs'); return (await p.locator('noscript').innerText()).slice(0, 60); }),
]);
// sozinho, para a medida valer: a abertura com o processador quatro vezes mais lento
await parte('ritmo com CPU 4x', { deviceScaleFactor: 2 }, async (p, ctx) => {
  const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto(BASE); await p.waitForSelector('.abertura.visivel');
  const medir = (s) => p.evaluate((s) => new Promise((ok) => { const t = []; let a = 0; const f = (n) => { if (a) t.push(n - a); a = n; if (t.reduce((x, y) => x + y, 0) < s * 1000) requestAnimationFrame(f); else { t.sort((x, y) => x - y); ok({ fps: Math.round(1000 / (t.reduce((x, y) => x + y, 0) / t.length)), p95: Math.round(t[Math.floor(t.length * 0.95)]) }); } }; requestAnimationFrame(f); }), s);
  const primeira = await medir(2.5); await p.evaluate(() => document.querySelector('.pular-pintura').click()); const final = await medir(4), pronta = await medir(2);
  const rolar = p.evaluate(() => new Promise((ok) => { let y = scrollY; const f = () => { y += 14; scrollTo(0, y); if (y < document.documentElement.scrollHeight - innerHeight) requestAnimationFrame(f); else ok(); }; f(); })); const rolando = await medir(6); await rolar.catch(() => {});
  return { primeira, final, pronta, rolando };
});
await nav.close(); process.exit(0);
