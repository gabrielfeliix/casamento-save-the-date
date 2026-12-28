// Confirma a presença no site montado, com as funções de api/ de verdade e banco leve, e confere no painel de onde ela veio.
// Uso: npm run build, MODO=completo PORTA=5320 node nucleo/testes/servir.mjs e depois node testes/visual/confirmar.mjs <saida.jpg> <largura>x<altura>
import sharp from 'sharp';
import { abrirNavegador } from './navegador.mjs';
const [saida, tam = '390x844'] = process.argv.slice(2), [L, A] = tam.split('x').map(Number), base = process.env.BASE ?? 'http://127.0.0.1:5320';
const nav = await abrirNavegador(), ctx = await nav.newContext({ viewport: { width: L, height: A }, hasTouch: L < 700, isMobile: L < 700 });
const pag = await ctx.newPage(), fotos = [], erros = [];
pag.setDefaultTimeout(8000);
pag.on('pageerror', (e) => erros.push(e.message)); pag.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
const foto = async (ms = 900) => { await pag.waitForTimeout(ms); fotos.push(await pag.screenshot({ type: 'jpeg', quality: 90 })); };
const viva = (s) => pag.locator(`.tela:not(.tela-saindo) ${s}`);
try {
  await pag.goto(`${base}/?confirmar`);
  await pag.waitForSelector('.tela'); await foto(1500);
  await viva('input').first().fill('Pedro Teste');
  for (let i = 0; i < 6 && !(await pag.$('.gesto-dia')); i++) {
    const tel = viva('input[type="tel"]'); if (await tel.count()) await tel.fill('(84) 99999-0000');
    await pag.waitForTimeout(600); await viva('.tela-pe .botao').first().click(); await foto(1100);
  }
  const b = await pag.locator('.gesto-dia').boundingBox();
  await pag.waitForTimeout(600); await pag.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await pag.mouse.down(); await foto(900); await pag.mouse.up(); await foto(400); await pag.waitForTimeout(2600);
  // solta quando o coração já parece fechado: a linha tem de terminar sozinha
  await pag.mouse.down(); await pag.waitForTimeout(2420); await pag.mouse.up(); await foto(1500); await pag.waitForTimeout(2500); await foto(300);
  for (let i = 0; i < 6 && !(await pag.$('.tela-pronto, .postal, .lembranca')); i++) {
    const pix = viva('.escolha').filter({ hasText: /pix/i }), pe = viva('.tela-pe .botao');
    await pag.waitForTimeout(600);
    const fiz = viva('button').filter({ hasText: /Já fiz o Pix/ });
    if (await fiz.count()) await fiz.first().click(); else if (await pix.count()) await pix.first().click(); else if (await pe.count()) await pe.first().click();
    await foto(1500);
  }
  await foto(2000);
  const minha = await pag.evaluate(() => Object.entries(localStorage).map(([k, v]) => `${k}=${v}`).join('\n').match(/"codigo":"([^"]+)"/)?.[1]);
  console.log('código guardado', !!minha);
  await pag.goto(`${base}/meu?c=${minha}`); await foto(2500);
  await pag.goto(base); await pag.waitForTimeout(1500); console.log('botão', await pag.evaluate(() => document.querySelector('.cena-presenca [data-confirmar]').textContent));
  await pag.goto(`${base}/painel`); await pag.waitForTimeout(800); await pag.fill('input[type="password"]', 'casamento-teste'); await pag.keyboard.press('Enter'); await foto(2500);
  console.log('painel diz de onde veio', await pag.evaluate(() => /save the date/i.test(document.body.innerText)));
} finally {
  console.log('fotos', fotos.length, 'erros', erros);
  const C = +(process.env.COLUNAS ?? 6), w = L + 8, h = A + 8;
  await sharp({ create: { width: Math.min(C, fotos.length) * w, height: Math.ceil(fotos.length / C) * h, channels: 3, background: '#0a6' } }).composite(fotos.map((f, i) => ({ input: f, left: (i % C) * w, top: Math.floor(i / C) * h }))).jpeg({ quality: 85 }).toFile(saida);
  await nav.close();
}
