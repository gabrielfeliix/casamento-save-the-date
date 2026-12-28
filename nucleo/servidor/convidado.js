// O registro de cada confirmação e o que já aconteceu com ela.
import { randomBytes } from 'node:crypto';
import { juntos, uma } from './banco.js';
import { linha, Recusa } from './resposta.js';

/**
 * @typedef {import('./banco.js').Conversa} Conversa
 * @typedef {import('../compartilhado/casamento.js').Pessoa} Pessoa
 * @typedef {{
 *   codigo: string, segredo: string, tentativa: string | null, criado_em: Date, mudou_em: Date, apagado_em: Date | null, resposta: 'vou' | 'nao', nome: string, whatsapp: string, recado: string,
 *   pessoas: Pessoa[], assinatura: string, antes: { recado?: string, assinatura?: string }, origem: import('../compartilhado/casamento.js').Site | '', no_save_the_date: Date | null, no_convite: Date | null,
 *   acerto: import('../compartilhado/casamento.js').Acerto | null, acerto_mes: string | null, reconfirmou_em: Date | null, pediram_em: Date | null, nota: string, teste: boolean
 * }} Convidado
 */

/** Sem 0, 1, I e O: o código é lido em voz alta e digitado no banco. */
const LETRAS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const sortear = (/** @type {number} */ n) => [...randomBytes(n)].map((b) => LETRAS[b & 31]).join('');
export const CODIGO = /^[2-9A-HJ-NP-Z]{12}$/;

const naoAchei = () => new Recusa('Não achei essa confirmação. Confira o link.', 404);
/** Quem foi tirado da lista não é achado. @param {unknown} codigo @returns {Promise<Convidado | null>} */
export async function buscar(codigo) {
  const c = linha(codigo, 20).toUpperCase();
  return CODIGO.test(c) ? uma('select * from presenca_convidados where codigo = $1 and apagado_em is null', [c]) : null;
}
/** @param {unknown} codigo @returns {Promise<Convidado>} */
export async function precisaDe(codigo) {
  const g = await buscar(codigo);
  if (!g) throw naoAchei();
  return g;
}
/**
 * Uma mudança por vez em cada confirmação: quem chega junto espera e vê o que o outro deixou. Lá dentro só se conversa com o banco por `c`.
 * @template T @param {string} codigo @param {(c: Conversa, g: Convidado) => Promise<T>} fazer @param {boolean} [tirado] vale também para quem saiu da lista @returns {Promise<T>}
 */
export const comConvidado = (codigo, fazer, tirado = false) => juntos(async (c) => {
  const g = (await c.query('select * from presenca_convidados where codigo = $1 for update', [codigo])).rows[0];
  if (!g || (g.apagado_em && !tirado)) throw naoAchei();
  return fazer(c, g);
});
/** Uma linha na história da confirmação, que só o casal lê. @param {Conversa} c @param {string} codigo @param {string} texto */
export const contarQue = (c, codigo, texto) => c.query('insert into presenca_historico (convidado, texto) values ($1, $2)', [codigo, texto]);
