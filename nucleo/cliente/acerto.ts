// O acerto do rodízio: a conta escrita, como a pessoa prefere passar o valor, o mês, o Pix e o cartão. Serve à confirmação e ao lugar da pessoa.
import { CASAMENTO, hoje, juntarNomes, mesesParaAcertar, nomeDoMes, quantasPessoas } from '../compartilhado/casamento.js';
import { acertar, acompanhar, avisei, buscarCasamento, comoFalha, pagar, verPresenca, type Casamento, type Conta, type Falha, type Presenca, type Quantos } from './api.ts';
import { copiar, responder } from './comum/copiar.ts';
import { comTaxa, deCentavos, deCentavosExato } from './comum/dinheiro.ts';
import { el, ICONE } from './comum/dom.ts';
import { esperar } from './comum/esperar.ts';
import { qr } from './comum/qr.ts';
import { selo, type Cor } from './comum/selo.ts';
import { telaQueBusca, type Fluxo, type Tela } from './fluxo.ts';

export interface Contexto {
  fluxo: Fluxo;
  casamento: Casamento;
  presenca: Presenca;
  /** Dito no alto do acerto a quem acabou de dar a palavra. */
  guardado?: string;
  /** O acerto ficou decidido, ou o valor chegou. */
  combinado(p: Presenca): void;
}

export const REPASSE = 'Todo esse valor é repassado ao restaurante. A gente não fica com nada.';
const dia = (d: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
/** O que uma cobrança pediria agora: não conta o Pix que a pessoa já avisou e a gente ainda vai conferir. */
const aCobrar = (c: Conta) => c.cobrar ?? c.falta;
export const faltaAcertar = (p: Presenca) => p.resposta === 'vou' && aCobrar(p.conta) > 0;

/** "2 adultos × R$ 119" e "1 criança × R$ 60". */
function linhas({ adultos, criancas }: Quantos, c: Casamento): [string, number][] {
  const l: [string, number][] = [];
  if (adultos) l.push([`${criancas ? `${adultos} ${adultos === 1 ? 'adulto' : 'adultos'}` : quantasPessoas(adultos)} × ${deCentavos(c.valor)}`, adultos * c.valor]);
  if (criancas) { const quem = `${criancas} ${criancas === 1 ? 'criança' : 'crianças'}`; l.push([c.crianca.valor ? `${quem} × ${deCentavos(c.crianca.valor)}` : quem, criancas * c.crianca.valor]); }
  return l;
}
/** A conta como numa notinha de restaurante: quem, vezes quanto, e o total. */
export function contaEscrita({ conta }: Pick<Presenca, 'conta'>, c: Casamento) {
  const parte = conta.pago > 0 && conta.falta > 0, quem: Quantos = parte && conta.faltam ? conta.faltam : conta, itens = linhas(quem, c), certa = itens.reduce((s, [, v]) => s + v, 0) === (parte ? conta.falta : conta.total);
  const linha = (nome: string, valor: string, classe = '') => el('div', { classe }, el('dt', {}, nome), el('dd', {}, valor));
  // quem pagou antes de um reajuste pagou outro valor: aí a multiplicação não fecha, e só o total interessa
  const mostrar = certa ? itens : [];
  return el('dl', { classe: 'notinha' },
    parte && linha('Já recebemos', deCentavos(conta.pago), 'notinha-pago'),
    ...mostrar.map(([nome, valor]) => linha(nome, valor ? deCentavos(valor) : 'não paga')),
    (parte || mostrar.length !== 1) && linha(parte ? 'Falta' : 'Total', deCentavos(parte ? conta.falta : conta.total), 'notinha-total'));
}
/** A conta numa frase, para as telas de pagar. */
const emFrase = (c: Casamento, conta: Conta) => { const l = linhas(conta.pago > 0 && conta.faltam ? conta.faltam : conta, c); return l.reduce((s, [, v]) => s + v, 0) === aCobrar(conta) ? juntarNomes(l.map(([t]) => t)) : ''; };

/** Em que pé está o acerto, do ponto de vista de quem vai. Enquanto houver valor a passar, a nota diz para onde ele vai. */
export function andamento(p: Presenca): { texto: string; nota: string; cor: Cor } | null {
  const { conta, pagamento, acerto, mes } = p;
  if (p.resposta !== 'vou' || !conta.total) return null;
  // saiu gente depois de pagar: o que passou a mais não é do restaurante
  const aMais = conta.pago - conta.total;
  if (!conta.falta) return { texto: 'Rodízio acertado', cor: 'bom', nota: aMais > 0 ? `Recebemos ${deCentavos(conta.pago)}. ${deCentavos(conta.total)} vão para o restaurante, e a gente combina com você a devolução de ${deCentavos(aMais)}.`
    : pagamento?.direto ? 'O valor já está com o restaurante. Obrigado.' : `Recebemos ${deCentavos(conta.pago || conta.total)} e vamos repassar tudo ao restaurante. Obrigado.` };
  if (pagamento?.estado === 'avisado') return { texto: `Pix de ${deCentavos(pagamento.total)} a caminho`, nota: 'A gente confere na conta e marca aqui. Você não precisa fazer mais nada.', cor: 'espera' };
  if (pagamento?.espera) return { texto: 'Pagamento em análise', nota: 'A operadora está conferindo e a gente marca aqui quando entrar. Não pague de novo.', cor: 'espera' };
  const quanto = deCentavos(conta.falta);
  if (acerto === 'depois') return { texto: mes ? `${quanto} em ${nomeDoMes(mes)}` : `${quanto} para passar depois`, nota: 'A gente chama você no WhatsApp quando chegar a hora.', cor: 'espera' };
  if (acerto === 'dia') return { texto: `${quanto} no dia, no restaurante`, nota: 'Você paga direto ao restaurante, no dia do casamento. Nada passa pela gente.', cor: 'espera' };
  return { texto: acerto ? `Falta passar ${quanto}` : `Falta combinar ${quanto}`, nota: conta.pago ? `Já recebemos ${deCentavos(conta.pago)}. O que falta é de quem entrou depois.` : 'Passe agora ou escolha o que fica melhor para você.', cor: 'parado' };
}

const aviso = (texto = '') => el('p', { classe: 'folha-falha', role: 'alert' }, texto);
/** O valor mudou, ou uma forma saiu do ar: busca tudo de novo e recomeça o acerto com a explicação na tela. */
async function recomecar(ctx: Contexto, recado: string): Promise<Tela | null> {
  [ctx.casamento, ctx.presenca] = await Promise.all([buscarCasamento(), verPresenca(ctx.presenca.codigo)]);
  if (faltaAcertar(ctx.presenca)) return telaAcerto(ctx, recado);
  ctx.combinado(ctx.presenca);
  return null;
}
async function refazer(ctx: Contexto, f: Falha, erro: HTMLElement) {
  if (f.atualizar && ctx.fluxo.aberto) {
    try { const tela = await recomecar(ctx, f.message); if (tela) ctx.fluxo.trocar(tela); return; } catch { /* fica com o que está na tela */ }
  }
  erro.textContent = f.message; erro.scrollIntoView({ block: 'nearest' });
}

export function telaAcerto(ctx: Contexto, recado = '', titulo = 'O acerto do rodízio'): Tela {
  return { id: 'acerto', passo: 'acerto', montar() {
    const { casamento: c, presenca: p, fluxo } = ctx, erro = aviso(recado), agora = c.formas.agora && (c.pix || !!c.cartao), visto = aCobrar(p.conta), dito = recado;
    recado = '';
    const escolher = (icone: Node, texto: string, nota: string, fazer: (b: HTMLButtonElement) => Promise<void>) => {
      const b = el('button', { classe: 'escolha', type: 'button', click: () => { erro.textContent = ''; void esperar(b, async () => { try { await fazer(b); } catch (x) { await refazer(ctx, comoFalha(x), erro); } }); } },
        icone, el('span', {}, el('b', { 'data-rotulo': true }, texto), el('small', {}, nota)), ICONE.ir());
      return b;
    };
    return {
      corpo: [
        !!ctx.guardado && el('p', { classe: 'guardado' }, selo({ texto: ctx.guardado, cor: 'bom' })),
        el('h2', { classe: 'tela-titulo' }, titulo),
        el('p', { classe: 'tela-nota' }, 'O casamento é por adesão: cada convidado paga o próprio rodízio'),
        !!dito && erro,
        contaEscrita(p, c),
        el('p', { classe: 'repasse' }, REPASSE),
        el('div', { classe: 'escolhas', role: 'group', 'aria-label': 'Como fica melhor para você' },
          el('p', { classe: 'legenda' }, 'Como fica melhor para você?'),
          agora && escolher(c.pix ? ICONE.pix() : ICONE.cartao(), 'Pagar agora', c.pix && c.cartao ? 'Por Pix ou cartão' : c.pix ? 'Por Pix, aqui mesmo' : 'Por cartão, no Mercado Pago', async () => {
            // o servidor anota a escolha junto com a cobrança: quem desistir no meio não perde o mês que já tinha combinado
            if (c.pix) await abrirPix(ctx, visto); else fluxo.ir(telaCartao(ctx));
          }),
          c.formas.depois && escolher(ICONE.calendario(), 'Passar o valor depois', 'Você escolhe o mês e a gente chama no WhatsApp', async () => { fluxo.ir(telaMes(ctx)); }),
          c.formas.dia && escolher(ICONE.prato(), 'Pagar no dia', 'Direto no restaurante, no dia do casamento', async () => { ctx.combinado(await acertar(p.codigo, 'dia')); })),
        !dito && erro,
        c.formas.depois && el('p', { classe: 'tela-miudo' }, `${deCentavos(c.valor)} por pessoa é o valor de hoje. Quem passa depois paga o valor do dia em que pagar, que o restaurante pode reajustar.`),
      ],
    };
  } };
}

export function telaMes(ctx: Contexto): Tela {
  let escolhido = ctx.presenca.acerto === 'depois' ? ctx.presenca.mes ?? '' : '';
  return { id: 'mes', passo: 'acerto', montar() {
    const { casamento: c, presenca: p } = ctx, meses = mesesParaAcertar(hoje(), c.prazo), erro = aviso();
    if (!meses.includes(escolhido)) escolhido = '';
    const rotulo = () => (escolhido ? `Combinar para ${nomeDoMes(escolhido).replace(/ de \d+$/, '')}` : 'Escolha um mês');
    const botao = el('button', { classe: 'botao', type: 'button', click: () => {
      if (!escolhido) { erro.textContent = 'Toque no mês que fica melhor para você'; return; }
      erro.textContent = '';
      void esperar(botao, async () => { try { ctx.combinado(await acertar(p.codigo, 'depois', escolhido)); } catch (x) { await refazer(ctx, comoFalha(x), erro); } });
    } }, rotulo());
    return {
      corpo: [
        el('h2', { classe: 'tela-titulo' }, 'Em que mês fica bom?'),
        el('p', { classe: 'tela-nota' }, `Quando chegar o mês, a gente chama você no WhatsApp para combinar ${deCentavos(aCobrar(p.conta))}.${c.prazo ? ` O valor precisa chegar até ${dia(c.prazo)}.` : ''}`),
        el('div', { classe: 'meses', role: 'radiogroup', 'aria-label': 'Mês para passar o valor' }, ...meses.map((m) => el('label', { classe: 'mes' },
          el('input', { type: 'radio', name: 'mes', value: m, checked: m === escolhido, 'aria-label': nomeDoMes(m), change: () => { escolhido = m; erro.textContent = ''; botao.textContent = rotulo(); } }),
          el('span', {}, nomeDoMes(m).replace(/ de \d+$/, ''), el('small', {}, m.slice(0, 4)))))),
        el('p', { classe: 'tela-miudo' }, `${REPASSE} Hoje são ${deCentavos(c.valor)} por pessoa, e o restaurante pode reajustar.`),
      ],
      pe: [erro, botao],
    };
  } };
}

/** Cria a cobrança só do que falta. `visto` é o valor que a pessoa tinha na tela: se ele mudou, o servidor não cobra e a gente mostra o novo antes. */
async function cobrarPix(ctx: Contexto, visto: number): Promise<Tela | null> {
  const p = await pagar(ctx.presenca, 'pix', visto);
  ctx.presenca = p;
  if (faltaAcertar(p) || p.pagamento?.estado === 'aberto') return telaPix(ctx);
  ctx.combinado(p);
  return null;
}
async function abrirPix(ctx: Contexto, visto: number, troca = false) {
  const tela = await cobrarPix(ctx, visto);
  if (tela && ctx.fluxo.aberto) { if (troca) ctx.fluxo.trocar(tela); else ctx.fluxo.ir(tela); }
}
/** Direto ao pagamento, para quem já viu a conta na própria página. */
export function telaPagar(ctx: Contexto): Tela {
  const visto = aCobrar(ctx.presenca.conta);
  return !ctx.casamento.pix ? telaCartao(ctx) : telaQueBusca(ctx.fluxo, 'Preparando o código', async () => {
    try { return await cobrarPix(ctx, visto); } catch (x) { const f = comoFalha(x); if (!f.atualizar) throw x; return recomecar(ctx, f.message); }
  });
}
/** No iPhone o toque ainda move o cursor depois do foco e do clique: a seleção só fica se vier logo em seguida. */
const selecionar = (e: Event) => { const t = e.currentTarget as HTMLTextAreaElement; setTimeout(() => t.setSelectionRange(0, t.value.length)); };

export function telaPix(ctx: Contexto): Tela {
  return { id: 'pix', passo: 'acerto', montar(fim) {
    const { casamento: c, presenca: p, fluxo } = ctx, g = p.pagamento, erro = aviso(), frase = emFrase(c, p.conta);
    if (!g?.pix) {
      const b = el('button', { classe: 'botao', type: 'button', click: () => void esperar(b, async () => { try { await abrirPix(ctx, aCobrar(p.conta), true); } catch (x) { await refazer(ctx, comoFalha(x), erro); } }) }, 'Gerar o código de novo');
      return { corpo: [el('h2', { classe: 'tela-titulo' }, 'O código não saiu'), el('p', { classe: 'tela-nota' }, 'O banco não respondeu a tempo. Nada foi cobrado, e a sua presença já está guardada.')], pe: [erro, b] };
    }
    const sozinho = g.meio === 'pix_asaas', codigo = g.pix;
    const chegou = (novo: Presenca) => {
      const novoPix = novo.pagamento?.codigo === g.codigo ? novo.pagamento.pix : null;
      // chegou, ou a pessoa avisou por outra tela, ou quem recebe está conferindo
      if (!faltaAcertar(novo) || novo.pagamento?.estado === 'pago') { ctx.presenca = novo; ctx.combinado(novo); }
      // a chave de quem recebe mudou com o código na tela
      else if (novoPix && novoPix !== codigo) { ctx.presenca = novo; fluxo.trocar(telaPix(ctx)); }
      // mudou o valor ou quem vai: este código pede outra conta. No Pix da chave a pessoa ainda pode ter pago por ele e precisa do botão para avisar
      else if (sozinho && aCobrar(novo.conta) !== aCobrar(p.conta)) void recomecar(ctx, 'A conta mudou. Confira antes de pagar.').then((tela) => { if (tela && !fim.aborted) fluxo.trocar(tela); }, () => { /* na próxima pergunta tenta de novo */ });
    };
    acompanhar(p.codigo, fim, chegou);
    const texto = el('textarea', { classe: 'pix-codigo', readonly: true, hidden: true, rows: 4, 'aria-label': 'Código do Pix', click: selecionar }, codigo);
    const copia = el('button', { classe: 'botao', type: 'button', click: async () => {
      const ok = await copiar(codigo);
      responder(copia, ok ? 'Código copiado' : 'Toque no código e copie');
      if (!ok) { texto.hidden = false; texto.scrollIntoView({ block: 'nearest' }); }
    } }, 'Copiar código do Pix');
    const fiz = el('button', { classe: 'botao botao-claro', type: 'button', click: () => void esperar(fiz, async () => { try { ctx.combinado(await avisei(p.codigo, g.codigo)); } catch (x) { erro.textContent = comoFalha(x).message; } }) }, 'Já fiz o Pix');
    return {
      corpo: [
        el('h2', { classe: 'tela-titulo tela-titulo-valor' }, 'Pix de ', el('span', {}, deCentavosExato(g.total))),
        el('p', { classe: 'tela-nota' }, `${frase ? `${frase}. ` : ''}${REPASSE}`),
        qr(codigo),
        el('p', { classe: 'tela-miudo tela-meio-certo' }, 'Copie o código e, no aplicativo do seu banco, escolha Pix copia e cola'),
        texto,
      ],
      pe: [erro, copia,
        sozinho ? el('p', { classe: 'esperando', role: 'status' }, el('span', { classe: 'agulha', 'aria-hidden': 'true' }), 'Quando o Pix cair, esta tela muda sozinha') : fiz,
        !!c.cartao && el('button', { classe: 'ligacao', type: 'button', click: () => fluxo.trocar(telaCartao(ctx)) }, 'Prefiro pagar com cartão')],
    };
  } };
}

function telaCartao(ctx: Contexto): Tela {
  return { id: 'cartao', passo: 'acerto', montar() {
    const { casamento: c, presenca: p, fluxo } = ctx, erro = aviso(), valor = aCobrar(p.conta), total = comTaxa(valor, c.cartao?.taxa ?? 0), frase = emFrase(c, p.conta);
    const b = el('button', { classe: 'botao', type: 'button', click: () => void esperar(b, async () => {
      try {
        const novo = await pagar(p, 'cartao', total);
        ctx.presenca = novo;
        if (!faltaAcertar(novo) && novo.pagamento?.estado !== 'aberto') return ctx.combinado(novo);
        if (!novo.pagamento?.ir) { erro.textContent = 'A página do cartão não abriu agora. Tente de novo em um minuto.'; return; }
        if (fluxo.aberto) location.href = novo.pagamento.ir;
      } catch (x) { await refazer(ctx, comoFalha(x), erro); }
    }) }, 'Ir para o pagamento');
    return {
      corpo: [
        el('h2', { classe: 'tela-titulo tela-titulo-valor' }, 'Cartão, ', el('span', {}, deCentavosExato(total))),
        el('p', { classe: 'tela-nota' }, `${frase ? `${frase} = ${deCentavos(valor)}. ` : ''}${total > valor ? `Com a taxa do cartão, ${deCentavosExato(total)}.` : ''}`),
        el('p', { classe: 'repasse' }, total > valor ? 'A taxa é da operadora do cartão. O valor do rodízio é repassado inteiro ao restaurante, e a gente não fica com nada.' : REPASSE),
        el('p', { classe: 'tela-nota' }, 'Você paga na página segura do Mercado Pago e depois volta para cá.'),
      ],
      pe: [erro, b, c.pix && el('button', { classe: 'ligacao', type: 'button', click: (e: MouseEvent) => { const l = e.currentTarget as HTMLButtonElement; void esperar(l, async () => { try { await abrirPix(ctx, valor, true); } catch (x) { await refazer(ctx, comoFalha(x), erro); } }); } }, 'Prefiro pagar com Pix')],
    };
  } };
}

export const ONDE = `${CASAMENTO.lugar}, ${CASAMENTO.endereco.replace('/', ', ')}`;
