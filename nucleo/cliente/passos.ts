// O caminho da confirmação: cada pergunta é um passo com nome, para a pessoa saber onde está e quanto falta.
export type Passo = 'nome' | 'whatsapp' | 'junto' | 'gesto' | 'acerto' | 'pronto';
export interface Etapa { id: Passo; nome: string }
export type Como = 'feita' | 'nesta' | 'falta';

/** O passo do gesto só existe no site que tem um. */
export const etapas = (gesto = ''): Etapa[] => [
  { id: 'nome', nome: 'Seu nome' }, { id: 'whatsapp', nome: 'Seu WhatsApp' }, { id: 'junto', nome: 'Quem vai' },
  ...(gesto ? [{ id: 'gesto' as const, nome: gesto }] : []),
  { id: 'acerto', nome: 'O rodízio' }, { id: 'pronto', nome: 'Pronto' },
];
/** Em que ponto do caminho a pessoa está. No último não falta mais nada: ele já conta como feito. */
export function marcar(caminho: readonly Etapa[], passo?: Passo): { numero: number; total: number; nome: string; como: Como[] } | null {
  const i = caminho.findIndex((e) => e.id === passo), total = caminho.length;
  return i < 0 ? null : { numero: i + 1, total, nome: caminho[i].nome, como: caminho.map((_, k) => (k < i || i === total - 1 ? 'feita' : k === i ? 'nesta' : 'falta')) };
}
