// O caminho da confirmação e as palavras do acerto, sem tela.
import assert from 'node:assert/strict';
import test from 'node:test';
import { aCobrar, andamento, faltaAcertar } from '../../cliente/andamento.ts';
import type { Presenca } from '../../cliente/api.ts';
import { etapas, marcar } from '../../cliente/passos.ts';

test('sem gesto são cinco passos, com gesto são seis, e ele vem antes do rodízio', () => {
  assert.deepEqual(etapas().map((e) => e.nome), ['Seu nome', 'Seu WhatsApp', 'Quem vai', 'O rodízio', 'Pronto']);
  assert.deepEqual(etapas('O dia 9').map((e) => e.nome), ['Seu nome', 'Seu WhatsApp', 'Quem vai', 'O dia 9', 'O rodízio', 'Pronto']);
});
test('o caminho diz o número, o nome e o que já foi feito', () => {
  assert.deepEqual(marcar(etapas(), 'whatsapp'), { numero: 2, total: 5, nome: 'Seu WhatsApp', como: ['feita', 'nesta', 'falta', 'falta', 'falta'] });
  assert.equal(marcar(etapas('O dia 9'), 'acerto')?.numero, 5);
  assert.deepEqual(marcar(etapas(), 'pronto')?.como, ['feita', 'feita', 'feita', 'feita', 'feita'], 'no fim não falta mais nada');
});
test('tela fora do caminho não mostra passo', () => {
  assert.equal(marcar(etapas()), null);
  assert.equal(marcar(etapas(), 'gesto'), null);
  assert.equal(marcar([], 'nome'), null);
});

const presenca = (mais: Record<string, unknown> = {}, conta: Record<string, unknown> = {}) => ({ resposta: 'vou', acerto: null, mes: null, pagamento: null, conta: { total: 35700, pago: 0, falta: 35700, adultos: 3, criancas: 0, ...conta }, ...mais }) as unknown as Presenca;
test('cada situação do rodízio tem o seu texto, e nenhum fala em repasse', () => {
  const pago = { pago: 35700, falta: 0 }, casos: [Presenca, RegExp, RegExp][] = [
    [presenca(), /^Falta combinar R\$\s357$/, /pagar agora ou escolher um mês/],
    [presenca({ acerto: 'agora' }), /^Falta pagar R\$\s357$/, /pagar agora/],
    [presenca({ acerto: 'depois', mes: '2027-03' }), /^R\$\s357 em março de 2027$/, /WhatsApp/],
    [presenca({ acerto: 'depois' }), /^R\$\s357 para pagar depois$/, /WhatsApp/],
    [presenca({ acerto: 'dia' }), /no dia, no restaurante$/, /direto ao restaurante/],
    [presenca({ pagamento: { estado: 'avisado', total: 35700 } }), /^Pix de R\$\s357.* a caminho$/, /confere/],
    [presenca({ pagamento: { espera: true } }), /em análise$/, /Não pague de novo/],
    [presenca({}, pago), /^Rodízio acertado$/, /Recebemos R\$\s357\. Obrigado de coração\./],
    [presenca({ pagamento: { direto: true } }, pago), /^Rodízio acertado$/, /pagou ao restaurante/],
    [presenca({}, { total: 23800, pago: 35700, falta: 0 }), /^Rodízio acertado$/, /agora são R\$\s238.*devolução de R\$\s119/],
    [presenca({}, { pago: 23800, falta: 11900 }), /R\$\s119$/, /Já recebemos R\$\s238/],
  ];
  for (const [p, texto, nota] of casos) { const a = andamento(p)!; assert.match(a.texto, texto); assert.match(a.nota, nota); assert.doesNotMatch(`${a.texto} ${a.nota}`, /repass|\u2014/i); }
});
test('quem não vai, ou não deve nada, não tem acerto para mostrar', () => {
  assert.equal(andamento(presenca({ resposta: 'nao' })), null);
  assert.equal(andamento(presenca({}, { total: 0, falta: 0 })), null);
  assert.equal(faltaAcertar(presenca({ resposta: 'nao' })), false);
});
test('o Pix já avisado não é cobrado outra vez', () => {
  const p = presenca({}, { cobrar: 0 });
  assert.equal(aCobrar(p.conta), 0); assert.equal(faltaAcertar(p), false); assert.equal(faltaAcertar(presenca()), true);
});
