// O lugar da pessoa, em /meu?c=CODIGO: confirma de novo, acerta o rodízio, muda quem vai ou avisa que não vem mais. É o link que os dois mandam no WhatsApp.
import './base.css';
import './confirmar.css';
import './lugar.css';
import { CASAMENTO } from '../compartilhado/casamento.js';
import { faltaAcertar, contaEscrita, telaAcerto, telaPagar, telaPix, type Contexto } from './acerto.ts';
import { acompanhar, buscarCasamento, comoFalha, desistir, esquecerMinha, guardarRascunho, lerMinhas, mudar, reconfirmar, verPresenca, type Pessoa, type Presenca } from './api.ts';
import { botaoDaAgenda, botaoGuardarLink, caixaDeRecado, cartaoDoAcerto, guardadoDe, resumoDoLugar } from './cartoes.ts';
import { deCentavos } from './comum/dinheiro.ts';
import { el } from './comum/dom.ts';
import { esperar } from './comum/esperar.ts';
import { arrumarNome, comoChamar } from './comum/nome.ts';
import { selo } from './comum/selo.ts';
import { botao, criarFluxo, DIA_E_HORA, type Tela } from './fluxo.ts';
import { criarMesa } from './mesa.ts';
import { assinatura } from './painel/assinatura.ts';
import { FALTA_NOME, linhaDoNome, listaDeQuem, nomeVale } from './quem.ts';

document.documentElement.classList.add('js');
const corpo = document.querySelector<HTMLElement>('.lugar-corpo')!, fala = document.querySelector<HTMLElement>('#fala')!, mesa = criarMesa(DIA_E_HORA);
document.querySelector('.fluxo-mesa')!.append(mesa.raiz);

/** O cartão é pago fora daqui. O Mercado Pago devolve a pessoa com o número e a situação no endereço. */
interface Volta { numero: string; como: 'pagando' | 'recusou' | 'desistiu' }
const q = new URLSearchParams(location.search), numero = ['payment_id', 'collection_id'].map((k) => q.get(k) ?? '').find((v) => /^\d+$/.test(v)) ?? '', situacao = q.get('status') ?? q.get('collection_status');
const chegou: Volta | null = situacao === null ? null : { numero, como: ['approved', 'in_process', 'pending'].includes(situacao) ? 'pagando' : situacao === 'rejected' ? 'recusou' : 'desistiu' };
const minhas = lerMinhas(), codigo = (q.get('c') ?? (minhas.length === 1 ? minhas[0].codigo : '')).toUpperCase().replace(/[^A-Z0-9]/g, '');
/** O endereço fica limpo para guardar. A volta do cartão vai no histórico: a página recarregada continua sabendo dela. */
let volta = chegou ?? (history.state as { volta?: Volta } | null)?.volta ?? null;
const lembrarVolta = (v: Volta | null) => { volta = v; history.replaceState({ volta }, '', codigo ? `/meu?c=${codigo}` : '/meu'); };
lembrarVolta(volta);

const fluxo = criarFluxo({ rotulo: 'O seu lugar', costurada: false, aoFechar: () => desenhar() });
const ctx: Contexto = { fluxo, casamento: null!, presenca: null!, combinado(p) { ctx.presenca = p; lembrarVolta(null); if (fluxo.aberto) fluxo.fechar(); else desenhar(); depois('acerto', 'Combinado'); } };
/** Quando a tela de cima termina de fechar, a leitura continua de onde a mudança apareceu. */
const depois = (parte: string, dizer: string) => setTimeout(() => { corpo.querySelector<HTMLElement>(`[data-parte="${parte}"]`)?.focus({ preventScroll: true }); fala.textContent = dizer; }, 320);
const abrir = (tela: Tela) => { const p = ctx.presenca; fluxo.mesa.por(p.pessoas.map((x) => x.nome)); fluxo.mesa.guardar(true); fluxo.abrir(tela); };

const nota = (texto: string) => el('p', { classe: 'tela-nota' }, texto);
const titulo = (texto: string) => el('h1', { classe: 'tela-titulo', tabindex: -1, 'data-parte': 'alto' }, texto);
const subtitulo = (texto: string, parte: string) => el('h2', { classe: 'tela-titulo lugar-titulo', tabindex: -1, 'data-parte': parte }, texto);
const falhou = () => el('p', { classe: 'folha-falha', role: 'alert' });
const muitos = () => ctx.presenca.pessoas.length > 1;

/* ---------- continua de pé ---------- */
const RECENTE = 7 * 86_400_000;
function dePe(p: Presenca) {
  const quando = typeof p.reconfirmou === 'string' ? new Date(p.reconfirmou) : null, recente = !!quando && Date.now() - quando.getTime() < RECENTE, erro = falhou();
  const dia = quando && new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Fortaleza' }).format(quando);
  const laco = el('img', { classe: 'lugar-laco', src: '/arte/laco-vinho.webp', alt: '', width: 560, height: 458 });
  if (recente) return el('section', { classe: 'de-pe de-pe-sim' }, laco, subtitulo('Combinado', 'de-pe'), nota(`${muitos() ? 'Vocês confirmaram' : 'Você confirmou'} de novo em ${dia}. A gente conta com ${muitos() ? 'vocês' : 'você'}.`));
  const b = botao(muitos() ? 'Sim, contem com a gente' : 'Sim, contem comigo', () => {
    erro.textContent = '';
    void esperar(b, async () => { try { ctx.presenca = await reconfirmar(p.codigo); } catch (x) { erro.textContent = comoFalha(x).message; return; } desenhar(); depois('de-pe', 'Combinado'); });
  });
  return el('section', { classe: 'de-pe' }, laco, subtitulo('Continua de pé?', 'de-pe'),
    nota(`Se nada mudou, confirme com um toque. É assim que a gente sabe que pode contar com ${muitos() ? 'vocês' : 'você'}.${dia ? ` A última vez foi em ${dia}.` : ''}`), erro, b);
}

/* ---------- o acerto ---------- */
/** Logo depois do cartão a operadora ainda está avisando: por um tempo a página não oferece pagar de novo. */
let esperando = volta?.como === 'pagando';
if (esperando) setTimeout(() => { esperando = false; if (!fluxo.aberto) desenhar(); }, 90_000);
function oAcerto(p: Presenca): Node | false {
  const c = ctx.casamento, falta = faltaAcertar(p), agora = c.formas.agora && (c.pix || !!c.cartao), outro = c.formas.depois || c.formas.dia, combinou = p.acerto === 'depois' || p.acerto === 'dia';
  if (!p.conta.total) return false;
  if (volta?.como === 'pagando' && falta && esperando && !p.pagamento?.espera) return el('section', { classe: 'lugar-parte' }, subtitulo('O acerto do rodízio', 'acerto'),
    el('div', { classe: 'combinado' }, selo({ texto: 'Confirmando o pagamento', cor: 'espera' }), el('p', {}, 'O Mercado Pago está avisando a gente. Esta página muda sozinha em instantes, não pague de novo.')));
  return el('section', { classe: 'lugar-parte' }, subtitulo('O acerto do rodízio', 'acerto'),
    !!volta && falta && el('p', { classe: 'folha-falha', role: 'status' }, volta.como === 'recusou' ? `O cartão não passou e nada foi cobrado. Tente outro cartão${c.pix ? ' ou pague por Pix' : ''}.` : volta.como === 'desistiu' ? 'O pagamento não foi concluído e nada foi cobrado.' : 'O Mercado Pago ainda não respondeu. Se você já pagou, espere um pouco: esta página muda quando ele responder.'),
    contaEscrita(p, c), cartaoDoAcerto(p),
    falta && agora && botao(`Passar ${deCentavos(p.conta.cobrar ?? p.conta.falta)} agora`, () => abrir(telaPagar(ctx))),
    falta && outro && botao(combinou ? 'Mudar o que combinei' : 'Escolher outro jeito', () => abrir(telaAcerto(ctx)), agora ? 'ligacao' : 'botao'),
    // tocou em "Já fiz o Pix" antes da hora
    !falta && p.pagamento?.estado === 'avisado' && !!p.pagamento.pix && botao('Ainda não fiz o Pix, ver o código', () => abrir(telaPix(ctx)), 'ligacao'));
}

/* ---------- mudar quem vai ---------- */
const telaMudar = (): Tela => {
  const p = ctx.presenca, c = ctx.casamento, eram = p.pessoas.length;
  let nome = p.nome, pessoas: Pessoa[] = p.pessoas.slice(1);
  return { id: 'mudar', montar() {
    const erro = falhou(), rotulo = () => (pessoas.length ? `Guardar, somos ${pessoas.length + 1}` : 'Guardar, vou só eu');
    const l = linhaDoNome(nome, (v) => { nome = v; fluxo.mesa.por([nome, ...pessoas.map((x) => x.nome)]); }, () => guardar());
    const b = botao(rotulo(), () => guardar());
    const lista = listaDeQuem({ primeiro: () => nome, pessoas, casamento: { crianca: c.crianca, maximo: c.aberta ? Math.max(c.maximo, eram) : eram }, mesa: fluxo.mesa, seguir: () => guardar(), mudou: (l) => { pessoas = l; b.textContent = rotulo(); },
      ...(c.aberta ? {} : { cheia: 'As confirmações encerraram. Para vir mais alguém, fale com a gente.' }) });
    function guardar() {
      if (!nomeVale(nome)) return l.reclamar(FALTA_NOME);
      const junto = lista.conferir();
      if (!junto) return;
      erro.textContent = '';
      void esperar(b, async () => {
        try { ctx.presenca = await mudar(p.codigo, [{ nome: arrumarNome(nome), crianca: false }, ...junto], ctx.presenca.recado); } catch (x) { const f = comoFalha(x); if (f.campo === 'nome') l.reclamar(f.message); else erro.textContent = f.message; return; }
        fluxo.fechar(); depois('quem', 'Guardado');
      });
    }
    return { corpo: [el('h2', { classe: 'tela-titulo' }, 'Quem vai'), nota('Corrija um nome, some alguém ou tire quem não vem mais'), l.raiz, lista.raiz,
      p.conta.pago > 0 && el('p', { classe: 'tela-miudo' }, 'Se tirar alguém que já acertou, fale com a gente sobre o valor.')], pe: [erro, b] };
  } };
};

/* ---------- não vai mais ---------- */
const telaDesistir = (): Tela => ({ id: 'desistir', montar() {
  const p = ctx.presenca, erro = falhou(), recado = el('textarea', { rows: 3, maxlength: 500, placeholder: 'Um recado para nós dois, se quiser', 'aria-label': 'Recado para nós dois, se quiser' });
  const b = botao(muitos() ? 'Avisar que não vamos mais' : 'Avisar que não vou mais', () => void esperar(b, async () => {
    erro.textContent = '';
    try { ctx.presenca = await desistir(p.codigo, recado.value.trim()); } catch (x) { erro.textContent = comoFalha(x).message; return; }
    fluxo.mesa.guardar(false); fluxo.fechar(); scrollTo({ top: 0 }); depois('alto', 'Obrigado por avisar');
  }));
  return { corpo: [el('h2', { classe: 'tela-titulo' }, 'Vamos sentir a sua falta'), nota(muitos() ? `A gente desfaz os ${p.pessoas.length} lugares. Se só uma pessoa não vem, dá para mudar quem vai.` : 'A gente desfaz o seu lugar. Se mudar de ideia depois, é só voltar aqui.'),
    p.conta.pago > 0 && nota('Sobre o valor que você já passou, a gente fala com você.'), el('div', { classe: 'campo' }, recado)],
  pe: [erro, b, botao('Continuar com o meu lugar', () => fluxo.fechar(), 'ligacao')] };
} });
/** A palavra é dada de novo no site, com o gesto dele. O que já se sabe vai junto. */
function voltarAtras(p: Presenca) { guardarRascunho({ nome: p.nome, whatsapp: '', pessoas: p.pessoas.slice(1), recado: p.recado, codigo: p.codigo }); location.href = '/?confirmar'; }

/* ---------- a página ---------- */
let desenhado = '';
function desenhar() {
  const p = ctx.presenca, vai = p.resposta === 'vou', c = ctx.casamento;
  desenhado = JSON.stringify(p);
  soRecado(false);
  mesa.por(vai ? p.pessoas.map((x) => x.nome) : [p.nome]); mesa.guardar(vai);
  if (!vai) return corpo.replaceChildren(titulo('Obrigado por avisar'), nota(`${comoChamar(p.nome)}, vamos levar você no coração`), ...(p.conta.pago > 0 ? [nota('Sobre o valor que você já passou, a gente fala com você.')] : []),
    c.aberta && c.recebe ? botao('Mudei de ideia, eu vou', () => voltarAtras(p)) : nota('Se mudar de ideia, fale com a gente.'));
  const traco = assinatura(p.assinatura, p.nome);
  corpo.replaceChildren(...[
    titulo(guardadoDe(p.pessoas.length)), nota(`${comoChamar(p.nome)}, a gente espera por ${muitos() ? 'vocês' : 'você'}`),
    // quem acabou de voltar do pagamento quer saber dele primeiro
    ...(volta || p.pagamento?.espera ? [oAcerto(p), dePe(p)] : [dePe(p), oAcerto(p)]),
    el('section', { classe: 'lugar-parte' }, subtitulo('Quem, quando e onde', 'quem'), resumoDoLugar(p), botao('Mudar quem vai', () => abrir(telaMudar()), 'botao botao-claro')),
    el('section', { classe: 'lugar-parte' }, botaoDaAgenda(p, 'botao botao-claro'), botaoGuardarLink(p), caixaDeRecado(p, (novo) => { ctx.presenca = novo; })),
    !!traco && (() => { traco.append(el('figcaption', {}, 'A palavra que você deu')); return traco; })(),
    botao(muitos() ? 'Não vamos mais conseguir ir' : 'Não vou mais conseguir ir', () => abrir(telaDesistir()), 'ligacao lugar-desistir'),
  ].filter((n) => n instanceof Node));
  vigiar();
}
/** Enquanto não há lugar para mostrar, a toalha leva o nome dos dois. */
function soRecado(sim: boolean) {
  document.querySelector('.lugar-pagina')!.classList.toggle('lugar-so', sim);
  mesa.lembranca.replaceChildren(...(sim ? [el('p', { classe: 'lugar-noivos' }, CASAMENTO.noivos), el('p', { classe: 'mesa-data' }, DIA_E_HORA)] : []));
}
const recadoSo = (t: string, texto: string, ...mais: Node[]) => { soRecado(true); corpo.replaceChildren(titulo(t), nota(texto), ...mais); };

function semCodigo() {
  const inicio = el('a', { classe: 'botao', href: '/?confirmar' }, 'Confirmar presença');
  if (!minhas.length) return recadoSo('Qual é o seu lugar?', 'Abra esta página pelo link que a gente mandou. Se você ainda não confirmou, é por aqui.', inicio);
  recadoSo('De quem é o lugar?', 'Quem já confirmou neste aparelho', el('ul', { classe: 'escolhas' }, ...minhas.map((m) => el('li', {}, el('a', { classe: 'botao botao-claro', href: `/meu?c=${m.codigo}` }, m.nome)))));
}
async function comecar() {
  soRecado(true);
  corpo.replaceChildren(el('div', { classe: 'buscando', role: 'status' }, el('span', { classe: 'agulha', 'aria-hidden': 'true' }), el('p', {}, 'Procurando o seu lugar')));
  try { [ctx.casamento, ctx.presenca] = await Promise.all([buscarCasamento(), verPresenca(codigo, volta?.numero)]); } catch (x) {
    const f = comoFalha(x);
    if (f.status === 404) { esquecerMinha(codigo); return recadoSo('Não achei este lugar', 'Confira se o link chegou inteiro, ou fale com a gente.', el('a', { classe: 'botao', href: '/' }, 'Ir para o começo')); }
    return recadoSo(f.status ? 'Não deu certo agora' : 'Sem conexão agora', f.status ? f.message : 'Confira a internet e tente de novo', botao('Tentar de novo', () => void comecar()));
  }
  desenhar();
}
/** O dinheiro pode chegar com a página aberta. */
let vigia: AbortController | null = null, vista = Date.now();
function receber(novo: Presenca) {
  if (fluxo.aberto || JSON.stringify(novo) === desenhado) return;
  const tinha = ctx.presenca.conta.falta;
  ctx.presenca = novo;
  if (tinha && !novo.conta.falta) { lembrarVolta(null); fala.textContent = 'O valor chegou. Rodízio acertado'; }
  desenhar();
}
function vigiar() {
  const { conta, pagamento: g } = ctx.presenca, vale = conta.falta > 0 && (volta?.como === 'pagando' || !!g?.espera || (g?.estado === 'aberto' && g.meio !== 'pix'));
  if (vale === !!vigia) return;
  vigia?.abort(); vigia = null;
  if (vale) { vigia = new AbortController(); void acompanhar(codigo, vigia.signal, receber, { pagamento: volta?.numero }).agora(); }
}
// quem volta para esta aba depois de um tempo vê como as coisas estão agora
document.addEventListener('visibilitychange', () => { if (document.hidden || vigia || !ctx.presenca || Date.now() - vista < 30_000) return; vista = Date.now(); verPresenca(codigo).then(receber, () => { /* fica o que já estava na tela */ }); });

if (codigo) void comecar(); else semCodigo();
