// O dinheiro escrito e lido na tela. As contas ficam em compartilhado/, iguais às do servidor.
export { comTaxa, deCentavos } from '../../compartilhado/dinheiro.js';

const exato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** Sempre com os centavos: é assim que o banco mostra. */
export const deCentavosExato = (c: number) => exato.format(c / 100);

/** Entende "150", "150,50", "1.500" e "R$ 1.500,00", em reais. Devolve NaN quando não é um valor ou é negativo. */
export function lerReais(texto: string): number {
  const t = texto.replace(/[^\d.,]/g, '');
  if (!/\d/.test(t) || /[-−–]/.test(texto)) return NaN;
  const limpo = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t;
  const v = Number(limpo);
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : NaN;
}
export const emCentavos = (reais: number) => Math.round(reais * 100);
