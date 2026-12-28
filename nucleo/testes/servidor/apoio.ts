// Chama as rotas do jeito que a Vercel chama, com banco, Mercado Pago e Asaas de mentira.
import assert from 'node:assert/strict';
import { asaasFalso, CHAVE_ASAAS } from '../asaas-falso.mjs';
import { bancoLeve } from '../banco-leve.mjs';
import { mercadoFalso } from '../mercado-falso.mjs';

export const SENHA = 'casamento-teste', CHAVE_PIX = '123e4567-e12b-12d1-a456-426655440000', CHAVE_DA_LISTA = '99999999-e12b-12d1-a456-426655440000', ENDERECO = 'https://site.teste', LUGAR = '200.1.2.3';
process.env.PAINEL_SENHA = SENHA;
for (const v of ['VERCEL', 'VERCEL_ENV', 'DATABASE_URL', 'POSTGRES_URL']) delete process.env[v];

const { consultar, usarBanco } = await import('../../servidor/banco.js');
const { esquecerConta } = await import('../../servidor/mercadopago.js');
const { esquecerConta: esquecerAsaas } = await import('../../servidor/asaas.js');
const ROTAS: Record<string, Record<string, (r: Request) => Promise<Response>>> = {
  '/api/casamento': await import('../../../api/casamento.js'), '/api/presenca': await import('../../../api/presenca.js'), '/api/aviso': await import('../../../api/aviso.js'),
  '/api/painel': await import('../../../api/painel.js'), '/api/asaas': await import('../../../api/asaas.js'), '/api/ronda': await import('../../../api/ronda.js'),
};

const leve = bancoLeve(), rodou = new Set<string>();
const anotar = (c: any) => ({ ...c, query: (t: string, v?: unknown[]) => { rodou.add(t); return c.query(t, v); } });
export const comBanco = () => usarBanco({ ...anotar(leve), connect: async () => anotar(await leve.connect()) });
export const semBanco = () => usarBanco(null);
comBanco();
export const mercado = await mercadoFalso().abrir();
process.env.MP_API = mercado.base;
export const asaas = await asaasFalso().abrir();
process.env.ASAAS_API = asaas.base;
/** Fecha tudo e confere a promessa maior: das tabelas da lista de presentes, este código só lê uma linha. */
export async function fechar() {
  await Promise.all([mercado.fechar(), asaas.fechar()]);
  assert.ok(rodou.size > 5);
  assert.deepEqual([...rodou].filter((t) => /\b(pedidos|ajustes|tentativas|fotos)\b/i.test(t)).filter((t) => t !== `select valor from ajustes where chave = 'geral'`), []);
}

/** A lista de presentes mora no mesmo banco. Sem nada, a tabela dela não existe. */
export async function listaDePresentes(chave?: string) {
  await leve.query('drop table if exists ajustes');
  if (!chave) return;
  await leve.query('create table ajustes (chave text primary key, valor jsonb not null)');
  await leve.query(`insert into ajustes values ('geral', $1::jsonb)`, [JSON.stringify({ pix: { tipo: 'aleatoria', chave, nome: 'Beltrana de Tal', cidade: 'Natal' } })]);
}

export interface Resposta { status: number; dados: any; cabecalhos: Headers }
export async function chamar(metodo: 'GET' | 'POST', rota: string, corpo?: unknown, mais: Record<string, string> = {}): Promise<Resposta> {
  const url = new URL(rota, ENDERECO), fazer = ROTAS[url.pathname][metodo];
  const r = await fazer(new Request(url, { method: metodo, headers: { host: url.host, 'x-forwarded-for': LUGAR, ...(corpo === undefined ? {} : { 'Content-Type': 'application/json', origin: ENDERECO }), ...mais }, body: corpo === undefined ? undefined : typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }));
  return { status: r.status, dados: /json/.test(r.headers.get('content-type') ?? '') ? await r.json() : Buffer.from(await r.arrayBuffer()).toString(), cabecalhos: r.headers };
}

let biscoito = '';
export async function painel(acao?: string, d: Record<string, unknown> = {}): Promise<Resposta> {
  if (!biscoito) biscoito = (await chamar('POST', '/api/painel', { acao: 'entrar', senha: SENHA })).cabecalhos.get('set-cookie')!.split(';')[0];
  return acao ? chamar('POST', '/api/painel', { acao, ...d }, { cookie: biscoito }) : chamar('GET', '/api/painel', undefined, { cookie: biscoito });
}
export const planilhaDoPainel = async () => (await painel()) && chamar('GET', '/api/painel?planilha', undefined, { cookie: biscoito });
/** Uma ação do painel que tem que dar certo. */
export async function fez(acao: string, d: Record<string, unknown> = {}) { const r = await painel(acao, d); assert.equal(r.status, 200, `${acao}: ${JSON.stringify(r.dados).slice(0, 300)}`); return r.dados; }
/** Uma confirmação como o casal vê. */
export const noPainel = async (codigo: string) => (await painel()).dados.convidados.find((g: any) => g.codigo === codigo);

/** Começa do zero, com o Pix na chave do casal e, se pedir, o cartão e o Asaas ligados. O que mais vier são os ajustes gerais. */
export async function limpar({ mp = false, pix = 'chave', ...geral }: { mp?: boolean; pix?: 'chave' | 'asaas' | 'nada'; [ajuste: string]: unknown } = {}) {
  comBanco();
  for (const t of ['historico', 'pagamentos', 'convidados', 'tentativas']) await consultar(`delete from presenca_${t}`);
  await consultar(`delete from presenca_ajustes where chave <> 'versao'`);
  await listaDePresentes();
  mercado.preferencias.length = 0; mercado.chamadas.length = 0; mercado.pagamentos.clear(); mercado.caido = false; mercado.buscaAtrasada = false; mercado.buscaFora = false; mercado.contaDeTeste = false;
  if (mp) process.env.MP_ACCESS_TOKEN = 'CHAVE-DE-TESTE'; else delete process.env.MP_ACCESS_TOKEN;
  asaas.zerar();
  if (pix === 'asaas') process.env.ASAAS_API_KEY = CHAVE_ASAAS; else delete process.env.ASAAS_API_KEY;
  esquecerConta(); esquecerAsaas();
  if (pix === 'chave') await fez('pix', { ligado: true, modo: 'chave', mesma: false, tipo: 'aleatoria', chave: CHAVE_PIX, nome: 'Fulano de Tal', cidade: 'Natal' });
  if (pix === 'asaas') await fez('pix', { ligado: true, modo: 'asaas' });
  if (mp) await fez('cartao', { ligado: true, taxa: 498, parcelas: 3 });
  if (Object.keys(geral).length) await fez('geral', geral);
}

let vez = 0;
export const sorteio = () => `tentativa-de-teste-${String(++vez).padStart(6, '0')}`;
export const gente = (...nomes: string[]) => nomes.map((n) => ({ nome: n.replace(/\*$/, ''), crianca: n.endsWith('*') }));
/** Toda ação da presença passa por aqui. */
export const agir = (acao: string, d: Record<string, unknown> = {}, mais: Record<string, string> = {}) => chamar('POST', '/api/presenca', { acao, ...d }, mais);
export const confirmar = (d: Record<string, unknown> = {}, mais: Record<string, string> = {}) =>
  agir('confirmar', { tentativa: sorteio(), origem: 'save-the-date', nome: 'Maria da Silva', whatsapp: '(84) 99999-0000', pessoas: gente(String(d.nome ?? 'Maria da Silva')), recado: '', ...d }, mais);
/** Confirma e devolve a presença, sem deixar passar erro. */
export async function vai(...nomes: string[]) { const [nome = 'Maria da Silva'] = nomes, r = await confirmar({ nome, pessoas: gente(...(nomes.length ? nomes : [nome])) }); assert.equal(r.status, 200, JSON.stringify(r.dados)); return r.dados; }
export const ver = (codigo: string, resto = '') => chamar('GET', `/api/presenca?c=${codigo}${resto}`);
export const pagar = (codigo: string, esperado: number, d: Record<string, unknown> = {}) => agir('pagar', { codigo, forma: 'pix', esperado, tentativa: sorteio(), ...d });
/** A página pergunta à operadora de novo só depois de alguns segundos: aqui o tempo já passou. */
export const depois = async (codigo: string) => { await consultar(`update presenca_pagamentos set mp_visto_em = now() - interval '2 minutes' where convidado = $1`, [codigo]); return (await ver(codigo)).dados; };

export const segredoDe = async (pagamento: string) => (await consultar('select segredo from presenca_pagamentos where codigo = $1', [pagamento]))[0].segredo as string;
/** O Mercado Pago avisa que um pagamento mudou. */
export const avisoDoMP = async (pagamento: string, numero: string | number, chave?: string) =>
  chamar('POST', `/api/aviso?pagamento=${pagamento}&chave=${chave ?? await segredoDe(pagamento)}&data.id=${numero}&type=payment`, { type: 'payment', action: 'payment.updated', data: { id: String(numero) } }, { origin: '' });
/** O Asaas avisa que uma cobrança mudou. */
export const avisoDoAsaas = async (payment: unknown, segredo: string = asaas.avisos[0].authToken) => chamar('POST', '/api/asaas', { id: 'evt_1', event: 'PAYMENT_RECEIVED', payment }, { origin: '', 'asaas-access-token': segredo });
export const quantos = async (tabela: 'convidados' | 'pagamentos') => (await consultar(`select count(*)::int as n from presenca_${tabela}`))[0].n as number;
export { consultar, esquecerAsaas, esquecerConta };
