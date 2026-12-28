// As contas do resumo e as mensagens de WhatsApp do painel.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contar, situacaoDe } from '../../compartilhado/contas.js';
import type { Convidado, Pagamento } from '../../cliente/painel/dados.ts';

Object.assign(globalThis, { location: { origin: 'https://site.exemplo' } });
const { conversa, esteMes, linkDoConvite, mensagem, mensagemDoConvite, mensagensPara, repetidoEm, situacao, venceu } = await import('../../cliente/painel/palavras.ts');
const { paraCobrar, somar } = await import('../../cliente/painel/somas.ts');

const PRECO = { valor: 11900, crianca: { ate: 7, valor: 5900 } };
let n = 0;
/** Uma confirmação como o servidor manda. `pago`: [adultos, crianças, valor por adulto]. */
function de(nome: string, pessoas: string, { pago, avisou, paga = {}, ...mais }: Partial<Convidado> & { pago?: [number, number, number?]; avisou?: boolean; paga?: Partial<Pagamento> } = {}): Convidado {
  const g = { codigo: `COD${++n}`, resposta: 'vou' as const, nome, whatsapp: '', recado: '', pessoas: [...pessoas].map((p, i) => ({ nome: `${p}${i}`, crianca: p === 'c' })), assinatura: '', antes: {}, noSaveTheDate: '2026-12-01T12:00:00Z', noConvite: null,
    criadoEm: `2026-12-${String(n % 28 + 1).padStart(2, '0')}T12:00:00Z`, mudouEm: '', acerto: null, mes: null, reconfirmouEm: null, pediramEm: null, nota: '', teste: false, historico: [], ...mais };
  const linha = pago ? { adultos: pago[0], criancas: pago[1], valor_adulto: pago[2] ?? 11900, valor_crianca: 5900, estado: 'pago' as const } : avisou ? { adultos: g.pessoas.length, criancas: 0, valor_adulto: 11900, valor_crianca: 5900, estado: 'avisado' as const } : null;
  const valor = linha ? linha.adultos * linha.valor_adulto + linha.criancas * linha.valor_crianca : 0, l = linha ? [{ ...linha, valor, total: valor, meio: 'pix' as Pagamento['meio'], espera: false, diferenca: 0, devolvido: 0, teste: false, como: '', recebido: null as number | null, ...paga }] : [];
  const conta = contar(g, l, PRECO);
  return { ...g, conta, situacao: situacaoDe(g, conta, l), pagamentos: l.map((p) => ({ ...p, codigo: 'PIX', criadoEm: g.criadoEm, avisouEm: null, pagoEm: null, pagou: null, parcelas: null, chave: '' }) as Pagamento) };
}
const daqui = (meses: number) => { const [a, m] = esteMes().split('-').map(Number), t = a * 12 + m - 1 + meses; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };

test('o resumo soma só quem vai de verdade', () => {
  const s = somar({ convidados: [de('Ana', 'aac', { pago: [2, 1] }), de('Bia', 'aa', { pago: [1, 0], noConvite: 'x' }), de('Caio', 'a', { acerto: 'dia' }), de('Davi', 'aa', { acerto: 'depois', mes: daqui(2) }),
    de('Teste', 'aaaa', { teste: true, pago: [4, 0] }), de('Eva', 'aaa', { resposta: 'nao' }), de('Fábio', 'aa', { resposta: 'nao', pago: [1, 0] }), de('Gil', 'aa', { pago: [2, 0, 9900] })] });
  assert.deepEqual([s.vao.pessoas, s.vao.confirmacoes, s.criancas, s.acertadas, s.naoVao, s.testes], [10, 5, 1, 6, 2, 1]);
  assert.equal(s.chegou, 29700 + 11900 + 11900 + 19800);
  assert.equal(s.falta.valor, 11900 + 11900 + 23800); assert.equal(s.faltaNoDia, 11900);
  // tudo pelo valor de hoje, menos o que vai ser pago lá: 9 pessoas, uma delas criança
  assert.equal(s.repassar, 8 * 11900 + 5900);
  assert.deepEqual(s.reajuste, { pessoas: 2, valor: 4000 }); assert.deepEqual(s.meses, [{ mes: daqui(2), pessoas: 2, confirmacoes: 1, valor: 23800 }]);
  assert.deepEqual(s.sobras.map((g) => g.nome), ['Fábio']); assert.deepEqual([s.noSaveTheDate.pessoas, s.noConvite.pessoas, s.nosDois.pessoas], [10, 2, 2]);
});
test('devolução não vira taxa, e pagamento de teste não entra em soma nenhuma', () => {
  const s = somar({ convidados: [de('Ana', 'a', { pago: [2, 0], paga: { meio: 'pix_asaas', diferenca: -11900, recebido: 11800 } }), de('Bia', 'a', { pago: [2, 0], paga: { diferenca: -11900, devolvido: 11900, recebido: 23700 } }), de('Caio', 'a', { pago: [1, 0], paga: { teste: true, recebido: 100, como: 'restaurante' } })] });
  assert.deepEqual([s.chegou, s.taxas, s.falta.valor, s.pagoLa], [2 * 11900, 200, 11900, 0]);
});
test('quem pagou a mais no restaurante não diminui o que falta passar dos outros', () => {
  const s = somar({ convidados: [de('Ana', 'a', { pago: [3, 0], paga: { como: 'restaurante' } }), de('Bia', 'a', { pago: [1, 0] })] });
  assert.deepEqual([s.repassar, s.pagoLa], [11900, 3 * 11900]);
});
test('a mesma pessoa em duas confirmações é avisada', () => {
  const ze = { nome: 'José Silva', crianca: false }, a = de('Ana Silva', 'a', { pessoas: [{ nome: 'Ana Silva', crianca: false }, ze] }), b = de('josé  silva', 'a', { pessoas: [ze] }), nao = de('José Silva', '', { resposta: 'nao' }), so = de('José', 'a', { pessoas: [{ nome: 'José', crianca: false }] });
  assert.equal(repetidoEm(a, { convidados: [a, b] })?.g, b); assert.equal(repetidoEm(nao, { convidados: [nao, a] })?.g, a); assert.equal(repetidoEm(a, { convidados: [nao, a] })?.g, nao);
  assert.equal(repetidoEm(so, { convidados: [so, { ...so, codigo: 'X' }, a, b] }), undefined); assert.equal(repetidoEm(nao, { convidados: [nao, { ...nao, codigo: 'Y' }] }), undefined);
});
test('quem combinou para antes vem primeiro, e quem paga no dia não é cobrado', () => {
  const l = paraCobrar([de('Longe', 'a', { acerto: 'depois', mes: daqui(4) }), de('No dia', 'a', { acerto: 'dia' }), de('Sem escolha', 'a'), de('Avisou', 'a', { avisou: true }), de('Parte', 'aa', { pago: [1, 0] }), de('Venceu', 'a', { acerto: 'depois', mes: daqui(-1) }), de('Pagou', 'a', { pago: [1, 0] })], esteMes());
  assert.deepEqual(l.map((g) => g.nome), ['Venceu', 'Parte', 'Sem escolha', 'Longe']);
});
test('cada situação tem a sua mensagem, com o link da pessoa e para onde vai o valor', () => {
  const casos: [Convidado, RegExp][] = [
    [de('Ana Lima', 'aa'), /Falta só combinar o valor do rodízio: R\$\s238 para 2 pessoas/], [de('Bia Lima', 'aac', { acerto: 'depois', mes: daqui(-1) }), /tinha combinado .* R\$\s297 para 2 adultos e 1 criança/],
    [de('Caio Lima', 'a', { acerto: 'depois', mes: daqui(0) }), /Chegou o mês que você escolheu/], [de('Davi Lima', 'a', { acerto: 'depois', mes: daqui(3) }), /Se quiser adiantar, já dá/], [de('Eva Lima', 'aaa', { pago: [1, 0] }), /Já recebemos o valor do rodízio de 1 pessoa.*Falta o de 2 pessoas: R\$\s238/],
  ];
  for (const [g, tem] of casos) { const t = mensagem(g); assert.match(t, tem, g.nome); assert.match(t, new RegExp(`^Oi, ${g.nome.split(' ')[0]}! `)); assert.ok(t.includes(`https://site.exemplo/meu?c=${g.codigo}`)); assert.match(t, /vai inteiro para o restaurante/); }
  assert.match(mensagem(de('Gil', 'a', { acerto: 'dia' })), /no dia, direto no restaurante/); assert.match(mensagem(de('Hugo', 'a', { avisou: true })), /mandar o comprovante/);
  const pago = de('Íris', 'aa', { pago: [2, 0] }); assert.equal(mensagensPara(pago)[0].valor, 'obrigado'); assert.match(mensagem(pago), /Muito obrigado! Está tudo certo/); assert.match(mensagem(pago, 'confirmar'), /Continua de pé\?/);
  assert.match(mensagem(de('Jô', 'a', { pago: [2, 0] })), /Você passou R\$\s119 a mais do rodízio\. Como prefere receber de volta\?/); assert.match(mensagem(de('Léo', 'a', { resposta: 'nao', pago: [1, 0] })), /sentir a sua falta\. Você já tinha passado R\$\s119/);
  for (const [g] of casos) for (const { valor } of mensagensPara(g)) assert.ok(!/[—–]|undefined|null|NaN/.test(mensagem(g, valor)));
});
test('a situação vem em palavras', () => {
  assert.equal(situacao(de('Ana', 'aaa', { pago: [1, 0] })).texto, 'Pagou 1 de 3'); assert.equal(venceu(de('Bia', 'a', { acerto: 'depois', mes: daqui(-1) })), true); assert.match(situacao(de('Bia', 'a', { acerto: 'depois', mes: daqui(-1) })).texto, /^Era para /);
});
test('o convite com nome aguenta qualquer nome', () => {
  const link = linkDoConvite('https://convite.exemplo', 'Zé & Lia #1'); assert.equal(new URL(link).searchParams.get('para'), 'Zé & Lia #1');
  assert.equal(new URL(conversa('5584999990000', mensagemDoConvite('Zé & Lia #1', link))).searchParams.get('text'), mensagemDoConvite('Zé & Lia #1', link));
});
