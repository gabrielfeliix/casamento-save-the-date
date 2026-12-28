// @ts-nocheck
// Fotografa todas as telas do painel em 390x844, 360x640 e 1440x900, com as confirmações de mentira de semear.mjs.
// Uso: npm run build && node nucleo/testes/visual/painel-fotos.mjs <pasta das fotos> [pasta do site montado]
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { abrirNavegador } from './navegador.mjs';
import { abrirPainel, SENHA } from './painel-local.mjs';

const pasta = path.resolve(process.argv[2] ?? 'fotos'), dist = path.resolve(process.argv[3] ?? 'dist'), falhas = [];
mkdirSync(pasta, { recursive: true });
const casa = await abrirPainel(dist), { base } = casa; await casa.api.teste.limpar({ modo: 'vazio' });
const nav = await abrirNavegador();
const TELAS = [['celular', { width: 390, height: 844 }], ['pequeno', { width: 360, height: 640 }], ['mesa', { width: 1440, height: 900 }]];

async function abrir([nome, viewport]) {
  const c = await nav.newContext({ viewport, deviceScaleFactor: 1, isMobile: nome !== 'mesa', hasTouch: nome !== 'mesa', reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Fortaleza' }), p = await c.newPage();
  p.on('pageerror', (e) => falhas.push(`${nome}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/401/.test(m.text())) falhas.push(`${nome}: ${m.text()}`); });
  const foto = async (qual, inteira = false) => {
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(120);
    // nada pode passar da largura da tela nem ficar cortado dentro da própria caixa
    const passou = await p.evaluate(() => {
      const l = document.documentElement.clientWidth, onde = document.querySelector('dialog[open]') ?? document.body, visivel = (e) => e.checkVisibility() && !e.closest('.so-leitor, svg, .abas');
      return [...onde.querySelectorAll('*')].filter((e) => visivel(e) && e.getBoundingClientRect().width > 0 && (e.getBoundingClientRect().right > l + 1 || e.getBoundingClientRect().left < -1)).slice(0, 3).map((e) => `${e.tagName}.${e.className}: ${e.textContent.slice(0, 40)}`);
    });
    if (passou.length) falhas.push(`${nome} ${qual}: passa da tela ${passou.join(' | ')}`);
    await p.screenshot({ path: path.join(pasta, `${nome}-${qual}.png`), fullPage: inteira });
  };
  /** A folha rola por dentro: uma foto do começo e, se passar da tela, outras até o fim. */
  const folha = async (qual) => {
    const alto = await p.evaluate(() => { const d = document.querySelector('dialog[open]'), r = [d, ...d.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (!r) return 0; r.dataset.rola = ''; r.scrollTop = 0; return Math.ceil((r.scrollHeight - r.clientHeight) / (r.clientHeight * .85)); });
    await foto(qual);
    for (let i = 1; i <= alto; i++) { await p.evaluate((i) => { const r = document.querySelector('[data-rola]'); r.scrollTop = r.clientHeight * .85 * i; }, i); await foto(`${qual}-${i + 1}`); }
    await p.evaluate(() => delete document.querySelector('[data-rola]')?.dataset.rola);
  };
  const fecharTudo = async () => { for (let i = 0; i < 4 && await p.locator('dialog[open]').count(); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(60); } };
  const ir = async (aba) => { await fecharTudo(); await p.click(`.abas a[href="#${aba}"]`); await p.waitForFunction((a) => document.querySelector('.painel').className.includes(a), aba); };
  const entrar = async () => { await p.fill('[name=senha]', SENHA); await p.click('[type=submit]'); await p.waitForSelector('.painel-resumo'); };
  return { nome, p, c, foto, folha, fecharTudo, ir, entrar };
}
const pessoa = (t, nome) => t.p.locator('.pessoa', { has: t.p.locator('.pessoa-nome', { hasText: nome }) }).first();

const telas = await Promise.all(TELAS.map(abrir));
try {
  // sem ninguém e com nada ligado
  await Promise.all(telas.map(async (t) => {
    await t.p.goto(`${base}/painel`); await t.p.waitForSelector('[name=senha]'); await t.foto('01-porta');
    await t.p.fill('[name=senha]', 'errada'); await t.p.click('[type=submit]'); await t.p.waitForFunction(() => document.querySelector('.folha-falha')?.textContent); await t.foto('02-senha-errada');
    await t.entrar(); await t.foto('03-vazio', true);
    await t.ir('convidados'); await t.foto('04-ninguem');
  }));
  await casa.encher();
  await Promise.all(telas.map(async (t) => {
    const { p, foto, folha, ir, fecharTudo } = t, zap = (n) => folha(n);
    await p.goto(`${base}/painel`); await p.waitForSelector('.painel-resumo .devedores'); await foto('10-resumo'); await foto('11-resumo-inteiro', true);
    await p.locator('.retalho').first().getByText('Recebi').click(); await folha('12-chegou'); await fecharTudo();
    await p.locator('.retalho').first().getByText('Não chegou').click(); await folha('13-nao-chegou');
    await ir('convidados'); await foto('20-convidados'); await foto('21-convidados-inteiro', true);
    await p.selectOption('[name=filtro]', 'falta'); await foto('22-falta');
    await p.selectOption('[name=filtro]', 'todos'); await p.fill('[type=search]', 'zzz'); await foto('23-busca-vazia'); await p.fill('[type=search]', '');
    for (const [n, quem] of [['30-pago', 'Marina Duarte'], ['31-depois', 'Helena Albuquerque'], ['32-venceu', 'Caio Prado'], ['33-conferir', 'Lívia Montenegro'], ['34-nome-longo', 'Maria Aparecida'], ['35-parte', 'Otávio'], ['36-nao-vai', 'Renata Lins'], ['37-mesmo-numero', 'Clara Moura'], ['38-cartao', 'Beatriz'], ['39-sobra', 'Eduardo'], ['40-parou', 'Diego'], ['41-anotado', 'Vó Lourdes'], ['42-reajuste', 'Igor'], ['43-teste', 'Confirmação de teste'], ['44-dia', 'Letícia'], ['45-sem-escolha', 'Joana']]) {
      await (n.startsWith('37') ? p.locator('.pessoa', { has: p.locator('.pessoa-nome', { hasText: /^Clara Moura/ }) }) : pessoa(t, quem)).click(); await p.waitForSelector('dialog[open]'); await folha(n);
      if (n.startsWith('31') || n.startsWith('30')) { await p.locator('dialog').getByText('Chamar no WhatsApp').click(); await zap(`${n}-zap`); await p.locator('dialog').getByText('Voltar', { exact: true }).click(); }
      if (n.startsWith('31')) {
        await p.locator('dialog').getByText('Marcar como pago').click(); await folha('31-marcar'); await p.locator('dialog').getByText('Voltar', { exact: true }).click();
        await p.locator('dialog').getByText('Mudar quem vai').click(); await folha('31-mudar');
      }
      if (n.startsWith('30')) { await p.locator('dialog').getByText('Tirar da lista').click(); await folha('30-tirar'); }
      await fecharTudo();
    }
    await p.getByText('Adicionar alguém').click(); await folha('50-adicionar'); await fecharTudo();
    await ir('convite'); await foto('60-convite', true);
    await p.fill('[name=para]', 'Tia Neuza e tio Expedito'); await p.fill('[name=numero]', '84 99999 0000'); await foto('61-convite-escrito');
    await ir('ajustes'); await foto('70-ajustes', true); await foto('71-ajustes-topo');
    await p.locator('[name=modo][value=asaas]').check({ force: true }); await foto('72-asaas', true);
    await p.locator('[name=modo][value=chave]').check({ force: true }); await p.getByText('Testar a chave com 1 centavo').click().catch(() => {}); await foto('73-testar');
  }));
} catch (e) { falhas.push(String(e.stack).slice(0, 900)); for (const t of telas) await t.p.screenshot({ path: path.join(pasta, `erro-${t.nome}.png`) }).catch(() => {}); }
await nav.close(); casa.fechar();
console.log(falhas.length ? falhas.join('\n') : `tudo certo, fotos em ${pasta}`);
process.exit(falhas.length ? 1 : 0);
