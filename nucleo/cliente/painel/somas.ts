// Os números do resumo. Só conta quem vai de verdade: confirmação de teste fica fora de tudo.
import type { Convidado, Painel } from './dados.ts';

export interface Grupo { pessoas: number; confirmacoes: number; valor: number }
const juntar = (l: readonly Convidado[], valor: (g: Convidado) => number = () => 0): Grupo =>
  ({ pessoas: l.reduce((s, g) => s + g.pessoas.length, 0), confirmacoes: l.length, valor: l.reduce((s, g) => s + valor(g), 0) });
const falta = (g: Convidado) => g.conta.falta;
/** O que foi pago na mão do restaurante não passa pela conta do casal. */
const pagoLa = (g: Convidado) => g.pagamentos.reduce((s, p) => s + (p.estado === 'pago' && p.como === 'restaurante' && !p.teste ? p.valor + p.diferenca : 0), 0);
/** O que a operadora descontou. O que ela devolveu para a pessoa não é taxa. */
export const taxaDe = (p: Convidado['pagamentos'][number]) => (p.estado === 'pago' && !p.teste && p.recebido !== null ? Math.max(0, p.valor + p.diferenca + p.devolvido - p.recebido) : 0);
/** Quantas pessoas desta confirmação já estão acertadas. */
export const acertadas = (g: Convidado) => (g.conta.falta ? g.pessoas.length - g.conta.faltam.adultos - g.conta.faltam.criancas : g.pessoas.length);
/** Deve alguma coisa. Quem combinou de pagar no dia também deve, mas ninguém precisa cobrar antes. */
export const deve = (g: Convidado) => g.resposta === 'vou' && g.conta.falta > 0;
export const pagaNoDia = (g: Convidado) => deve(g) && g.acerto === 'dia';

export function somar(p: Pick<Painel, 'convidados'>) {
  const vale = p.convidados.filter((g) => !g.teste), vao = vale.filter((g) => g.resposta === 'vou'), noDia = vao.filter(pagaNoDia);
  const em = (...s: Convidado['situacao'][]) => juntar(vao.filter((g) => s.includes(g.situacao)), falta);
  const meses = new Map<string, Convidado[]>();
  for (const g of vao) if (deve(g) && g.acerto === 'depois' && g.mes) meses.set(g.mes, [...meses.get(g.mes) ?? [], g]);
  const chegou = vale.reduce((s, g) => s + g.conta.pago, 0), taxas = vale.flatMap((g) => g.pagamentos).reduce((s, x) => s + taxaDe(x), 0);
  const la = vao.reduce((s, g) => s + pagoLa(g), 0), faltaNoDia = noDia.reduce((s, g) => s + falta(g), 0);
  return {
    vao: juntar(vao), criancas: vao.reduce((s, g) => s + g.conta.criancas, 0), acertadas: vao.reduce((s, g) => s + acertadas(g), 0),
    naoVao: vale.length - vao.length, testes: p.convidados.length - vale.length,
    noSaveTheDate: juntar(vao.filter((g) => g.noSaveTheDate)), noConvite: juntar(vao.filter((g) => g.noConvite)), nosDois: juntar(vao.filter((g) => g.noSaveTheDate && g.noConvite)), porNos: juntar(vao.filter((g) => !g.noSaveTheDate && !g.noConvite)),
    pagos: em('pago'), depois: em('depois'), dia: em('dia'), semEscolha: em('semEscolha', 'agora'), parte: em('parte'), conferir: em('conferir', 'analise'),
    chegou, taxas, falta: juntar(vao.filter(deve), falta), faltaNoDia,
    /** Quanto o restaurante recebe do casal quando todo mundo acertar, pelo valor de hoje. Quem paga lá fica fora. */
    repassar: vao.reduce((s, g) => s + g.conta.total + g.conta.reajuste.valor, 0) - faltaNoDia - vao.reduce((s, g) => s + Math.min(pagoLa(g), g.conta.total + g.conta.reajuste.valor), 0), pagoLa: la,
    reajuste: { pessoas: vao.reduce((s, g) => s + g.conta.reajuste.pessoas, 0), valor: vao.reduce((s, g) => s + g.conta.reajuste.valor, 0) },
    sobras: vale.filter((g) => g.conta.sobra > 0),
    meses: [...meses].sort(([a], [b]) => (a < b ? -1 : 1)).map(([mes, l]) => ({ mes, ...juntar(l, falta) })),
  };
}
export type Somas = ReturnType<typeof somar>;

/** Quem precisa passar o valor, na ordem em que vale a pena chamar: o combinado que já venceu, quem começou e parou, quem não escolheu e, por fim, os meses que ainda vêm. */
export function paraCobrar(convidados: readonly Convidado[], mes: string) {
  const vez = (g: Convidado) => (g.situacao === 'depois' && g.mes && g.mes <= mes ? 0 : g.situacao === 'parte' || g.situacao === 'agora' ? 1 : g.situacao === 'semEscolha' ? 2 : 3);
  return convidados.filter((g) => !g.teste && deve(g) && !pagaNoDia(g) && g.situacao !== 'conferir' && g.situacao !== 'analise')
    .sort((a, b) => vez(a) - vez(b) || (a.mes ?? '').localeCompare(b.mes ?? '') || Date.parse(a.criadoEm) - Date.parse(b.criadoEm));
}
