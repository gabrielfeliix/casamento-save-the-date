// Procura quem passa da largura da tela: node testes/visual/sobra.mjs <LxA>
import { chromium } from 'playwright-core';
const nav = await chromium.connectOverCDP('http://127.0.0.1:9344');
for (const m of process.argv.slice(2)) { const [l, a] = m.split('x').map(Number), ctx = await nav.newContext({ viewport: { width: l, height: a }, isMobile: l < 800, hasTouch: l < 800 }); await ctx.addInitScript(() => sessionStorage.setItem('pintou', 'sim'));
  const p = await ctx.newPage(); await p.goto(process.env.BASE ?? 'http://127.0.0.1:5321/'); await p.waitForTimeout(1500);
  console.log(m, await p.evaluate(() => { const c = document.documentElement.clientWidth, fora = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > c + 1 && !e.closest('svg'); }).map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`); return { sw: document.documentElement.scrollWidth, c, vv: visualViewport.width, fora: fora.slice(0, 14) }; })); await ctx.close(); }
await nav.close(); process.exit(0);
