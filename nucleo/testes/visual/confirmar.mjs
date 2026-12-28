// @ts-nocheck
// Percorre a confirmação e o lugar da pessoa como um convidado, confere o que aparece e fotografa cada passo.
// Uso: node nucleo/testes/visual/confirmar.mjs <pasta das fotos> [parte do nome do roteiro]
// Com REAL=1 passa pelas funções de api/ de verdade, um roteiro por vez: para ir mais rápido, abra vários com PORTA e roteiros diferentes.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { abrirEstudio } from './estudio.mjs';
import { abrirNavegador } from './navegador.mjs';

const [pasta = 'fotos', so = ''] = process.argv.slice(2), falhas = [], REAL = !!process.env.REAL;
mkdirSync(pasta, { recursive: true });
const { base, fechar } = await abrirEstudio(), nav = await abrirNavegador();
const TELAS = { celular: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true }, pequeno: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true }, computador: { viewport: { width: 1440, height: 900 } } };
const OITO = ['Maria Aparecida dos Santos', 'João Guilherme', 'Bartolomeu', 'Ana', 'Maximiliana', 'Zé', 'Francisca das Chagas'];

/** Os mesmos ajustes do jeito que o servidor de verdade guarda. */
const comoNoPainel = ({ pix, cartao, recebe, ...geral }) => ({ modo: recebe === false ? 'demo' : pix === null ? 'vazio' : pix ?? (cartao ? 'completo' : 'chave'), geral });

async function roteiro(nome, onde, ajustes, fazer, { caminho = '/nucleo/testes/visual/confirmar.html', ...mais } = {}) {
  const inteiro = `${nome}-${onde}`;
  if (!inteiro.includes(so)) return;
  const casa = inteiro, ctx = await nav.newContext({ ...TELAS[onde], locale: 'pt-BR', timezoneId: 'America/Fortaleza', extraHTTPHeaders: { 'x-casa': casa }, ...mais }), pag = await ctx.newPage(), fotos = [];
  pag.setDefaultTimeout(9000);
  // a página do site muda por conta de quem a faz: aqui só importa ter chegado nela
  await ctx.route((u) => u.pathname === '/', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
  const erro = (t) => falhas.push(`${inteiro}: ${t}`);
  pag.on('pageerror', (e) => erro(`pageerror ${e.message}`));
  pag.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|cena de mentira/.test(m.text())) erro(`console ${m.text()}`); });
  const teste = async (acao, dados = {}) => {
    const r = await fetch(`${base}/teste/${acao}`, { method: 'POST', headers: { 'x-casa': casa }, body: JSON.stringify(REAL && acao === 'limpar' ? comoNoPainel(dados) : dados) }).then((x) => x.json());
    if (REAL && acao === 'quantos') for (const g of r.gente) g.mes = g.acerto_mes;
    return r;
  };
  const botao = (t) => pag.locator('.tela:not(.tela-saindo), .lugar-pagina').getByRole('button', t === 'Seguir' ? { name: t, exact: true } : { name: t }).last();
  const j = {
    pag, ctx, teste, botao, erro,
    tela: (id) => pag.waitForSelector(`.fluxo[data-tela="${id}"] .tela:not(.tela-saindo)`),
    tocar: async (t) => { await botao(t).click(); },
    escrever: (rotulo, t) => pag.locator('.tela:not(.tela-saindo)').getByLabel(rotulo).last().fill(t),
    async foto(titulo) {
      // espera as passagens e a chegada dos laços acabarem: a agulha gira para sempre e fica de fora
      await pag.waitForTimeout(120);
      await pag.evaluate(() => Promise.race([new Promise((ok) => { setTimeout(ok, 4000); }), Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))]));
      await pag.waitForTimeout(80);
      // nada pode passar da largura nem ficar escondido atrás de outra coisa
      const sobra = await pag.evaluate(() => { const l = innerWidth, fora = []; for (const e of document.querySelectorAll('.tela:not(.tela-saindo) *, .fluxo-topo *, .lugar-pagina *')) { const r = e.getBoundingClientRect(); if (r.width && r.height && (r.right > l + 1 || r.left < -1) && !e.closest('svg, .so-leitor')) fora.push(`${e.className || e.tagName} ${Math.round(r.left)} a ${Math.round(r.right)} de ${l}`); } return fora.slice(0, 4); });
      if (sobra.length) erro(`passa da largura em ${titulo}: ${sobra.join(', ')}`);
      fotos.push([titulo, await pag.screenshot({ type: 'jpeg', quality: 88 })]);
    },
    /** A página de cima a baixo, sem as passagens. */
    async fotoToda(titulo) { await pag.evaluate(() => scrollTo(0, 0)); await j.foto(titulo); fotos.pop(); fotos.push([titulo, await pag.screenshot({ type: 'jpeg', quality: 88, fullPage: true })]); },
    api: (dados) => fetch(`${base}/api/presenca`, { method: 'POST', headers: { 'x-casa': casa, 'Content-Type': 'application/json' }, body: JSON.stringify(dados) }).then((r) => r.json()),
    async assinar() { const q = await pag.locator('.gesto-palco svg').boundingBox(); await pag.mouse.move(q.x + 60, q.y + q.height * .6); await pag.mouse.down(); for (let i = 1; i < 16; i++) await pag.mouse.move(q.x + 60 + i * 14, q.y + q.height * (.6 - .22 * Math.sin(i * 1.1))); await pag.mouse.up(); await botao('Eu vou').click(); },
    /** Vai até a tela pedida, passando pelo gesto quando a página foi aberta com ele. */
    async ate(fim, { nome: n = 'Marina Duarte', junto = ['Rafael Duarte', 'Bia'] } = {}) {
      // logo depois de abrir a folha não aceita toque: é a proteção contra o toque duplo, e o robô escreve mais rápido que isso
      await pag.click('#abrir'); await j.tela('nome'); await j.escrever('Seu nome', n); await pag.waitForTimeout(520); if (fim === 'nome') return;
      await j.tocar('Seguir'); await j.tela('whatsapp'); await j.escrever('Seu WhatsApp', '84999990000'); if (fim === 'whatsapp') return;
      await j.tocar('Seguir'); await j.tela('junto');
      for (const [i, p] of junto.entries()) { await j.tocar(i ? 'Somar mais uma pessoa' : 'Vem mais alguém comigo'); await pag.locator('.quem input[type=text]').nth(i).fill(p); }
      if (fim === 'junto') return;
      const comGesto = /[?&](gesto|quebra)/.test(caminho), quem = junto.length ? `omos ${junto.length + 1}` : 'ou só eu';
      await j.tocar(new RegExp(comGesto ? `^${junto.length ? 'S' : 'V'}${quem}$` : `^Confirmar, ${junto.length ? 's' : 'v'}${quem}$`));
      if (!comGesto) return; await j.tela('gesto'); if (fim === 'gesto') return;
      await pag.waitForTimeout(500); await j.assinar();
    },
  };
  try { await teste('limpar', ajustes); await pag.goto(base + caminho, { timeout: 25_000 }); await fazer(j); } catch (e) { erro(String(e.message).split('\n').slice(0, 3).join(' ')); fotos.push(['parou aqui', await pag.screenshot({ type: 'jpeg', quality: 80 }).catch(() => null)]); }
  await ctx.close();
  const boas = fotos.filter(([, f]) => f);
  if (!boas.length) return;
  // folha com as fotos lado a lado; as páginas inteiras são mais altas que as telas
  const colunas = Math.min(boas.length, onde === 'computador' ? 2 : 4), L = onde === 'computador' ? 1000 : 480, pecas = [];
  let topo = 0;
  for (let i = 0; i < boas.length; i += colunas) {
    const fila = await Promise.all(boas.slice(i, i + colunas).map(([, f]) => sharp(f).resize({ width: L }).toBuffer({ resolveWithObject: true })));
    fila.forEach(({ data }, k) => pecas.push({ input: data, left: k * (L + 10), top: topo }));
    topo += Math.max(...fila.map(({ info }) => info.height)) + 10;
  }
  await sharp({ create: { width: colunas * (L + 10), height: topo, channels: 3, background: '#0a6' } }).composite(pecas).jpeg({ quality: 84 }).toFile(path.join(pasta, `${inteiro}.jpg`));
  console.log(inteiro, boas.map(([t]) => t).join(' | '));
}
/** Está todo à vista, sem ficar atrás dos botões do pé? */
const inteiroNaTela = (j, alvo) => alvo.evaluate((e) => { const r = e.getBoundingClientRect(), pe = e.closest('.tela').querySelector('.tela-pe'), fim = pe && !pe.contains(e) ? pe.getBoundingClientRect().top : innerHeight, topo = e.closest('.fluxo-palco').getBoundingClientRect().top; return r.height > 0 && r.top >= topo - 1 && r.bottom <= fim + 1; });
const conferir = (j, ok, texto) => { if (!ok) j.erro(texto); };

const inteiro = async (j) => {
  await j.pag.click('#abrir'); await j.tela('nome'); await j.foto('chegada');
  await j.tocar('Seguir'); await j.foto('sem nome');
  await j.escrever('Seu nome', 'marina duarte'); await j.foto('nome');
  await j.tocar('Seguir'); await j.tela('whatsapp'); await j.pag.locator('.linha-grande').last().pressSequentially('84999990000'); await j.foto('whatsapp');
  conferir(j, await j.pag.locator('.linha-grande').last().inputValue() === '84 99999 0000', 'a máscara do WhatsApp não separou o número');
  await j.pag.keyboard.press('Enter'); await j.tela('junto'); await j.foto('junto vazio');
  conferir(j, !(await j.pag.locator('.roda li').count()), 'mostrou a roda com uma pessoa só');
  await j.tocar('Vem mais alguém comigo'); await j.pag.locator('.quem input').first().fill('Rafael Duarte'); await j.tocar('Somar mais'); await j.pag.locator('.quem input').nth(1).fill('Bia'); await j.foto('junto');
  conferir(j, (await j.pag.locator('.tela:not(.tela-saindo) .roda-um:not(.roda-sai)').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).join() === 'M Marina,R Rafael,B Bia', 'a roda não mostra as três pessoas');
  await j.pag.locator('.tela:not(.tela-saindo) .tela-corpo').evaluate((e) => e.scrollTo(0, 0)); await j.foto('junto, a roda');
  conferir(j, /Passo 3 de 5\s+Quem vai/.test(await j.pag.locator('.fluxo-passo').innerText()) && await j.pag.locator('.fluxo-fita .feita').count() === 2, 'o caminho não diz o passo 3 de 5');
  // voltar pelo celular e pelo botão: o que foi escrito continua lá
  await j.pag.goBack(); await j.tela('whatsapp'); conferir(j, await j.pag.locator('.tela:not(.tela-saindo) .linha-grande').inputValue() === '84 99999 0000', 'voltar perdeu o WhatsApp');
  await j.tocar('Seguir'); await j.tela('junto'); conferir(j, await j.pag.locator('.tela:not(.tela-saindo) .quem li').count() === 2, 'voltar perdeu quem vai junto');
  await j.tocar('Confirmar, somos 3'); await j.tela('acerto'); await j.foto('acerto');
  const conta = await j.pag.locator('.notinha').innerText(); conferir(j, /3 pessoas × R\$\s119/.test(conta) && /R\$\s357/.test(conta), `conta errada: ${conta}`);
  conferir(j, (await j.teste('quantos')).gente.length === 1, 'não gravou uma pessoa só');
  await j.tocar('Pagar depois'); await j.tela('mes'); await j.foto('mês'); await j.pag.locator('.mes').filter({ hasText: 'março' }).click(); await j.foto('mês escolhido');
  await j.tocar('Combinar para março'); await j.tela('pronto'); await j.foto('pronto');
  await j.pag.locator('.tela:not(.tela-saindo) .tela-corpo').evaluate((e) => e.scrollTo(0, 9999)); await j.foto('pronto, fim');
  await j.tocar('Deixar um recado'); await j.escrever('Recado para nós dois', 'Que seja lindo'); await j.tocar('Enviar o recado'); await j.pag.waitForSelector('text=Recado guardado'); 
  const g = (await j.teste('quantos')).gente[0]; conferir(j, g.recado === 'Que seja lindo' && g.mes === '2027-03' && g.pessoas.length === 3, `ficou errado: ${JSON.stringify(g).slice(0, 200)}`);
  // o voltar no fim fecha tudo e deixa a pessoa no site
  await j.pag.goBack(); await j.pag.waitForSelector('.fluxo:not([open])', { state: 'attached' }); conferir(j, j.pag.url().includes('confirmar.html'), 'voltar no fim saiu do site');
  await j.pag.waitForTimeout(400); await j.pag.click('#abrir'); await j.tela('pronto'); await j.pag.waitForSelector('text=Confirmar outra pessoa');
};
/** Sozinho e com o gesto no caminho: vira mais um passo, e o traço continua indo para o banco. */
const comGesto = async (j) => {
  await j.ate('junto', { junto: [] }); await j.foto('junto, só eu'); conferir(j, /Passo 3 de 6/.test(await j.pag.locator('.fluxo-passo').innerText()), 'o gesto não contou como passo');
  await j.tocar('Vou só eu'); await j.tela('gesto'); await j.foto('gesto'); await j.pag.waitForTimeout(300); await j.assinar(); await j.tela('acerto'); await j.foto('acerto');
  await j.tocar('Pagar depois'); await j.tela('mes'); await j.pag.locator('.mes').first().click(); await j.tocar('Combinar para'); await j.tela('pronto'); await j.foto('pronto');
  conferir(j, (await j.teste('quantos')).gente[0].assinatura.startsWith('M'), 'o traço do gesto não foi guardado');
};
const sozinho = async (j) => { await j.ate('junto', { junto: [] }); await j.foto('só eu'); await j.tocar('Confirmar, vou só eu'); await j.tela('acerto'); await j.foto('acerto'); conferir(j, !/repass/i.test(await j.pag.locator('.fluxo').innerText()), 'ainda fala em repasse'); };
const pix = async (j) => {
  await j.ate('fim'); await j.tela('acerto'); await j.foto('acerto'); await j.tocar('Pagar agora'); await j.tela('pix'); await j.foto('pix');
  await j.pag.goBack(); await j.tela('acerto'); await j.tocar('Pagar agora'); await j.tela('pix');
  conferir(j, (await j.teste('quantos')).cobrancas.length === 1, 'voltar e seguir criou outra cobrança');
  if (await j.botao('Já fiz o Pix').count()) { await j.tocar('Já fiz o Pix'); await j.tela('pronto'); await j.foto('avisou'); } else {
    await j.teste('pagou', { codigo: (await j.teste('quantos')).gente[0].codigo }); await j.tela('pronto'); await j.foto('caiu sozinho');
  }
  await j.pag.locator('.tela:not(.tela-saindo) .tela-corpo').evaluate((e) => e.scrollTo(0, 9999)); await j.foto('fim');
};
const cheio = async (j) => {
  await j.ate('junto', { nome: 'Maximiliano Bartolomeu de Albuquerque Cavalcanti', junto: OITO });
  await j.pag.locator('.quem-crianca').nth(3).click(); await j.foto('oito, fim da lista'); await j.pag.locator('.tela:not(.tela-saindo) .tela-corpo').evaluate((e) => e.scrollTo(0, 0)); await j.foto('oito, começo');
  conferir(j, !(await j.botao('Somar mais').isVisible()), 'deixou passar do máximo');
  await j.tocar('Confirmar, somos 8'); await j.tela('acerto'); await j.foto('acerto');
  await j.tocar('Pagar no dia'); await j.tela('pronto'); await j.foto('pronto');
};
const semRede = async (j) => {
  await j.ate('junto'); await j.teste('falhar', { como: 'rede' }); await j.tocar('Confirmar, somos 3'); await j.pag.waitForSelector('text=Sem conexão agora'); await j.foto('sem internet ao guardar'); conferir(j, await inteiroNaTela(j, j.botao('Confirmar, somos 3')), 'o botão de confirmar ficou cortado');
  await j.teste('falhar'); await j.tocar('Confirmar, somos 3'); await j.tela('acerto'); conferir(j, (await j.teste('quantos')).gente.length === 1, 'tentar de novo gravou em dobro');
  await j.teste('falhar', { como: 'rede', quando: 'pagar' }); await j.tocar('Pagar agora'); await j.pag.waitForSelector('text=Sem conexão agora'); await j.foto('sem internet ao pagar');
  await j.teste('falhar'); await j.teste('ajustar', { valor: 12900 }); await j.tocar('Pagar agora'); await j.pag.waitForSelector('text=O valor mudou'); await j.foto('o valor mudou');
  await j.teste('falhar', { como: 'rede' }); await j.pag.reload(); await j.pag.waitForSelector('text=Tentar de novo'); await j.foto('recarregou sem internet');
  await j.teste('falhar'); await j.tocar('Tentar de novo'); await j.tela('acerto'); await j.foto('retomou');
};
/** O casal muda o preço com o código do Pix na tela: o código velho sai e a pessoa vê a conta nova antes. */
const mudouAConta = async (j) => {
  await j.ate('fim'); await j.tela('acerto'); await j.tocar('Pagar agora'); await j.tela('pix'); await j.teste('ajustar', { valor: 12900 });
  await j.pag.waitForSelector('text=A conta mudou', { timeout: 20_000 }); await j.tela('acerto'); await j.foto('a conta mudou'); conferir(j, /R\$\s387/.test(await j.pag.locator('.notinha').innerText()), 'não mostrou a conta nova');
};
/** Saiu gente depois de pagar: a página diz quanto entrou e quanto volta. */
const sobrou = async (j) => {
  const p = await semear(j), igual = { acao: 'pagar', codigo: p.codigo, forma: 'pix', esperado: 35700, tentativa: 'semente-de-prova-2' }; await j.api(igual); await j.teste('pagou', { codigo: p.codigo });
  await abrirLugar(j, p); await j.tocar('Mudar quem vai'); await j.tela('mudar'); await j.pag.waitForTimeout(520); await j.pag.locator('.quem-tirar').last().click(); await j.tocar('Guardar, somos 2');
  await j.pag.waitForSelector('text=/agora são R\\$\\s238/'); await j.pag.waitForSelector('.fluxo:not([open])', { state: 'attached' }); await j.fotoToda('sobrou');
};
const semPix = async (j) => { await j.ate('fim', { junto: [] }); await j.tela('acerto'); await j.foto('só depois'); conferir(j, !(await j.botao('Pagar agora').count()), 'ofereceu pagar sem ter como'); };
const recusa = async (j) => {
  await j.pag.click('#abrir'); await j.tela('nome'); await j.tocar('Não vou conseguir ir'); await j.tela('recusar'); await j.escrever('Seu nome', 'Tio Expedito'); await j.foto('não vai'); await j.tocar('Avisar que não vou'); await j.tela('recusou'); await j.foto('avisou');
  await j.tocar('Mudei de ideia'); await j.tela('nome'); conferir(j, await j.pag.locator('.tela:not(.tela-saindo) .linha-grande').inputValue() === 'Tio Expedito', 'perdeu o nome de quem mudou de ideia');
};
const teclado = async (j) => {
  const { width, height } = j.pag.viewportSize(), aberto = () => j.pag.setViewportSize({ width, height: height - 336 });
  await j.pag.click('#abrir'); await j.tela('nome'); await aberto(); await j.escrever('Seu nome', 'Marina Duarte'); const campo = async (qual) => { await j.foto(qual); conferir(j, await inteiroNaTela(j, j.pag.locator('.tela:not(.tela-saindo) .linha-grande')), `o campo ficou escondido em ${qual}`); };
  await campo('nome'); await j.tocar('Seguir'); await j.tela('whatsapp'); await campo('whatsapp'); await j.escrever('Seu WhatsApp', '849999'); await j.tocar('Seguir'); await campo('número errado'); conferir(j, await inteiroNaTela(j, j.pag.locator('.tela:not(.tela-saindo) .linha .erro')), 'o erro do número ficou escondido');
  await j.escrever('Seu WhatsApp', '84999990000'); await j.tocar('Seguir'); await j.tela('junto'); await j.tocar('Vem mais'); await j.pag.locator('.quem input').first().fill('Rafael'); await j.tocar('Somar mais'); await j.pag.locator('.quem input').nth(1).fill('Bia'); await j.pag.waitForTimeout(500); await j.foto('junto');
  conferir(j, await inteiroNaTela(j, j.pag.locator('.tela:not(.tela-saindo) .quem input').nth(1)), 'o nome de quem vai junto ficou escondido');
  // no fim, com o teclado do recado aberto, a lembrança rola com a página em vez de espremer tudo
  await j.pag.setViewportSize({ width, height }); await j.tocar('Confirmar, somos 3'); await j.tela('acerto'); await j.tocar('Pagar depois'); await j.tela('mes'); await j.pag.locator('.mes').first().click(); await j.tocar('Combinar para'); await j.tela('pronto'); await j.tocar('Deixar um recado'); await aberto(); await j.pag.waitForTimeout(300); await j.pag.locator('.recado textarea').scrollIntoViewIfNeeded(); await j.foto('recado');
  conferir(j, await inteiroNaTela(j, j.pag.locator('.recado textarea')), 'o recado ficou escondido');
};
const fechada = async (j) => { await j.pag.click('#abrir'); await j.tela('fechada'); await j.foto('fechada'); };
const quebrado = async (j) => { await j.ate('gesto', { junto: [] }); await j.tocar('Eu vou, podem contar'); await j.tela('acerto'); await j.foto('gesto quebrado, seguiu'); };

/* ---------- o lugar da pessoa ---------- */
const semear = (j, junto = ['Rafael Duarte', 'Bia'], nome = 'Marina Duarte') => j.api({ acao: 'confirmar', tentativa: 'semente-de-prova-1', origem: 'convite', nome, whatsapp: '84999990000', recado: '', pessoas: [nome, ...junto].map((n) => ({ nome: n, crianca: false })), assinatura: 'M20,90L45,30L70,96L95,34L118,88L150,40L190,70L250,52' });
const abrirLugar = async (j, p, mais = '') => { await j.pag.goto(`${base}/meu?c=${p.codigo}${mais}`); await j.pag.waitForSelector('.lugar-corpo h1'); };
const rolar = (j, y) => j.pag.evaluate((n) => scrollTo(0, n), y);
const lugar = async (j) => {
  const p = await semear(j); await abrirLugar(j, p); await j.foto('chegada'); await j.fotoToda('página inteira');
  await j.tocar('Sim, contem'); await j.pag.waitForSelector('text=Vocês confirmaram de novo'); await rolar(j, 0); await j.foto('de pé');
  await j.tocar('Pagar depois'); await j.tela('mes'); await j.pag.locator('.mes').filter({ hasText: 'maio' }).click(); await j.tocar('Combinar para maio'); await j.pag.waitForSelector('text=R$ 357 em maio de 2027');
  await j.tocar('Mudar quem vai'); await j.tela('mudar'); await j.foto('mudar quem vai'); await j.pag.locator('.quem-tirar').last().click(); await j.tocar('Guardar, somos 2'); await j.pag.waitForSelector('.lugar-corpo >> text=R$ 238 em maio de 2027'); await j.pag.waitForSelector('.fluxo:not([open])', { state: 'attached' }); await j.fotoToda('mudou');
  await j.tocar('Pagar R$'); await j.tela('pix'); await j.foto('pix'); conferir(j, (await j.teste('quantos')).gente[0].mes === '2027-05', 'abrir o Pix perdeu o mês combinado');
  await j.tocar('Já fiz o Pix'); await j.pag.waitForSelector('text=a caminho'); await j.pag.waitForSelector('.fluxo:not([open])', { state: 'attached' }); await j.tocar('Ainda não fiz o Pix'); await j.tela('pix'); await j.pag.goBack(); await j.pag.waitForSelector('.fluxo:not([open])', { state: 'attached' });
  await j.teste('pagou', { codigo: p.codigo }); await j.pag.reload(); await j.pag.waitForSelector('text=Rodízio acertado'); await j.fotoToda('pago');
  await j.tocar('Mudar quem vai'); await j.tela('mudar'); await j.tocar('Somar mais'); await j.pag.locator('.quem input').last().fill('Tia Lúcia'); await j.tocar('Guardar, somos 3'); await j.pag.waitForSelector('text=Já recebemos'); await j.fotoToda('entrou mais uma');
  await j.tocar('Não vamos mais'); await j.tela('desistir'); await j.foto('desistir'); await j.tocar('Avisar que não vamos mais'); await j.pag.waitForSelector('h1:has-text("Obrigado por avisar")'); await j.pag.waitForTimeout(400); await j.foto('não vai');
  await j.tocar('Mudei de ideia'); await j.pag.waitForURL(/confirmar/); const r = await j.pag.evaluate(() => JSON.parse(sessionStorage.getItem('presenca-rascunho'))); conferir(j, r.nome === 'Marina Duarte' && r.codigo === p.codigo, 'não levou o nome para confirmar de novo');
  conferir(j, !(await j.pag.evaluate(() => localStorage.getItem('minhas-presencas'))), 'guardou no aparelho o código de quem só abriu o link');
};
const lugarCartao = async (j) => {
  const p = await semear(j, []); await abrirLugar(j, p); await j.tocar('Pagar R$'); await j.tela('pix'); await j.pag.waitForTimeout(600); await j.tocar('Prefiro pagar com cartão'); await j.tela('cartao'); await j.foto('cartão');
  await j.tocar('Ir para o pagamento');
  // a de verdade passa pela página de pagamento e já sabe que o cartão está em análise
  if (REAL) await j.pag.getByRole('link', { name: 'Deixar em análise' }).click();
  const esperando = REAL ? 'text=Pagamento em análise' : 'text=Confirmando o pagamento';
  await j.pag.waitForSelector(esperando); conferir(j, !j.pag.url().includes('payment_id'), 'não limpou o endereço'); await j.foto('voltou do cartão');
  await j.pag.reload(); await j.pag.waitForSelector(esperando); await j.teste('pagou', { codigo: p.codigo }); await j.pag.waitForSelector('text=Rodízio acertado'); await j.fotoToda('caiu');
  await j.teste('limpar', { cartao: CARTAO }); const o = await semear(j, []); await abrirLugar(j, o, '&status=rejected&payment_id=9'); await j.fotoToda('cartão recusado');
};
const lugarSoltos = async (j) => {
  await j.pag.goto(`${base}/meu?c=NADANADANADA`); await j.pag.waitForSelector('text=Não achei este lugar'); await j.foto('não achei');
  await j.pag.goto(`${base}/meu`); await j.pag.waitForSelector('text=Qual é o seu lugar'); await j.foto('sem código');
  await j.pag.evaluate(() => localStorage.setItem('minhas-presencas', JSON.stringify([{ codigo: 'AAA', nome: 'Marina Duarte' }, { codigo: 'BBB', nome: 'Vó Francisca' }]))); await j.pag.reload(); await j.pag.waitForSelector('text=De quem é o lugar'); await j.foto('dois no aparelho');
  const p = await semear(j, OITO.slice(0, 7)); await j.teste('falhar', { como: 'rede' }); await j.pag.goto(`${base}/meu?c=${p.codigo}`); await j.pag.waitForSelector('text=Sem conexão agora'); await j.foto('sem internet'); await j.teste('falhar'); await j.tocar('Tentar de novo'); await j.pag.waitForSelector('text=Continua de pé'); await j.fotoToda('oito');
};

const CARTAO = { taxa: 498 }, TUDO = { agora: true, depois: true, dia: true }, prova = '/nucleo/testes/visual/confirmar.html';
export const roteiros = [
  ...['celular', 'pequeno', 'computador'].flatMap((o) => [
    () => roteiro('inteiro', o, {}, inteiro),
    () => roteiro('pix', o, { cartao: CARTAO }, pix),
    () => roteiro('cheio', o, { crianca: { ate: 10, valor: 6000 }, formas: TUDO, cartao: CARTAO }, cheio),
    () => roteiro('lugar', o, { cartao: CARTAO }, lugar),
    () => roteiro('lugarcartao', o, { cartao: CARTAO }, lugarCartao),
    () => roteiro('lugarsoltos', o, {}, lugarSoltos),
    () => roteiro('sempix', o, { pix: null }, semPix, { caminho: `${prova}?semlembranca` }),
  ]),
  ...['celular', 'pequeno'].flatMap((o) => [
    () => roteiro('asaas', o, { pix: 'asaas' }, pix),
    () => roteiro('mudouaconta', o, { pix: 'asaas' }, mudouAConta),
    () => roteiro('sobrou', o, {}, sobrou),
    () => roteiro('semrede', o, {}, semRede),
    () => roteiro('recusa', o, {}, recusa),
    () => roteiro('teclado', o, {}, teclado),
  ]),
  () => roteiro('fechada', 'celular', { recebe: false }, fechada),
  () => roteiro('sozinho', 'celular', { cartao: CARTAO }, sozinho),
  () => roteiro('gesto', 'celular', {}, comGesto, { caminho: `${prova}?gesto` }),
  () => roteiro('gesto', 'computador', {}, comGesto, { caminho: `${prova}?gesto` }),
  () => roteiro('quebrado', 'celular', {}, quebrado, { caminho: `${prova}?quebra&cena` }),
  () => roteiro('parada', 'celular', { pix: null }, semPix, { reducedMotion: 'reduce' }),
];
// aparelhos demais ao mesmo tempo afogam o servidor de desenvolvimento, e a página nem abre
const fila = [...roteiros]; await Promise.all(Array.from({ length: REAL ? 1 : 12 }, async () => { while (fila.length) await fila.shift()(); }));
await nav.close(); await fechar();
writeFileSync(path.join(pasta, 'falhas.txt'), falhas.join('\n'));
console.log(falhas.length ? `FALHOU\n${falhas.join('\n')}` : 'tudo certo');
process.exit(falhas.length ? 1 : 0);
