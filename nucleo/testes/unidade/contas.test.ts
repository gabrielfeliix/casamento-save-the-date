// A conta que o site mostra, o servidor cobra e o painel soma: quem já pagou está quitado, e o valor de hoje só vale para quem falta.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { contar, situacaoDe } from '../../compartilhado/contas.js';

const ADULTO = 11900, CRIANCA = 5900, SEM = { valor: ADULTO, crianca: { ate: 0, valor: 0 } }, COM = { valor: ADULTO, crianca: { ate: 7, valor: CRIANCA } };
const vao = (adultos: number, criancas = 0, resposta = 'vou') => ({ resposta, pessoas: [...Array(adultos).fill({ nome: 'Adulto', crianca: false }), ...Array(criancas).fill({ nome: 'Criança', crianca: true })] });
const pagou = (adultos: number, criancas = 0, { estado = 'pago', porAdulto = ADULTO, porCrianca = CRIANCA, espera = false, diferenca = 0, teste = false } = {}) =>
  ({ estado, adultos, criancas, valor_adulto: porAdulto, valor_crianca: porCrianca, valor: adultos * porAdulto + criancas * porCrianca, espera, diferenca, teste });

test('ninguém pagou: falta tudo, pelo valor de hoje', () => {
  const c = contar(vao(3), [], SEM);
  assert.deepEqual([c.total, c.pago, c.falta, c.cobrar, c.faltam, c.sobra], [3 * ADULTO, 0, 3 * ADULTO, 3 * ADULTO, { adultos: 3, criancas: 0 }, 0]);
});

describe('o valor muda', () => {
  test('antes de pagar, a pessoa paga o valor do dia', () => assert.equal(contar(vao(2), [], { ...SEM, valor: 13900 }).falta, 27800));
  test('depois de pagar, quem pagou continua quitado e o painel sabe a diferença', () => {
    const c = contar(vao(2), [pagou(2, 0, { porAdulto: 9900 })], SEM);
    assert.deepEqual([c.total, c.pago, c.falta, c.cobrar], [19800, 19800, 0, 0]);
    assert.deepEqual(c.reajuste, { pessoas: 2, valor: 4000 });
  });
  test('se o valor baixar, ninguém fica devendo nem com diferença negativa', () => {
    const c = contar(vao(2), [pagou(2)], { ...SEM, valor: 9900 });
    assert.deepEqual([c.falta, c.sobra, c.reajuste], [0, 0, { pessoas: 0, valor: 0 }]);
  });
  test('quem entrou depois paga o valor novo, e só ele', () => {
    const c = contar(vao(3), [pagou(2, 0, { porAdulto: 9900 })], SEM);
    assert.deepEqual([c.total, c.falta, c.cobrarDe], [19800 + ADULTO, ADULTO, { adultos: 1, criancas: 0 }]);
  });
});

describe('criança', () => {
  test('com o preço ligado cada um paga o seu', () => {
    const c = contar(vao(2, 1), [], COM);
    assert.deepEqual([c.total, c.adultos, c.criancas], [2 * ADULTO + CRIANCA, 2, 1]);
  });
  test('com o preço desligado a criança conta como adulto', () => {
    const c = contar(vao(2, 1), [], SEM);
    assert.deepEqual([c.total, c.adultos, c.criancas], [3 * ADULTO, 3, 0]);
  });
  test('desligar depois de ela ter pago não cobra a diferença', () => assert.equal(contar(vao(1, 1), [pagou(1, 1)], SEM).falta, 0));
  test('ligar depois de ela ter pago como adulto não cobra de novo', () => assert.equal(contar(vao(1, 1), [pagou(2)], COM).falta, 0));
  test('criança que virou adulto precisa de um lugar de adulto', () => {
    const c = contar(vao(2), [pagou(1, 1)], COM);
    assert.deepEqual([c.falta, c.sobra], [ADULTO, CRIANCA]);
  });
  test('criança que não paga não deixa ninguém devendo', () => {
    const c = contar(vao(1, 2), [pagou(1, 0)], { valor: ADULTO, crianca: { ate: 5, valor: 0 } });
    assert.deepEqual([c.falta, c.cobrar, situacaoDe({ resposta: 'vou', acerto: null }, c, [])], [0, 0, 'pago']);
  });
});

describe('pagar em partes', () => {
  test('dois pagamentos somam', () => {
    const c = contar(vao(3), [pagou(1, 0, { porAdulto: 9900 }), pagou(1)], SEM);
    assert.deepEqual([c.pago, c.falta, c.total], [9900 + ADULTO, ADULTO, 9900 + 2 * ADULTO]);
  });
  test('o Pix que o casal ainda não conferiu falta receber, mas não é cobrado de novo', () => {
    for (const p of [pagou(2, 0, { estado: 'avisado' }), pagou(2, 0, { estado: 'aberto', espera: true })]) {
      const c = contar(vao(3), [p], SEM);
      assert.deepEqual([c.pago, c.falta, c.cobrar], [0, 3 * ADULTO, ADULTO]);
    }
  });
  test('cobrança aberta, cancelada ou devolvida não quita ninguém', () => {
    for (const estado of ['aberto', 'cancelado', 'devolvido']) assert.deepEqual([contar(vao(1), [pagou(1, 0, { estado })], SEM).pago, contar(vao(1), [pagou(1, 0, { estado })], SEM).cobrar], [0, ADULTO], estado);
  });
  test('saiu gente que já estava paga: sobra o valor dela', () => {
    const c = contar(vao(1), [pagou(3)], SEM);
    assert.deepEqual([c.falta, c.total, c.sobra], [0, ADULTO, 2 * ADULTO]);
  });
  test('quem não vai não deve nada, e o que pagou aparece como sobra', () => {
    const c = contar(vao(2, 0, 'nao'), [pagou(2)], SEM);
    assert.deepEqual([c.total, c.falta, c.adultos, c.sobra], [0, 0, 0, 2 * ADULTO]);
  });
});

describe('o dinheiro que voltou, ou que chegou a mais', () => {
  const resumo = (c: ReturnType<typeof contar>) => [c.pago, c.falta, c.sobra];
  test('devolver a sobra zera a sobra e não mexe em quem está quitado', () => assert.deepEqual(resumo(contar(vao(1), [pagou(3, 0, { diferenca: -2 * ADULTO })], SEM)), [ADULTO, 0, 0]));
  test('devolver o valor de uma pessoa que ainda vai faz ela voltar a dever', () => assert.deepEqual(resumo(contar(vao(2), [pagou(2, 0, { diferenca: -ADULTO })], SEM)), [ADULTO, ADULTO, 0]));
  test('o que chegou a mais aparece como sobra', () => assert.deepEqual(resumo(contar(vao(1), [pagou(1, 0, { diferenca: 500 })], SEM)), [ADULTO + 500, 0, 500]));
  test('pagamento de teste não quita quem vai de verdade', () => {
    assert.deepEqual(resumo(contar(vao(1), [pagou(1, 0, { teste: true })], SEM)), [0, ADULTO, 0]);
    assert.deepEqual(resumo(contar({ ...vao(1), teste: true }, [pagou(1, 0, { teste: true })], SEM)), [ADULTO, 0, 0]);
  });
});

test('a situação em uma palavra', () => {
  const de = (acerto: 'agora' | 'depois' | 'dia' | null, pagamentos: ReturnType<typeof pagou>[], resposta = 'vou') => { const g = vao(2, 0, resposta); return situacaoDe({ resposta, acerto }, contar(g, pagamentos, SEM), pagamentos); };
  assert.equal(de(null, []), 'semEscolha');
  assert.deepEqual([de('agora', []), de('depois', []), de('dia', [])], ['agora', 'depois', 'dia']);
  assert.equal(de('depois', [pagou(1)]), 'parte');
  assert.equal(de('depois', [pagou(1), pagou(1, 0, { estado: 'avisado' })]), 'conferir');
  assert.equal(de('agora', [pagou(2, 0, { estado: 'aberto', espera: true })]), 'analise');
  assert.equal(de('dia', [pagou(2)]), 'pago');
  assert.equal(de('dia', [pagou(2)], 'nao'), 'nao');
});
