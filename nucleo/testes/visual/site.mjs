// @ts-nocheck
// Confirma a presença no site de verdade, com o gesto e a lembrança dele, do começo ao fim, e fotografa cada passo. A API é a de mentira.
// Uso: node nucleo/testes/visual/site.mjs <pasta das fotos> [parte do nome do roteiro]      PORTA troca a porta; MOTOR=webkit usa o motor do iPhone
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { abrirEstudio } from './estudio.mjs';
import { abrirNavegador, SAFARI } from './navegador.mjs';

const [pasta = 'fotos', so = ''] = process.argv.slice(2), falhas = [];
mkdirSync(pasta, { recursive: true });
const { base, fechar } = await abrirEstudio(), nav = await abrirNavegador();
const movel = { deviceScaleFactor: 1.5, hasTouch: true, isMobile: true }, TELAS = { celular: { viewport: { width: 390, height: 844 }, ...movel }, pequeno: { viewport: { width: 360, height: 640 }, ...movel }, teclado: { viewport: { width: 360, height: 640 }, ...movel }, computador: { viewport: { width: 1440, height: 900 } } };

async function roteiro(nome, onde, fazer) {
  const inteiro = `${nome}-${onde}`;
  if (!inteiro.includes(so)) return;
  const casa = `site-${inteiro}`, ctx = await nav.newContext({ ...TELAS[onde], locale: 'pt-BR', timezoneId: 'America/Fortaleza', extraHTTPHeaders: { 'x-casa': casa } }), pag = await ctx.newPage(), fotos = [], erro = (t) => falhas.push(`${inteiro}: ${t}`);
  pag.setDefaultTimeout(20_000);
  pag.on('pageerror', (e) => erro(`pageerror ${e.message}`)); pag.on('console', (m) => { if (m.type() === 'error' && !/status of 401/.test(m.text())) erro(`console ${m.text()}`); });
  const viva = (s) => pag.locator(`.tela:not(.tela-saindo) ${s}`), foto = async (ms = 750, alvo = pag) => { await pag.waitForTimeout(ms); fotos.push(await alvo.screenshot({ type: 'jpeg', quality: 90 })); };
  const { width, height } = TELAS[onde].viewport, teclar = (aberto) => (onde === 'teclado' ? pag.setViewportSize({ width, height: aberto ? 380 : height }) : null);
  const j = { pag, viva, foto, erro, teclar,
    tela: async (id) => { await pag.waitForSelector(`.fluxo[data-tela="${id}"] .tela:not(.tela-saindo)`); await pag.waitForTimeout(550); },
    tocar: (t) => pag.locator('.tela:not(.tela-saindo), .lugar-pagina').getByRole('button', { name: t }).last().click(),
    /** O gesto, onde o site tem um: aqui, segurar o dia 9. */
    async gesto() {
      await pag.waitForSelector('.gesto-dia, .fluxo[data-tela="acerto"]'); const dia = await pag.$('.gesto-dia');
      if (!dia) return;
      await foto(); const b = await dia.boundingBox(); await pag.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await pag.mouse.down(); await foto(1300); await pag.waitForSelector('.gesto-cheio'); await pag.mouse.up(); await foto(900);
    },
    async ate(junto) {
      await pag.goto(`${base}/?confirmar`, { timeout: 60_000, waitUntil: 'domcontentloaded' }); await j.tela('nome'); await teclar(true); await viva('input').first().fill('Mariana Albuquerque'); await foto();
      await j.tocar(/^Seguir$/); await j.tela('whatsapp'); await viva('input').first().fill('84999990000'); await foto();
      await j.tocar(/^Seguir$/); await j.tela('junto');
      if (await viva('.roda li').count()) erro('a roda apareceu com uma pessoa só');
      for (const [i, p] of junto.entries()) { await j.tocar(i ? /Somar mais/ : /Vem mais/); await viva('.quem input[type=text]').nth(i).fill(p); if (!i) await foto(500); }
      await foto(); await teclar(false); if (onde === 'teclado') await foto();
      await j.tocar(junto.length ? /omos 3/ : /ou só eu/); await j.gesto(); await j.tela('acerto'); await foto(1200);
    },
    async fim() {
      await j.tela('pronto'); await pag.waitForSelector('.tela-lembranca :is(img, canvas)'); await foto(1700);
      const caixa = await viva('.tela-lembranca :is(img, canvas)').boundingBox(), larga = await viva('.tela-meio').boundingBox();
      if (caixa.width < larga.width * 0.9) erro(`a lembrança está pequena: ${Math.round(caixa.width)} de ${Math.round(larga.width)}`);
      if (/repass/i.test(await pag.locator('.fluxo').innerText())) erro('ainda fala em repasse');
      await teclar(true); if (onde === 'teclado') await foto();
      await viva('.tela-lembranca .botao').scrollIntoViewIfNeeded(); await foto(); await teclar(false);
      await viva('.tela-corpo').evaluate((e) => e.scrollTo(0, 99999)); await foto();
      const codigo = await pag.evaluate(() => JSON.parse(localStorage.getItem('minhas-presencas'))[0].codigo);
      await pag.goto(`${base}/meu?c=${codigo}`); await pag.waitForSelector('.lugar-corpo h1'); await foto(900);
    },
  };
  try { await fetch(`${base}/teste/limpar`, { method: 'POST', headers: { 'x-casa': casa }, body: '{"cartao":{"taxa":498}}' }); await fazer(j); } catch (e) { erro(String(e.message).split('\n').slice(0, 3).join(' ')); await foto(0).catch(() => {}); }
  await ctx.close();
  const C = onde === 'computador' ? 3 : 6, L = onde === 'computador' ? 760 : 420, pecas = [];
  let topo = 0;
  for (let i = 0; i < fotos.length; i += C) {
    const fila = await Promise.all(fotos.slice(i, i + C).map((f) => sharp(f).resize({ width: L }).toBuffer({ resolveWithObject: true })));
    fila.forEach(({ data }, k) => pecas.push({ input: data, left: k * (L + 8), top: topo })); topo += Math.max(...fila.map(({ info }) => info.height)) + 8;
  }
  await sharp({ create: { width: C * (L + 8), height: topo || 10, channels: 3, background: '#0a6' } }).composite(pecas).jpeg({ quality: 86 }).toFile(path.join(pasta, `${inteiro}.jpg`));
  console.log(inteiro, fotos.length, 'fotos');
}
const agora = async (j) => { await j.ate([]); await j.tocar(/Pagar agora/); await j.tela('pix'); await j.foto(); await j.tocar(/Já fiz o Pix/); await j.fim(); };
const depois = async (j) => { await j.ate(['Rafael Duarte', 'Bia']); await j.tocar(/Pagar depois/); await j.tela('mes'); await j.viva('.mes').filter({ hasText: 'março' }).click(); await j.foto(); await j.tocar(/Combinar para março/); await j.fim(); };
// quem ainda não entrou recebe 401: a API de mentira não tem painel
const painel = async (j) => { await j.pag.route('**/api/painel*', (r) => r.fulfill({ status: 401, json: { entrar: true } })); await j.pag.goto(`${base}/painel`, { waitUntil: 'domcontentloaded' }); await j.pag.waitForSelector('input[type=password]'); await j.foto(1200); if (/lista de presentes/i.test(await j.pag.locator('body').innerText())) j.erro('a entrada do painel ainda fala da lista de presentes'); };

const fila = ['celular', 'pequeno', 'teclado', 'computador'].flatMap((o) => [() => roteiro('agora', o, agora), () => roteiro('depois', o, depois), ...(o === 'teclado' ? [] : [() => roteiro('painel', o, painel)])]);
await Promise.all(Array.from({ length: SAFARI ? 2 : 3 }, async () => { while (fila.length) await fila.shift()(); }));
await nav.close(); await fechar();
console.log(falhas.length ? `FALHOU\n${falhas.join('\n')}` : 'tudo certo');
process.exit(falhas.length ? 1 : 0);
