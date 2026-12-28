// O que o casal muda pelo painel. Fica no banco e vale na hora nos dois sites, sem publicar de novo.
import { CASAMENTO, hoje } from '../compartilhado/casamento.js';
import { ligar, temAsaas } from './asaas.js';
import { juntos, uma } from './banco.js';
import { temMercadoPago } from './mercadopago.js';
import { arrumarChave, semAcento, TIPOS } from './pix.js';
import { inteiro, linha, Recusa } from './resposta.js';

/**
 * @typedef {import('./pix.js').TipoDeChave} TipoDeChave
 * @typedef {{ tipo: TipoDeChave, chave: string, nome: string, cidade: string }} Recebedor quem recebe o Pix na chave
 * @typedef {{ ligado: boolean, modo: 'chave' | 'asaas', mesma: boolean } & Recebedor} AjustePix `mesma`: usa a chave que o casal cadastrou na lista de presentes
 * @typedef {{ ligado: boolean, taxa: number, parcelas: number }} AjusteCartao
 * @typedef {{ agora: boolean, depois: boolean, dia: boolean }} Formas
 * @typedef {{ aberta: boolean, valor: number, crianca: { ate: number, valor: number }, formas: Formas, prazo: string, ate: string, maximo: number, pix: AjustePix, cartao: AjusteCartao }} Ajustes
 * @typedef {Ajustes & { recebedor: Recebedor | null, daLista: Recebedor | null }} Valendo `recebedor` é a chave que vale agora; nulo quando nenhuma foi cadastrada
 */

/** @type {Ajustes} */
export const PADRAO = {
  aberta: true, valor: 11900, crianca: { ate: 0, valor: 0 }, formas: { agora: true, depois: true, dia: false }, prazo: '', ate: '', maximo: 8,
  pix: { ligado: true, modo: 'chave', mesma: true, tipo: 'aleatoria', chave: '', nome: '', cidade: '' },
  cartao: { ligado: false, taxa: 498, parcelas: 1 },
};

/** @param {Partial<Ajustes>} [v] @returns {Ajustes} */
const completar = (v = {}) => ({ ...PADRAO, ...v, crianca: { ...PADRAO.crianca, ...v.crianca }, formas: { ...PADRAO.formas, ...v.formas }, pix: { ...PADRAO.pix, ...v.pix }, cartao: { ...PADRAO.cartao, ...v.cartao } });
/** @param {Recebedor | undefined} p @returns {Recebedor | null} */
const inteira = (p) => (p?.chave && p.nome && p.cidade ? { tipo: p.tipo, chave: p.chave, nome: p.nome, cidade: p.cidade } : null);

/** A chave Pix da lista de presentes. É a única coisa que se lê de lá, e a lista pode nem existir neste banco. */
async function chaveDaLista() {
  try { return inteira((await uma(`select valor from ajustes where chave = 'geral'`))?.valor?.pix); } catch (e) {
    if (['42P01', '42501'].includes(/** @type {{ code?: string }} */ (e).code ?? '')) return null;
    throw e;
  }
}
/** @returns {Promise<Valendo>} */
export async function lerAjustes() {
  const [salvo, daLista] = await Promise.all([uma(`select valor from presenca_ajustes where chave = 'geral'`), chaveDaLista()]), a = completar(salvo?.valor);
  return { ...a, daLista, recebedor: a.pix.mesma ? daLista : inteira(a.pix) };
}

/**
 * Muda uma parte dos ajustes partindo do que está gravado agora: os dois podem mexer no painel ao mesmo tempo sem um apagar o do outro.
 * @param {(a: Ajustes) => Partial<Ajustes>} mudar
 */
const gravar = (mudar) => juntos(async (c) => {
  await c.query(`insert into presenca_ajustes (chave, valor) values ('geral', '{}'::jsonb) on conflict (chave) do nothing`);
  const { rows } = await c.query(`select valor from presenca_ajustes where chave = 'geral' for update`), mudou = mudar(completar(rows[0].valor));
  await c.query(`update presenca_ajustes set valor = valor || $1::jsonb, mudou_em = now() where chave = 'geral'`, [JSON.stringify(mudou)]);
});

/** Por onde dá para pagar agora, com a taxa do cartão. `sozinho`: o Pix se confirma sem o casal conferir. @param {Valendo} a */
export function formas(a) {
  const { ligado, modo } = a.pix;
  return {
    pix: ligado && (modo === 'asaas' ? temAsaas() : !!a.recebedor) ? { sozinho: modo === 'asaas' } : null,
    cartao: a.cartao.ligado && temMercadoPago() ? { taxa: a.cartao.taxa, parcelas: a.cartao.parcelas } : null,
  };
}
/** O que oferecer a quem confirma. Sem Pix nem cartão não dá para pagar agora, e a pessoa nunca fica sem nenhuma escolha. @param {Valendo} a @returns {Formas} */
export function escolhas(a) {
  const f = formas(a), agora = a.formas.agora && !!(f.pix || f.cartao), { depois, dia } = a.formas;
  return { agora, depois: depois || (!agora && !dia), dia };
}
/** Ainda dá para confirmar? O último dia vale até meia-noite. @param {Ajustes} a */
export const estaAberta = (a) => a.aberta && (!a.ate || hoje() <= a.ate);

const sim = (/** @type {unknown} */ v) => v === true;

/** @param {Record<string, unknown>} d @param {string} site endereço dos convidados, para onde o Asaas avisa */
export async function mudarPix(d, site) {
  const ligado = sim(d.ligado);
  if (d.modo === 'asaas') {
    if (ligado) {
      if (!temAsaas()) throw new Recusa('Falta criar ASAAS_API_KEY na Vercel e fazer o Redeploy');
      await ligar(site, true);
    }
    // a chave do casal some da tela neste modo: a que estava salva continua guardada
    await gravar((a) => ({ pix: { ...a.pix, ligado, modo: 'asaas' } }));
    return;
  }
  if (d.mesma !== false) {
    if (ligado && !(await chaveDaLista())) throw new Recusa('A lista de presentes ainda não tem uma chave Pix. Cadastrem lá ou escrevam outra chave aqui.');
    await gravar((a) => ({ pix: { ...a.pix, ligado, modo: 'chave', mesma: true } }));
    return;
  }
  const digitada = linha(d.chave, 120), tipo = /** @type {TipoDeChave} */ (TIPOS.includes(/** @type {TipoDeChave} */ (d.tipo)) ? d.tipo : 'aleatoria');
  /** @type {AjustePix} */
  const novo = { ligado, modo: 'chave', mesma: false, tipo, chave: digitada ? arrumarChave(tipo, digitada) : '', nome: linha(d.nome, 60), cidade: linha(d.cidade, 40) };
  if (ligado) {
    if (!novo.chave) throw new Recusa('Falta a chave Pix');
    if (semAcento(novo.nome, 25).length < 3) throw new Recusa('Falta o nome de quem recebe o Pix');
    if (semAcento(novo.cidade, 15).length < 3) throw new Recusa('Falta a cidade de quem recebe o Pix');
  }
  await gravar(() => ({ pix: novo }));
}

/** @param {Record<string, unknown>} d */
export async function mudarCartao(d) {
  const taxa = inteiro(d.taxa, 0, 1500), parcelas = inteiro(d.parcelas, 1, 12);
  if (taxa === null) throw new Recusa('A taxa do cartão vai de 0 a 15%');
  if (parcelas === null) throw new Recusa('As parcelas vão de 1 a 12');
  if (sim(d.ligado) && !temMercadoPago()) throw new Recusa('Para receber no cartão falta ligar o Mercado Pago ao site');
  await gravar(() => ({ cartao: { ligado: sim(d.ligado), taxa, parcelas } }));
}

/** Um dia no formato AAAA-MM-DD, até o do casamento. Vazio quer dizer sem data. @param {unknown} v */
function lerDia(v) {
  const t = linha(v, 12);
  if (!t) return '';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(`${t}T12:00:00Z`) : null;
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) throw new Recusa('Essa data não existe');
  if (t > CASAMENTO.dia) throw new Recusa('Essa data passa do dia do casamento');
  return t;
}
/** O que não vier no pedido fica como está. @param {Record<string, unknown>} d */
export async function mudarGeral(d) {
  /** @type {Partial<Ajustes>} */
  const novo = {};
  if ('aberta' in d) novo.aberta = sim(d.aberta);
  if ('valor' in d) {
    const valor = inteiro(d.valor, 100, 200_000);
    if (valor === null) throw new Recusa('O valor por pessoa vai de R$ 1 a R$ 2.000');
    novo.valor = valor;
  }
  if ('crianca' in d) {
    const c = /** @type {Record<string, unknown>} */ (d.crianca ?? {}), ate = inteiro(c.ate, 0, 17), valor = inteiro(c.valor, 0, 200_000);
    if (ate === null) throw new Recusa('A idade da criança vai até 17 anos');
    if (valor === null) throw new Recusa('Confiram o valor da criança. Se ela não paga, use zero.');
    novo.crianca = { ate, valor };
  }
  if ('formas' in d) {
    const f = /** @type {Record<string, unknown>} */ (d.formas ?? {});
    novo.formas = { agora: sim(f.agora), depois: sim(f.depois), dia: sim(f.dia) };
    if (!novo.formas.agora && !novo.formas.depois && !novo.formas.dia) throw new Recusa('Deixem pelo menos um jeito de acertar o valor');
  }
  if ('prazo' in d) novo.prazo = lerDia(d.prazo);
  if ('ate' in d) novo.ate = lerDia(d.ate);
  if ('maximo' in d) {
    const maximo = inteiro(d.maximo, 1, 20);
    if (maximo === null) throw new Recusa('Cada confirmação pode ter de 1 a 20 pessoas');
    novo.maximo = maximo;
  }
  await gravar((a) => {
    const { valor, crianca } = { ...a, ...novo };
    if (crianca.ate && crianca.valor > valor) throw new Recusa('A criança não pode pagar mais do que o adulto');
    return novo;
  });
}
