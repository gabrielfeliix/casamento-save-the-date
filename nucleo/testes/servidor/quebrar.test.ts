// Tentativas de quebrar: dinheiro que volta, pagamento de mentira, dados de outra pessoa, texto estranho e duas telas abertas ao mesmo tempo.
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { comTaxa } from '../../compartilhado/dinheiro.js';
import { agir, asaas, avisoDoAsaas, avisoDoMP, chamar, CHAVE_PIX, confirmar, consultar, depois, esquecerAsaas, esquecerConta, fechar, fez, gente, limpar, mercado, noPainel, pagar, painel, sorteio, vai, ver } from './apoio.ts';

after(fechar);
const V = 11900;
const historia = async (codigo: string) => (await noPainel(codigo)).historico.map((h: any) => h.texto.replace(/\s/g, ' ')) as string[];
const conta = async (codigo: string) => { const { pago, falta, sobra } = (await noPainel(codigo)).conta; return { pago, falta, sobra }; };

describe('o dinheiro que volta', () => {
  test('o Asaas devolveu a parte de quem saiu: a sobra some e quem ficou continua quitado', async () => {
    await limpar({ pix: 'asaas' });
    const { codigo } = await vai('Maria', 'João', 'Bia'), pagamento = (await pagar(codigo, 3 * V)).dados.pagamento.codigo;
    const c = asaas.pagar(pagamento); await avisoDoAsaas(c);
    await agir('mudar', { codigo, pessoas: gente('Maria', 'João') });
    assert.deepEqual(await conta(codigo), { pago: 3 * V, falta: 0, sobra: V });
    await avisoDoAsaas(asaas.pagar(pagamento, { id: c.id, status: 'RECEIVED', refunds: [{ status: 'DONE', value: V / 100 }] }));
    assert.deepEqual(await conta(codigo), { pago: 2 * V, falta: 0, sobra: 0 });
    assert.ok((await historia(codigo)).some((t) => /Voltaram R\$ 119/.test(t)));
    // quem saiu voltou depois da devolução: agora falta o valor dela
    await agir('mudar', { codigo, pessoas: gente('Maria', 'João', 'Bia') });
    assert.deepEqual(await conta(codigo), { pago: 2 * V, falta: V, sobra: 0 });
  });
  test('devolver só a diferença de um valor não deixa ninguém devendo', async () => {
    await limpar({ pix: 'asaas' });
    const { codigo } = await vai('Maria', 'João'), pagamento = (await pagar(codigo, 2 * V)).dados.pagamento.codigo, c = asaas.pagar(pagamento);
    await avisoDoAsaas(asaas.pagar(pagamento, { id: c.id, status: 'RECEIVED', refunds: [{ status: 'DONE', value: 20 }] }));
    assert.deepEqual(await conta(codigo), { pago: 2 * V - 2000, falta: 0, sobra: 0 });
  });
  test('no cartão, a parte de uma pessoa volta com ou sem a taxa', async () => {
    for (const comATaxa of [true, false]) {
      await limpar({ mp: true });
      const total = comTaxa(2 * V, 498), { codigo } = await vai('Maria', 'João'), pagamento = (await pagar(codigo, total, { forma: 'cartao' })).dados.pagamento.codigo;
      const p = mercado.pagar(pagamento, { transaction_amount: total / 100 }); await avisoDoMP(pagamento, p.id);
      mercado.pagar(pagamento, { id: p.id, transaction_amount: total / 100, transaction_amount_refunded: (comATaxa ? Math.ceil(total / 2) : V) / 100, date_last_updated: new Date(Date.now() + 5000).toISOString() });
      await avisoDoMP(pagamento, p.id);
      assert.deepEqual(await conta(codigo), { pago: V, falta: V, sobra: 0 }, String(comATaxa));
    }
  });
  test('pagou duas vezes a mesma página do cartão: o casal fica sabendo que chegou a mais', async () => {
    await limpar({ mp: true });
    const total = comTaxa(V, 498), { codigo } = await vai('Maria'), pagamento = (await pagar(codigo, total, { forma: 'cartao' })).dados.pagamento.codigo;
    const um = mercado.pagar(pagamento, { transaction_amount: total / 100 }), dois = mercado.pagar(pagamento, { transaction_amount: total / 100 });
    assert.notEqual(um.id, dois.id);
    await avisoDoMP(pagamento, dois.id);
    const c = await conta(codigo);
    assert.equal(c.falta, 0); assert.ok(c.sobra >= V, JSON.stringify(c));
  });
  test('o casal devolveu na mão: anota, some da sobra e dá para desfazer', async () => {
    await limpar();
    const { codigo } = await vai('Maria', 'João');
    await fez('pagou', { codigo, adultos: 2, criancas: 0, como: 'dinheiro', tentativa: sorteio() });
    await agir('mudar', { codigo, pessoas: gente('Maria') });
    await Promise.all([fez('devolvi', { codigo, valor: V }), painel('devolvi', { codigo, valor: V })]);
    assert.deepEqual(await conta(codigo), { pago: V, falta: 0, sobra: 0 }, 'os dois tocaram juntos: conta uma vez');
    assert.equal((await painel('devolvi', { codigo, valor: V })).status, 409, 'não sobra mais nada');
    await fez('desfazer', { codigo, pagamento: (await noPainel(codigo)).pagamentos[0].codigo });
    assert.deepEqual(await conta(codigo), { pago: 2 * V, falta: 0, sobra: V });
    await fez('devolvi', { codigo, valor: V }); await agir('desistir', { codigo }); await fez('devolvi', { codigo, valor: V });
    assert.deepEqual(await conta(codigo), { pago: 0, falta: 0, sobra: 0 });
    await agir('mudar', { codigo, resposta: 'vou', pessoas: gente('Maria') });
    assert.deepEqual(await conta(codigo), { pago: 0, falta: V, sobra: 0 }, 'voltou depois de receber tudo de volta: deve de novo');
  });
  test('anotou na mão e a operadora também contou: é a mesma devolução', async () => {
    await limpar({ pix: 'asaas' });
    const { codigo } = await vai('Maria', 'João'), pagamento = (await pagar(codigo, 2 * V)).dados.pagamento.codigo, c = asaas.pagar(pagamento);
    await avisoDoAsaas(c); await agir('mudar', { codigo, pessoas: gente('Maria') });
    await fez('devolvi', { codigo, valor: V });
    await avisoDoAsaas(asaas.pagar(pagamento, { id: c.id, status: 'RECEIVED', refunds: [{ status: 'DONE', value: V / 100 }] }));
    assert.deepEqual(await conta(codigo), { pago: V, falta: 0, sobra: 0 });
  });
});

describe('dinheiro que não é de verdade', () => {
  test('pagamento de teste não quita ninguém, nem se o casal tirar a marca de teste', async () => {
    await limpar({ mp: true }); mercado.contaDeTeste = true; esquecerConta();
    const total = comTaxa(V, 498), { codigo } = await vai(), pagamento = (await pagar(codigo, total, { forma: 'cartao' })).dados.pagamento.codigo;
    await avisoDoMP(pagamento, mercado.pagar(pagamento, { transaction_amount: total / 100 }).id);
    assert.equal((await noPainel(codigo)).situacao, 'pago', 'quem testa vê a tela de quem pagou');
    await fez('teste', { codigo, sim: false });
    assert.deepEqual([(await noPainel(codigo)).situacao, (await ver(codigo)).dados.conta.falta], ['agora', V]);
  });
  test('o valor mudou com a folha aberta: não anota um valor que o casal não viu', async () => {
    await limpar();
    const { codigo } = await vai(), folha = { codigo, adultos: 1, criancas: 0, como: 'pix', esperado: V };
    await fez('geral', { valor: 13900 });
    assert.equal((await painel('pagou', { ...folha, tentativa: sorteio() })).status, 409);
    assert.deepEqual(await conta(codigo), { pago: 0, falta: 13900, sobra: 0 });
  });
  test('desligou o Pix ou o cartão: a cobrança que estava aberta também sai da tela', async () => {
    await limpar({ pix: 'asaas', mp: true });
    const { codigo } = await vai(), total = comTaxa(V, 498);
    assert.ok((await pagar(codigo, V)).dados.pagamento.pix);
    await fez('pix', { ligado: false, modo: 'asaas' });
    assert.equal((await ver(codigo)).dados.pagamento?.pix ?? null, null);
    assert.ok((await pagar(codigo, total, { forma: 'cartao' })).dados.pagamento.ir);
    await fez('cartao', { ligado: false, taxa: 498, parcelas: 1 });
    assert.equal((await ver(codigo)).dados.pagamento?.ir ?? null, null);
  });
});

describe('o que é de cada um', () => {
  beforeEach(() => limpar());
  test('quem só sabe o número e o primeiro nome não descobre sobrenome, companhia nem recado', async () => {
    const { codigo } = (await confirmar({ nome: 'José Cavalcanti', pessoas: gente('José Cavalcanti', 'Quitéria'), recado: 'Segredo' })).dados;
    const p = (await pagar(codigo, 2 * V)).dados.pagamento.codigo; await agir('avisei', { codigo, pagamento: p });
    for (const acao of ['confirmar', 'recusar']) {
      const r = await agir(acao, { tentativa: sorteio(), origem: 'convite', nome: 'jose', whatsapp: '84999990000', pessoas: gente('jose'), recado: '' });
      assert.equal(r.status, 200);
      assert.doesNotMatch(JSON.stringify([r.dados, (await ver(r.dados.codigo)).dados]), /cavalcanti|quit|segredo/i, acao);
    }
    // o casal não perde os nomes que a outra tela trocou
    assert.ok((await historia(codigo)).some((t) => /José Cavalcanti e Quitéria/.test(t)));
  });
  test('letra quebrada no nome ou no recado não derruba a confirmação', async () => {
    const r = await confirmar({ nome: 'Ana \ud83d', pessoas: [{ nome: 'Ana \ud83d', crianca: false }, { nome: 'Rui \udc00\u0000', crianca: false }], recado: 'Oi \ud83d\u0000' });
    assert.equal(r.status, 200, JSON.stringify(r.dados));
    encodeURIComponent(JSON.stringify(r.dados));
  });
  test('texto com cara de código fica como texto, e não vira fórmula na planilha', async () => {
    const nome = '<img src=x onerror=alert(1)>', { codigo } = (await confirmar({ nome, pessoas: gente(nome, '=HYPERLINK("http://x")') })).dados;
    assert.equal((await noPainel(codigo)).nome, nome);
    const { cookie } = { cookie: (await chamar('POST', '/api/painel', { acao: 'entrar', senha: 'casamento-teste' })).cabecalhos.get('set-cookie')!.split(';')[0] };
    const t = (await chamar('GET', '/api/painel?planilha', undefined, { cookie })).dados as string;
    assert.match(t, /"'=HYPERLINK/); assert.doesNotMatch(t, /;=HYPERLINK|;"=HYPERLINK/);
  });
});

describe('duas telas ao mesmo tempo', () => {
  beforeEach(() => limpar());
  test('a pessoa somou alguém enquanto o casal mexia: salvar não tira quem ela somou', async () => {
    const { codigo, pessoas } = await vai('Maria', 'João'), folha = { codigo, resposta: 'vou', nome: 'Maria', whatsapp: '84 98888 0000', acerto: null, pessoas };
    await agir('mudar', { codigo, pessoas: gente('Maria', 'João', 'Bia') });
    assert.equal((await painel('mudar', { ...folha, eram: pessoas })).status, 409);
    assert.equal((await noPainel(codigo)).pessoas.length, 3);
    await fez('mudar', { ...folha, eram: gente('Maria', 'João', 'Bia') });
  });
  test('o casal anotou dez pessoas: confirmar pelo site com o próprio código não expulsa ninguém', async () => {
    const { codigo } = await vai('Maria'), dez = gente('Maria', ...Array.from({ length: 9 }, (_, i) => `Pessoa ${i}`));
    await fez('mudar', { codigo, resposta: 'vou', nome: 'Maria', whatsapp: '84 99999 0000', pessoas: dez });
    const r = await confirmar({ codigo, origem: 'convite', nome: 'Maria', pessoas: dez });
    assert.deepEqual([r.status, r.dados.pessoas?.length], [200, 10]);
    assert.equal((await confirmar({ nome: 'Outra', pessoas: gente('Outra', ...Array(9).fill('Fulano')) })).status, 400);
  });
  test('confirmar, pagar e desistir ao mesmo tempo terminam numa história que faz sentido', async () => {
    const { codigo } = await vai('Maria');
    await Promise.all([pagar(codigo, V), pagar(codigo, V), agir('desistir', { codigo }), agir('reconfirmar', { codigo })]);
    const p = (await ver(codigo)).dados;
    assert.deepEqual([p.resposta, p.conta.falta], ['nao', 0]);
    assert.equal((await pagar(codigo, V)).status, 409);
  });
});
