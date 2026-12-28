// Gera em public/arte as peças pintadas com o pincel do site (precisa do estudio.mjs ligado): node testes/visual/assar.mjs [nome...]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
const quais = process.argv.slice(2), quer = (n) => !quais.length || quais.includes(n), ARTE = 'public/arte/';
const nav = await chromium.connectOverCDP('http://127.0.0.1:9344'), ctx = await nav.newContext({ viewport: { width: 1200, height: 900 } }), nitido = await nav.newContext({ deviceScaleFactor: 1.5 });
const png = (d) => Buffer.from(d.split(',')[1], 'base64');
try {
  const pag = await ctx.newPage(); pag.on('pageerror', (e) => console.log(e.message)); pag.on('console', (m) => m.type() === 'error' && console.log(m.text()));
  await pag.goto('http://127.0.0.1:5321/testes/visual/assar.html'); await pag.waitForFunction(() => window.pronto);
  const assar = async (W, H, modo, ped, beirada, ganho) => png(await pag.evaluate(({ W, H, modo, ped, beirada, ganho }) => { const p = window.deitadas(...ped); for (const x of p) x.largura = (ped[4] - ped[3]) * H / Math.max(1, ped[0] - 1) * x.vai; return window.assar(W, H, modo, p, beirada ?? undefined, ganho); }, { W, H, modo, ped, beirada, ganho }));
  const salvar = async (nome, b, op, mexer = (s) => s) => { const r = await mexer(sharp(b)).webp(op).toFile(ARTE + nome); console.log(nome, r.width, r.height, Math.round(r.size / 1024) + ' KB'); };
  // o quadro do pedido: a forma (só o alfa) e o relevo da mesma pintura
  // folga embaixo e dos lados para a tinta acabar em ponta de pincel; em cima não, que a cabeça dela encosta ali
  const Q = [7, .115, .885, .122, .85, 1.75, .07, 11];
  if (quer('quadro')) {
    await salvar('quadro-forma.webp', await assar(900, 900, 'mascara', Q), { quality: 40, alphaQuality: 72 });
    await salvar('quadro-relevo.webp', await assar(900, 900, 'relevo', Q, null, 2.6), { quality: 34, alphaQuality: 40 }, (s) => s.resize(720));
  }
  // as beiras de cima e de baixo das cenas de tela cheia
  const B = [3, -.2, 1.2, -.2, .75, 1.9, .05, 23];
  if (quer('beira')) {
    await salvar('beira-baixo.webp', await assar(1600, 200, 'mascara', B, [128, 168, .4, 44]), { quality: 40, alphaQuality: 70 });
    await salvar('beira-cima.webp', await assar(1600, 200, 'mascara', [3, -.2, 1.2, -.2, .75, 1.9, .05, 41], [170, 126, .62, 44]), { quality: 40, alphaQuality: 70 }, (s) => s.flip());
  }
  // a trama leve que vai por cima de filme
  if (quer('trama')) await salvar('trama.webp', await assar(1100, 1100, 'relevo', [7, -.2, 1.2, -.02, 1.02, 1.7, .03, 5], null, 2.2), { quality: 26, alphaQuality: 30 }, (s) => s.resize(720));
  // a abertura pronta, para quem não tem gráficos ou prefere tudo parado, e a base do postal
  for (const [nome, W, H, postal] of [['abertura-retrato', 860, 1864], ['abertura-paisagem', 1920, 1100], ['postal', 1080, 1350, true]]) if (quer(nome)) {
    const p2 = await (nome.includes('retrato') ? nitido : ctx).newPage(); await p2.setViewportSize({ width: postal ? W : Math.round(W / (nome.includes('retrato') ? 2 : 1)), height: postal ? H : Math.round(H / (nome.includes('retrato') ? 2 : 1)) });
    await p2.goto(`http://127.0.0.1:5321/testes/visual/pintura.html?pintada${postal ? '&postal' : ''}`); await p2.waitForFunction(() => window.cena);
    await p2.waitForTimeout(400);
    const b = png(await p2.evaluate(async () => { const b = await window.cena.foto(); return new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(l.result); l.readAsDataURL(b); }); }));
    await salvar(nome + '.webp', b, { quality: 76 }); await p2.close();
  }
} finally { await ctx.close(); await nitido.close(); await nav.close(); }
process.exit(0);
