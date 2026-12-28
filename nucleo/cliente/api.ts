// A conversa do site com o servidor: o que está valendo, guardar a presença, combinar o acerto e acompanhar até o valor chegar.
import type { Acerto, Pessoa, Site } from '../compartilhado/casamento.js';
import { prazo } from './comum/prazo.ts';
import { sortear } from './comum/sortear.ts';

export type { Acerto, Pessoa, Site };
export type Forma = 'pix' | 'cartao';
export interface Casamento {
  aberta: boolean;
  /** Até quando confirmar, AAAA-MM-DD ou vazio. */
  ate: string;
  /** Centavos por pessoa, hoje. */
  valor: number;
  /** `ate` zero: a pergunta de criança não aparece. */
  crianca: { ate: number; valor: number };
  formas: { agora: boolean; depois: boolean; dia: boolean };
  pix: boolean;
  cartao: { taxa: number } | null;
  /** Até quando passar o valor, AAAA-MM-DD ou vazio. */
  prazo: string;
  /** Pessoas por confirmação. */
  maximo: number;
  /** Falso enquanto o site não tem onde guardar as respostas. */
  recebe: boolean;
}
export interface Quantos { adultos: number; criancas: number }
/** Em centavos. `faltam` e `cobrar` só vêm quando o servidor manda a conta inteira. */
export interface Conta extends Quantos { total: number; pago: number; falta: number; faltam?: Quantos; cobrar?: number }
export interface Pagamento {
  codigo: string;
  meio: 'pix' | 'pix_asaas' | 'cartao' | 'fora';
  estado: 'aberto' | 'avisado' | 'pago' | 'cancelado' | 'devolvido';
  /** O que a pessoa paga. `valor` é o do rodízio e `taxa` a diferença do cartão. */
  total: number;
  valor: number;
  taxa: number;
  /** O copia e cola. */
  pix: string | null;
  /** A página do cartão. */
  ir: string | null;
  /** A pessoa já pagou e quem recebe ainda não liberou. */
  espera?: boolean;
  /** Foi pago na mão do restaurante. */
  direto?: boolean;
}
export interface Presenca {
  codigo: string;
  resposta: 'vou' | 'nao';
  nome: string;
  pessoas: Pessoa[];
  recado: string;
  origem: Site | '';
  acerto: Acerto | null;
  mes: string | null;
  reconfirmou: string | boolean | null;
  assinatura: string;
  conta: Conta;
  pagamento: Pagamento | null;
}

export class Falha extends Error {
  /** `campo`: onde está o problema, quando o servidor sabe. `atualizar`: o que está na tela ficou velho. `status` zero: nem chegou lá. */
  constructor(texto: string, readonly status: number, readonly atualizar = false, readonly campo = '') { super(texto); }
}
export const comoFalha = (x: unknown) => (x instanceof Falha ? x : new Falha('Algo falhou. Tente de novo em instantes.', -1));

async function conversar<T>(rota: string, opcoes: RequestInit = {}): Promise<T> {
  let r: Response;
  try { r = await fetch(rota, { cache: 'no-store', ...opcoes, signal: prazo(25_000) }); } catch { throw new Falha('Sem conexão agora. Confira a internet e tente de novo.', 0); }
  const dados = await r.json().catch(() => null) as (T & { erro?: string; atualizar?: boolean; campo?: string }) | null;
  if (r.ok && dados) return dados;
  throw new Falha(dados?.erro ?? 'Algo falhou do nosso lado. Tente de novo em instantes.', r.status, !!dados?.atualizar, dados?.campo ?? '');
}
const enviar = (acao: string, dados: Record<string, unknown>) => conversar<Presenca>('/api/presenca', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao, ...dados }) });

export const buscarCasamento = () => conversar<Casamento>('/api/casamento');
/** `pagamento`: o número que o Mercado Pago põe no endereço de quem volta de lá, para achar mais rápido. */
export const verPresenca = (codigo: string, pagamento = '') => conversar<Presenca>(`/api/presenca?${new URLSearchParams({ c: codigo, ...(pagamento ? { pagamento } : {}) })}`);

export interface Confirmacao { origem: Site; codigo?: string; nome: string; whatsapp: string; pessoas: Pessoa[]; recado: string; assinatura?: string }
export const confirmar = (d: Confirmacao) => enviar('confirmar', { ...d, tentativa: tentativaDe('confirmar', d) });
export const recusar = (d: { origem: Site; codigo?: string; nome: string; whatsapp?: string; recado: string }) => enviar('recusar', { ...d, tentativa: tentativaDe('recusar', d) });
export const acertar = (codigo: string, acerto: Acerto, mes?: string) => enviar('acertar', { codigo, acerto, ...(mes ? { mes } : {}) });
/** `esperado`: a pessoa só paga o valor que viu. O que ela já pagou entra na conta da tentativa: pagar o mesmo valor por mais alguém é outro pagamento. */
export const pagar = (p: Presenca, forma: Forma, esperado: number) => enviar('pagar', { codigo: p.codigo, forma, esperado, tentativa: tentativaDe('pagar', [p.codigo, forma, esperado, p.conta.pago, p.pagamento?.estado === 'cancelado' && p.pagamento.codigo]) });
export const avisei = (codigo: string, pagamento: string) => enviar('avisei', { codigo, pagamento });
export const mudar = (codigo: string, pessoas: Pessoa[], recado: string) => enviar('mudar', { codigo, pessoas, recado });
export const desistir = (codigo: string, recado: string) => enviar('desistir', { codigo, recado });
export const reconfirmar = (codigo: string) => enviar('reconfirmar', { codigo });

/* ---------- o que fica guardado no aparelho ---------- */
const caixa = (qual: 'localStorage' | 'sessionStorage') => { try { return window[qual]; } catch { return undefined; } };
/** Sem armazenamento no aparelho, vale enquanto a página estiver aberta. */
const naMemoria = new Map<string, unknown>();
function ler<T>(onde: 'localStorage' | 'sessionStorage', chave: string): T | null {
  try { const t = caixa(onde)?.getItem(chave); if (t) return JSON.parse(t) as T; } catch { /* guardado pela metade */ }
  return (naMemoria.get(chave) as T | undefined) ?? null;
}
function guardar(onde: 'localStorage' | 'sessionStorage', chave: string, v: unknown) {
  naMemoria.set(chave, v);
  try { caixa(onde)?.setItem(chave, JSON.stringify(v)); } catch { /* navegação privada sem armazenamento */ }
}

/** Um resumo curto, só para saber se é o mesmo envio de antes. */
const resumo = (t: string) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return `${t.length}-${h.toString(36)}`; };
/**
 * O número deste envio. Enquanto os dados forem os mesmos ele não muda, nem se a página recarregar no meio: se a resposta se perdeu no caminho,
 * o servidor reconhece e não faz nada em dobro.
 */
function tentativaDe(acao: string, dados: unknown) {
  const de = resumo(JSON.stringify(dados)), antes = ler<{ de: string; numero: string }>('sessionStorage', `presenca-${acao}`);
  if (antes?.de === de) return antes.numero;
  const numero = sortear();
  guardar('sessionStorage', `presenca-${acao}`, { de, numero });
  return numero;
}

/** O que a pessoa já escreveu, para voltar igual. `pessoas` são as que vão junto, sem quem confirma. */
export interface Rascunho { nome: string; whatsapp: string; pessoas: Pessoa[]; recado: string; codigo?: string }
const VAZIO: Rascunho = { nome: '', whatsapp: '', pessoas: [], recado: '' };
export const lerRascunho = (): Rascunho => ({ ...VAZIO, ...ler<Partial<Rascunho>>('sessionStorage', 'presenca-rascunho') });
export const guardarRascunho = (r: Rascunho) => guardar('sessionStorage', 'presenca-rascunho', r);
export const esquecerRascunho = () => guardar('sessionStorage', 'presenca-rascunho', VAZIO);

/** Quem já confirmou neste aparelho, do mais novo para o mais antigo: um celular pode servir à família toda. */
export interface Minha { codigo: string; nome: string }
export const lerMinhas = (): Minha[] => { const l = ler<Minha[]>('localStorage', 'minhas-presencas'); return (Array.isArray(l) ? l : []).filter((m) => typeof m?.codigo === 'string' && typeof m.nome === 'string').slice(0, 12); };
export const guardarMinha = ({ codigo, nome }: Minha) => guardar('localStorage', 'minhas-presencas', [{ codigo, nome }, ...lerMinhas().filter((m) => m.codigo !== codigo)]);
export const esquecerMinha = (codigo: string) => guardar('localStorage', 'minhas-presencas', lerMinhas().filter((m) => m.codigo !== codigo));

/* ---------- acompanhar ---------- */
/**
 * Pergunta de novo cada vez mais devagar e para de vez depois de meia hora: a página pode ficar aberta para sempre em alguma aba.
 * Quem volta do aplicativo do banco acabou de pagar: aí a pergunta é na hora.
 */
export function acompanhar(codigo: string, fim: AbortSignal, receber: (p: Presenca) => void, { pagamento = '', aoFalhar }: { pagamento?: string; aoFalhar?: (f: Falha) => void } = {}) {
  let comecou = Date.now(), relogio = 0, ultima = 0, vez = 0;
  const agendar = () => {
    clearTimeout(relogio);
    const minutos = (Date.now() - comecou) / 60_000;
    if (fim.aborted || document.hidden || minutos > 30) return;
    relogio = window.setTimeout(perguntar, minutos < 2 ? 4000 : minutos < 10 ? 10_000 : 30_000);
  };
  async function perguntar() {
    const desta = ++vez;
    ultima = Date.now();
    try { const p = await verPresenca(codigo, pagamento); if (!fim.aborted && desta === vez) receber(p); } catch (x) { if (!fim.aborted && desta === vez) aoFalhar?.(comoFalha(x)); }
    if (desta === vez) agendar();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) return clearTimeout(relogio); comecou = Date.now(); if (Date.now() - ultima > 3000) void perguntar(); else agendar(); }, { signal: fim });
  fim.addEventListener('abort', () => clearTimeout(relogio));
  agendar();
  return { agora: perguntar };
}
