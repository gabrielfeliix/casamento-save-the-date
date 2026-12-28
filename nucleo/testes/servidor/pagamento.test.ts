// O dinheiro: cobra só o que falta, pelo valor que a pessoa viu, e só vira "pago" quando chegou de verdade.
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { comTaxa } from '../../compartilhado/dinheiro.js';
import { SITE } from '../../servidor/resposta.js';
import { CHAVE_ASAAS, PIX_ASAAS } from '../asaas-falso.mjs';
import { agir, asaas, avisoDoAsaas, avisoDoMP, chamar, CHAVE_PIX, consultar, depois, ENDERECO, esquecerAsaas, esquecerConta, fechar, fez, gente, limpar, mercado, noPainel, pagar, painel, quantos, segredoDe, sorteio, vai, ver } from './apoio.ts';

after(fechar);
const V = 11900;
/** Confirma e abre a cobrança de tudo. */
async function cobrando(forma: 'pix' | 'cartao' = 'pix', ...nomes: string[]) {
  const { codigo, conta } = await vai(...nomes), r = await pagar(codigo, forma === 'cartao' ? comTaxa(conta.cobrar, 498) : conta.cobrar, { forma });
  assert.equal(r.status, 200, JSON.stringify(r.dados));
  return { codigo, pagamento: r.dados.pagamento.codigo as string, dados: r.dados };
}
const pagos = async (codigo: string) => (await noPainel(codigo)).historico.filter((h: any) => h.texto.startsWith('Pagou')).length;

describe('Pix na chave do casal', () => {
  beforeEach(() => limpar());
  test('do código ao "Recebi": avisado não é pago, e o casal confirma', async () => {
    const { codigo, pagamento, dados } = await cobrando('pix', 'Maria', 'João');
    assert.deepEqual([dados.acerto, dados.pagamento.meio, dados.pagamento.estado, dados.pagamento.total, dados.pagamento.taxa], ['agora', 'pix', 'aberto', 2 * V, 0]);
    assert.ok(dados.pagamento.pix.includes(CHAVE_PIX) && dados.pagamento.pix.includes('5406238.00'));
    let p = (await agir('avisei', { codigo, pagamento })).dados;
    assert.deepEqual([p.pagamento.estado, p.conta.pago, p.conta.falta, p.conta.cobrar], ['avisado', 0, 2 * V, 0]);
    assert.equal((await pagar(codigo, 2 * V)).dados.pagamento.codigo, pagamento, 'quem já avisou não recebe outra cobrança');
    assert.equal((await noPainel(codigo)).situacao, 'conferir');
    await Promise.all([fez('recebi', { codigo, pagamento }), fez('recebi', { codigo, pagamento })]);
    p = (await ver(codigo)).dados;
    assert.deepEqual([p.pagamento.estado, p.conta.pago, p.conta.falta, p.pagamento.pix], ['pago', 2 * V, 0, null]);
    assert.equal((await noPainel(codigo)).historico.filter((h: any) => /confirmaram/.test(h.texto)).length, 1, 'os dois tocaram juntos: conta uma vez');
  });
  test('toque duplo em pagar é uma cobrança só, e abrir de novo devolve a mesma', async () => {
    const { codigo } = await vai(), r = await Promise.all([pagar(codigo, V), pagar(codigo, V)]), outra = await pagar(codigo, V);
    assert.equal(new Set([...r, outra].map((x) => x.dados.pagamento.codigo)).size, 1);
    assert.equal(await quantos('pagamentos'), 1);
  });
  test('o casal não achou o Pix: a pessoa volta a dever e pode pagar de novo', async () => {
    const { codigo, pagamento } = await cobrando();
    await agir('avisei', { codigo, pagamento }); await fez('naoChegou', { codigo, pagamento });
    const p = (await ver(codigo)).dados;
    assert.deepEqual([p.pagamento.estado, p.conta.cobrar], ['cancelado', V]);
    assert.notEqual((await pagar(codigo, V)).dados.pagamento.codigo, pagamento);
  });
  test('trocar a chave no painel troca o código de quem ainda não pagou', async () => {
    const { codigo } = await cobrando(), nova = 'fulano@exemplo.com';
    await fez('pix', { ligado: true, modo: 'chave', mesma: false, tipo: 'email', chave: nova, nome: 'Outra Pessoa', cidade: 'Natal' });
    const pix = (await ver(codigo)).dados.pagamento.pix;
    assert.ok(pix.includes(nova) && !pix.includes(CHAVE_PIX));
  });
  test('ninguém mexe no pagamento de outra confirmação', async () => {
    const a = await cobrando('pix', 'Maria'), b = await vai('João');
    assert.equal((await agir('avisei', { codigo: b.codigo, pagamento: a.pagamento })).status, 404);
    assert.equal((await painel('recebi', { codigo: b.codigo, pagamento: a.pagamento })).status, 404);
  });
  test('quem não vai não é cobrado, e a forma desligada não cobra', async () => {
    const { codigo } = await vai();
    assert.equal((await pagar(codigo, comTaxa(V, 498), { forma: 'cartao' })).status, 409);
    await agir('desistir', { codigo });
    const r = await pagar(codigo, V);
    assert.deepEqual([r.status, r.dados.atualizar, await quantos('pagamentos')], [409, true, 0]);
  });
  test('vinte cobranças em dez minutos é o limite de cada confirmação', async () => {
    const { codigo } = await vai();
    for (let i = 0; i < 20; i++) assert.equal((await pagar(codigo, V)).status, 200);
    assert.equal((await pagar(codigo, V)).status, 429);
  });
});

describe('o valor muda e a gente também', () => {
  beforeEach(() => limpar());
  test('mudou antes de pagar: a tela avisa, e a cobrança antiga sai da frente', async () => {
    const { codigo, pagamento } = await cobrando();
    await fez('geral', { valor: 13900 });
    assert.deepEqual([(await ver(codigo)).dados.pagamento, (await ver(codigo)).dados.conta.falta], [null, 13900], 'o código com o valor antigo não aparece mais');
    const r = await pagar(codigo, V);
    assert.deepEqual([r.status, r.dados.atualizar], [409, true]);
    const nova = (await pagar(codigo, 13900)).dados.pagamento;
    assert.equal(nova.total, 13900);
    // pagou pelo código antigo em outra aba: o casal ainda consegue contar
    assert.equal((await agir('avisei', { codigo, pagamento })).status, 200);
    assert.equal((await noPainel(codigo)).pagamentos.find((p: any) => p.codigo === pagamento).estado, 'avisado');
  });
  test('mudou depois de pagar: continua quitado, e o painel sabe a diferença', async () => {
    const { codigo, pagamento } = await cobrando('pix', 'Maria', 'João');
    await fez('recebi', { codigo, pagamento }); await fez('geral', { valor: 13900 });
    assert.deepEqual([(await ver(codigo)).dados.conta.falta, (await ver(codigo)).dados.conta.total], [0, 2 * V]);
    const g = await noPainel(codigo);
    assert.deepEqual([g.situacao, g.conta.reajuste], ['pago', { pessoas: 2, valor: 4000 }]);
  });
  test('entrou mais gente: cobra só quem falta, no valor de hoje; saiu gente: sobra', async () => {
    const { codigo, pagamento } = await cobrando('pix', 'Maria', 'João');
    await fez('recebi', { codigo, pagamento }); await fez('geral', { valor: 13900 });
    let p = (await agir('mudar', { codigo, pessoas: gente('Maria', 'João', 'Bia') })).dados;
    assert.deepEqual([p.conta.falta, p.conta.cobrarDe, (await noPainel(codigo)).situacao], [13900, { adultos: 1, criancas: 0 }, 'parte']);
    p = (await pagar(codigo, 13900)).dados;
    assert.equal(p.pagamento.valor, 13900);
    await fez('recebi', { codigo, pagamento: p.pagamento.codigo });
    assert.deepEqual([(await ver(codigo)).dados.conta.pago, (await ver(codigo)).dados.conta.falta], [2 * V + 13900, 0]);
    assert.equal((await pagar(codigo, 0)).dados.conta.cobrar, 0, 'quem não deve nada não ganha cobrança');
    assert.equal(await quantos('pagamentos'), 2);
    await agir('mudar', { codigo, pessoas: gente('Maria') });
    assert.ok((await noPainel(codigo)).conta.sobra > 0);
  });
  test('criança ligada: paga o valor dela; desligar depois não cobra a diferença', async () => {
    await fez('geral', { crianca: { ate: 7, valor: 5900 } });
    const { codigo, pagamento, dados } = await cobrando('pix', 'Ana', 'Lia*');
    assert.equal(dados.pagamento.total, 17800);
    await fez('recebi', { codigo, pagamento }); await fez('geral', { crianca: { ate: 0, valor: 0 } });
    assert.deepEqual([(await ver(codigo)).dados.conta.falta, (await ver(codigo)).dados.conta.adultos], [0, 2]);
  });
});

describe('Pix pelo Asaas', () => {
  beforeEach(() => limpar({ pix: 'asaas' }));
  test('salvar no painel cria um aviso só deste site e não toca no da lista de presentes', async () => {
    const daLista = { id: 'wh-lista', name: 'Lista de presentes', url: 'https://presentes.teste/api/asaas', enabled: false, interrupted: true, events: [], authToken: 'x' };
    asaas.avisos.unshift({ ...daLista });
    await fez('pix', { ligado: true, modo: 'asaas' });
    assert.equal(asaas.avisos.length, 2);
    assert.deepEqual(asaas.avisos[0], daLista);
    assert.deepEqual([asaas.avisos[1].name, asaas.avisos[1].url, asaas.avisos[1].enabled], [`Presença ${SITE}`, `${ENDERECO}/api/asaas`, true]);
    const { dados } = await painel(), site = (await chamar('GET', '/api/casamento')).dados;
    assert.deepEqual([dados.asaas.ligado, dados.asaas.avisa, dados.asaas.erro, dados.valendo.pix], [true, true, '', { sozinho: true }]);
    for (const segredo of [CHAVE_ASAAS, asaas.avisos[1].authToken, 'dono@exemplo.com']) assert.equal(JSON.stringify([dados, site]).includes(segredo), false, 'segredo não sai do servidor');
  });
  test('o dinheiro cai, o aviso chega e a tela muda sozinha; aviso repetido não conta dois', async () => {
    const { codigo, pagamento, dados } = await cobrando('pix', 'Maria', 'João');
    assert.deepEqual([dados.pagamento.meio, asaas.codigoDe(pagamento).externalReference, asaas.codigoDe(pagamento).addressKey, asaas.codigoDe(pagamento).allowsMultiplePayments], ['pix_asaas', `P-${pagamento}`, PIX_ASAAS, false]);
    const c = asaas.pagar(pagamento);
    for (const r of [await avisoDoAsaas(c), await avisoDoAsaas(c), ...await Promise.all([avisoDoAsaas(c), avisoDoAsaas(c)])]) assert.equal(r.status, 200);
    const p = (await ver(codigo)).dados;
    assert.deepEqual([p.pagamento.estado, p.conta.pago, p.conta.falta], ['pago', 2 * V, 0]);
    assert.equal(await pagos(codigo), 1);
  });
  test('sem o aviso, a página de quem paga descobre sozinha', async () => {
    const { codigo, pagamento } = await cobrando();
    asaas.pagar(pagamento);
    assert.equal((await depois(codigo)).pagamento.estado, 'pago');
  });
  test('aviso falso não paga ninguém: sem o segredo nem entra, e com ele vale o que o Asaas disser', async () => {
    const { codigo, pagamento } = await cobrando(), falso = { id: 'pay_0000000000009999', status: 'RECEIVED', value: 999, pixQrCodeId: asaas.codigoDe(pagamento).id, externalReference: `P-${pagamento}` };
    for (const segredo of ['', 'errado', asaas.avisos[0].authToken + 'x']) assert.equal((await avisoDoAsaas(falso, segredo)).status, 401);
    assert.equal((await avisoDoAsaas(falso)).status, 200);
    assert.deepEqual([(await depois(codigo)).pagamento.estado, await pagos(codigo)], ['aberto', 0]);
  });
  test('cobrança de outro sistema na mesma conta é ignorada', async () => {
    const { codigo, pagamento } = await cobrando(), chamadas = asaas.chamadas.length;
    for (const externalReference of [pagamento, 'ABCD23456789', 'P-', 'P-ZZZZZZZZZZZZ', null, 7]) assert.deepEqual((await avisoDoAsaas({ id: 'pay_0000000000000777', status: 'RECEIVED', value: 119, pixQrCodeId: 'QR-DA-LISTA', externalReference })).dados, { ok: true });
    for (const corpo of [undefined, null, 'x', []]) assert.equal((await avisoDoAsaas(corpo)).status, 200);
    assert.equal(asaas.chamadas.length, chamadas, 'nem pergunta ao Asaas');
    assert.equal((await ver(codigo)).dados.pagamento.estado, 'aberto');
  });
  test('valor menor não quita; em análise ninguém é cobrado de novo; devolvido volta a dever', async () => {
    const { codigo, pagamento } = await cobrando();
    asaas.pagar(pagamento, { value: 1 });
    assert.equal((await depois(codigo)).pagamento.estado, 'aberto');
    asaas.pagar(pagamento, { value: 119, status: 'AWAITING_RISK_ANALYSIS' });
    let p = await depois(codigo);
    assert.deepEqual([p.pagamento.espera, p.conta.cobrar, (await noPainel(codigo)).situacao], [true, 0, 'analise']);
    asaas.pagar(pagamento, { status: 'RECEIVED' }); await avisoDoAsaas(asaas.pagar(pagamento));
    assert.equal((await noPainel(codigo)).situacao, 'pago');
    await avisoDoAsaas(asaas.pagar(pagamento, { status: 'REFUNDED' }));
    p = (await ver(codigo)).dados;
    assert.deepEqual([p.pagamento.estado, p.conta.falta], ['devolvido', V]);
  });
  test('pagou pela cobrança que tinha trocado: o dinheiro conta, e não se cobra de novo', async () => {
    const { codigo, pagamento } = await cobrando();
    await agir('mudar', { codigo, pessoas: gente('Maria da Silva', 'João') });
    assert.equal((await pagar(codigo, 2 * V)).status, 200);
    asaas.pagar(pagamento, { value: 119 });
    const r = await pagar(codigo, 2 * V);
    assert.deepEqual([r.status, r.dados.atualizar], [409, true]);
    assert.deepEqual([(await ver(codigo)).dados.conta.pago, (await ver(codigo)).dados.conta.cobrar], [V, V]);
  });
  test('o Asaas fora do ar: o erro é claro, nada fica pela metade e o aviso pede para voltar', async () => {
    const { codigo } = await vai();
    asaas.caido = true;
    const r = await pagar(codigo, V);
    assert.equal(r.status, 502); assert.doesNotMatch(r.dados.erro, /undefined|Error|503/);
    asaas.caido = false;
    const { pagamento } = (await pagar(codigo, V)).dados, c = asaas.pagar(pagamento.codigo);
    asaas.caido = true; assert.equal((await avisoDoAsaas(c)).status, 500);
    asaas.caido = false; assert.equal((await avisoDoAsaas(c)).status, 200);
    assert.equal((await ver(codigo)).dados.pagamento.estado, 'pago');
  });
  test('o casal tirou da lista e o dinheiro chegou depois: a confirmação volta', async () => {
    const { codigo, pagamento } = await cobrando();
    await fez('tirar', { codigo }); assert.equal(await noPainel(codigo), undefined);
    await avisoDoAsaas(asaas.pagar(pagamento));
    assert.equal((await noPainel(codigo)).situacao, 'pago');
  });
  test('a ronda acha o pagamento cujo aviso se perdeu, e não roda sem parar', async () => {
    const { codigo, pagamento } = await cobrando();
    asaas.pagar(pagamento); asaas.avisos[0].interrupted = true;
    assert.deepEqual((await chamar('GET', '/api/ronda')).dados, { ok: true });
    assert.equal((await noPainel(codigo)).situacao, 'pago');
    assert.equal(asaas.avisos[0].interrupted, false, 'e religa o aviso');
    await chamar('GET', '/api/ronda'); await chamar('GET', '/api/ronda');
    const antes = asaas.chamadas.length;
    assert.equal((await chamar('GET', '/api/ronda')).status, 200);
    assert.equal(asaas.chamadas.length, antes);
  });
  test('sem permissão para criar avisos o Pix funciona, e o painel conta', async () => {
    await limpar(); process.env.ASAAS_API_KEY = CHAVE_ASAAS; esquecerAsaas(); asaas.proibido = '/webhooks';
    assert.equal((await fez('pix', { ligado: true, modo: 'asaas' })).asaas.avisa, false);
    const { codigo, pagamento } = await cobrando();
    asaas.pagar(pagamento);
    assert.equal((await depois(codigo)).pagamento.estado, 'pago');
  });
  test('sem a chave na Vercel o painel diz o que falta, e o Pix continua como estava', async () => {
    await limpar();
    assert.match((await painel('pix', { ligado: true, modo: 'asaas' })).dados.erro, /ASAAS_API_KEY/);
    assert.equal((await painel()).dados.ajustes.pix.modo, 'chave');
  });
});

describe('cartão pelo Mercado Pago', () => {
  beforeEach(() => limpar({ mp: true }));
  test('a cobrança leva a taxa, volta para o lugar da pessoa e vira pago pelo aviso', async () => {
    const total = comTaxa(V, 498), { codigo, pagamento, dados } = await cobrando('cartao'), [pref] = mercado.preferencias;
    assert.deepEqual([dados.pagamento.total, dados.pagamento.valor, dados.pagamento.taxa, dados.pagamento.pix], [total, V, total - V, null]);
    assert.ok(dados.pagamento.ir.startsWith(mercado.base));
    assert.deepEqual([pref.external_reference, pref.items[0].unit_price, pref.notification_url], [`P-${pagamento}`, total / 100, `${ENDERECO}/api/aviso?pagamento=${pagamento}&chave=${await segredoDe(pagamento)}`]);
    assert.ok(pref.back_urls.success.startsWith(`${ENDERECO}/meu?c=${codigo}`));
    const p = mercado.pagar(pagamento, { transaction_amount: total / 100 });
    for (let i = 0; i < 3; i++) assert.equal((await avisoDoMP(pagamento, p.id)).status, 200);
    const r = (await ver(codigo)).dados;
    assert.deepEqual([r.pagamento.estado, r.conta.pago, r.conta.falta], ['pago', V, 0]);
    assert.equal(await pagos(codigo), 1);
  });
  test('aviso falso: chave errada não entra, número inventado não paga', async () => {
    const { codigo, pagamento } = await cobrando('cartao'), outro = mercado.pagar('ZZZZZZZZZZZZ', { transaction_amount: 999 });
    assert.equal((await avisoDoMP(pagamento, 1234567, 'x'.repeat(32))).status, 404);
    assert.equal((await chamar('POST', '/api/aviso?pagamento=&chave=', {}, { origin: '' })).status, 404);
    for (const numero of [1234567, outro.id]) assert.equal((await avisoDoMP(pagamento, numero)).status, 200);
    assert.equal((await ver(codigo)).dados.pagamento.estado, 'aberto');
    assert.doesNotMatch(JSON.stringify((await ver(codigo)).dados), new RegExp(await segredoDe(pagamento)));
  });
  test('a volta da pessoa com o número no endereço mostra na hora, mesmo com a busca atrasada', async () => {
    const { codigo, pagamento } = await cobrando('cartao'), p = mercado.pagar(pagamento, { transaction_amount: comTaxa(V, 498) / 100 });
    mercado.buscaAtrasada = true;
    await consultar('update presenca_pagamentos set mp_visto_em = null');
    assert.equal((await ver(codigo, `&pagamento=${p.id}`)).dados.pagamento.estado, 'pago');
  });
  test('recusado pode tentar de novo na mesma cobrança; em análise espera', async () => {
    const { codigo, pagamento } = await cobrando('cartao'), total = comTaxa(V, 498), p = mercado.pagar(pagamento, { transaction_amount: total / 100, status: 'rejected' });
    await avisoDoMP(pagamento, p.id);
    assert.deepEqual([(await ver(codigo)).dados.pagamento.espera, (await pagar(codigo, total, { forma: 'cartao' })).dados.pagamento.codigo], [false, pagamento]);
    mercado.pagar(pagamento, { id: p.id, status: 'in_process' }); await avisoDoMP(pagamento, p.id);
    const r = (await ver(codigo)).dados;
    assert.deepEqual([r.pagamento.espera, r.pagamento.ir, r.conta.cobrar], [true, null, 0]);
  });
  test('pagamento feito em conta de teste não entra nas somas', async () => {
    mercado.contaDeTeste = true; esquecerConta();
    const { codigo, pagamento } = await cobrando('cartao'), p = mercado.pagar(pagamento, { transaction_amount: comTaxa(V, 498) / 100 });
    await avisoDoMP(pagamento, p.id);
    assert.equal((await noPainel(codigo)).teste, true);
  });
  test('trocar do cartão para o Pix cancela a cobrança do cartão', async () => {
    const { codigo, pagamento } = await cobrando('cartao'), r = (await pagar(codigo, V)).dados;
    assert.equal(r.pagamento.meio, 'pix');
    assert.equal((await noPainel(codigo)).pagamentos.find((p: any) => p.codigo === pagamento).estado, 'cancelado');
  });
  test('o casal não confirma nem desfaz o que é da operadora', async () => {
    const { codigo, pagamento } = await cobrando('cartao'), p = mercado.pagar(pagamento, { transaction_amount: comTaxa(V, 498) / 100 });
    for (const acao of ['recebi', 'naoChegou']) assert.equal((await painel(acao, { codigo, pagamento })).status, 409, acao);
    await avisoDoMP(pagamento, p.id);
    assert.equal((await painel('desfazer', { codigo, pagamento })).status, 409);
    assert.equal((await fez('conferir', { codigo, pagamento })).extra, null);
  });
});
