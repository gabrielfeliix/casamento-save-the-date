// Conversa com o Mercado Pago, que recebe o cartão. A chave (MP_ACCESS_TOKEN) fica só na Vercel e nunca passa pelo navegador.
import { Recusa } from './resposta.js';

const chave = () => (process.env.MP_ACCESS_TOKEN ?? '').trim();
export const temMercadoPago = () => !!chave();
/** Fora da Vercel os testes trocam o endereço por um Mercado Pago de mentira. */
const OFICIAL = 'https://api.mercadopago.com';
const base = () => (!process.env.VERCEL && process.env.MP_API) || OFICIAL;

export class FalhaMP extends Error {
  /** @param {number} status @param {unknown} dados */
  constructor(status, dados) {
    const d = /** @type {{ message?: string, error?: string } | null} */ (dados);
    super(`Mercado Pago respondeu ${status}: ${d?.message ?? d?.error ?? 'sem detalhe'}`);
    this.status = status;
  }
}

/** @param {'GET' | 'POST'} metodo @param {string} rota @param {unknown} [corpo] @param {string} [repeticao] @returns {Promise<any>} */
async function chamar(metodo, rota, corpo, repeticao) {
  const r = await fetch(base() + rota, {
    method: metodo, signal: AbortSignal.timeout(12_000),
    headers: { Authorization: `Bearer ${chave()}`, 'Content-Type': 'application/json', ...(repeticao ? { 'X-Idempotency-Key': repeticao } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => null);
  if (!r.ok) throw new FalhaMP(r.status, dados);
  return dados;
}

/** Data no formato que a API pede. @param {number} minutos */
const daqui = (minutos) => new Date(Date.now() + minutos * 60_000 - 3 * 3_600_000).toISOString().replace('Z', '-03:00');

/**
 * @typedef {{ codigo: string, titulo: string, descricao: string, centavos: number, volta: string, aviso: string }} Cobranca
 */

/** Página de pagamento do cartão de crédito. @param {Cobranca & { parcelas: number }} c @returns {Promise<string>} endereço para mandar a pessoa */
export async function criarCheckout(c) {
  const volta = c.volta.startsWith('https://') || base() !== OFICIAL;
  const p = await chamar('POST', '/checkout/preferences', {
    items: [{ id: 'presenca', title: c.titulo, description: c.descricao, quantity: 1, currency_id: 'BRL', unit_price: c.centavos / 100 }],
    external_reference: referencia(c.codigo),
    // o Mercado Pago só aceita volta e aviso em endereço seguro
    ...(volta ? { back_urls: { success: c.volta, pending: c.volta, failure: c.volta }, auto_return: 'approved', notification_url: c.aviso } : {}),
    statement_descriptor: 'CASAMENTO GD',
    payment_methods: {
      excluded_payment_types: ['ticket', 'bank_transfer', 'debit_card', 'prepaid_card', 'digital_currency'].map((id) => ({ id })),
      installments: c.parcelas,
    },
    expires: true, expiration_date_to: daqui(3 * 24 * 60),
  }, `presenca-${c.codigo}`);
  if (typeof p?.init_point !== 'string' || (base() === OFICIAL && !/^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.br)?\//.test(p.init_point))) throw new FalhaMP(200, { message: 'sem endereço de pagamento' });
  return p.init_point;
}

/** O nome desta cobrança nas operadoras. O começo separa a presença dos presentes, que passam pela mesma conta. @param {string} codigo */
export const referencia = (codigo) => `P-${codigo}`;
/** @param {string} id */
export const lerPagamento = (id) => chamar('GET', `/v1/payments/${encodeURIComponent(id)}`);
/** Todas as tentativas de uma cobrança. A busca só aceita menos de 365 dias, e doze meses passam disso. @param {string} codigo @returns {Promise<any[]>} */
export async function pagamentosDe(codigo) {
  const q = new URLSearchParams({ sort: 'date_created', criteria: 'desc', external_reference: referencia(codigo), range: 'date_created', begin_date: 'NOW-11MONTHS', end_date: 'NOW', limit: '50' });
  return (await chamar('GET', `/v1/payments/search?${q}`))?.results ?? [];
}

/** @type {{ ate: number, conta: { id: string, nome: string, teste: boolean } | null, erro: string } | null} */
let guardada = null;
/** De quem é a conta ligada ao site. Serve para o painel mostrar e para conferir que o dinheiro caiu nela. */
export async function conta() {
  if (!temMercadoPago()) return { conta: null, erro: '' };
  if (guardada && guardada.ate > Date.now()) return guardada;
  try {
    const u = await chamar('GET', '/users/me');
    const nome = [u.first_name, u.last_name].filter(Boolean).join(' ') || u.nickname || 'conta sem nome';
    // a conta de teste do Mercado Pago aprova pagamento de mentira: nada dela pode contar como dinheiro
    const teste = (Array.isArray(u.tags) && u.tags.includes('test_user')) || /^TEST/i.test(u.nickname ?? '');
    guardada = { ate: Date.now() + 600_000, conta: { id: String(u.id), nome, teste }, erro: '' };
  } catch (e) {
    const recusou = e instanceof FalhaMP && [401, 403].includes(e.status);
    guardada = { ate: Date.now() + 20_000, conta: null, erro: recusou ? 'O Mercado Pago não aceitou a chave que está na Vercel' : 'O Mercado Pago não respondeu agora' };
  }
  return guardada;
}
export function esquecerConta() { guardada = null; }

const centavos = (/** @type {unknown} */ v) => Math.round(Number(v ?? 0) * 100) || 0;
const maior = (/** @type {(string | null | undefined)[]} */ datas) => datas.filter((d) => typeof d === 'string').sort((a, b) => Date.parse(/** @type {string} */ (b)) - Date.parse(/** @type {string} */ (a)))[0] ?? null;

/**
 * Decide a situação da cobrança olhando todas as tentativas de pagamento dela. É a única porta para ela virar "paga" pelo Mercado Pago.
 * @param {{ codigo: string, total: number }} cobranca @param {any[]} pagamentos @param {{ id: string, teste: boolean } | null} dono conta que tem de ter recebido
 */
export function julgar(cobranca, pagamentos, dono) {
  const meus = [...new Map(pagamentos.filter((p) => p && p.external_reference === referencia(cobranca.codigo) && p.currency_id === 'BRL'
    && (!dono || p.collector_id == null || String(p.collector_id) === dono.id)).map((p) => [String(p.id), p])).values()];
  if (!meus.length) return null;
  const aprovados = meus.filter((p) => p.status === 'approved'), cobrado = aprovados.reduce((s, p) => s + centavos(p.transaction_amount), 0);
  const ficou = cobrado - aprovados.reduce((s, p) => s + centavos(p.transaction_amount_refunded), 0);
  const versao = maior(meus.map((p) => p.date_last_updated ?? p.date_created));
  const base = { versao, teste: !!dono?.teste || meus.some((p) => p.live_mode === false) };
  // devolver só uma parte não desfaz o acerto: diminui o que ficou
  if (cobrado >= cobranca.total && ficou > 0) {
    const principal = aprovados[0];
    return {
      ...base, aMais: ficou - cobranca.total, estado: /** @type {const} */ ('pago'), pagamento: String(principal.id), situacao: 'approved', detalhe: String(principal.status_detail ?? ''),
      recebido: Math.max(0, aprovados.reduce((s, p) => s + (p.transaction_details?.net_received_amount != null ? centavos(p.transaction_details.net_received_amount) : centavos(p.transaction_amount)) - centavos(p.transaction_amount_refunded), 0)),
      // quem parcela paga os juros: é este o valor que aparece na fatura
      pagou: aprovados.reduce((s, p) => s + (centavos(p.transaction_details?.total_paid_amount) || centavos(p.transaction_amount)), 0),
      libera: maior(aprovados.map((p) => p.money_release_date)), parcelas: Number(principal.installments) || 1, quando: maior(aprovados.map((p) => p.date_approved)),
    };
  }
  const achar = (/** @type {string[]} */ ...s) => meus.find((p) => s.includes(p.status));
  const saiu = achar('refunded', 'charged_back') ?? (cobrado >= cobranca.total ? aprovados[0] : undefined);
  const p = saiu ?? achar('in_mediation') ?? achar('in_process', 'authorized') ?? achar('approved') ?? achar('pending') ?? achar('rejected') ?? meus[0];
  return {
    ...base, aMais: 0, estado: saiu ? /** @type {const} */ ('devolvido') : /** @type {const} */ ('aberto'), pagamento: String(p.id), situacao: String(p.status), detalhe: String(p.status_detail ?? ''),
    recebido: null, pagou: null, libera: null, parcelas: null, quando: null,
  };
}

/** @param {unknown} e */
export function traduzir(e) {
  if (e instanceof Recusa) return e;
  console.error('mercado pago', e instanceof Error ? e.message : e);
  return new Recusa('O cartão não respondeu agora. Tente de novo em um minuto.', 502);
}
