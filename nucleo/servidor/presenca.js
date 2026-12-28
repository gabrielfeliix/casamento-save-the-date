// A confirmação de presença: quem vai, quem não vai e como cada um prefere acertar. Os dois sites passam por aqui.
import { assinaturaVale, hoje, igualar, juntarNomes, lerWhatsapp, mesesParaAcertar, nomeDoMes, primeiroNome, quantasPessoas, SITES } from '../compartilhado/casamento.js';
import { contar } from '../compartilhado/contas.js';
import { escolhas, estaAberta, lerAjustes } from './ajustes.js';
import { juntos, podeTentar, uma } from './banco.js';
import { buscar, comConvidado, contarQue, precisaDe, sortear } from './convidado.js';
import { acompanharDe, avisei, comChaveAtual, doMomento, pagamentosDe, pagar, paraAPessoa } from './pagamentos.js';
import { deOnde, lerTentativa, linha, Recusa, SITE, texto } from './resposta.js';

/**
 * @typedef {import('./convidado.js').Convidado} Convidado
 * @typedef {import('./convidado.js').Conversa} Conversa
 * @typedef {import('../compartilhado/casamento.js').Pessoa} Pessoa
 * @typedef {import('../compartilhado/casamento.js').Site} Site
 */

const PELO = { 'save-the-date': 'pelo Save the Date', convite: 'pelo convite' };
const COLUNA = /** @type {const} */ ({ 'save-the-date': 'no_save_the_date', convite: 'no_convite' });
const demais = () => new Recusa('Muitas tentativas em pouco tempo. Espere alguns minutos e tente de novo.', 429);
const naoVai = () => new Recusa('Esta confirmação está como quem não vai. Confirme a presença primeiro.', 409, { atualizar: true });

/* ---------- ler o que a pessoa escreveu ---------- */

/** @param {unknown} v */
function lerNome(v) {
  const nome = linha(v, 60);
  if ([...nome].length < 2) throw new Recusa('Escreva o seu nome', 400, { campo: 'nome' });
  return nome;
}
/** @param {unknown} v @param {boolean} obrigatorio */
function lerZap(v, obrigatorio) {
  const n = lerWhatsapp(linha(v, 40));
  if (n === null) throw new Recusa('Confira o número: celular tem 9 algarismos depois do DDD, como 84 99999 0000', 400, { campo: 'whatsapp' });
  if (!n && obrigatorio) throw new Recusa('Escreva o seu WhatsApp com DDD, para a gente conseguir falar com você', 400, { campo: 'whatsapp' });
  return n;
}
/**
 * Quem vai, com quem confirmou na frente. `qual` na recusa é a posição do nome que faltou.
 * @param {unknown} v @param {string} nome @param {{ maximo: number, comCrianca: boolean, antes?: readonly Pessoa[] }} regra @returns {Pessoa[]}
 */
export function lerPessoas(v, nome, { maximo, comCrianca, antes = [] }) {
  const l = (Array.isArray(v) ? v.slice(0, 60) : []).map((p) => ({ nome: linha(p?.nome, 60), crianca: p?.crianca === true }));
  if (!l.length || igualar(l[0].nome) !== igualar(nome)) l.unshift({ nome, crianca: false });
  l[0].nome = nome;
  const semNome = l.findIndex((p) => [...p.nome].length < 2);
  if (semNome >= 0) throw new Recusa('Falta o nome de uma das pessoas que vão', 400, { campo: 'pessoas', qual: semNome });
  if (l.length > maximo) throw new Recusa(`Cada confirmação pode ter até ${quantasPessoas(maximo)}. Se vier mais gente, fale com a gente.`, 400, { campo: 'pessoas' });
  // com o preço de criança desligado a pergunta não aparece: quem já estava marcado continua, para o dia em que o casal ligar de novo
  return comCrianca ? l : l.map((p) => ({ nome: p.nome, crianca: antes.some((x) => x.crianca && igualar(x.nome) === igualar(p.nome)) }));
}
const mesmaGente = (/** @type {readonly Pessoa[]} */ a, /** @type {readonly Pessoa[]} */ b) => a.length === b.length && a.every((p, i) => p.nome === b[i].nome && p.crianca === b[i].crianca);
/** O que mudou em quem vai, para a história. Vazio quando ficou igual. @param {readonly Pessoa[]} de @param {readonly Pessoa[]} para */
export const oQueMudou = (de, para) => (de.length !== para.length ? `de ${de.length} para ${quantasPessoas(para.length)}` : mesmaGente(de, para) ? '' : 'os nomes de quem vai');
/** Texto novo não apaga o de antes: o casal continua vendo os dois. @param {string | undefined} guardado @param {string} velho @param {string} novo */
const juntarRecado = (guardado = '', velho, novo) => (!velho || velho === novo || guardado.includes(velho) ? guardado : texto(guardado ? `${guardado}\n\n${velho}` : velho, 2000));

/* ---------- confirmar e recusar ---------- */

/** @param {unknown} v @returns {Promise<Convidado | null>} */
const jaFeita = async (v) => { const t = lerTentativa(v); return t ? uma('select * from presenca_convidados where tentativa = $1 and apagado_em is null', [t]) : null; };
/** @param {unknown} v @returns {Site} */
const deQualSite = (v) => SITES.find((s) => s === v) ?? SITE;

/**
 * Guarda a resposta. Com o código do aparelho, edita aquela confirmação. Sem ele, o mesmo WhatsApp com o mesmo primeiro nome é a mesma pessoa em outro aparelho.
 * @param {Record<string, unknown>} d @param {{ resposta: 'vou' | 'nao', nome: string, whatsapp: string, pessoas: (antes: readonly Pessoa[]) => Pessoa[] }} n @param {Request} request @returns {Promise<Convidado>}
 */
async function guardar(d, n, request) {
  const ip = deOnde(request), origem = deQualSite(d.origem), tentativa = lerTentativa(d.tentativa), recado = texto(d.recado, 500);
  const conhecida = (await buscar(d.codigo))?.codigo ?? '';
  // traço estranho não impede ninguém de confirmar: só não é guardado
  const assinatura = typeof d.assinatura === 'string' && assinaturaVale(d.assinatura) ? d.assinatura : '';
  // numa festa, muita gente usa a mesma internet
  if (!(await podeTentar(`presenca|${ip}`, 30, 10)) || !(await podeTentar('presenca|todos', 400, 60))) throw demais();
  return juntos(async (c) => {
    const uma = async (/** @type {string} */ sql, /** @type {unknown[]} */ v) => /** @type {Convidado | undefined} */ ((await c.query(sql, v)).rows[0]);
    // uma confirmação por vez: dois toques no botão, ou dois aparelhos juntos, nunca viram duas pessoas
    await c.query('select pg_advisory_xact_lock(9102029)');
    if (tentativa) {
      const repetida = await uma('select * from presenca_convidados where tentativa = $1 and apagado_em is null', [tentativa]);
      if (repetida) return repetida;
      await c.query('update presenca_convidados set tentativa = null where tentativa = $1', [tentativa]);
    }
    const velha = conhecida ? await uma('select * from presenca_convidados where codigo = $1 and apagado_em is null for update', [conhecida])
      : n.whatsapp ? /** @type {Convidado[]} */ ((await c.query(`select * from presenca_convidados where whatsapp = $1 and apagado_em is null order by resposta = 'vou' desc, criado_em desc for update`, [n.whatsapp])).rows).find((g) => primeiroNome(g.nome) === primeiroNome(n.nome))
      : undefined;
    const coluna = COLUNA[origem], pelo = PELO[origem];
    if (!velha) {
      const pessoas = n.pessoas([]);
      const nova = /** @type {Convidado} */ (await uma(`insert into presenca_convidados (codigo, segredo, tentativa, ip, resposta, nome, whatsapp, recado, pessoas, assinatura, origem, ${coluna})
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, now()) returning *`,
      [sortear(12), sortear(32), tentativa, ip, n.resposta, n.nome, n.whatsapp, recado, JSON.stringify(pessoas), assinatura, origem]));
      await contarQue(c, nova.codigo, n.resposta === 'vou' ? `Confirmou ${pelo} com ${quantasPessoas(pessoas.length)}` : `Avisou ${pelo} que não vai`);
      return nova;
    }
    const daqui = velha.codigo === conhecida, primeiraVez = !velha[coluna], vinha = velha.resposta === 'vou';
    // quem não provou que é do mesmo aparelho só recebe de volta o que acabou de digitar: o resto fica para o casal
    const pessoas = n.resposta === 'nao' && daqui ? velha.pessoas : n.pessoas(daqui ? velha.pessoas : []);
    const fica = { recado: daqui ? recado || velha.recado : recado, assinatura: daqui ? assinatura || velha.assinatura : assinatura };
    const antes = { ...velha.antes, recado: juntarRecado(velha.antes.recado, velha.recado, fica.recado), assinatura: velha.assinatura && velha.assinatura !== fica.assinatura ? velha.assinatura : velha.antes.assinatura };
    const mudou = vinha ? oQueMudou(velha.pessoas, pessoas) : '';
    const de = !daqui && (mudou || (vinha && n.resposta === 'nao')) && !mesmaGente(velha.pessoas, pessoas) ? `. Antes: ${juntarNomes(velha.pessoas.map((p) => p.nome))}` : '';
    await contarQue(c, velha.codigo, (n.resposta === 'nao' ? `Avisou ${pelo} que não vai${vinha ? ' mais' : ''}`
      : !vinha ? `Mudou a resposta ${pelo}: agora vai, com ${quantasPessoas(pessoas.length)}`
        : `${primeiraVez || !mudou ? `Confirmou de novo ${pelo}` : `Mudou ${mudou}`}${primeiraVez && mudou ? `, e mudou ${mudou}` : ''}`) + de);
    return /** @type {Convidado} */ (await uma(`update presenca_convidados set tentativa = $2, resposta = $3, nome = $4, whatsapp = case when $5 = '' then whatsapp else $5 end, pessoas = $6::jsonb, recado = $7, assinatura = $8, antes = $9::jsonb,
        ${coluna} = coalesce(${coluna}, now()), reconfirmou_em = case when $10 then now() else reconfirmou_em end, mudou_em = now() where codigo = $1 returning *`,
    [velha.codigo, tentativa, n.resposta, n.nome, n.whatsapp, JSON.stringify(pessoas), fica.recado, fica.assinatura, JSON.stringify(antes), n.resposta === 'vou' && vinha && primeiraVez]));
  });
}

/** @param {Record<string, unknown>} d @param {Request} request @returns {Promise<Convidado>} */
async function confirmar(d, request) {
  const repetida = await jaFeita(d.tentativa);
  if (repetida) return repetida;
  const a = await lerAjustes(), nome = lerNome(d.nome), conhecida = await buscar(d.codigo), whatsapp = lerZap(d.whatsapp, !conhecida?.whatsapp), regra = { maximo: Math.max(a.maximo, conhecida?.pessoas.length ?? 0), comCrianca: a.crianca.ate > 0 };
  // o casal pode ter anotado mais gente do que o site deixa: quem já está continua cabendo
  if (!estaAberta(a)) throw new Recusa('As confirmações já se encerraram. Fale com a gente no WhatsApp.', 409, { atualizar: true });
  // confere antes de contar a tentativa: errar o nome de alguém não gasta a vez
  lerPessoas(d.pessoas, nome, regra);
  return guardar(d, { resposta: 'vou', nome, whatsapp, pessoas: (antes) => lerPessoas(d.pessoas, nome, { ...regra, antes }) }, request);
}
/** Avisar que não vai continua valendo depois que as confirmações se encerram. @param {Record<string, unknown>} d @param {Request} request */
async function recusar(d, request) {
  const nome = lerNome(d.nome), whatsapp = lerZap(d.whatsapp, false);
  return (await jaFeita(d.tentativa)) ?? guardar(d, { resposta: 'nao', nome, whatsapp, pessoas: () => [{ nome, crianca: false }] }, request);
}

/* ---------- quem já tem o seu lugar ---------- */

/** @param {Convidado} g @param {Record<string, unknown>} d */
async function mudar(g, d) {
  const a = await lerAjustes(), l = Array.isArray(d.pessoas) ? d.pessoas : [], nome = l.length ? lerNome(l[0]?.nome) : g.nome, whatsapp = lerZap(d.whatsapp, false);
  await comConvidado(g.codigo, async (c, velha) => {
    // quem disse que não vai pode mudar o recado sem voltar para a lista: voltar é dizer `resposta: 'vou'`
    const vinha = velha.resposta === 'vou', vai = vinha || d.resposta === 'vou', eram = vinha ? velha.pessoas.length : 0;
    // o casal pode ter anotado mais gente do que o site deixa: quem já está continua cabendo
    const pessoas = l.length && vai ? lerPessoas(l, nome, { maximo: Math.max(a.maximo, eram), comCrianca: a.crianca.ate > 0, antes: velha.pessoas }) : velha.pessoas;
    if (vai && pessoas.length > eram && !estaAberta(a)) throw new Recusa('As confirmações já se encerraram. Para vir mais gente, fale com a gente no WhatsApp.', 409, { atualizar: true });
    const recado = 'recado' in d ? texto(d.recado, 500) : velha.recado, mudou = oQueMudou(velha.pessoas, pessoas);
    const conta = vai && !vinha ? `Mudou a resposta: agora vai, com ${quantasPessoas(pessoas.length)}` : mudou ? `Mudou ${mudou}` : recado !== velha.recado ? 'Mudou o recado' : '';
    if (!conta && !whatsapp) return;
    if (conta) await contarQue(c, g.codigo, conta);
    // sem a tentativa, confirmar de novo com os dados de antes volta a valer
    await c.query(`update presenca_convidados set tentativa = null, resposta = $6, nome = $2, pessoas = $3::jsonb, recado = $4, whatsapp = case when $5 = '' then whatsapp else $5 end, mudou_em = now() where codigo = $1`,
      [g.codigo, vai ? nome : velha.nome, JSON.stringify(pessoas), recado, whatsapp, vai ? 'vou' : 'nao']);
  });
}
/** @param {Convidado} g @param {Record<string, unknown>} d */
const desistir = (g, d) => comConvidado(g.codigo, async (c, velha) => {
  const recado = texto(d.recado, 500) || velha.recado, antes = { ...velha.antes, recado: juntarRecado(velha.antes.recado, velha.recado, recado) };
  if (velha.resposta === 'vou') await contarQue(c, g.codigo, 'Avisou que não vai mais');
  await c.query(`update presenca_convidados set tentativa = null, resposta = 'nao', recado = $2, antes = $3::jsonb, mudou_em = now() where codigo = $1`, [g.codigo, recado, JSON.stringify(antes)]);
});
/** @param {Convidado} g */
const reconfirmar = (g) => comConvidado(g.codigo, async (c, velha) => {
  if (velha.resposta !== 'vou') throw naoVai();
  // dois toques contam uma vez só
  if (velha.reconfirmou_em && Date.now() - velha.reconfirmou_em.getTime() < 600_000) return;
  await contarQue(c, g.codigo, 'Confirmou de novo: continua de pé');
  await c.query('update presenca_convidados set reconfirmou_em = now(), mudou_em = now() where codigo = $1', [g.codigo]);
});

/** @type {Record<import('../compartilhado/casamento.js').Acerto, string>} */
const ESCOLHEU = { agora: 'Escolheu pagar pelo site', depois: 'Escolheu passar o valor depois', dia: 'Escolheu pagar no dia, no restaurante' };
/** @param {Convidado} g @param {Record<string, unknown>} d */
async function acertar(g, d) {
  const a = await lerAjustes(), acerto = /** @type {const} */ (['agora', 'depois', 'dia']).find((x) => x === d.acerto);
  if (!acerto) throw new Recusa('Escolha como prefere acertar o valor');
  if (!escolhas(a)[acerto]) throw new Recusa('Essa opção não está mais disponível. Escolha outra.', 409, { atualizar: true });
  const mes = acerto === 'depois' && typeof d.mes === 'string' && d.mes ? d.mes : null;
  if (mes && !mesesParaAcertar(hoje(), a.prazo).includes(mes)) throw new Recusa('Escolha um dos meses da lista', 400, { campo: 'mes', atualizar: true });
  await comConvidado(g.codigo, async (c, velha) => {
    if (velha.resposta !== 'vou') throw naoVai();
    if (velha.acerto === acerto && velha.acerto_mes === mes) return;
    await contarQue(c, g.codigo, mes ? `Escolheu passar o valor em ${nomeDoMes(mes)}` : ESCOLHEU[acerto]);
    await c.query('update presenca_convidados set acerto = $2, acerto_mes = $3, mudou_em = now() where codigo = $1', [g.codigo, acerto, mes]);
  });
}

/* ---------- o que a pessoa recebe de volta ---------- */

/** A presença inteira, como as telas esperam. @param {Convidado} g @param {string} [escolhido] o pagamento que a pessoa acabou de mexer */
export async function paraQuemVai(g, escolhido = '') {
  const [a, pagamentos] = await Promise.all([lerAjustes(), pagamentosDe(g.codigo)]), conta = contar(g, pagamentos, a), { total, pago, falta, adultos, criancas, faltam, cobrar, cobrarDe } = conta;
  const p = pagamentos.find((x) => x.codigo === escolhido) ?? doMomento(pagamentos, conta);
  return {
    codigo: g.codigo, resposta: g.resposta, nome: g.nome, pessoas: g.pessoas, recado: g.recado, origem: g.origem, acerto: g.acerto, mes: g.acerto_mes, reconfirmou: g.reconfirmou_em, assinatura: g.assinatura,
    conta: { total, pago, falta, adultos, criancas, faltam, cobrar, cobrarDe }, pagamento: p && paraAPessoa(await comChaveAtual(p, g.nome, a), a),
  };
}

/** Como está, perguntando à operadora se algo mudou. @param {unknown} codigo @param {string} numero */
export async function ver(codigo, numero) {
  const g = await precisaDe(codigo);
  await acompanharDe(g.codigo, numero);
  return paraQuemVai(await precisaDe(g.codigo));
}

/** @type {Record<string, (g: Convidado, d: Record<string, unknown>, request: Request) => Promise<string | void>>} */
const NO_LUGAR = {
  acertar, mudar, desistir, reconfirmar,
  pagar: async (g, d, request) => (await pagar(g, d, request))?.codigo,
  avisei: async (g, d) => { await avisei(g, d.pagamento); return linha(d.pagamento, 20).toUpperCase(); },
};
/** @param {Record<string, unknown>} d @param {Request} request */
export async function fazer(d, request) {
  const acao = String(d.acao ?? '');
  if (acao === 'confirmar' || acao === 'recusar') return paraQuemVai(await (acao === 'confirmar' ? confirmar : recusar)(d, request));
  if (!Object.hasOwn(NO_LUGAR, acao)) throw new Recusa('Ação desconhecida', 404);
  const g = await precisaDe(d.codigo);
  if (!(await podeTentar(`mexer|${g.codigo}`, 60, 10))) throw demais();
  const escolhido = await NO_LUGAR[acao](g, d, request);
  return paraQuemVai(await precisaDe(g.codigo), escolhido || '');
}
