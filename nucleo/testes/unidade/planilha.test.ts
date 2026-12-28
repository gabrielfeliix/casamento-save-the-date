import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contar, situacaoDe } from '../../compartilhado/contas.js';
import { planilha } from '../../compartilhado/planilha.js';

const PRECOS = { valor: 11900, crianca: { ate: 7, valor: 5900 } };
const linha = (d: { nome: string; pessoas: { nome: string; crianca: boolean }[]; [mais: string]: unknown }) => {
  const g = { resposta: 'vou', whatsapp: '5584999990000', acerto: 'depois' as const, mes: '2027-03', noSaveTheDate: '2026-12-01T12:00:00Z', noConvite: null, criadoEm: '2026-12-02T02:30:00Z', recado: '', nota: '', teste: false, ...d }, conta = contar(g, [], PRECOS);
  return { ...g, conta, situacao: situacaoDe(g, conta, []) };
};
test('uma pessoa por linha, em ordem de nome, aberta certa no Excel', () => {
  const t = planilha([
    linha({ nome: 'Zélia', pessoas: [{ nome: 'Zélia', crianca: false }] }),
    linha({ nome: 'Ana', pessoas: [{ nome: 'Ana', crianca: false }, { nome: 'Téo', crianca: true }], recado: 'Oba; vou "sim"\naté breve' }),
    linha({ nome: 'Não conta', resposta: 'nao', pessoas: [{ nome: 'Não conta', crianca: false }] }), linha({ nome: 'De mentira', teste: true, pessoas: [{ nome: 'De mentira', crianca: false }] }),
  ]);
  assert.ok(t.startsWith('\ufeffNúmero;Nome;'));
  const l = t.split('\r\n');
  assert.equal(l.length, 5);
  assert.match(l[1], /^1;Ana;Adulto;Ana;2;Vai passar depois;março de 2027;84 99999 0000;Save the Date;01\/12\/2026 23:30;"Oba; vou ""sim""\naté breve";$/);
  assert.match(l[2], /^2;Téo;Criança;Ana;2;/);
  assert.match(l[3], /^3;Zélia;/);
  assert.doesNotMatch(t, /Não conta|De mentira/);
});
test('nome que parece fórmula entra como texto', () => {
  for (const nome of ['=HYPERLINK("http://x")', '+1', '-1+1', '@SUM(A1)', ' =1']) assert.match(planilha([linha({ nome, pessoas: [{ nome, crianca: false }] })]).split('\r\n')[1], /^1;"?'/, nome);
});
