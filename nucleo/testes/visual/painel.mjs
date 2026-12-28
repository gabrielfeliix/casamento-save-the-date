// @ts-nocheck
// Usa o painel como o casal usaria no celular e confere cada ação na tela e no banco. Leva menos de um minuto.
// Uso: npm run build && node nucleo/testes/visual/painel.mjs [pasta do site montado] [pasta para guardar a planilha e as mensagens]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { deCentavos } from '../../compartilhado/dinheiro.js';
import { abrirNavegador, SAFARI } from './navegador.mjs';
import { abrirPainel, SENHA } from './painel-local.mjs';

const casa = await abrirPainel(process.argv[2] ?? 'dist'), { base } = casa, guardar = process.argv[3] && path.resolve(process.argv[3]);
if (guardar) mkdirSync(guardar, { recursive: true });
const { consultar } = await import('../../servidor/banco.js');
const nav = await abrirNavegador(), falhas = [];
let certos = 0;
/** Cada parte começa com a lista cheia de novo, num celular que já entrou. */
async function parte(nome, fazer, { modo = 'completo', dentro = true } = {}) {
  await casa.encher(modo);
  const c = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Fortaleza', acceptDownloads: true }), p = await c.newPage(), erros = [];
  p.setDefaultTimeout(6000);
  await c.route(/wa\.me/, (r) => r.fulfill({ body: 'zap' }));
  p.on('pageerror', (e) => erros.push(e.message));
  const t = {
    p, c, folha: p.locator('dialog[open]'),
    async ir(aba) { await p.click(`.abas a[href="#${aba}"]`); await p.waitForSelector(`.painel-${aba}`); },
    async abrir(quem) { await t.ir('convidados'); await p.selectOption('[name=filtro]', 'todos'); await p.fill('[type=search]', quem); await p.locator('.pessoa').first().click(); await t.titulo(quem); },
    // logo depois de abrir, a folha não aceita toque: é a proteção contra o toque duplo
    titulo: async (x) => { await p.locator('#folha-nome', { hasText: x }).waitFor(); await p.waitForTimeout(560); },
    tocar: (x, onde = t.folha) => onde.getByRole('button', { name: x, exact: true }).or(onde.getByRole('link', { name: x, exact: true })).first().click(),
    aviso: (x) => p.locator('.aviso-passa', { hasText: x }).waitFor(),
    fechar: async () => { await p.keyboard.press('Escape'); await t.folha.waitFor({ state: 'detached' }).catch(() => {}); await p.waitForFunction(() => !document.querySelector('dialog[open]')); },
    dinheiro: async (x) => { await t.ir('resumo'); return p.locator('.contas-da-festa div', { has: p.locator('dt', { hasText: x }) }).locator('dd').innerText(); },
    vao: async () => { await t.ir('resumo'); return Number(await p.locator('.medida-valor').innerText()); },
  };
  try {
    await p.goto(`${base}/painel`);
    if (dentro) { await p.fill('[name=senha]', SENHA); await p.click('[type=submit]'); await p.waitForSelector('.painel-resumo'); }
    await fazer(t);
    assert.deepEqual(erros, [], 'erro no console');
    certos++; console.log('certo ', nome);
  } catch (e) { falhas.push(nome); console.log('FALHOU', nome, '\n   ', String(e.message).split('\n').slice(0, 7).join('\n    ')); if (guardar) await p.screenshot({ path: path.join(guardar, `falhou-${falhas.length}.png`) }).catch(() => {}); }
  await c.close();
}
const dela = async (nome) => (await consultar('select * from presenca_convidados where nome = $1', [nome]))[0], pagos = async (g) => consultar('select * from presenca_pagamentos where convidado = $1 order by criado_em', [g.codigo]);

await parte('entrar, senha errada e sair', async (t) => {
  const { p } = t;
  await p.fill('[name=senha]', 'outra'); await p.click('[type=submit]'); await p.locator('.folha-falha', { hasText: 'Senha errada' }).waitFor();
  await p.fill('[name=senha]', SENHA); await p.click('[type=submit]'); await p.waitForSelector('.painel-resumo');
  await t.ir('ajustes'); await t.tocar('Sair do painel neste aparelho', p); await p.waitForSelector('[name=senha]');
  await p.reload(); await p.waitForSelector('[name=senha]'); assert.equal(await p.locator('.medida-valor').count(), 0);
}, { dentro: false });

await parte('os números do resumo batem com o banco', async (t) => {
  const [{ n }] = await consultar(`select sum(jsonb_array_length(pessoas))::int as n from presenca_convidados where resposta = 'vou' and not teste`);
  assert.equal(await t.vao(), n);
  const [{ v }] = await consultar(`select sum(p.valor)::int as v from presenca_pagamentos p join presenca_convidados g on g.codigo = p.convidado where p.estado = 'pago' and not g.teste`);
  assert.equal(await t.dinheiro('Já chegou'), deCentavos(v));
  // o que falta é a segunda coisa da tela, logo depois do número
  const y = (s) => t.p.locator(s).first().evaluate((e) => e.getBoundingClientRect().top + scrollY);
  assert.ok(await y('.medida') < await y('.devedores') && await y('.devedores') < await y('.caminhos'));
});

await parte('recebi um Pix e agradeci', async (t) => {
  const { p } = t, antes = await t.dinheiro('Já chegou');
  await p.locator('.retalho', { hasText: 'Lívia' }).getByRole('button', { name: 'Recebi' }).click(); await t.titulo('Chegou o Pix de Lívia'); await t.tocar('Recebi');
  await t.aviso('já mostra que o valor chegou'); assert.notEqual(await t.dinheiro('Já chegou'), antes);
  await t.tocar('Agradecer', p.locator('.aviso-passa')); await t.titulo('Mandar para Lívia'); assert.match(await p.inputValue('[name=mensagem]'), /Muito obrigado/);
  assert.equal((await pagos(await dela('Lívia Montenegro')))[0].estado, 'pago');
});

await parte('o Pix não chegou e depois apareceu', async (t) => {
  await t.p.locator('.retalho', { hasText: 'Bruna' }).getByRole('button', { name: 'Não chegou' }).click(); await t.titulo('O Pix não chegou'); await t.tocar('Não chegou'); await t.titulo('Bruna Sales');
  assert.equal((await pagos(await dela('Bruna Sales')))[0].estado, 'cancelado');
  await t.tocar('O Pix apareceu'); await t.folha.locator('.selo', { hasText: 'Pago' }).waitFor(); assert.equal((await pagos(await dela('Bruna Sales')))[0].estado, 'pago');
});

await parte('marcar uma parte como paga e desfazer', async (t) => {
  await t.abrir('Helena Albuquerque'); await t.tocar('Marcar como pago'); await t.folha.getByText('Dinheiro', { exact: true }).click();
  const adultos = t.folha.locator('.contador').first(), criancas = t.folha.locator('.contador').nth(1);
  await adultos.getByRole('button', { name: 'Tirar um' }).click(); await criancas.getByRole('button', { name: 'Tirar um' }).click();
  await t.folha.getByText('R$ 297, pelo valor de hoje').waitFor(); await t.folha.locator('[type=submit]').click(); await t.folha.locator('.selo', { hasText: 'Pagou 3 de 5' }).waitFor();
  const [x] = await pagos(await dela('Helena Albuquerque')); assert.deepEqual([x.meio, x.como, x.adultos, x.criancas, x.valor, x.estado], ['fora', 'dinheiro', 2, 1, 29700, 'pago']);
  await t.tocar('Desfazer'); await t.folha.getByText('Falta R$ 475').waitFor(); assert.equal((await pagos(await dela('Helena Albuquerque'))).filter((y) => y.estado === 'pago').length, 0);
});

await parte('devolver o que sobrou e desfazer', async (t) => {
  const antes = await t.dinheiro('Já chegou');
  await t.abrir('Eduardo Pinheiro'); await t.tocar('Já devolvemos'); await t.titulo('Vocês devolveram R$ 119?'); await t.tocar('Já devolvemos'); await t.aviso('A devolução está anotada');
  await t.folha.getByText('Já devolvemos R$ 119').waitFor(); assert.equal(await t.folha.getByRole('button', { name: 'Já devolvemos', exact: true }).count(), 0); await t.fechar();
  const reais = (x) => Number(x.replace(/\D/g, '')); assert.equal(reais(await t.dinheiro('Já chegou')), reais(antes) - 119);
  await t.abrir('Eduardo Pinheiro'); await t.tocar('Desfazer a devolução'); await t.folha.getByRole('button', { name: 'Já devolvemos', exact: true }).waitFor(); assert.equal((await pagos(await dela('Eduardo Pinheiro')))[0].estado, 'pago'); await t.fechar();
  assert.equal(await t.dinheiro('Já chegou'), antes);
});

await parte('a pessoa mudou com a folha do casal aberta', async (t) => {
  await t.abrir('Helena Albuquerque'); await t.tocar('Mudar quem vai'); await consultar(`update presenca_convidados set pessoas = pessoas || '[{"nome":"Prima Nova","crianca":false}]'::jsonb where nome = 'Helena Albuquerque'`);
  await t.folha.locator('[type=submit]').click(); await t.folha.locator('.folha-falha', { hasText: 'mudou agora há pouco' }).waitFor(); assert.equal((await dela('Helena Albuquerque')).pessoas.at(-1).nome, 'Prima Nova');
  await t.fechar(); await t.abrir('Helena Albuquerque'); await t.folha.locator('.nomes', { hasText: 'Prima Nova' }).waitFor();
});

await parte('mudar quem vai', async (t) => {
  const { p } = t, antes = await t.vao();
  await t.abrir('Rafael Bittencourt'); await t.tocar('Mudar quem vai'); await t.tocar('Somar uma pessoa'); await t.folha.locator('.acompanhantes li:last-child input[type=text]').fill('Nívea Bittencourt'); await t.tocar('Somar uma pessoa');
  await t.folha.locator('.acompanhantes li:last-child .marca input').check(); await p.selectOption('[name=acerto]', 'dia'); await t.folha.locator('[type=submit]').click(); await t.titulo('Rafael Bittencourt');
  const g = await dela('Rafael Bittencourt'); assert.deepEqual(g.pessoas, [{ nome: 'Rafael Bittencourt', crianca: false }, { nome: 'Nívea Bittencourt', crianca: false }, { nome: 'Acompanhante de Rafael', crianca: true }]); assert.deepEqual([g.acerto, g.acerto_mes], ['dia', null]);
  await t.tocar('Mudar quem vai'); await t.folha.getByText('Não vai', { exact: true }).click(); await t.folha.locator('[type=submit]').click(); await t.folha.locator('.selo', { hasText: 'Não vai' }).waitFor(); await t.fechar();
  assert.equal(await t.vao(), antes - 1);
  // quem não vai não pode contar como pessoa na lista
  await t.ir('convidados'); await p.fill('[type=search]', ''); await p.selectOption('[name=filtro]', 'nao'); assert.equal(await p.locator('.contas').innerText(), '4 respostas');
});

await parte('adicionar quem avisou por telefone', async (t) => {
  const { p } = t, antes = await t.vao();
  await t.ir('convidados'); await t.tocar('Adicionar alguém', p); await t.titulo('Adicionar alguém'); await t.folha.locator('[type=submit]').click(); await t.folha.locator('.folha-falha', { hasText: 'Escrevam o nome' }).waitFor();
  await t.folha.getByLabel('Nome de quem confirmou').fill('Joana Prado'); await t.folha.getByText('Joana Prado já está na lista').waitFor(); await t.folha.getByLabel('Nome de quem confirmou').fill('Padrinho Tomé');
  await p.fill('[name=whatsapp]', '123'); await t.folha.locator('[type=submit]').click(); await t.folha.locator('.folha-falha', { hasText: 'Confiram o WhatsApp' }).waitFor();
  await p.fill('[name=whatsapp]', '(84) 99999-0777'); await p.selectOption('[name=acerto]', 'depois'); await p.locator('[name=mes]').selectOption({ index: 2 }); await p.fill('[name=nota]', 'Ligou no domingo');
  // dois toques seguidos não anotam duas pessoas
  await t.folha.locator('[type=submit]').dblclick(); await t.aviso('Padrinho Tomé está na lista'); await t.tocar('Ver', p.locator('.aviso-passa')); await t.titulo('Padrinho Tomé');
  assert.match(await t.folha.innerText(), /anotado por nós/); await t.fechar(); assert.equal(await t.vao(), antes + 1);
  const l = await consultar(`select * from presenca_convidados where nome = 'Padrinho Tomé'`); assert.equal(l.length, 1); assert.deepEqual([l[0].whatsapp, l[0].origem, l[0].nota], ['5584999990777', '', 'Ligou no domingo']);
});

await parte('tirar da lista e desfazer', async (t) => {
  const { p } = t, antes = await t.vao();
  await t.abrir('Primo Heitor'); await t.tocar('Tirar da lista'); await t.aviso('Primo Heitor saiu da lista'); assert.equal(await t.vao(), antes - 4);
  await t.tocar('Desfazer', p.locator('.aviso-passa')); await t.aviso('voltou para a lista'); assert.equal(await t.vao(), antes);
  // quem já pagou só sai depois de uma pergunta
  await t.abrir('Marina Duarte'); await t.tocar('Tirar da lista'); await t.titulo('Tirar Marina da lista?'); await t.tocar('Voltar'); await t.titulo('Marina Duarte'); await t.fechar(); assert.equal(await t.vao(), antes);
});

await parte('teste, nota e link da pessoa', async (t) => {
  const antes = await t.vao();
  await t.abrir('Diego Farias'); await t.tocar('Marcar como teste'); await t.folha.getByText('Esta confirmação é de teste').waitFor(); await t.fechar(); assert.equal(await t.vao(), antes - 2);
  await t.abrir('Diego Farias'); await t.tocar('Não é teste'); await t.folha.getByRole('button', { name: 'Marcar como teste' }).waitFor(); assert.equal((await dela('Diego Farias')).teste, false);
  await t.p.fill('[name=nota]', 'Vem de Mossoró'); await t.tocar('Guardar a nota'); await t.aviso('Nota guardada'); assert.equal((await dela('Diego Farias')).nota, 'Vem de Mossoró');
  // o motor do Safari não deixa o robô ler o que foi copiado
  if (!SAFARI) await t.c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await t.tocar('Copiar o link da pessoa');
  if (SAFARI) await t.folha.getByRole('button', { name: 'Copiado' }).waitFor(); else await t.p.waitForFunction(async (c) => (await navigator.clipboard.readText()).endsWith(`/meu?c=${c}`), (await dela('Diego Farias')).codigo);
});

await parte('chamar no WhatsApp', async (t) => {
  const { p } = t;
  await t.p.locator('.devedor', { hasText: 'Caio Prado' }).click(); await t.titulo('Caio Prado'); await t.tocar('Chamar no WhatsApp'); await p.fill('[name=mensagem]', `${await p.inputValue('[name=mensagem]')} Beijo & abraço #1`);
  const href = new URL(await t.folha.getByRole('link', { name: 'Abrir o WhatsApp' }).getAttribute('href')); assert.equal(href.pathname, '/5584999990006'); assert.match(href.searchParams.get('text'), /Beijo & abraço #1$/);
  const [aba] = await Promise.all([t.c.waitForEvent('page'), t.tocar('Abrir o WhatsApp')]); await aba.close();
  await t.folha.getByText(/Vocês chamaram Caio hoje/).waitFor();
});

await parte('buscar e filtrar', async (t) => {
  const { p } = t, nomes = () => p.locator('.pessoa-nome').evaluateAll((l) => l.map((e) => e.firstChild.textContent + (e.querySelector('.junto')?.textContent ?? '')));
  await t.ir('convidados');
  for (const [busca, quem] of [['livia', 'Lívia Montenegro'], ['fernanda reis', 'Caio Prado'], ['99999 0022', 'Prof. Antônio Queiroz']]) { await p.fill('[type=search]', busca); assert.deepEqual(await nomes(), [quem], busca); }
  await p.fill('[type=search]', '');
  for (const f of await p.locator('[name=filtro] option').evaluateAll((l) => l.map((o) => [o.value, o.textContent]))) { await p.selectOption('[name=filtro]', f[0]); assert.equal(await p.locator('.pessoa').count(), Number(/\((\d+)\)/.exec(f[1])[1]), f[1]); }
  await t.ir('resumo'); await p.locator('.caminho', { hasText: 'Maio de 2027' }).click(); await p.waitForSelector('.painel-convidados'); assert.deepEqual(await nomes(), ['Helena Albuquerque']);
  await p.goBack(); await p.waitForSelector('.painel-resumo');
});

await parte('ajustes', async (t) => {
  const { p } = t, bloco = (x) => p.locator('.bloco', { has: p.locator('h2', { hasText: x }) });
  await t.ir('ajustes');
  await p.fill('[name=valor]', '130,50'); await bloco('O rodízio').locator('[type=submit]').click(); await t.aviso('Salvo'); assert.equal(await t.dinheiro('Valor de hoje'), deCentavos(13050));
  assert.match(await p.locator('.resumo').innerText(), /Quem pagou com o valor antigo: \d+ pessoas, diferença de R\$/);
  await t.ir('ajustes'); await p.fill('[name=valor]', 'abc'); await bloco('O rodízio').locator('[type=submit]').click(); await p.locator('.folha-falha', { hasText: 'Escrevam o valor' }).waitFor(); await p.fill('[name=valor]', '119'); await bloco('O rodízio').locator('[type=submit]').click(); await t.aviso('Salvo');
  await bloco('As confirmações').locator('[name=aberta]').uncheck({ force: true }); await bloco('As confirmações').locator('[type=submit]').click(); await p.locator('.estado', { hasText: 'fechadas' }).waitFor();
  await t.ir('resumo'); await p.locator('.alerta', { hasText: 'As confirmações estão fechadas' }).waitFor(); await t.ir('ajustes');
  await bloco('Pix').getByText('Outra chave', { exact: true }).click(); await p.selectOption('[name=tipo]', 'celular'); await p.fill('[name=chave]', '84 99999 0000'); await p.fill('[name=nome]', 'Fulano de Tal'); await p.fill('[name=cidade]', 'Natal');
  await t.tocar('Testar a chave com 1 centavo', p); await t.aviso('Salvem o Pix primeiro'); await t.tocar('Salvar o Pix', p); await t.aviso('Pix salvo'); await t.tocar('Testar a chave com 1 centavo', p); await t.titulo('Testar a chave'); await t.folha.locator('svg').first().waitFor(); await t.fechar();
  await p.selectOption('[name=parcelas]', '6'); await t.tocar('Salvar o cartão', p); await t.aviso('Cartão salvo');
  const [{ valor }] = await consultar(`select valor from presenca_ajustes where chave = 'geral'`); assert.deepEqual([valor.valor, valor.aberta, valor.pix.tipo, valor.cartao.parcelas], [11900, false, 'celular', 6]);
});

await parte('convite com nome', async (t) => {
  const { p } = t; await t.ir('convite');
  await p.fill('[name=para]', 'Tia Zezé & família'); await p.fill('[name=numero]', '84 99999 0000');
  const u = new URL(await p.getByRole('link', { name: 'Mandar no WhatsApp' }).getAttribute('href')), texto = u.searchParams.get('text'), link = new URL(texto.slice(texto.indexOf('http')));
  assert.equal(u.pathname, '/5584999990000'); assert.equal(link.searchParams.get('para'), 'Tia Zezé & família'); assert.equal(link.origin, base);
  await p.locator('.nomes-prontos button', { hasText: 'Letícia' }).click(); assert.deepEqual([await p.inputValue('[name=para]'), await p.inputValue('[name=numero]')], ['Letícia', '84 99999 0021']);
});

await parte('a planilha', async (t) => {
  const vao = await t.vao(); await t.ir('convidados'); const [d] = await Promise.all([t.p.waitForEvent('download'), t.tocar('Baixar em planilha', t.p)]);
  assert.match(d.suggestedFilename(), /^quem-vai-\d{4}-\d\d-\d\d\.csv$/);
  const csv = readFileSync(await d.path()), texto = csv.toString('utf8'); assert.deepEqual([...csv.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'marca de acentuação');
  assert.equal(texto.split('\r\n').length - 2, vao, 'uma linha por pessoa'); assert.ok(!texto.includes('Confirmação de teste') && !texto.includes('Sandra'));
  const doServidor = await t.p.evaluate(async () => (await fetch('/api/painel?planilha')).arrayBuffer().then((b) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(b))); assert.equal(doServidor, texto, 'a do servidor é igual');
  if (guardar) writeFileSync(path.join(guardar, 'quem-vai.csv'), csv);
});

await parte('continuar de onde parou e botão voltar', async (t) => {
  const { p } = t; await t.ir('convidados'); await t.tocar('Adicionar alguém', p); await t.titulo('Adicionar alguém'); await t.folha.getByLabel('Nome de quem confirmou').fill('Comadre Socorro'); await t.tocar('Somar uma pessoa'); await t.folha.getByLabel('Nome de quem vai junto').fill('Compadre Raimundo'); await p.fill('[name=recado]', 'Já comprou a passagem');
  await p.waitForTimeout(500); await p.reload(); await t.titulo('Adicionar alguém'); assert.equal(await p.inputValue('[name=recado]'), 'Já comprou a passagem'); assert.equal(await t.folha.getByLabel('Nome de quem vai junto').inputValue(), 'Compadre Raimundo');
  await p.goBack(); await p.waitForFunction(() => !document.querySelector('dialog[open]')); assert.ok(await p.locator('.painel-convidados').count(), 'o botão voltar só fecha a folha');
});

await parte('novidade com o painel aberto', async (t) => {
  const { p } = t, antes = await t.vao();
  await p.evaluate(async () => { const r = Date.now; Date.now = () => r() + 60_000; });
  await consultar(`insert into presenca_convidados (codigo, segredo, tentativa, resposta, nome, pessoas, origem, no_convite) values ('NNNNNNNNNNNN', 's-novo', 'novidade-de-mentira', 'vou', 'Nara Bezerra', '[{"nome":"Nara Bezerra","crianca":false}]', 'convite', now())`);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await t.aviso('Nara Bezerra confirmou: 1 pessoa'); assert.equal(Number(await p.locator('.medida-valor').innerText()), antes + 1);
  await t.tocar('Ver', p.locator('.aviso-passa')); await t.titulo('Nara Bezerra');
});

await parte('a senha venceu no meio', async (t) => {
  const { p } = t; await t.abrir('Joana Prado'); await t.tocar('Mudar quem vai'); await t.folha.getByLabel('Nome de quem confirmou').fill('Joana D. Prado'); await p.waitForTimeout(500); await t.c.clearCookies();
  await t.folha.locator('[type=submit]').click(); await p.waitForSelector('[name=senha]'); await p.fill('[name=senha]', SENHA); await p.click('.porta [type=submit]'); await t.titulo('Mudar a confirmação'); assert.equal(await t.folha.getByLabel('Nome de quem confirmou').inputValue(), 'Joana D. Prado');
});

await parte('Pix pelo Asaas no painel', async (t) => {
  const { p } = t; await t.ir('ajustes'); assert.match(await p.locator('.painel-ajustes').innerText(), /na conta do Asaas/);
  await t.abrir('Camila Rocha'); assert.match(await t.folha.innerText(), /Pix pelo Asaas/); assert.match(await t.folha.innerText(), /Depois da taxa do Asaas, chegaram/); assert.equal(await t.folha.getByRole('button', { name: 'Desfazer' }).count(), 0);
}, { modo: 'asaas' });

if (guardar) await parte('as mensagens', async (t) => {
  const { p } = t, l = []; await t.ir('convidados'); const n = await p.locator('.pessoa').count();
  for (let i = 0; i < n; i++) {
    await p.locator('.pessoa').nth(i).click(); const quem = await p.locator('#folha-nome').innerText(); await t.titulo(quem); const selo = await t.folha.locator('.detalhe-valor .selo').innerText(); await t.tocar('Chamar no WhatsApp');
    const opcoes = await t.folha.locator('[name=assunto]').evaluateAll((x) => x.map((e) => e.value));
    for (const o of opcoes.length ? opcoes : ['']) { if (o) await t.folha.locator(`[name=assunto][value=${o}]`).check({ force: true }); l.push(`[${quem} | ${selo} | ${o || 'única'}]\n${await p.inputValue('[name=mensagem]')}\n`); }
    await t.fechar();
  }
  writeFileSync(path.join(guardar, 'mensagens.txt'), l.join('\n'));
});

await nav.close(); casa.fechar();
console.log(falhas.length ? `${falhas.length} falharam: ${falhas.join(', ')}` : `${certos} partes, tudo certo`);
process.exit(falhas.length ? 1 : 0);
