// A vida de um pagamento: nasce aberto com o valor do que falta, a pessoa paga, o dinheiro chega e só então ele vira "pago".
import { timingSafeEqual } from 'node:crypto';
import { primeiroNome, quantasPessoas } from '../compartilhado/casamento.js';
import { contar } from '../compartilhado/contas.js';
import { comTaxa, deCentavos } from '../compartilhado/dinheiro.js';
import { escolhas, formas, lerAjustes } from './ajustes.js';
import * as asaas from './asaas.js';
import { consultar, podeTentar, uma } from './banco.js';
import { CODIGO, comConvidado, contarQue, sortear } from './convidado.js';
import * as mp from './mercadopago.js';
import { chaveDoCodigo, copiaECola } from './pix.js';
import { enderecoDoSite, lerTentativa, linha, Recusa } from './resposta.js';

/**
 * @typedef {import('./banco.js').Conversa} Conversa
 * @typedef {import('./convidado.js').Convidado} Convidado
 * @typedef {import('./ajustes.js').Valendo} Valendo
 * @typedef {'aberto' | 'avisado' | 'pago' | 'cancelado' | 'devolvido'} Estado
 * @typedef {'pix' | 'pix_asaas' | 'cartao' | 'fora'} Meio
 * @typedef {{
 *   codigo: string, segredo: string, tentativa: string | null, convidado: string, criado_em: Date, mudou_em: Date, adultos: number, criancas: number, valor_adulto: number, valor_crianca: number,
 *   valor: number, total: number, meio: Meio, como: '' | 'pix' | 'dinheiro' | 'restaurante', estado: Estado, avisou_em: Date | null, pago_em: Date | null, recebido: number | null, pagou: number | null, a_mais: number, devolvido: number,
 *   libera_em: Date | null, parcelas: number | null, teste: boolean, nota: string, pix_codigo: string | null, pix_id: string | null,
 *   mp_endereco: string | null, mp_pagamento: string | null, mp_situacao: string | null, mp_detalhe: string | null, mp_versao: Date | null, mp_visto_em: Date | null
 * }} Pagamento
 */

export const TROCOU = 'trocou por outra cobrança';
/** Quem recebe e confirma cada pagamento. Vazio quando quem confirma é o casal. @type {Record<Meio, '' | 'Mercado Pago' | 'Asaas'>} */
const OPERADORA = { cartao: 'Mercado Pago', pix_asaas: 'Asaas', pix: '', fora: '' };
export const operadora = (/** @type {Pick<Pagamento, 'meio'>} */ p) => OPERADORA[p.meio];
/** Como a história da confirmação chama cada um. @type {Record<Meio, string>} */
const NO = { cartao: 'no cartão', pix_asaas: 'no Pix', pix: 'no Pix', fora: 'por fora do site' };
/** A pessoa já pagou e falta a operadora liberar: o Mercado Pago confere o cartão, e o Asaas pode segurar um Pix por segurança. @param {Pick<Pagamento, 'estado' | 'meio' | 'mp_situacao'>} p */
export const emAnalise = (p) => p.estado === 'aberto' && !!p.mp_situacao
  && (p.meio === 'cartao' ? !['rejected', 'cancelled'].includes(p.mp_situacao) : p.meio === 'pix_asaas' && ['AWAITING_RISK_ANALYSIS', 'CONFIRMED'].includes(p.mp_situacao));

/** Com o que a conta precisa saber. @template {Pagamento} P @param {P} p */
export const paraConta = (p) => ({ ...p, espera: emAnalise(p), diferenca: p.a_mais - p.devolvido });
/** Do mais antigo para o mais novo, prontos para a conta. @param {string} convidado @param {Conversa} [c] @returns {Promise<(Pagamento & { espera: boolean, diferenca: number })[]>} */
export async function pagamentosDe(convidado, c) {
  const sql = 'select * from presenca_pagamentos where convidado = $1 order by criado_em, codigo', rows = c ? (await c.query(sql, [convidado])).rows : await consultar(sql, [convidado]);
  return rows.map(paraConta);
}
/** @param {string} codigo @returns {Promise<Pagamento | null>} */
export const buscarPagamento = async (codigo) => (CODIGO.test(codigo) ? uma('select * from presenca_pagamentos where codigo = $1', [codigo]) : null);
/** De quem é este código Pix do Asaas. @param {unknown} id @returns {Promise<Pagamento | null>} */
export const peloPix = async (id) => (typeof id === 'string' && id ? uma('select * from presenca_pagamentos where pix_id = $1', [id]) : null);
/** Pelo nome da cobrança na operadora. O que não começa com P- é de outro sistema. @param {unknown} v */
export const pelaReferencia = async (v) => (typeof v === 'string' && v.startsWith('P-') ? buscarPagamento(v.slice(2)) : null);
/** Um pagamento desta confirmação. @param {string} convidado @param {unknown} codigo @returns {Promise<Pagamento>} */
export async function pagamentoDela(convidado, codigo) {
  const p = await buscarPagamento(linha(codigo, 20).toUpperCase());
  if (!p || p.convidado !== convidado) throw new Recusa('Não achei esse pagamento', 404);
  return p;
}

/* ---------- cobrar o que falta ---------- */

/** Só o primeiro nome: o código também aparece para quem confirma de outro aparelho sabendo o número. @param {string} nome */
const titulo = (nome) => `Rodizio ${primeiroNome(nome)}`;
/** O código do Pix na chave que o casal usa agora. @param {import('./ajustes.js').Recebedor} r @param {Pick<Pagamento, 'codigo' | 'total'>} p @param {string} nome */
const naChave = (r, p, nome) => copiaECola({ chave: r.chave, nome: r.nome, cidade: r.cidade, centavos: p.total, identificador: p.codigo, descricao: titulo(nome) });
/** A página de pagamento do cartão vale por três dias; com um pouco de folga, para ninguém ser mandado para uma que está vencendo. @param {Pagamento} p */
const cartaoVale = (p) => Date.now() - p.criado_em.getTime() < 3 * 86_400_000 - 600_000;
/** Esta cobrança aberta ainda pede exatamente o que falta? @param {Pagamento} p @param {import('../compartilhado/contas.js').Conta} conta */
const aindaServe = (p, conta) => p.estado === 'aberto' && p.valor === conta.cobrar && p.adultos === conta.cobrarDe.adultos && p.criancas === conta.cobrarDe.criancas && (p.meio !== 'cartao' || cartaoVale(p));

/**
 * Cria a cobrança só do que falta, ou devolve a que já estava aberta com o mesmo valor. Sem nada a cobrar, volta nulo.
 * @param {Convidado} g @param {Record<string, unknown>} d @param {Request} request @returns {Promise<Pagamento | null>}
 */
export async function pagar(g, d, request) {
  const a = await lerAjustes(), forma = d.forma === 'cartao' ? 'cartao' : 'pix', valendo = formas(a)[forma];
  if (g.resposta !== 'vou') throw new Recusa('Confirme a presença antes de passar o valor', 409, { atualizar: true });
  if (!valendo || !escolhas(a).agora) throw new Recusa(forma === 'pix' ? 'O Pix está desligado no momento' : 'O cartão está desligado no momento', 409, { atualizar: true });
  if (!(await podeTentar(`pagar|${g.codigo}`, 20, 10)) || !(await podeTentar('pagar|todos', 400, 60))) throw new Recusa('Muitas tentativas em pouco tempo. Espere alguns minutos e tente de novo.', 429);
  /** @type {Meio} */
  const meio = forma === 'cartao' ? 'cartao' : a.pix.modo === 'asaas' ? 'pix_asaas' : 'pix';
  await verSeJaPagou(g.codigo, OPERADORA[meio]);
  const p = await comConvidado(g.codigo, async (c, quem) => {
    const todos = await pagamentosDe(g.codigo, c), conta = contar(quem, todos, a), tentativa = lerTentativa(d.tentativa);
    if (!conta.cobrar) return null;
    const total = 'taxa' in valendo ? comTaxa(conta.cobrar, valendo.taxa) : conta.cobrar;
    // a pessoa só paga o valor que viu na tela
    if (d.esperado !== total) throw new Recusa('O valor mudou. Confira de novo antes de pagar.', 409, { atualizar: true });
    // dois toques no botão, ou a página aberta de novo: é a mesma cobrança
    const igual = todos.findLast((x) => x.meio === meio && x.total === total && x.valor_adulto === a.valor && x.valor_crianca === a.crianca.valor && !x.espera && aindaServe(x, conta));
    if (igual) return igual;
    // a cobrança de antes pedia outro valor ou outra forma: sai da frente. Se alguém ainda pagar por ela, o dinheiro conta do mesmo jeito
    await c.query(`update presenca_pagamentos set estado = 'cancelado', nota = $2, mudou_em = now() where codigo = any($1)`, [todos.filter((x) => x.estado === 'aberto' && !x.espera).map((x) => x.codigo), TROCOU]);
    if (tentativa) await c.query('update presenca_pagamentos set tentativa = null where tentativa = $1', [tentativa]);
    if (!quem.acerto) await c.query(`update presenca_convidados set acerto = 'agora', mudou_em = now() where codigo = $1`, [g.codigo]);
    const codigo = sortear(12), pix = meio === 'pix' && a.recebedor ? naChave(a.recebedor, { codigo, total }, quem.nome) : null;
    return /** @type {Pagamento} */ ((await c.query(`insert into presenca_pagamentos (codigo, segredo, tentativa, convidado, adultos, criancas, valor_adulto, valor_crianca, valor, total, meio, pix_codigo)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning *`,
    [codigo, sortear(32), tentativa, g.codigo, conta.cobrarDe.adultos, conta.cobrarDe.criancas, a.valor, a.crianca.valor, conta.cobrar, total, meio, pix])).rows[0]);
  });
  return p && cobrar(p, g, a, request);
}

/**
 * Antes de pedir dinheiro a alguém: uma cobrança de antes já foi paga? Sem resposta da mesma operadora ninguém é cobrado de novo;
 * por outro caminho a pessoa segue. @param {string} convidado @param {string} precisa
 */
async function verSeJaPagou(convidado, precisa) {
  // a que foi trocada também: a pessoa pode ter pago por ela em outra aba
  const antes = (await pagamentosDe(convidado)).filter((p) => ['aberto', 'cancelado'].includes(p.estado) && operadora(p) && (p.mp_endereco || p.pix_codigo)).slice(-4);
  await Promise.all(antes.map((p) => conferir(p).catch((e) => {
    if (p.estado === 'aberto' && operadora(p) === precisa) throw (p.meio === 'pix_asaas' ? asaas.traduzir : mp.traduzir)(e);
  })));
}

/** Prepara a cobrança na operadora, se for o caso e se ainda não houver. @param {Pagamento} p @param {Convidado} g @param {Valendo} a @param {Request} request @returns {Promise<Pagamento>} */
async function cobrar(p, g, a, request) {
  if (!operadora(p) || p.estado !== 'aberto' || p.mp_endereco || p.pix_codigo) return p;
  if (p.meio === 'pix_asaas') {
    try {
      const pix = await asaas.criarPix({ codigo: p.codigo, titulo: titulo(g.nome), centavos: p.total });
      // dois toques juntos geram dois códigos: vale o primeiro que chegar, para os dois
      return await uma('update presenca_pagamentos set pix_id = case when pix_codigo is null then $3 else pix_id end, pix_codigo = coalesce(pix_codigo, $2) where codigo = $1 returning *', [p.codigo, pix.codigo, pix.id]);
    } catch (e) { throw asaas.traduzir(e); }
  }
  const site = enderecoDoSite(request);
  try {
    const endereco = await mp.criarCheckout({
      codigo: p.codigo, titulo: 'Rodízio do casamento', descricao: `${quantasPessoas(p.adultos + p.criancas)}, casamento de Gabriel e Dayseanne`, centavos: p.total,
      volta: `${site}/meu?c=${g.codigo}`, aviso: `${site}/api/aviso?pagamento=${p.codigo}&chave=${p.segredo}`, parcelas: a.cartao.parcelas,
    });
    return await uma('update presenca_pagamentos set mp_endereco = coalesce(mp_endereco, $2) where codigo = $1 returning *', [p.codigo, endereco]);
  } catch (e) { throw mp.traduzir(e); }
}

/** Quem abriu o Pix antes de o casal trocar de chave não pode pagar na antiga: o código acompanha a troca. @param {Pagamento} p @param {string} nome @param {Valendo} a @returns {Promise<Pagamento>} */
export async function comChaveAtual(p, nome, a) {
  if (p.meio !== 'pix' || p.estado !== 'aberto' || !a.pix.ligado || !a.recebedor) return p;
  const agora = naChave(a.recebedor, p, nome);
  if (agora === p.pix_codigo) return p;
  return (await uma(`update presenca_pagamentos set pix_codigo = $2, mudou_em = now() where codigo = $1 and estado = 'aberto' returning *`, [p.codigo, agora])) ?? (await buscarPagamento(p.codigo)) ?? p;
}

/* ---------- descobrir se o dinheiro chegou ---------- */

/** O que o Asaas recebeu no código deste pagamento. @param {Pagamento} p @param {string} cobranca número que veio no aviso */
async function noAsaas(p, cobranca) {
  if (!asaas.temAsaas() || !p.pix_id) return undefined;
  const hora = new Date().toISOString();
  // o aviso pode chegar antes de a lista mostrar a cobrança: a lida pelo número é a mais nova, entra depois e fica no lugar da outra
  const [achadas, direta] = await Promise.all([asaas.cobrancasDe(p.pix_id), /^pay_\w{4,40}$/.test(cobranca) ? asaas.lerCobranca(cobranca).catch((e) => { if (e?.status === 404) return null; throw e; }) : null]);
  return asaas.julgar(p, [...achadas, direta], hora);
}
/** As tentativas deste pagamento no Mercado Pago. @param {Pagamento} p @param {string} numero */
async function noMercadoPago(p, numero) {
  if (!mp.temMercadoPago()) return undefined;
  const numeros = [...new Set([numero, p.mp_pagamento ?? ''])].filter((n) => /^\d{4,24}$/.test(n));
  /** @type {unknown} */
  let semBusca = null;
  const [achados, dono, ...diretos] = await Promise.all([
    mp.pagamentosDe(p.codigo).catch((e) => { semBusca = e; return /** @type {any[]} */ ([]); }), mp.conta(),
    // a busca demora um pouco para mostrar pagamento novo; pelo número ele aparece na hora
    ...numeros.map((n) => mp.lerPagamento(n).catch((e) => { if (e?.status === 404) return null; throw e; })),
  ]);
  // o lido pelo número é o mais novo: entra depois e fica no lugar do que veio da busca
  const r = mp.julgar(p, [...achados, ...diretos], dono.conta);
  // sem a busca pode haver uma tentativa que não vimos: aí só vale a resposta de um pagamento que já cobre o valor
  if (semBusca && r?.estado !== 'pago') throw semBusca;
  return r;
}
/** @param {Pagamento} p @param {{ estado: Estado, situacao: string }} r @returns {Estado} */
function seguinte(p, r) {
  if (r.estado === 'pago') return 'pago';
  if (r.estado === 'devolvido' && p.estado !== 'cancelado') return 'devolvido';
  if (p.estado === 'pago' || p.estado === 'devolvido') return p.estado;
  // pagou pela cobrança que tinha trocado, e a operadora segurou o valor: ela volta a valer, para ninguém pagar duas vezes
  return p.estado !== 'cancelado' || emAnalise({ meio: p.meio, estado: 'aberto', mp_situacao: r.situacao }) ? 'aberto' : 'cancelado';
}

/**
 * Quanto a operadora tem a mais ou a menos, no valor do rodízio. No cartão, quem devolve a parte de uma pessoa pode devolver a taxa junto ou não: dá no mesmo.
 * @param {Pagamento} p @param {number} aMais
 */
function noValor(p, aMais) {
  if (aMais >= 0 || p.total === p.valor) return aMais;
  const proporcional = Math.round((-aMais * p.valor) / p.total), inteiras = p.valor_adulto ? Math.floor(-aMais / p.valor_adulto) * p.valor_adulto : 0;
  return -Math.min(p.valor, Math.max(proporcional, inteiras));
}

/**
 * Pergunta à operadora como está o pagamento e grava a resposta. O aviso que ela manda e a volta da pessoa só servem para saber a hora de perguntar.
 * @param {Pagamento} p @param {string} [numero] número do pagamento, quando já se sabe @returns {Promise<Pagamento>}
 */
export async function conferir(p, numero = '') {
  const r = p.meio === 'pix_asaas' ? await noAsaas(p, numero) : operadora(p) ? await noMercadoPago(p, numero) : undefined;
  if (r === undefined) return p;
  if (!r) return (await uma('update presenca_pagamentos set mp_visto_em = now() where codigo = $1 returning *', [p.codigo])) ?? p;
  return comConvidado(p.convidado, async (c, g) => {
    /** @type {Pagamento} */
    const antes = (await c.query('select * from presenca_pagamentos where codigo = $1 for update', [p.codigo])).rows[0];
    // resposta mais velha não passa por cima da mais nova
    if (antes.mp_versao && r.versao && antes.mp_versao.getTime() > Date.parse(r.versao)) return antes;
    const estado = seguinte(antes, r), mudou = estado !== antes.estado, aMais = r.estado === 'pago' ? noValor(antes, r.aMais) : antes.a_mais;
    if (mudou && estado === 'pago') {
      await contarQue(c, g.codigo, `Pagou ${deCentavos(antes.valor)} ${NO[antes.meio]}`);
      // conta de teste aprova pagamento de mentira: ele não pode entrar nas somas
      if (r.teste) await c.query('update presenca_convidados set teste = true where codigo = $1', [g.codigo]);
      // o casal tirou a confirmação da lista e o dinheiro chegou depois: ela volta, para ele não ficar sem dono
      if (g.apagado_em) { await c.query('update presenca_convidados set apagado_em = null where codigo = $1', [g.codigo]); await contarQue(c, g.codigo, 'Voltou para a lista, porque o pagamento chegou'); }
    }
    if (estado === 'pago' && aMais !== antes.a_mais) await contarQue(c, g.codigo, aMais < 0 ? `Voltaram ${deCentavos(-aMais)} ${NO[antes.meio]}` : aMais ? `Chegaram ${deCentavos(aMais)} a mais ${NO[antes.meio]}` : `O que tinha passado a mais já voltou ${NO[antes.meio]}`);
    if (mudou && estado === 'devolvido') await contarQue(c, g.codigo, `O pagamento de ${deCentavos(antes.valor)} foi devolvido`);
    return (await c.query(`update presenca_pagamentos set estado = $2, pago_em = case when $2 = 'pago' then coalesce(pago_em, $3, now()) else pago_em end,
        mp_pagamento = $4, mp_situacao = $5, mp_detalhe = $6, recebido = coalesce($7, recebido), pagou = coalesce($8, pagou), libera_em = coalesce($9, libera_em), parcelas = coalesce($10, parcelas),
        teste = $11, mp_versao = $12, mp_visto_em = now(), mudou_em = case when $13 then now() else mudou_em end, a_mais = $14,
        -- o casal já tinha anotado na mão esta mesma devolução: ela conta uma vez só
        devolvido = greatest(0, devolvido - greatest(0, a_mais - $14))
      where codigo = $1 returning *`,
    [p.codigo, estado, r.quando, r.pagamento, r.situacao, r.detalhe, r.recebido, r.pagou, r.libera, r.parcelas, r.teste, r.versao, mudou || antes.mp_situacao !== r.situacao || aMais !== antes.a_mais, aMais])).rows[0];
  }, true);
}

/** Os que ainda podem mudar, a começar pelos vistos há mais tempo. O código do Asaas não vence, e pagamento já feito pode ser devolvido ou contestado por meses. @returns {Promise<Pagamento[]>} */
export const paraConferir = () => consultar(`select * from presenca_pagamentos where ((meio = 'cartao' and $1) or (pix_id is not null and $2))
  and ((estado in ('aberto', 'cancelado') and criado_em > now() - make_interval(days => case when meio = 'pix_asaas' then 60 else 7 end)) or (estado in ('pago', 'devolvido') and coalesce(pago_em, criado_em) > now() - interval '200 days'))
  order by mp_visto_em nulls first limit 60`, [mp.temMercadoPago(), asaas.temAsaas()]);
/** Confere de cinco em cinco, para não atropelar ninguém. @param {Pagamento[]} lista @returns {Promise<number>} quantos ficaram sem resposta */
export async function conferirVarios(lista) {
  let falhas = 0;
  for (let i = 0; i < lista.length; i += 5) await Promise.all(lista.slice(i, i + 5).map((p) => conferir(p).catch((e) => { falhas++; console.error('conferir', p.codigo, e instanceof Error ? e.message : e); })));
  return falhas;
}

/** Como está o pagamento, perguntando à operadora no máximo a cada poucos segundos. @param {Pagamento} p @param {string} numero */
async function acompanhar(p, numero) {
  // cobrança antiga é perguntada menos vezes, a não ser que a pessoa esteja voltando de um pagamento que ainda não vimos
  const horas = (Date.now() - p.criado_em.getTime()) / 3_600_000, espera = horas > 2 && (!numero || numero === p.mp_pagamento) ? 60 : 4;
  // só um pedido por vez faz a pergunta, mesmo com a página aberta em dois lugares
  const vez = await uma('update presenca_pagamentos set mp_visto_em = now() where codigo = $1 and (mp_visto_em is null or mp_visto_em < now() - make_interval(secs => $2)) returning codigo', [p.codigo, espera]);
  if (!vez) return;
  try { await conferir(p, numero); } catch (e) {
    console.error('conferir', p.codigo, e instanceof Error ? e.message : e);
    // a vez não valeu: a próxima pergunta já pode ser feita
    await consultar('update presenca_pagamentos set mp_visto_em = $2 where codigo = $1', [p.codigo, p.mp_visto_em]);
  }
}
/** Atualiza o que esta pessoa pode ter pago desde a última vez. @param {string} convidado @param {string} [numero] o que o Mercado Pago pôs no endereço de quem volta de lá */
export async function acompanharDe(convidado, numero = '') {
  const l = (await pagamentosDe(convidado)).filter((p) => ['aberto', 'cancelado'].includes(p.estado) && operadora(p) && (p.mp_endereco || p.pix_codigo)).slice(-3);
  await Promise.all(l.map((p) => acompanhar(p, p.meio === 'cartao' ? numero : '')));
}

/** A pessoa diz que mandou o Pix para a chave do casal. @param {Convidado} g @param {unknown} codigo */
export async function avisei(g, codigo) {
  const p = await pagamentoDela(g.codigo, codigo);
  if (operadora(p)) return acompanharDe(g.codigo);
  await comConvidado(g.codigo, async (c) => {
    // a cobrança pode ter sido trocada em outra aba, e a pessoa pagou por esta
    const { rows } = await c.query(`update presenca_pagamentos set estado = 'avisado', avisou_em = now(), nota = '', mudou_em = now()
      where codigo = $1 and meio = 'pix' and (estado = 'aberto' or (estado = 'cancelado' and nota = $2)) returning valor`, [p.codigo, TROCOU]);
    if (rows[0]) await contarQue(c, g.codigo, `Avisou que fez o Pix de ${deCentavos(rows[0].valor)}`);
  });
}

/** Confere a chave que vai no endereço de aviso de cada pagamento. @param {Pagamento} p @param {string} chave */
export function chaveConfere(p, chave) {
  const a = Buffer.from(p.segredo), b = Buffer.from(chave);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ---------- o que a pessoa vê ---------- */

/** O mais novo que ainda diz alguma coisa: a cobrança que foi trocada e a que pede um valor antigo ficam de fora. @template {Pagamento} P @param {P[]} pagamentos @param {import('../compartilhado/contas.js').Conta} conta @returns {P | null} */
export const doMomento = (pagamentos, conta) => pagamentos.findLast((p) => (p.estado === 'aberto' ? emAnalise(p) || aindaServe(p, conta) : p.estado !== 'cancelado' || p.nota !== TROCOU)) ?? null;

/** @param {Pagamento} p @param {Valendo} a */
export function paraAPessoa(p, a) {
  const espera = emAnalise(p), { pix, cartao } = formas(a);
  // quem tocou em "Já fiz o Pix" antes da hora volta ao mesmo código, se a chave ainda for aquela
  const mostraPix = p.meio === 'pix' ? a.pix.ligado && ['aberto', 'avisado'].includes(p.estado) && chaveDoCodigo(p.pix_codigo) === a.recebedor?.chave : !!pix && p.estado === 'aberto' && !espera;
  return {
    codigo: p.codigo, meio: p.meio, estado: p.estado, total: p.total, valor: p.valor, taxa: p.total - p.valor, espera, direto: p.como === 'restaurante',
    pix: mostraPix ? p.pix_codigo : null, ir: cartao && p.meio === 'cartao' && p.estado === 'aberto' && !espera && cartaoVale(p) ? p.mp_endereco : null,
  };
}
