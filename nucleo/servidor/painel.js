// O que o casal vê e faz no painel. Os dois sites abrem o mesmo painel, com os mesmos dados.
import { CASAMENTO, lerWhatsapp, quantasPessoas } from '../compartilhado/casamento.js';
import { contar, situacaoDe } from '../compartilhado/contas.js';
import { deCentavos } from '../compartilhado/dinheiro.js';
import { planilha } from '../compartilhado/planilha.js';
import { escolhas, estaAberta, formas, lerAjustes, mudarCartao, mudarGeral, mudarPix } from './ajustes.js';
import * as asaas from './asaas.js';
import { consultar, juntos } from './banco.js';
import { comConvidado, contarQue, precisaDe, sortear } from './convidado.js';
import * as mp from './mercadopago.js';
import { conferirVarios, emAnalise, operadora, pagamentoDela, pagamentosDe, paraConferir, paraConta } from './pagamentos.js';
import { chaveDoCodigo, copiaECola } from './pix.js';
import { lerPessoas, oQueMudou } from './presenca.js';
import { inteiro, lerTentativa, linha, Recusa, SITE, texto } from './resposta.js';
import { lerSites } from './sites.js';

/**
 * @typedef {import('./convidado.js').Convidado} Convidado
 * @typedef {import('./pagamentos.js').Pagamento} Pagamento
 */

/** Quantas confirmações o painel lê, e quantas linhas da história de cada uma. */
const TETO = 2000, HISTORIA = 60;
/** A Vercel recusa resposta com mais de 4,5 MB. */
const CABEM = 4_000_000;
/** O casal pode passar do limite do site, mas não deste. */
const MAXIMO = 20;

/** @param {Pagamento} p */
const umPagamento = (p) => ({
  codigo: p.codigo, criadoEm: p.criado_em, adultos: p.adultos, criancas: p.criancas, valor: p.valor, total: p.total, meio: p.meio, como: p.como, estado: p.estado, espera: emAnalise(p),
  avisouEm: p.avisou_em, pagoEm: p.pago_em, recebido: p.recebido, pagou: p.pagou, diferenca: p.a_mais - p.devolvido, devolvido: p.devolvido, teste: p.teste, parcelas: p.parcelas,
  // para onde o Pix foi: a chave que estava no código que a pessoa viu
  chave: p.meio === 'pix' ? chaveDoCodigo(p.pix_codigo) : '',
});

/** Todas as confirmações que estão na lista, do mais novo para o mais antigo. @param {import('./ajustes.js').Valendo} a */
async function lerTodos(a) {
  const [gente, pagamentos, historia] = await Promise.all([
    // Se passar do teto, entra primeiro quem já pagou e depois um de cada lugar por vez: ninguém esconde os outros confirmando demais.
    consultar(`select g.*, count(*) over ()::int as ao_todo from presenca_convidados g where apagado_em is null
      order by exists (select 1 from presenca_pagamentos p where p.convidado = g.codigo and p.estado in ('pago', 'avisado', 'devolvido')) desc,
        row_number() over (partition by case when ip = '' then codigo else ip end order by criado_em), criado_em desc limit ${TETO}`),
    consultar('select * from presenca_pagamentos order by criado_em, codigo'),
    consultar(`select convidado, quando, texto from (select *, row_number() over (partition by convidado order by numero desc) as vez from presenca_historico) h where vez <= ${HISTORIA} order by numero`),
  ]);
  /** @template {{ convidado: string }} T @param {T[]} l @returns {Map<string, T[]>} */
  const deCada = (l) => { const m = new Map(); for (const x of l) m.get(x.convidado)?.push(x) ?? m.set(x.convidado, [x]); return m; };
  const pagos = deCada(/** @type {Pagamento[]} */ (pagamentos)), fatos = deCada(/** @type {{ convidado: string, quando: Date, texto: string }[]} */ (historia));
  const todos = /** @type {Convidado[]} */ (gente).map((g) => {
    const dela = (pagos.get(g.codigo) ?? []).map(paraConta), conta = contar(g, dela, a);
    return {
      codigo: g.codigo, resposta: g.resposta, nome: g.nome, whatsapp: g.whatsapp, recado: g.recado, pessoas: g.pessoas, assinatura: g.assinatura, antes: g.antes,
      noSaveTheDate: g.no_save_the_date, noConvite: g.no_convite, criadoEm: g.criado_em, mudouEm: g.mudou_em, acerto: g.acerto, mes: g.acerto_mes, reconfirmouEm: g.reconfirmou_em, pediramEm: g.pediram_em, nota: g.nota, teste: g.teste,
      conta, situacao: situacaoDe(g, conta, dela), pagamentos: dela.map(umPagamento), historico: (fatos.get(g.codigo) ?? []).map((h) => ({ quando: h.quando, texto: h.texto })),
    };
  });
  return { todos, deFora: (gente[0]?.ao_todo ?? 0) - todos.length };
}
/** @typedef {Awaited<ReturnType<typeof lerTodos>>['todos'][number]} NoPainel */
const maisNovos = (/** @type {NoPainel} */ x, /** @type {NoPainel} */ y) => y.criadoEm.getTime() - x.criadoEm.getTime();

/** O que cabe numa resposta: primeiro o que importa de todo mundo, e as assinaturas no espaço que sobrar. @param {NoPainel[]} todos */
export function caber(todos, espaco = CABEM) {
  /** @type {NoPainel[]} */ const cabem = [];
  for (const g of todos) {
    const leve = { ...g, assinatura: '', antes: { recado: g.antes.recado } }, tamanho = Buffer.byteLength(JSON.stringify(leve)) + 1;
    if (tamanho > espaco) continue;
    espaco -= tamanho; cabem.push(leve);
  }
  const inteiros = new Map(todos.map((g) => [g.codigo, g]));
  return cabem.sort(maisNovos).map((g) => {
    const { assinatura, antes } = /** @type {NoPainel} */ (inteiros.get(g.codigo)), tamanho = assinatura.length + (antes.assinatura?.length ?? 0) + 20;
    if (tamanho > espaco) return g;
    espaco -= tamanho;
    return { ...g, assinatura, antes };
  });
}

/** Tudo o que o painel mostra. @param {string} site endereço dos convidados neste site */
export async function tudo(site) {
  const a = await lerAjustes(), [{ todos, deFora }, dono, noAsaas, avisa, sites] = await Promise.all([lerTodos(a), mp.conta(), asaas.conta(), asaas.avisoLigado(), lerSites()]);
  const { recebedor, daLista, ...ajustes } = a, convidados = caber(todos);
  return {
    convidados, deFora: deFora + todos.length - convidados.length, ajustes, valendo: { ...formas(a), formas: escolhas(a), aberta: estaAberta(a) }, recebedor, daLista,
    mercadoPago: { ligado: mp.temMercadoPago(), conta: dono.conta?.nome ?? null, teste: !!dono.conta?.teste, erro: dono.erro },
    asaas: { ligado: asaas.temAsaas(), conta: noAsaas.conta?.nome ?? null, teste: !!noAsaas.conta?.teste, erro: noAsaas.erro, gratis: noAsaas.conta?.gratis ?? null, usados: noAsaas.conta?.usados ?? null, taxa: noAsaas.conta?.taxa ?? null, avisa },
    // o guardado é o endereço principal; este aqui só entra enquanto ele não existir
    site, sites: { [SITE]: site, ...sites },
  };
}
/** A planilha com todo mundo que vai, uma pessoa por linha. */
export const emPlanilha = async () => planilha((await lerTodos(await lerAjustes())).todos);

/* ---------- as ações ---------- */

const mudouAgora = () => new Recusa('Esta confirmação mudou agora há pouco. Fechem e abram de novo para ver como ficou.', 409);
/** @type {Record<string, string>} */
const COMO = { pix: 'no Pix', dinheiro: 'em dinheiro', restaurante: 'direto no restaurante' };

/** O que vem na folha de anotar ou mudar uma confirmação. @param {Record<string, unknown>} d @param {boolean} comCrianca @param {readonly import('../compartilhado/casamento.js').Pessoa[]} [antes] */
function lerFolha(d, comCrianca, antes = []) {
  const vai = d.resposta !== 'nao', nome = linha(d.nome, 60), whatsapp = lerWhatsapp(linha(d.whatsapp, 40)), acerto = (vai && ['agora', 'depois', 'dia'].find((x) => x === d.acerto)) || null;
  if ([...nome].length < 2) throw new Recusa('Escrevam o nome', 400, { campo: 'nome' });
  if (whatsapp === null) throw new Recusa('Confiram o WhatsApp, com DDD, como 84 99999 0000', 400, { campo: 'whatsapp' });
  const mes = acerto === 'depois' && d.mes ? String(d.mes) : null;
  if (mes && (!/^20\d\d-(0[1-9]|1[0-2])$/.test(mes) || mes > CASAMENTO.dia.slice(0, 7))) throw new Recusa('Escolham um mês até o do casamento', 400, { campo: 'mes' });
  return { resposta: vai ? 'vou' : 'nao', nome, whatsapp, acerto, mes, pessoas: vai ? lerPessoas(d.pessoas, nome, { maximo: MAXIMO, comCrianca, antes }) : null };
}
/** @param {import('./convidado.js').Conversa} c @param {Convidado} g @param {ReturnType<typeof lerFolha>} n */
async function trocar(c, g, n) {
  const pessoas = n.pessoas ?? g.pessoas, mudou = oQueMudou(g.pessoas, pessoas);
  const conta = n.resposta !== g.resposta ? (n.resposta === 'vou' ? `Vocês anotaram que vai, com ${quantasPessoas(pessoas.length)}` : 'Vocês anotaram que não vai mais') : mudou ? `Vocês mudaram ${mudou}` : '';
  if (conta) await contarQue(c, g.codigo, conta);
  await c.query('update presenca_convidados set tentativa = null, resposta = $2, nome = $3, whatsapp = $4, acerto = $5, acerto_mes = $6, pessoas = $7::jsonb, mudou_em = now() where codigo = $1',
    [g.codigo, n.resposta, n.nome, n.whatsapp, n.pessoas ? n.acerto : g.acerto, n.pessoas ? n.mes : g.acerto_mes, JSON.stringify(pessoas)]);
}
/** Muda um pagamento feito na mão, se ele ainda estiver como o casal viu. @param {Convidado} g @param {Pagamento} p @param {string} muda @param {string} onde @param {string} conta o que entra na história @param {string} recusa vazia quando não faz mal chegar depois */
const mexer = (g, p, muda, onde, conta, recusa) => comConvidado(g.codigo, async (c) => {
  const { rows } = await c.query(`update presenca_pagamentos set ${muda}, mudou_em = now() where codigo = $1 and ${onde} returning codigo`, [p.codigo]);
  if (!rows.length && recusa) throw new Recusa(recusa, 409);
  if (rows.length) await contarQue(c, g.codigo, conta);
});

/** O que cada botão do painel faz. `site` é o endereço dos convidados. @type {Record<string, (d: Record<string, unknown>, site: string) => Promise<Record<string, unknown> | void>>} */
export const ACOES = {
  /** O casal viu o Pix na conta. O que passa por uma operadora, só ela confirma. */
  async recebi(d) {
    const g = await precisaDe(d.codigo), p = await pagamentoDela(g.codigo, d.pagamento);
    if (operadora(p)) throw new Recusa(`Quem confirma este pagamento é o ${operadora(p)}`, 409);
    // os dois tocaram ao mesmo tempo: conta uma vez só
    await mexer(g, p, `estado = 'pago', pago_em = now(), nota = ''`, `estado <> 'pago'`, `Vocês confirmaram o Pix de ${deCentavos(p.valor)}`, '');
  },
  async naoChegou(d) {
    const g = await precisaDe(d.codigo), p = await pagamentoDela(g.codigo, d.pagamento);
    await mexer(g, p, `estado = 'cancelado', nota = 'o casal não achou o pagamento'`, `estado in ('aberto', 'avisado') and meio = 'pix'`, `Vocês não acharam o Pix de ${deCentavos(p.valor)}`, 'Este pagamento já foi confirmado');
  },
  /** Desfaz um pagamento marcado por engano. O que veio por uma operadora não se desfaz aqui. */
  async desfazer(d) {
    const g = await precisaDe(d.codigo), p = await pagamentoDela(g.codigo, d.pagamento), conta = `Vocês desfizeram o pagamento de ${deCentavos(p.valor)}`;
    if (p.devolvido) return mexer(g, p, 'devolvido = 0', 'devolvido > 0', `Vocês desfizeram a devolução de ${deCentavos(p.devolvido)}`, '');
    if (p.meio !== 'fora') return mexer(g, p, `estado = 'avisado', avisou_em = coalesce(avisou_em, criado_em), pago_em = null, recebido = null`, `estado = 'pago' and meio = 'pix'`, conta, 'Só dá para desfazer pagamento confirmado por vocês');
    await comConvidado(g.codigo, async (c) => { if ((await c.query('delete from presenca_pagamentos where codigo = $1 returning codigo', [p.codigo])).rows.length) await contarQue(c, g.codigo, conta); });
  },
  /** O casal devolveu na mão o que tinha passado a mais. `valor` é a sobra que ele viu: se ela mudou, nada é anotado. */
  async devolvi(d) {
    const a = await lerAjustes(), g = await precisaDe(d.codigo);
    await comConvidado(g.codigo, async (c, quem) => {
      const pagos = (await pagamentosDe(g.codigo, c)).filter((p) => p.estado === 'pago' && (quem.teste || !p.teste)), { sobra } = contar(quem, pagos, a);
      if (!sobra || d.valor !== sobra) throw mudouAgora();
      let resta = sobra;
      for (const p of pagos.toReversed()) {
        const daqui = Math.min(resta, p.valor + p.diferenca);
        if (daqui > 0) await c.query('update presenca_pagamentos set devolvido = devolvido + $2, mudou_em = now() where codigo = $1', [p.codigo, daqui]);
        resta -= Math.max(0, daqui);
      }
      await contarQue(c, g.codigo, `Vocês devolveram ${deCentavos(sobra)}`);
    });
  },
  /** O valor chegou por fora do site. Mandar de novo a mesma folha não anota dois. */
  async pagou(d) {
    const a = await lerAjustes(), g = await precisaDe(d.codigo), adultos = inteiro(d.adultos ?? 0, 0, 100), criancas = inteiro(d.criancas ?? 0, 0, 100), como = String(d.como ?? ''), tentativa = lerTentativa(d.tentativa);
    if (adultos === null || criancas === null || !(adultos + criancas)) throw new Recusa('Escolham pelo menos uma pessoa');
    if (!Object.hasOwn(COMO, como)) throw new Recusa('Escolham como foi o pagamento');
    const valor = adultos * a.valor + criancas * a.crianca.valor;
    // o outro pode ter mudado o valor com esta folha aberta
    if (d.esperado !== undefined && d.esperado !== valor) throw mudouAgora();
    await comConvidado(g.codigo, async (c, quem) => {
      if (tentativa && (await c.query('select 1 from presenca_pagamentos where tentativa = $1', [tentativa])).rows.length) return;
      const { cobrarDe } = contar(quem, await pagamentosDe(g.codigo, c), a);
      if (adultos > cobrarDe.adultos || criancas > cobrarDe.criancas) throw mudouAgora();
      await c.query(`insert into presenca_pagamentos (codigo, segredo, tentativa, convidado, adultos, criancas, valor_adulto, valor_crianca, valor, total, meio, como, estado, pago_em)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9, 'fora', $10, 'pago', now())`, [sortear(12), sortear(32), tentativa, g.codigo, adultos, criancas, a.valor, a.crianca.valor, valor, como]);
      await contarQue(c, g.codigo, `Vocês marcaram ${deCentavos(valor)} como pago, ${COMO[como]}`);
    });
  },
  /** Pergunta de novo à operadora: sobre um pagamento, sobre os de uma confirmação ou sobre todos os que podem ter mudado. */
  async conferir(d) {
    const g = d.codigo ? await precisaDe(d.codigo) : null, um = g && d.pagamento ? await pagamentoDela(g.codigo, d.pagamento) : null;
    const lista = um ? [um] : g ? (await pagamentosDe(g.codigo)).filter((p) => operadora(p)) : await paraConferir(), quem = um && operadora(um);
    if (quem === '') throw new Recusa('Este pagamento é conferido por vocês, no banco', 409);
    if (quem ? !(quem === 'Asaas' ? asaas.temAsaas() : mp.temMercadoPago()) : !mp.temMercadoPago() && !asaas.temAsaas()) throw new Recusa(quem ? `O ${quem} não está ligado` : 'Nem o Asaas nem o Mercado Pago estão ligados');
    mp.esquecerConta(); asaas.esquecerConta();
    if (await conferirVarios(lista)) throw new Recusa(quem ? `O ${quem} não respondeu agora. Tentem de novo em um minuto.` : 'Alguns pagamentos ficaram sem resposta. Tentem de novo em um minuto.', 502);
  },
  /** Quem confirmou por telefone ou pessoalmente. Mandar de novo a mesma folha corrige o que foi anotado, sem anotar dois. */
  async anotar(d) {
    const a = await lerAjustes(), n = lerFolha(d, a.crianca.ate > 0), tentativa = lerTentativa(d.tentativa), pessoas = n.pessoas ?? [{ nome: n.nome, crianca: false }];
    return juntos(async (c) => {
      const { rows: [g] } = await c.query(`insert into presenca_convidados (codigo, segredo, tentativa, resposta, nome, whatsapp, recado, pessoas, acerto, acerto_mes, nota)
        values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11)
        on conflict (tentativa) do update set resposta = excluded.resposta, nome = excluded.nome, whatsapp = excluded.whatsapp, recado = excluded.recado, pessoas = excluded.pessoas, acerto = excluded.acerto,
          acerto_mes = excluded.acerto_mes, nota = excluded.nota, mudou_em = now() where presenca_convidados.origem = '' returning codigo, (xmax = 0) as nova`,
      [sortear(12), sortear(32), tentativa, n.resposta, n.nome, n.whatsapp, texto(d.recado, 500), JSON.stringify(pessoas), n.acerto, n.mes, texto(d.nota, 1000)]);
      if (!g) throw mudouAgora();
      if (g.nova) await contarQue(c, g.codigo, n.resposta === 'vou' ? `Vocês anotaram que vai, com ${quantasPessoas(pessoas.length)}` : 'Vocês anotaram que não vai');
      return { codigo: g.codigo };
    });
  },
  async mudar(d) {
    const a = await lerAjustes(), g = await precisaDe(d.codigo);
    await comConvidado(g.codigo, (c, agora) => {
      // a pessoa mudou quem vai com esta folha aberta: salvar por cima apagaria o que ela acabou de dizer
      if (Array.isArray(d.eram) && (d.era !== undefined && d.era !== agora.resposta || oQueMudou(d.eram, agora.pessoas))) throw mudouAgora();
      return trocar(c, agora, lerFolha(d, a.crianca.ate > 0, agora.pessoas));
    });
  },
  /** Sai da lista e das somas, com os pagamentos. Nada é apagado: `devolver` traz de volta. */
  async tirar(d) {
    const g = await precisaDe(d.codigo);
    await comConvidado(g.codigo, async (c) => { await c.query('update presenca_convidados set apagado_em = now() where codigo = $1', [g.codigo]); await contarQue(c, g.codigo, 'Vocês tiraram da lista'); });
  },
  async devolver(d) {
    await comConvidado(linha(d.codigo, 20).toUpperCase(), async (c, g) => {
      if (!g.apagado_em) return;
      await c.query('update presenca_convidados set apagado_em = null where codigo = $1', [g.codigo]); await contarQue(c, g.codigo, 'Vocês colocaram de volta na lista');
    }, true);
  },
  async teste(d) { await consultar('update presenca_convidados set teste = $2 where codigo = $1', [(await precisaDe(d.codigo)).codigo, d.sim !== false]); },
  async nota(d) { await consultar('update presenca_convidados set nota = $2 where codigo = $1', [(await precisaDe(d.codigo)).codigo, texto(d.nota, 1000)]); },
  /** O casal abriu o WhatsApp para lembrar do valor ou pedir a confirmação de novo. */
  async pedi(d) {
    const g = await precisaDe(d.codigo);
    await comConvidado(g.codigo, async (c, agora) => {
      // abrir o WhatsApp duas vezes seguidas é o mesmo chamado
      if (!agora.pediram_em || Date.now() - agora.pediram_em.getTime() > 600_000) await contarQue(c, g.codigo, 'Vocês chamaram no WhatsApp');
      await c.query('update presenca_convidados set pediram_em = now() where codigo = $1', [g.codigo]);
    });
  },
  pix: mudarPix,
  cartao: mudarCartao,
  geral: mudarGeral,
  /** Um Pix de 1 centavo para a própria chave: abrir no banco e ver se o nome aparece certo. */
  async provarPix() {
    const { recebedor: r } = await lerAjustes();
    if (!r) throw new Recusa('Salvem a chave Pix primeiro');
    return { codigo: copiaECola({ chave: r.chave, nome: r.nome, cidade: r.cidade, centavos: 1, identificador: 'TESTE', descricao: 'Teste da chave' }) };
  },
};
