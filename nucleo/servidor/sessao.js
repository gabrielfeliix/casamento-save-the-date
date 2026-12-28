// A porta do painel: uma senha só, guardada na Vercel (PAINEL_SENHA). Trocar a senha derruba quem estava dentro.
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
import { podeTentar } from './banco.js';
import { deOnde, Recusa } from './resposta.js';

const NOME = 'painel', DIAS = 60;
const senha = () => process.env.PAINEL_SENHA ?? '';
export const temSenha = () => senha().length >= 8;

/** @type {{ de: string, chave: Buffer } | null} */
let derivada = null;
const esticar = (/** @type {string} */ t) => scryptSync(t.normalize('NFKC'), 'painel-da-presenca', 32);
function chave() {
  if (derivada?.de !== senha()) derivada = { de: senha(), chave: esticar(senha()) };
  return derivada.chave;
}
const assinar = (/** @type {string} */ t) => createHmac('sha256', chave()).update(`sessao|${t}`).digest('base64url');
const iguais = (/** @type {Buffer} */ a, /** @type {Buffer} */ b) => a.length === b.length && timingSafeEqual(a, b);

const biscoito = (/** @type {string} */ valor, /** @type {number} */ segundos, /** @type {Request} */ request) =>
  `${NOME}=${valor}; Path=/api/painel; HttpOnly; SameSite=Strict; Max-Age=${segundos}${new URL(request.url).protocol === 'https:' || process.env.VERCEL ? '; Secure' : ''}`;

/** @param {Request} request @param {unknown} tentada @returns {Promise<string>} cabeçalho Set-Cookie */
export async function entrar(request, tentada) {
  if (!temSenha()) throw new Recusa('Falta criar a senha do painel na Vercel (PAINEL_SENHA, com 8 letras ou mais)', 503);
  if (!(await podeTentar(`senha|${deOnde(request)}`, 10, 15)) || !(await podeTentar('senha|todos', 200, 60))) throw new Recusa('Muitas tentativas. Espere 15 minutos.', 429);
  if (typeof tentada !== 'string' || tentada.length > 200 || !iguais(esticar(tentada), chave())) throw new Recusa('Senha errada', 401);
  const validade = String(Date.now() + DIAS * 86_400_000);
  return biscoito(`${validade}.${assinar(validade)}`, DIAS * 86_400, request);
}
/** @param {Request} request */
export const sair = (request) => biscoito('', 0, request);

/** @param {Request} request */
export function estaDentro(request) {
  if (!temSenha()) return false;
  const v = (request.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${NOME}=`))?.slice(NOME.length + 1) ?? '';
  const [validade, assinatura = ''] = v.split('.');
  return /^\d{13}$/.test(validade) && Number(validade) > Date.now() && iguais(Buffer.from(assinatura), Buffer.from(assinar(validade)));
}
