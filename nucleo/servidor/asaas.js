// Conversa com o Asaas, que recebe o Pix e conta para o site quando ele cai. A chave (ASAAS_API_KEY) fica só na Vercel e nunca passa pelo navegador.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { consultar, uma } from './banco.js';
import { semAcento } from './pix.js';
import { referencia } from './mercadopago.js';
import { Recusa, SITE } from './resposta.js';

/** A chave começa com cifrão, que se perde fácil na hora de copiar. */
const chave = () => { const c = (process.env.ASAAS_API_KEY ?? '').trim().replace(/^["']+|["']+$/g, ''); return c && !c.startsWith('$') ? `$${c}` : c; };
export const temAsaas = () => !!chave();
/** Chave do ambiente de testes do Asaas: nada pago por ela é dinheiro. */
const deTeste = () => chave().startsWith('$aact_hmlg_');
/** Fora da Vercel os testes trocam o endereço por um Asaas de mentira. */
const deMentira = () => (process.env.VERCEL ? '' : process.env.ASAAS_API ?? '');
const base = () => deMentira() || (deTeste() ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3');

export class FalhaAsaas extends Error {
  /** @param {number} status @param {unknown} dados */
  constructor(status, dados) {
    const e = /** @type {{ errors?: { code?: string, description?: string }[] } | null} */ (dados)?.errors?.[0];
    super(`Asaas respondeu ${status}: ${e?.description ?? e?.code ?? 'sem detalhe'}`);
    this.status = status;
    this.motivo = e?.description ?? '';
  }
}

/** Quando o Asaas pede para ir devagar, ninguém pergunta de novo até esta hora. */
let calado = 0;
/** @param {'GET' | 'POST' | 'PUT' | 'DELETE'} metodo @param {string} rota @param {unknown} [corpo] @returns {Promise<any>} */
async function chamar(metodo, rota, corpo) {
  if (Date.now() < calado) throw new FalhaAsaas(429, null);
  const r = await fetch(base() + rota, {
    method: metodo, signal: AbortSignal.timeout(12_000),
    headers: { access_token: chave(), 'User-Agent': 'confirmacao-de-presenca', Accept: 'application/json', ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => null);
  if (r.status === 429) calado = Date.now() + Math.min(60, Math.max(5, Number(r.headers.get('ratelimit-reset')) || 20)) * 1000;
  if (!r.ok) throw new FalhaAsaas(r.status, dados);
  return dados;
}

/** @param {unknown} e */
const porque = (e) => {
  const s = e instanceof FalhaAsaas ? e.status : 0;
  return s === 401 ? 'O Asaas não aceitou a chave que está na Vercel' : s === 403 ? 'A chave do Asaas não tem as permissões de que o site precisa' : 'O Asaas não respondeu agora';
};
/** Para o convidado. @param {unknown} e */
export function traduzir(e) {
  if (e instanceof Recusa) return e;
  console.error('asaas', e instanceof Error ? e.message : e);
  return new Recusa('O Pix não respondeu agora. Tente de novo em um minuto.', 502);
}

/* ---------- a conta do casal ---------- */

/** A aleatória primeiro: ela não mostra documento, celular nem e-mail para quem paga. */
const PREFERIDAS = ['EVP', 'EMAIL', 'PHONE', 'CNPJ', 'CPF'];
const numero = (/** @type {unknown} */ v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const centavos = (/** @type {unknown} */ v) => Math.round(Number(v ?? 0) * 100) || 0;

/** @typedef {{ nome: string, email: string, teste: boolean, chave: string, gratis: number | null, usados: number | null, taxa: number | null }} Conta */
/** @type {{ ate: number, conta: Conta | null, erro: string } | null} */
let guardada = null;
/** De quem é a conta ligada ao site, em que chave ela recebe e quantos Pix grátis já usou neste mês. */
export async function conta() {
  if (!temAsaas()) return { conta: null, erro: '' };
  if (guardada && guardada.ate > Date.now()) return guardada;
  try {
    // nome e taxas só aparecem no painel: sem permissão para eles, o Pix funciona do mesmo jeito
    const talvez = (/** @type {string} */ rota) => chamar('GET', rota).catch(() => null);
    const [chaves, dono, taxas] = await Promise.all([chamar('GET', '/pix/addressKeys?status=ACTIVE&limit=100'), talvez('/myAccount/commercialInfo/'), talvez('/myAccount/fees/')]);
    const ativas = /** @type {{ key: string, type: string, status: string }[]} */ (chaves?.data ?? []).filter((c) => c.key && c.status === 'ACTIVE').sort((a, b) => PREFERIDAS.indexOf(a.type) - PREFERIDAS.indexOf(b.type));
    // a taxa vale depois dos Pix grátis do mês, e a promocional tem data para acabar
    const pix = taxas?.payment?.pix, taxa = numero(Date.parse(pix?.discountExpiration) > Date.now() ? pix.fixedFeeValueWithDiscount : null) ?? numero(pix?.fixedFeeValue);
    guardada = {
      ate: Date.now() + 600_000, erro: ativas.length ? '' : 'Falta cadastrar uma chave Pix no Asaas, em Pix e Minhas chaves',
      conta: { nome: String(dono?.companyName || dono?.name || ''), email: String(dono?.email ?? ''), teste: deTeste(), chave: ativas[0]?.key ?? '', gratis: numero(pix?.monthlyCreditsWithoutFee), usados: numero(pix?.creditsReceivedOfCurrentMonth), taxa: taxa && centavos(taxa) },
    };
  } catch (e) { guardada = { ate: Date.now() + 20_000, conta: null, erro: porque(e) }; }
  return guardada;
}
export function esquecerConta() { guardada = null; calado = 0; }

/** Cada site tem o seu aviso na conta, e os dois usam o mesmo segredo: o dinheiro de um aparece no outro, porque o banco é um só. */
const MEU_AVISO = `aviso_${SITE}`;
/**
 * O que os sites guardam da conta: o segredo que vem em cada aviso, a chave Pix que recebe e o número do aviso de cada um.
 * @returns {Promise<Record<string, string | undefined>>}
 */
const lerGuardado = async () => (await uma(`select valor from presenca_ajustes where chave = 'asaas'`))?.valor ?? {};
/** @param {Record<string, string>} mudou */
const guardar = (mudou) => consultar(`update presenca_ajustes set valor = valor || $1::jsonb, mudou_em = now() where chave = 'asaas'`, [JSON.stringify(mudou)]);
/** O Asaas está avisando este site sozinho? */
export const avisoLigado = async () => !!(await lerGuardado())[MEU_AVISO];

/** Os momentos em que um Pix muda de situação. */
const EVENTOS = ['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED', 'PAYMENT_AWAITING_RISK_ANALYSIS', 'PAYMENT_APPROVED_BY_RISK_ANALYSIS', 'PAYMENT_REPROVED_BY_RISK_ANALYSIS',
  'PAYMENT_REFUNDED', 'PAYMENT_PARTIALLY_REFUNDED', 'PAYMENT_REFUND_IN_PROGRESS', 'PAYMENT_REFUND_DENIED'];

/**
 * Cria o aviso deste site no Asaas, ou conserta o que já existe: depois de muitas falhas seguidas ele para de avisar.
 * O da lista de presentes fica na mesma conta e nunca é tocado: aqui só entra o que este site criou ou o que já aponta para ele.
 * @param {string} site @param {string} email @returns {Promise<string>}
 */
async function ligarAviso(site, email) {
  // o Asaas só avisa endereço seguro
  if (!site.startsWith('https://') && !deMentira()) return '';
  const guardado = await lerGuardado(), segredo = guardado.segredo, aviso = guardado[MEU_AVISO], url = `${site}/api/asaas`;
  const meus = /** @type {any[]} */ ((await chamar('GET', '/webhooks?limit=100'))?.data ?? []), meu = meus.find((w) => w.id === aviso) ?? meus.find((w) => w.url === url);
  // a resposta não mostra o segredo: só o que este site criou é dado como certo
  if (meu && meu.id === aviso && meu.url === url && meu.enabled && !meu.interrupted && EVENTOS.every((e) => meu.events?.includes(e))) return meu.id;
  const certo = { name: `Presença ${SITE}`, url, email, enabled: true, interrupted: false, apiVersion: 3, authToken: segredo, sendType: 'NON_SEQUENTIALLY', events: EVENTOS };
  return String((await chamar(meu ? 'PUT' : 'POST', meu ? `/webhooks/${meu.id}` : '/webhooks', certo)).id);
}

/**
 * Prepara a conta para receber: escolhe a chave Pix e deixa ligado o aviso que o Asaas manda quando o dinheiro cai. Pode rodar quantas vezes for preciso.
 * Com `provar`, gera e apaga um código de um real: se faltar alguma permissão, quem descobre é o casal no painel, e não um convidado.
 * @param {string} site @param {boolean} [provar]
 */
export async function ligar(site, provar = false) {
  esquecerConta();
  const { conta: c, erro } = await conta();
  if (!c || erro) throw new Recusa(`${erro}.`, 502);
  if (provar) try {
    const teste = await gerar(c.chave, { codigo: 'TESTE', titulo: 'Teste do site', centavos: 100 });
    await cobrancasDe(teste.id);
    await apagarPix(teste.id);
  } catch (e) {
    console.error('asaas', e instanceof Error ? e.message : e);
    throw new Recusa(e instanceof FalhaAsaas && e.motivo && ![401, 403].includes(e.status) ? `O Asaas recusou: ${e.motivo}` : `${porque(e)}.`, 502);
  }
  // o segredo nasce uma vez só
  await consultar(`insert into presenca_ajustes (chave, valor) values ('asaas', $1::jsonb) on conflict (chave) do nothing`, [JSON.stringify({ segredo: `aviso_${randomBytes(32).toString('base64url')}` })]);
  // sem o aviso o Pix funciona do mesmo jeito: a página de quem está pagando pergunta sozinha
  const aviso = await ligarAviso(site, c.email).catch((e) => { console.error('asaas aviso', e instanceof Error ? e.message : e); return ''; });
  await guardar({ chave: c.chave, [MEU_AVISO]: aviso });
}

/** Foi mesmo o Asaas quem mandou este aviso? @param {string} veio */
export async function avisoConfere(veio) {
  const a = Buffer.from((await lerGuardado()).segredo ?? ''), b = Buffer.from(veio);
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

/* ---------- o Pix de cada confirmação ---------- */

/** @typedef {{ codigo: string, titulo: string, centavos: number }} Cobranca */
/** @param {string} addressKey @param {Cobranca} c @returns {Promise<{ id: string, codigo: string }>} */
async function gerar(addressKey, { codigo, titulo, centavos }) {
  // sem data para vencer, e um pagamento só: o segundo é recusado pelo próprio Asaas. A descrição cabe no que sobra dos 99 caracteres do bloco da chave
  const q = await chamar('POST', '/pix/qrCodes/static', { addressKey, value: centavos / 100, description: semAcento(titulo, Math.max(0, 73 - addressKey.length)) || undefined, externalReference: referencia(codigo), allowsMultiplePayments: false, format: 'PAYLOAD' });
  if (typeof q?.id !== 'string' || typeof q.payload !== 'string' || !q.payload.startsWith('0002')) throw new FalhaAsaas(200, { errors: [{ description: 'sem código Pix' }] });
  return { id: q.id, codigo: q.payload };
}
/** Um código de Pix só deste pagamento: é por ele que o Asaas diz quem pagou. @param {Cobranca} c */
export async function criarPix(c) {
  const { chave: salva } = await lerGuardado();
  /** @type {unknown} */
  let falha = new FalhaAsaas(400, { errors: [{ description: 'conta sem chave Pix' }] });
  if (salva) try { return await gerar(salva, c); } catch (e) { if (!(e instanceof FalhaAsaas) || e.status !== 400) throw e; falha = e; }
  // a chave guardada pode ter saído da conta: usa a que vale agora
  esquecerConta();
  const nova = (await conta()).conta?.chave;
  if (!nova || nova === salva) throw falha;
  const q = await gerar(nova, c);
  await guardar({ chave: nova });
  return q;
}
/** @param {string} id */
export const apagarPix = (id) => chamar('DELETE', `/pix/qrCodes/static/${encodeURIComponent(id)}`);
/** O que já foi pago por um código. @param {string} id @returns {Promise<any[]>} */
export const cobrancasDe = async (id) => (await chamar('GET', `/payments?pixQrCodeId=${encodeURIComponent(id)}&limit=100`))?.data ?? [];
/** @param {string} id */
export const lerCobranca = (id) => chamar('GET', `/payments/${encodeURIComponent(id)}`);

/** @template T @param {T[]} l @param {(x: T) => number} quanto */
const soma = (l, quanto) => l.reduce((s, x) => s + quanto(x), 0);
/** O que voltou para quem pagou. Devolução cancelada não conta. @param {any} c */
const devolvido = (c) => soma(/** @type {any[]} */ (c.refunds ?? []).filter((r) => r.status !== 'CANCELLED'), (r) => centavos(r.value));

/**
 * Decide a situação da cobrança pelo que o Asaas recebeu no código dela. É a única porta para ela virar "paga" pelo Asaas.
 * @param {{ total: number, pix_id: string | null }} cobranca @param {any[]} cobrancas @param {string} perguntei hora da pergunta: resposta mais velha não passa por cima da mais nova
 */
export function julgar(cobranca, cobrancas, perguntei) {
  const minhas = [...new Map(cobrancas.filter((c) => c && c.pixQrCodeId === cobranca.pix_id && !c.deleted).map((c) => [String(c.id), c])).values()];
  if (!cobranca.pix_id || !minhas.length) return null;
  const chegaram = minhas.filter((c) => c.status === 'RECEIVED'), cobrado = soma(chegaram, (c) => centavos(c.value)), voltou = soma(chegaram, devolvido);
  const base = { versao: perguntei, teste: deTeste(), libera: null, parcelas: null, quando: null };
  // devolver só uma parte não desfaz o acerto: diminui o que ficou
  if (cobrado >= cobranca.total && cobrado > voltou) return {
    ...base, aMais: cobrado - voltou - cobranca.total, estado: /** @type {const} */ ('pago'), pagamento: String(chegaram[0].id), situacao: 'RECEIVED', detalhe: voltou ? 'PARTIALLY_REFUNDED' : '',
    // passando dos Pix grátis do mês, o Asaas desconta a taxa dele
    recebido: Math.max(0, soma(chegaram, (c) => centavos(c.netValue ?? c.value)) - voltou), pagou: cobrado,
  };
  const achar = (/** @type {string[]} */ ...s) => minhas.find((c) => s.includes(c.status));
  const saiu = achar('REFUNDED', 'REFUND_IN_PROGRESS', 'REFUND_REQUESTED') ?? (voltou && voltou >= cobrado ? chegaram[0] : undefined);
  const c = saiu ?? achar('AWAITING_RISK_ANALYSIS') ?? achar('CONFIRMED') ?? minhas[0];
  return { ...base, aMais: 0, estado: saiu ? /** @type {const} */ ('devolvido') : /** @type {const} */ ('aberto'), pagamento: String(c.id), situacao: String(c.status), detalhe: '', recebido: null, pagou: null };
}
