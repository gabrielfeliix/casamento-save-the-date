// O que toda rota precisa: responder em JSON, ler o corpo com limite e nunca mostrar erro interno para o convidado.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SITES } from '../compartilhado/casamento.js';

/** Recusa com texto para a pessoa ler. */
export class Recusa extends Error {
  /** @param {string} texto @param {number} [status] @param {Record<string, unknown>} [extra] */
  constructor(texto, status = 400, extra = {}) { super(texto); this.status = status; this.extra = extra; }
}

/** @param {unknown} dados @param {number} [status] @param {Record<string, string>} [cabecalhos] */
export const json = (dados, status = 200, cabecalhos = {}) => new Response(JSON.stringify(dados), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cabecalhos },
});

/** @param {(request: Request) => Promise<Response>} fazer @returns {(request: Request) => Promise<Response>} */
export const rota = (fazer) => async (request) => {
  try { return await fazer(request); } catch (e) {
    if (e instanceof Recusa) return json({ erro: e.message, ...e.extra }, e.status);
    const falha = /** @type {{ code?: string, message?: string }} */ (e);
    console.error('falhou', request.method, new URL(request.url).pathname, falha.code ?? '', falha.message ?? '');
    return json({ erro: 'Algo falhou do nosso lado. Tente de novo em instantes.' }, 500);
  }
};

/**
 * Lê o corpo em JSON. Só aceita o que vem das páginas do próprio site: outro site não consegue confirmar em nome de ninguém.
 * @param {Request} request @returns {Promise<Record<string, unknown>>}
 */
export async function corpo(request, limite = 12_000) {
  const origem = request.headers.get('origin');
  if (origem) {
    const meu = [request.headers.get('host'), new URL(request.url).host];
    let host = '';
    try { host = new URL(origem).host; } catch { /* origem nula ou estranha */ }
    if (!host || !meu.includes(host)) throw new Recusa('Esta página é de outro endereço', 403);
  }
  if (!/^application\/json\b/i.test(request.headers.get('content-type') ?? '')) throw new Recusa('Formato inesperado', 415);
  const texto = await request.text();
  if (texto.length > limite) throw new Recusa('Texto longo demais', 413);
  let dados;
  try { dados = JSON.parse(texto); } catch { throw new Recusa('Formato inesperado'); }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new Recusa('Formato inesperado');
  return dados;
}

/** De onde veio o pedido, embaralhado: serve para contar tentativas sem guardar o endereço de ninguém. @param {Request} request */
export function deOnde(request) {
  const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'sem endereço';
  return createHash('sha256').update(`${process.env.DATABASE_URL ?? ''}|${ip}`).digest('hex').slice(0, 24);
}

/** Em qual dos dois sites este código está rodando. O núcleo é igual nos dois: quem diz é o nome do projeto. */
export const SITE = (() => {
  let nome = '';
  try { nome = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).name; } catch { /* sem o arquivo, decide pelo endereço */ }
  return SITES.find((s) => nome === `casamento-${s}`) ?? (/save/.test(process.env.VERCEL_PROJECT_PRODUCTION_URL ?? '') ? 'save-the-date' : 'convite');
})();

/** Endereço público do site, para as voltas e os avisos do Mercado Pago e do Asaas. @param {Request} request */
export function enderecoDoSite(request) {
  const oficial = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (process.env.VERCEL_ENV === 'production' && oficial) return `https://${oficial}`;
  return new URL(request.url).origin;
}

/** Metade de um emoji, que alguns teclados deixam para trás, o banco não aceita. @param {unknown} v */
const inteira = (v) => (typeof v === 'string' ? v : '').replace(/\p{Cs}/gu, '');
/** Texto de uma linha: sem caracteres de controle, sem espaço sobrando. @param {unknown} v @param {number} maximo */
export const linha = (v, maximo) => [...inteira(v).normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, maximo).join('').trim();
/** Texto com parágrafos. Emoji composto usa um caractere invisível (U+200D), que fica. @param {unknown} v @param {number} maximo */
export const texto = (v, maximo) => [...inteira(v).normalize('NFC').replace(/\r\n?/g, '\n').replace(/(?!\u200d)[\p{Cf}]|(?!\n)[\p{Cc}]/gu, '').replace(/\n{3,}/g, '\n\n').trim()].slice(0, maximo).join('').trim();
/** Número sorteado por quem pede, para a mesma ação não valer duas vezes quando a resposta se perde no caminho. @param {unknown} v @returns {string | null} */
export const lerTentativa = (v) => (typeof v === 'string' && /^[\w-]{16,64}$/.test(v) ? v : null);
/** @param {unknown} v @param {number} de @param {number} ate @returns {number | null} */
export const inteiro = (v, de, ate) => (typeof v === 'number' && Number.isSafeInteger(v) && v >= de && v <= ate ? v : null);
