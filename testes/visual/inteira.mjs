// Vê a página inteira do site montado, da abertura ao fim, e acusa erro de página ou rolagem para o lado. Serve para os dois sites.
// Uso: BASE=http://127.0.0.1:5320 [MOTOR=webkit] node testes/visual/inteira.mjs <saida.jpg> <largura>x<altura> [passo]
import sharp from 'sharp';
import { abrirNavegador, SAFARI } from './navegador.mjs';
const [saida, tam, passo = '0.75'] = process.argv.slice(2), [L, A] = tam.split('x').map(Number);
const nav = await abrirNavegador(), ctx = await nav.newContext({ viewport: { width: L, height: A }, hasTouch: L < 800, isMobile: L < 800 }), pag = await ctx.newPage(), erros = new Set(), fotos = [];
pag.on('pageerror', (e) => erros.add(e.message));
// no motor do Safari a própria foto tenta pôr um estilo na página, e a trava de segurança do site recusa: não é do site
pag.on('console', (m) => { if (m.type() === 'error' && !(SAFARI && /apply a stylesheet/.test(m.text()))) erros.add(m.text()); });
const foto = async () => fotos.push(await pag.screenshot({ type: 'jpeg', quality: 86 }));
await pag.goto(process.env.BASE ?? 'http://127.0.0.1:5320');
await pag.waitForTimeout(3500); await foto();
if (process.env.ABRIR) { await pag.mouse.click(L / 2, A / 2); await pag.waitForTimeout(9000); await foto(); } else { await pag.waitForTimeout(12000); await foto(); }
let y = await pag.evaluate(() => scrollY);
for (;;) {
  const alt = await pag.evaluate(() => document.documentElement.scrollHeight), alvo = Math.min(y + A * +passo, alt - A);
  if (alvo <= y + 1) break;
  for (let k = 1; k <= 8; k++) { await pag.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y + (alvo - y) * k / 8); await pag.waitForTimeout(40); }
  y = alvo; await pag.waitForTimeout(700); await foto();
}
console.log(tam, SAFARI ? 'Safari' : 'Chromium', fotos.length, 'fotos', 'sobra', await pag.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'erros', [...erros]);
const C = +(process.env.COLUNAS ?? 9), w = L + 8, h = A + 8;
await sharp({ create: { width: Math.min(C, fotos.length) * w, height: Math.ceil(fotos.length / C) * h, channels: 3, background: '#0a6' } }).composite(fotos.map((f, i) => ({ input: f, left: (i % C) * w, top: Math.floor(i / C) * h }))).jpeg({ quality: 82 }).toFile(saida);
await nav.close();
