import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comTaxa, deCentavos, desconto } from '../../compartilhado/dinheiro.js';

test('com a taxa somada chega o valor inteiro do rodízio, e nenhum centavo a mais do que o preciso', () => {
  for (const taxa of [0, 1, 199, 498, 1500]) for (const valor of [1, 100, 5900, 11900, 23800, 95200, 200000]) {
    const t = comTaxa(valor, taxa);
    assert.ok(t - desconto(t, taxa) >= valor, `${valor} a ${taxa}`);
    assert.ok(t - 1 - desconto(t - 1, taxa) < valor, `${valor} a ${taxa} podia ser menos`);
  }
  assert.equal(comTaxa(11900, 0), 11900);
});
test('o valor como se lê', () => {
  const ler = (n: number) => deCentavos(n).replace(/\s/g, ' ');
  assert.deepEqual([ler(23800), ler(10525), ler(120000), ler(0)], ['R$ 238', 'R$ 105,25', 'R$ 1.200', 'R$ 0']);
});
