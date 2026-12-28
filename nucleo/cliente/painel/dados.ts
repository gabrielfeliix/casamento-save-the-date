// A conversa do painel com o servidor. Toda ação volta com os números já atualizados.
import type { Acerto, Pessoa, Site } from '../../compartilhado/casamento.js';
import type { Conta, Situacao } from '../../compartilhado/contas.js';
import type { Ajustes, Formas, Recebedor } from '../../servidor/ajustes.js';
import { prazo } from '../comum/prazo.ts';

/** Um pagamento de uma confirmação. Datas chegam como texto e valores em centavos. */
export interface Pagamento {
  codigo: string; criadoEm: string; adultos: number; criancas: number; valor: number; total: number;
  meio: 'pix' | 'pix_asaas' | 'cartao' | 'fora';
  /** Como foi por fora do site. */
  como: '' | 'pix' | 'dinheiro' | 'restaurante';
  estado: 'aberto' | 'avisado' | 'pago' | 'cancelado' | 'devolvido';
  /** A pessoa já pagou e a operadora ainda não liberou. */
  espera: boolean;
  avisouEm: string | null; pagoEm: string | null; recebido: number | null; pagou: number | null; parcelas: number | null;
  /** Negativa: o que voltou para a pessoa. Positiva: o que chegou a mais. `devolvido` é a parte que o casal anotou na mão. */
  diferenca: number; devolvido: number;
  /** Feito em conta de teste: não é dinheiro. */
  teste: boolean;
  /** A chave que estava no código do Pix que a pessoa viu. */
  chave: string;
}
export interface Convidado {
  codigo: string; resposta: 'vou' | 'nao'; nome: string; whatsapp: string; recado: string; pessoas: Pessoa[]; assinatura: string;
  /** O que a mesma pessoa tinha deixado em outro aparelho. */
  antes: { recado?: string; assinatura?: string };
  noSaveTheDate: string | null; noConvite: string | null; criadoEm: string; mudouEm: string;
  acerto: Acerto | null; mes: string | null; reconfirmouEm: string | null; pediramEm: string | null; nota: string; teste: boolean;
  conta: Conta; situacao: Situacao; pagamentos: Pagamento[]; historico: { quando: string; texto: string }[];
}
export interface Painel {
  /** Do mais novo para o mais antigo. Quem foi tirado da lista não vem. Quem avisou que não vai continua com as pessoas que tinha dito. */
  convidados: Convidado[];
  /** Quantas não couberam na resposta. */
  deFora: number;
  ajustes: Ajustes;
  /** O que vale agora, contando com o que está ligado na Vercel. */
  valendo: { pix: { sozinho: boolean } | null; cartao: { taxa: number; parcelas: number } | null; formas: Formas; aberta: boolean };
  /** A chave Pix que vale e a que está na lista de presentes. */
  recebedor: Recebedor | null; daLista: Recebedor | null;
  mercadoPago: { ligado: boolean; conta: string | null; teste: boolean; erro: string };
  asaas: { ligado: boolean; conta: string | null; teste: boolean; erro: string; gratis: number | null; usados: number | null; taxa: number | null; avisa: boolean };
  /** O endereço dos convidados neste site e o de cada um dos dois, quando já se sabe. */
  site: string; sites: Partial<Record<Site, string>>;
}

let casa = '';
/** O endereço que os convidados usam. O painel pode estar aberto em outro, de uma publicação só, que pede login a quem é de fora. */
export const site = () => casa || location.origin;

export type Resposta =
  | { tipo: 'dentro'; painel: Painel; extra: Record<string, unknown> | null }
  | { tipo: 'entrar'; erro: string }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'falta'; falta: string[] };

export async function pedir(acao = '', dados: Record<string, unknown> = {}): Promise<Resposta> {
  const mandar = acao ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...dados, acao }) } : {};
  let r: Response;
  try { r = await fetch('/api/painel', { cache: 'no-store', signal: prazo(58_000), ...mandar }); } catch { return { tipo: 'erro', erro: 'Sem conexão agora. Confiram a internet e tentem de novo.' }; }
  const d = await r.json().catch(() => null);
  if (r.ok && Array.isArray(d?.convidados)) { const { extra = null, ...painel } = d; casa = painel.site ?? ''; return { tipo: 'dentro', painel, extra }; }
  if (Array.isArray(d?.falta)) return { tipo: 'falta', falta: d.falta };
  if (d?.entrar || (r.ok && acao === 'sair')) return { tipo: 'entrar', erro: d?.erro ?? '' };
  return { tipo: 'erro', erro: d?.erro ?? 'Algo falhou do nosso lado. Tentem de novo em instantes.' };
}
