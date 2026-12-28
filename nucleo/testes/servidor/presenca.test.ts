// Quem vai: confirmar uma vez só, ser a mesma pessoa nos dois sites e nunca ver o que é de outro.
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { agir, chamar, confirmar, consultar, fechar, fez, gente, limpar, listaDePresentes, noPainel, painel, quantos, semBanco, sorteio, vai, ver, CHAVE_DA_LISTA } from './apoio.ts';

after(fechar);
const historia = async (codigo: string) => (await consultar('select texto from presenca_historico where convidado = $1 order by numero', [codigo])).map((h) => h.texto as string);

describe('confirmar', () => {
  beforeEach(() => limpar());
  test('guarda quem vai e devolve a presença como as telas esperam', async () => {
    const { status, dados: p } = await confirmar({ whatsapp: '84 99999 0000', pessoas: gente('Maria da Silva', 'João'), recado: ' Oba!\r\n\r\n\r\n\r\nAté lá ', assinatura: 'M1,2 L3,4' });
    assert.equal(status, 200);
    assert.match(p.codigo, /^[2-9A-HJ-NP-Z]{12}$/);
    assert.deepEqual({ ...p, codigo: '' }, {
      codigo: '', resposta: 'vou', nome: 'Maria da Silva', pessoas: [{ nome: 'Maria da Silva', crianca: false }, { nome: 'João', crianca: false }], recado: 'Oba!\n\nAté lá', origem: 'save-the-date', acerto: null, mes: null, reconfirmou: null, assinatura: 'M1,2 L3,4',
      conta: { total: 23800, pago: 0, falta: 23800, adultos: 2, criancas: 0, faltam: { adultos: 2, criancas: 0 }, cobrar: 23800, cobrarDe: { adultos: 2, criancas: 0 } }, pagamento: null,
    });
    assert.deepEqual((await ver(p.codigo)).dados, p);
    assert.deepEqual(await historia(p.codigo), ['Confirmou pelo Save the Date com 2 pessoas']);
  });
  test('toque duplo no botão, junto ou depois, é uma confirmação só', async () => {
    const d = { tentativa: sorteio() }, juntos = await Promise.all([confirmar(d), confirmar(d), confirmar(d)]), tarde = await confirmar(d);
    assert.equal(new Set([...juntos, tarde].map((r) => r.dados.codigo)).size, 1);
    assert.equal(await quantos('convidados'), 1);
    assert.equal((await historia(tarde.dados.codigo)).length, 1);
  });
  test('o que falta aparece no campo certo e não gasta a vez', async () => {
    const campo = async (d: Record<string, unknown>) => { const r = await confirmar(d); assert.equal(r.status, 400, JSON.stringify(d)); return [r.dados.campo, r.dados.qual]; };
    for (let i = 0; i < 12; i++) assert.deepEqual(await campo({ nome: ' ' }), ['nome', undefined]);
    for (const whatsapp of ['', '123', '84 89999 0000', null]) assert.deepEqual(await campo({ whatsapp }), ['whatsapp', undefined]);
    assert.deepEqual(await campo({ pessoas: gente('Maria da Silva', 'João', '') }), ['pessoas', 2]);
    assert.deepEqual(await campo({ pessoas: Array(9).fill({ nome: 'Fulano', crianca: false }) }), ['pessoas', undefined]);
    assert.equal(await quantos('convidados'), 0);
    assert.equal((await confirmar()).status, 200);
  });
  test('quem confirma entra na lista mesmo se a tela esquecer', async () => {
    const p = (await confirmar({ pessoas: gente('João') })).dados;
    assert.deepEqual(p.pessoas.map((x: any) => x.nome), ['Maria da Silva', 'João']);
  });
  test('traço estranho não impede ninguém de confirmar', async () => {
    for (const assinatura of ['<svg onload=alert(1)>', 'M1,2 "><script>', { a: 1 }, `M${'1'.repeat(25_000)}`]) { await limpar(); const r = await confirmar({ assinatura }); assert.deepEqual([r.status, r.dados.assinatura], [200, '']); }
  });
  test('avisar que não vai pede só o nome', async () => {
    const { status, dados: p } = await agir('recusar', { tentativa: sorteio(), origem: 'convite', nome: 'Sandra', recado: 'Vou estar longe' });
    assert.deepEqual([status, p.resposta, p.origem, p.conta.total, p.conta.adultos], [200, 'nao', 'convite', 0, 0]);
    assert.deepEqual(await historia(p.codigo), ['Avisou pelo convite que não vai']);
  });
  test('de outro site, sem JSON ou grande demais não entra', async () => {
    assert.equal((await confirmar({}, { origin: 'https://outro.site' })).status, 403);
    assert.equal((await confirmar({}, { origin: 'null' })).status, 403);
    assert.equal((await chamar('POST', '/api/presenca', 'a=1', { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await chamar('POST', '/api/presenca', '[1]')).status, 400);
    assert.equal((await confirmar({ recado: 'x'.repeat(40_000) })).status, 413);
    for (const acao of ['', 'constructor', '__proto__', 'apagar']) assert.equal((await agir(acao, { codigo: 'X' })).status, 404, acao);
  });
  test('código errado não acha ninguém', async () => {
    await vai();
    for (const c of ['', 'AAAAAAAAAAAA', "' or 1=1 --", '%']) assert.equal((await ver(encodeURIComponent(c))).status, 404, c);
  });
});

describe('a mesma pessoa nos dois sites', () => {
  beforeEach(() => limpar());
  test('outro aparelho, mesmo WhatsApp e mesmo primeiro nome: a mesma confirmação, com o que já pagou', async () => {
    const antes = (await confirmar({ nome: 'José Carlos', pessoas: gente('José Carlos', 'Ana'), recado: 'Segredo do Zé', assinatura: 'M1,1 L2,2' })).dados;
    await fez('pagou', { codigo: antes.codigo, adultos: 2, criancas: 0, como: 'dinheiro', tentativa: sorteio() });
    const depois = (await confirmar({ origem: 'convite', nome: 'JOSE Souza', whatsapp: '+55 84 99999-0000', pessoas: gente('JOSE Souza', 'Ana', 'Bia'), recado: 'Agora com a Bia' })).dados;
    assert.equal(depois.codigo, antes.codigo);
    assert.deepEqual([depois.conta.pago, depois.conta.falta, depois.origem], [23800, 11900, 'save-the-date']);
    assert.equal(await quantos('convidados'), 1);
    assert.doesNotMatch(JSON.stringify(depois), /Segredo|M1,1/, 'quem só sabe o número não lê o que o outro escreveu');
    const g = await noPainel(antes.codigo);
    assert.ok(g.noSaveTheDate && g.noConvite && g.reconfirmouEm);
    assert.deepEqual(g.antes, { recado: 'Segredo do Zé', assinatura: 'M1,1 L2,2' }, 'o casal continua vendo');
    assert.deepEqual(g.historico.map((h: any) => h.texto.replace(/\s/g, ' ')), ['Confirmou pelo Save the Date com 2 pessoas', 'Vocês marcaram R$ 238 como pago, em dinheiro', 'Confirmou de novo pelo convite, e mudou de 2 para 3 pessoas. Antes: José Carlos e Ana']);
  });
  test('mesmo número e nome diferente: outra confirmação', async () => {
    const a = await vai('Ana Clara Moura'), b = await vai('Clara Moura');
    assert.notEqual(a.codigo, b.codigo);
    assert.equal(await quantos('convidados'), 2);
    assert.equal(new Set((await painel()).dados.convidados.map((g: any) => g.whatsapp)).size, 1, 'o painel reconhece pelo número');
  });
  test('mesmo nome e número diferente: outra confirmação', async () => {
    const a = await vai('Maria'), b = (await confirmar({ nome: 'Maria', whatsapp: '84 98888 0000' })).dados;
    assert.notEqual(a.codigo, b.codigo);
  });
  test('mesmo aparelho: edita a confirmação, mesmo mudando nome e número', async () => {
    const a = (await confirmar({ recado: 'Oi' })).dados, b = (await confirmar({ codigo: a.codigo, origem: 'convite', nome: 'Mariana', whatsapp: '84 98888 0000', recado: '' })).dados;
    assert.equal(b.codigo, a.codigo);
    assert.deepEqual([b.nome, b.recado, b.origem], ['Mariana', 'Oi', 'save-the-date']);
    assert.equal((await noPainel(a.codigo)).whatsapp, '5584988880000');
  });
  test('dois aparelhos ao mesmo tempo não viram duas pessoas', async () => {
    const r = await Promise.all([confirmar({ origem: 'convite' }), confirmar()]);
    assert.equal(r[0].dados.codigo, r[1].dados.codigo);
  });
  test('quem não ia e agora vai, e o contrário, continua sendo a mesma pessoa', async () => {
    const a = (await agir('recusar', { tentativa: sorteio(), origem: 'save-the-date', nome: 'Maria', whatsapp: '84 99999 0000', recado: '' })).dados, b = await vai('Maria', 'João');
    assert.deepEqual([b.codigo, b.resposta], [a.codigo, 'vou']);
    const c = (await agir('recusar', { tentativa: sorteio(), origem: 'convite', codigo: a.codigo, nome: 'Maria', recado: 'Não vai dar' })).dados;
    assert.deepEqual([c.codigo, c.resposta, c.pessoas.length], [a.codigo, 'nao', 2]);
  });
  test('quem o casal tirou da lista e confirma de novo entra outra vez', async () => {
    const a = await vai(); await fez('tirar', { codigo: a.codigo });
    assert.equal((await ver(a.codigo)).status, 404);
    const b = (await confirmar({ codigo: a.codigo })).dados;
    assert.notEqual(b.codigo, a.codigo);
  });
});

describe('no lugar de cada um', () => {
  beforeEach(() => limpar());
  test('mudar quem vai, desistir e voltar', async () => {
    const { codigo } = await vai('Maria', 'João', 'Bia');
    let p = (await agir('mudar', { codigo, pessoas: gente('Maria', 'João'), recado: 'Mudei' })).dados;
    assert.deepEqual([p.pessoas.length, p.recado, p.conta.falta], [2, 'Mudei', 23800]);
    p = (await agir('desistir', { codigo, recado: 'Não vai dar' })).dados;
    assert.deepEqual([p.resposta, p.recado, p.conta.falta], ['nao', 'Não vai dar', 0]);
    p = (await agir('mudar', { codigo, recado: 'Só um recado' })).dados;
    assert.deepEqual([p.resposta, p.recado], ['nao', 'Só um recado'], 'mudar o recado não traz de volta');
    for (const acao of ['reconfirmar', 'acertar']) assert.equal((await agir(acao, { codigo, acerto: 'depois' })).status, 409, acao);
    p = (await agir('mudar', { codigo, resposta: 'vou', pessoas: gente('Maria') })).dados;
    assert.deepEqual([p.resposta, p.pessoas.length], ['vou', 1]);
    assert.deepEqual(await historia(codigo), ['Confirmou pelo Save the Date com 3 pessoas', 'Mudou de 3 para 2 pessoas', 'Avisou que não vai mais', 'Mudou o recado', 'Mudou a resposta: agora vai, com 1 pessoa']);
  });
  test('continua de pé: dois toques contam uma vez', async () => {
    const { codigo } = await vai();
    await agir('reconfirmar', { codigo });
    assert.ok((await agir('reconfirmar', { codigo })).dados.reconfirmou);
    assert.equal((await historia(codigo)).length, 2);
  });
  test('o acerto: só o que está ligado, e um mês que existe', async () => {
    const { codigo } = await vai(), mes = '2027-09';
    let r = await agir('acertar', { codigo, acerto: 'depois', mes });
    assert.deepEqual([r.dados.acerto, r.dados.mes], ['depois', mes]);
    assert.deepEqual([(await agir('acertar', { codigo, acerto: 'depois', mes: '2027-10' })).status, (await agir('acertar', { codigo, acerto: 'x' })).status], [400, 400]);
    r = await agir('acertar', { codigo, acerto: 'dia' });
    assert.deepEqual([r.status, r.dados.atualizar], [409, true]);
    await fez('geral', { formas: { agora: true, depois: true, dia: true } });
    r = await agir('acertar', { codigo, acerto: 'dia', mes });
    assert.deepEqual([r.dados.acerto, r.dados.mes], ['dia', null]);
  });
});

describe('o que o casal decide vale na hora', () => {
  beforeEach(() => limpar());
  test('fechado: ninguém entra nem leva mais gente, mas dá para avisar que não vai', async () => {
    const { codigo } = await vai('Maria', 'João');
    for (const fechar of [{ aberta: false }, { aberta: true, ate: '2026-01-01' }]) {
      await fez('geral', fechar);
      assert.equal((await chamar('GET', '/api/casamento')).dados.aberta, false);
      const r = await confirmar({ nome: 'Outra Pessoa' });
      assert.deepEqual([r.status, r.dados.atualizar], [409, true]);
      assert.equal((await agir('mudar', { codigo, pessoas: gente('Maria', 'João', 'Bia') })).status, 409);
      assert.equal((await agir('mudar', { codigo, pessoas: gente('Maria', 'João') })).status, 200);
    }
    assert.equal((await agir('desistir', { codigo })).status, 200);
    assert.equal((await agir('recusar', { tentativa: sorteio(), origem: 'convite', nome: 'Sandra' })).status, 200);
  });
  test('criança: desligada não aparece na conta, ligada aparece, e quem já estava marcada continua', async () => {
    assert.deepEqual((await confirmar({ pessoas: gente('Maria da Silva', 'Téo*') })).dados.pessoas[1], { nome: 'Téo', crianca: false }, 'desligada, a marca não vale');
    await fez('geral', { crianca: { ate: 7, valor: 5900 } });
    const { codigo, conta } = (await confirmar({ nome: 'Ana', pessoas: gente('Ana', 'Lia*') })).dados;
    assert.deepEqual([conta.total, conta.criancas], [17800, 1]);
    await fez('geral', { crianca: { ate: 0, valor: 0 } });
    assert.deepEqual([(await ver(codigo)).dados.conta.total, (await ver(codigo)).dados.conta.criancas], [23800, 0]);
    await agir('mudar', { codigo, pessoas: gente('Ana', 'Lia', 'Rui') });
    await fez('geral', { crianca: { ate: 7, valor: 5900 } });
    assert.deepEqual((await ver(codigo)).dados.conta.total, 29700, 'a Lia voltou a ser criança');
  });
  test('o casal anotou mais gente do que o site deixa: quem já está continua cabendo', async () => {
    const { codigo } = await vai('Maria'), dez = gente('Maria', ...Array.from({ length: 9 }, (_, i) => `Pessoa ${i}`));
    await fez('mudar', { codigo, resposta: 'vou', nome: 'Maria', whatsapp: '84 99999 0000', pessoas: dez });
    assert.equal((await agir('mudar', { codigo, pessoas: dez.slice(0, 9) })).status, 200);
    assert.equal((await agir('mudar', { codigo, pessoas: dez })).status, 400);
  });
});

describe('sem o que ainda não existe', () => {
  test('sem banco o site abre com o padrão e a confirmação diz que abre em breve', async () => {
    semBanco();
    const { status, dados } = await chamar('GET', '/api/casamento');
    assert.deepEqual([status, dados], [200, { aberta: true, ate: '', valor: 11900, crianca: { ate: 0, valor: 0 }, formas: { agora: false, depois: true, dia: false }, pix: false, cartao: null, prazo: '', maximo: 8, recebe: false }]);
    const r = await confirmar();
    assert.deepEqual([r.status, r.dados.erro], [503, 'A confirmação abre em breve']);
    assert.deepEqual((await chamar('GET', '/api/painel')).dados, { falta: ['banco'] });
    for (const rota of ['/api/ronda']) assert.equal((await chamar('GET', rota)).status, 200);
    await limpar();
  });
  test('sem a tabela da lista de presentes tudo funciona, e quando ela aparece a chave vale', async () => {
    await limpar({ pix: 'nada' });
    const { codigo } = await vai();
    let c = (await chamar('GET', '/api/casamento')).dados;
    assert.deepEqual([c.recebe, c.pix, c.formas], [true, false, { agora: false, depois: true, dia: false }]);
    assert.equal((await painel()).dados.daLista, null);
    assert.match((await painel('pix', { ligado: true, modo: 'chave', mesma: true })).dados.erro, /lista de presentes ainda não tem/);
    await listaDePresentes(CHAVE_DA_LISTA);
    c = (await chamar('GET', '/api/casamento')).dados;
    assert.deepEqual([c.pix, c.formas.agora], [true, true]);
    const p = (await agir('pagar', { codigo, forma: 'pix', esperado: 11900, tentativa: sorteio() })).dados.pagamento;
    assert.ok(p.pix.includes(CHAVE_DA_LISTA));
    assert.equal(JSON.stringify((await chamar('GET', '/api/casamento')).dados).includes(CHAVE_DA_LISTA), false);
  });
});

describe('limites de tentativa', () => {
  beforeEach(() => limpar());
  test('confirmar: trinta por lugar a cada dez minutos', async () => {
    for (let i = 0; i < 30; i++) assert.equal((await confirmar({ nome: `Pessoa${i}` })).status, 200);
    assert.equal((await confirmar({ nome: 'Demais' })).status, 429);
    assert.equal((await confirmar({ nome: 'Demais' }, { 'x-forwarded-for': '200.9.9.9' })).status, 200, 'outra internet continua');
    await consultar(`update presenca_tentativas set quando = quando - interval '11 minutes'`);
    assert.equal((await confirmar({ nome: 'Depois' })).status, 200);
  });
  test('mexer na mesma confirmação sem parar também cansa', async () => {
    const { codigo } = await vai();
    for (let i = 0; i < 60; i++) assert.equal((await agir('mudar', { codigo, recado: `r${i}` })).status, 200);
    assert.equal((await agir('mudar', { codigo, recado: 'mais um' })).status, 429);
  });
  test('o endereço de quem pede não fica guardado', async () => {
    await vai();
    assert.doesNotMatch(JSON.stringify([await consultar('select * from presenca_convidados'), await consultar('select * from presenca_tentativas')]), /200\.1\.2\.3/);
  });
});
