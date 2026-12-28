import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASSINATURA_MAXIMA, assinaturaVale, hoje, igualar, juntarNomes, lerWhatsapp, mesesParaAcertar, mostrarWhatsapp, nomeDoMes, primeiroNome, quantasPessoas } from '../../compartilhado/casamento.js';

test('WhatsApp: todo jeito de escrever o mesmo número dá no mesmo', () => {
  for (const v of ['84999990000', '(84) 99999-0000', '84 9 9999 0000', '+55 84 99999-0000', '5584999990000', '084 99999 0000']) assert.equal(lerWhatsapp(v), '5584999990000', v);
  assert.equal(lerWhatsapp('55 99999-0000'), '5555999990000', 'o DDD 55 é de Santa Maria');
  assert.equal(lerWhatsapp('84 3222 1111'), '558432221111');
  assert.equal(lerWhatsapp(' '), '');
  for (const v of ['999990000', '84 9999', '84 89999 0000', '00 99999 0000', '849999900001']) assert.equal(lerWhatsapp(v), null, v);
  assert.equal(mostrarWhatsapp('5584999990000'), '84 99999 0000');
});
test('o mesmo primeiro nome, com ou sem acento e maiúscula', () => {
  assert.equal(primeiroNome('  JOSÉ  Carlos'), primeiroNome('jose'));
  assert.notEqual(primeiroNome('Maria'), primeiroNome('Mariana'));
  assert.equal(igualar('D’Ávila  Souza'), 'd avila souza');
});
test('meses para passar o valor: deste mês até setembro de 2027, ou até o prazo', () => {
  const m = mesesParaAcertar('2026-12-28');
  assert.deepEqual([m[0], m[1], m.at(-1), m.length], ['2026-12', '2027-01', '2027-09', 10]);
  assert.deepEqual(mesesParaAcertar('2026-12-28', '2027-02-10'), ['2026-12', '2027-01', '2027-02']);
  assert.deepEqual(mesesParaAcertar('2027-10-01'), ['2027-10'], 'depois do último mês ainda sobra o de agora');
  assert.equal(nomeDoMes('2027-03'), 'março de 2027');
});
test('o dia vira à meia-noite de Natal, não de Londres', () => {
  assert.equal(hoje(new Date('2027-01-01T02:59:00Z')), '2026-12-31');
  assert.equal(hoje(new Date('2027-01-01T03:00:00Z')), '2027-01-01');
});
test('assinatura: só traço, e com tamanho', () => {
  assert.ok(assinaturaVale('M10,20 L30.5,40 L-1,2'));
  for (const t of ['', 'L1,2', 'M1,2"/><script>', 'M1,2 C3,4', `M${'1'.repeat(ASSINATURA_MAXIMA)}`]) assert.equal(assinaturaVale(t), false, t.slice(0, 20));
});
test('contar e juntar gente', () => {
  assert.deepEqual([quantasPessoas(1), quantasPessoas(3)], ['1 pessoa', '3 pessoas']);
  assert.equal(juntarNomes(['Ana', 'João', 'Bia']), 'Ana, João e Bia');
});
