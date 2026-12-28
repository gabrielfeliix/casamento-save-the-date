// A confirmação de presença, igual nos dois sites. Quem confirma diz o nome e quem vem junto, faz o gesto do site, se ele tiver um, e só então combina o rodízio.
import './base.css';
import './confirmar.css';
import { juntarNomes, lerWhatsapp } from '../compartilhado/casamento.js';
import { telaAcerto, type Contexto } from './acerto.ts';
import { faltaAcertar } from './andamento.ts';
import { buscarCasamento, comoFalha, confirmar, esquecerMinha, esquecerRascunho, Falha, guardarMinha, guardarRascunho, lerMinhas, lerRascunho, recusar, verPresenca, type Casamento, type Pessoa, type Presenca, type Rascunho, type Site } from './api.ts';
import { botaoDaAgenda, botaoGuardarLink, caixaDeRecado, cartaoDoAcerto, guardadoDe, resumoDoLugar } from './cartoes.ts';
import { el } from './comum/dom.ts';
import { esperar } from './comum/esperar.ts';
import { arrumarNome, comoChamar } from './comum/nome.ts';
import { botao, criarFluxo, telaQueBusca, type Fluxo, type Tela } from './fluxo.ts';
import { etapas, type Passo } from './passos.ts';
import { FALTA_NOME, linhaDoNome, linhaDoWhatsapp, listaDeQuem, nomeVale, reclamarWhatsapp } from './quem.ts';

export type { Pessoa, Presenca };
/** Quem já confirmou neste aparelho, para o site trocar o botão por um caminho até `/meu?c=`. */
export { lerMinhas };

/** Onde aparecer `{nome}` entra o primeiro nome de quem confirma; em `{quem}`, os de todos que vão; `{voces}` vira "você" ou "vocês", e `{guardado}`, "Seu lugar está guardado" ou "Seus lugares estão guardados". */
export interface Textos {
  nome: string; nomeNota: string;
  whatsapp: string; whatsappNota: string;
  junto: string; juntoNota: string;
  /** `gestoPasso` é o nome curto dele no caminho lá em cima. */
  gesto: string; gestoNota: string; gestoPasso: string;
  acerto: string;
  pronto: string; prontoNota: string;
  recusar: string; recusarNota: string;
  recusou: string; recusouNota: string;
}
const TEXTOS: Textos = {
  nome: 'Como é o seu nome?', nomeNota: 'É com ele que a gente guarda o seu lugar',
  whatsapp: 'E o seu WhatsApp?', whatsappNota: 'É por ele que a gente fala com você até o dia da festa. Só nós dois vemos.',
  junto: 'Quem vem com você?', juntoNota: 'Cada nome é um lugar que a gente guarda. Se for só você, é só seguir.',
  gesto: 'Agora, a sua palavra', gestoNota: '{quem}, a gente conta com {voces}', gestoPasso: 'O seu sim',
  acerto: 'O acerto do rodízio',
  pronto: '{guardado}', prontoNota: '{nome}, a gente espera por {voces}',
  recusar: 'Vamos sentir a sua falta', recusarNota: 'Obrigado por avisar a gente. Se quiser, deixe um recado.',
  recusou: 'Obrigado por avisar', recusouNota: '{nome}, vamos levar você no coração. Se mudar de ideia, é só voltar aqui.',
};

export interface OpcoesConfirmacao {
  origem: Site;
  /** Quem foi convidado, quando o site já sabe: o campo do nome chega preenchido. */
  nome?: string;
  /** O gesto que marca a presença neste site, se ele tiver um: vira mais um passo. Sem gesto, o botão de "Quem vai" já guarda a presença. Resolve quando a pessoa termina; `fim` avisa que ela voltou ou fechou. */
  gesto?(palco: HTMLElement, quem: { nome: string; pessoas: Pessoa[] }, fim: AbortSignal): Promise<{ assinatura?: string }>;
  /** Desenha a lembrança no último passo, no meio da página e na largura dela. Se deixar vazio, o lugar dela some. */
  lembranca(palco: HTMLElement, presenca: Presenca): void | Promise<void>;
  /** Para o site mostrar os personagens em cada passo: `palco` é a toalha ao lado da pergunta, o mesmo do começo ao fim. Só aparece na tela grande. */
  aoPasso?(passo: Passo, palco: HTMLElement): void;
  textos?: Partial<Textos>;
}

let opcoes: OpcoesConfirmacao, fluxo: Fluxo | null = null, t: Textos = TEXTOS;
let casamento: Casamento | null = null, presenca: Presenca | null = null, escrito: Rascunho = lerRascunho();
/** O gesto já feito. Se a internet cair na hora de guardar, ninguém precisa repetir. */
let feito: { assinatura?: string } | null = null;
/** O que o servidor já tem: voltar e seguir sem mudar nada não grava de novo. */
let gravado = '';

/** A página recarregou com a confirmação aberta (é o que o celular faz com quem foi ao aplicativo do banco), ou o endereço pede: o site chama `abrirConfirmacao` logo ao abrir. */
export const deveRetomar = () => (history.state as { folha?: unknown } | null)?.folha === 'presenca' || new URLSearchParams(location.search).has('confirmar');

const lembrarEscrito = (mais: Partial<Rascunho>) => { escrito = { ...escrito, ...mais }; guardarRascunho(escrito); };
const todos = (): Pessoa[] => [{ nome: arrumarNome(escrito.nome), crianca: false }, ...escrito.pessoas];
function trocarNomes(texto: string) {
  const nomes = todos().map((p) => comoChamar(p.nome)), quem = nomes.length > 4 ? [...nomes.slice(0, 3), `mais\u00a0${nomes.length - 3}`] : nomes;
  return texto.replaceAll('{nome}', nomes[0]).replaceAll('{quem}', juntarNomes(quem)).replaceAll('{voces}', nomes.length > 1 ? 'vocês' : 'você').replaceAll('{guardado}', guardadoDe(nomes.length));
}
const titulo = (texto: string) => el('h2', { classe: 'tela-titulo' }, trocarNomes(texto));
const nota = (texto: string) => !!texto && el('p', { classe: 'tela-nota' }, trocarNomes(texto));
const porCima = (texto: string) => el('p', { classe: 'folha-falha', role: 'alert' }, texto);
/** No celular, abrir o teclado sem a pessoa pedir esconderia metade da tela logo na chegada. */
const comTeclado = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- quem vai ---------- */
const telaNome = (reclamacao = ''): Tela => {
  let primeira = true;
  return { id: 'nome', passo: 'nome', montar() {
    const seguir = () => { if (!nomeVale(l.entrada.value)) return l.reclamar(FALTA_NOME); lembrarEscrito({ nome: arrumarNome(l.entrada.value) }); fluxo!.ir(telaWhatsapp()); };
    const l = linhaDoNome(escrito.nome, (v) => lembrarEscrito({ nome: v }), seguir), chegando = primeira;
    primeira = false;
    if (reclamacao) { const r = reclamacao; reclamacao = ''; setTimeout(() => l.reclamar(r)); }
    return { corpo: [titulo(t.nome), nota(t.nomeNota), l.raiz], foco: !chegando || comTeclado() ? l.entrada : null,
      pe: [botao('Seguir', seguir), botao('Não vou conseguir ir', () => fluxo!.ir(telaRecusar()), 'ligacao')] };
  } };
};
const telaWhatsapp = (reclamacao = ''): Tela => ({ id: 'whatsapp', passo: 'whatsapp', montar() {
  const seguir = () => { const n = lerWhatsapp(l.entrada.value); if (!n) return l.reclamar(reclamarWhatsapp(l.entrada.value)); lembrarEscrito({ whatsapp: n }); fluxo!.ir(telaJunto()); };
  const l = linhaDoWhatsapp(escrito.whatsapp, (v) => lembrarEscrito({ whatsapp: v }), seguir);
  if (reclamacao) { const r = reclamacao; reclamacao = ''; setTimeout(() => l.reclamar(r)); }
  return { corpo: [titulo(t.whatsapp), nota(t.whatsappNota), l.raiz], pe: [botao('Seguir', seguir)], foco: l.entrada };
} });
const telaJunto = (reclamacao = ''): Tela => ({ id: 'junto', passo: 'junto', montar(fim) {
  const erro = porCima(reclamacao); reclamacao = '';
  const seguir = () => {
    const pessoas = lista.conferir();
    if (!pessoas) return;
    lembrarEscrito({ pessoas }); erro.textContent = '';
    if (opcoes.gesto && !feito) return fluxo!.ir(telaGesto());
    // sem gesto, ou com a palavra já dada: guarda aqui mesmo e segue para o rodízio
    void esperar(b, async () => {
      guardando.hidden = false;
      try { await gravar(); if (!fim.aborted) fluxo!.ir(depoisDeGuardar()); } catch (x) { if (!fim.aborted) mostrarFalha(comoFalha(x), erro); } finally { guardando.hidden = true; }
    }, 'Guardando o seu lugar');
  };
  const guardando = el('p', { classe: 'so-leitor', role: 'status', hidden: true }, 'Guardando o seu lugar');
  const rotulo = () => { const n = escrito.pessoas.length, quem = n ? `somos ${n + 1}` : 'vou só eu'; return opcoes.gesto && !feito ? quem[0].toUpperCase() + quem.slice(1) : `Confirmar, ${quem}`; }, b = botao(rotulo(), () => seguir());
  const lista = listaDeQuem({ primeiro: () => escrito.nome, pessoas: escrito.pessoas, casamento: casamento ?? { maximo: 8, crianca: { ate: 0, valor: 0 } }, mudou: (pessoas) => { lembrarEscrito({ pessoas }); b.textContent = rotulo(); }, seguir });
  return { corpo: [titulo(t.junto), nota(t.juntoNota), lista.raiz], pe: [erro, guardando, b] };
} });

/* ---------- o gesto ---------- */
/** O servidor sabe em que campo está o problema: a pessoa volta para ele, com o que escreveu. */
function mostrarFalha(f: Falha, erro: HTMLElement) {
  if (f.campo === 'nome') return fluxo!.trocar(telaNome(f.message));
  if (f.campo === 'whatsapp') return fluxo!.trocar(telaWhatsapp(f.message));
  if (f.campo === 'pessoas') return fluxo!.trocar(telaJunto(f.message));
  erro.textContent = f.message;
}
async function gravar() {
  const pessoas = todos(), dados = { origem: opcoes.origem, codigo: escrito.codigo, nome: pessoas[0].nome, whatsapp: lerWhatsapp(escrito.whatsapp) || escrito.whatsapp, pessoas, recado: escrito.recado, ...(feito?.assinatura ? { assinatura: feito.assinatura } : {}) };
  const cara = JSON.stringify([dados.nome, dados.whatsapp, dados.pessoas, dados.assinatura]);
  if (presenca?.resposta === 'vou' && cara === gravado) return;
  presenca = await confirmar(dados);
  gravado = cara;
  lembrarEscrito({ codigo: presenca.codigo });
  guardarMinha(presenca);
}
const telaGesto = (): Tela => ({ id: 'gesto', passo: 'gesto', montar(fim) {
  const palco = el('div', { classe: 'gesto-palco' }), recado = el('div', { classe: 'gesto-recado' });
  const guardar = async () => {
    recado.replaceChildren(el('p', { classe: 'esperando', role: 'status' }, el('span', { classe: 'agulha', 'aria-hidden': 'true' }), 'Guardando o seu lugar'));
    try { await gravar(); if (!fim.aborted) fluxo!.trocar(depoisDeGuardar()); } catch (x) {
      if (fim.aborted) return;
      const erro = porCima('');
      mostrarFalha(comoFalha(x), erro);
      if (!erro.textContent) return;
      const b = botao('Tentar de novo', () => void guardar());
      recado.replaceChildren(erro, b); b.focus({ preventScroll: true });
    }
  };
  const quem = { nome: escrito.nome, pessoas: todos() };
  void (async () => {
    // a cena do site pode falhar num aparelho antigo: ninguém fica sem confirmar por causa dela
    try { feito = await opcoes.gesto!(palco, quem, fim); } catch (e) {
      if (fim.aborted) return;
      console.error('o gesto falhou', e);
      await new Promise<void>((ok) => { palco.replaceChildren(botao('Eu vou, podem contar comigo', () => ok())); });
      feito = {};
    }
    if (!fim.aborted) await guardar(); else feito = null;
  })();
  return { corpo: [el('div', { classe: 'gesto-topo' }, titulo(t.gesto), nota(t.gestoNota)), palco, recado] };
} });

/* ---------- o acerto ---------- */
const contexto = (): Contexto => ({ fluxo: fluxo!, casamento: casamento!, presenca: presenca!, guardado: guardadoDe(presenca!.pessoas.length), combinado(p) { presenca = p; if (fluxo!.aberto) fluxo!.trocar(telaPronto()); } });
function depoisDeGuardar(): Tela {
  if (!faltaAcertar(presenca!)) return telaPronto();
  if (casamento) return telaAcerto(contexto(), '', t.acerto);
  return telaQueBusca(fluxo!, 'Só um instante', async () => { casamento = await buscarCasamento(); return telaAcerto(contexto(), '', t.acerto); }, 'acerto');
}

/* ---------- pronto ---------- */
const telaPronto = (reaberta = false): Tela => ({ id: 'pronto', passo: 'pronto', final: true, montar() {
  const p = presenca!, lugar = el('div', { classe: 'tela-lembranca' }), espera = el('p', { classe: 'lembranca-espera', role: 'status' }, el('span', { classe: 'agulha', 'aria-hidden': 'true' }), 'Preparando a sua lembrança');
  lugar.append(espera);
  // o site desenha no lugar da espera; se não desenhar nada, não fica um buraco no meio da página
  void Promise.resolve().then(() => opcoes.lembranca(lugar, p)).catch((e) => console.error('a lembrança falhou', e)).finally(() => { if (espera.isConnected || !lugar.childElementCount) lugar.remove(); });
  return {
    corpo: [
      titulo(t.pronto), nota(t.prontoNota),
      lugar,
      cartaoDoAcerto(p),
      resumoDoLugar(p),
      botaoDaAgenda(p), botaoGuardarLink(p),
      caixaDeRecado(p, (novo) => { presenca = novo; lembrarEscrito({ recado: novo.recado }); }),
      el('p', { classe: 'tela-miudo tela-meio-certo' }, 'Se algo mudar, ', el('a', { classe: 'ligacao', href: `/meu?c=${p.codigo}` }, 'avise a gente por aqui')),
      reaberta && botao('Confirmar outra pessoa neste aparelho', () => { comecarOutra(); fluxo!.trocar(telaNome()); }, 'ligacao'),
    ],
  };
} });

/* ---------- não vai ---------- */
const telaRecusar = (): Tela => ({ id: 'recusar', montar() {
  const erro = porCima(''), l = linhaDoNome(escrito.nome, (v) => lembrarEscrito({ nome: v }), () => recado.focus());
  const recado = el('textarea', { rows: 3, maxlength: 500, placeholder: 'Um recado para nós dois, se quiser', 'aria-label': 'Recado para nós dois, se quiser', input: () => lembrarEscrito({ recado: recado.value }) });
  recado.value = escrito.recado;
  const b = botao('Avisar que não vou', () => {
    if (!nomeVale(l.entrada.value)) return l.reclamar(FALTA_NOME);
    erro.textContent = '';
    void esperar(b, async () => {
      const nome = arrumarNome(l.entrada.value);
      try { presenca = await recusar({ origem: opcoes.origem, codigo: escrito.codigo, nome, whatsapp: lerWhatsapp(escrito.whatsapp) || undefined, recado: recado.value.trim() }); lembrarEscrito({ nome, codigo: presenca.codigo }); guardarMinha(presenca); gravado = ''; fluxo!.trocar(telaRecusou()); } catch (x) { const f = comoFalha(x); if (f.campo === 'nome') l.reclamar(f.message); else erro.textContent = f.message; }
    });
  });
  return { corpo: [titulo(t.recusar), nota(t.recusarNota), l.raiz, el('div', { classe: 'campo' }, recado)], pe: [erro, b] };
} });
const telaRecusou = (): Tela => ({ id: 'recusou', final: true, montar: () => ({
  corpo: [titulo(t.recusou), nota(t.recusouNota)],
  pe: [botao('Fechar', () => fluxo!.fechar()), botao('Mudei de ideia, eu vou', () => { feito = null; fluxo!.trocar(telaNome()); }, 'ligacao')],
}) });

/* ---------- telas de passagem ---------- */
const telaFechada = (c: Casamento): Tela => ({ id: 'fechada', final: true, montar: () => ({
  corpo: c.recebe ? [titulo('As confirmações encerraram'), nota('Se você ainda quer estar com a gente nesse dia, fale com um de nós dois.')]
    : [titulo('A confirmação abre em breve'), nota('Volte daqui a alguns dias para guardar o seu lugar. A gente quer muito você lá.')],
  pe: [botao('Fechar', () => fluxo!.fechar())],
}) });

function comecarOutra() { const de = presenca?.nome; esquecerRascunho(); escrito = { ...lerRascunho(), nome: opcoes.nome && opcoes.nome !== de ? opcoes.nome : '' }; presenca = null; feito = null; gravado = ''; }
/** Quem já confirmou aqui não recomeça do zero: continua do ponto em que parou. */
function daqui(p: Presenca): Tela {
  presenca = p;
  lembrarEscrito({ codigo: p.codigo, nome: p.nome, pessoas: p.pessoas.slice(1), recado: p.recado });
  if (p.resposta !== 'vou') return telaNome();
  feito = {};
  return !p.acerto && faltaAcertar(p) ? telaAcerto(contexto(), '', t.acerto) : telaPronto(true);
}

export function abrirConfirmacao(o: OpcoesConfirmacao) {
  if (fluxo?.aberto) return;
  opcoes = o; t = { ...TEXTOS, ...o.textos };
  fluxo ??= criarFluxo({ rotulo: 'Confirmar presença', caminho: etapas(o.gesto && t.gestoPasso), aoPasso: (passo, cena) => { try { opcoes.aoPasso?.(passo, cena); } catch (e) { console.error('a cena falhou', e); } } });
  if (o.nome && !escrito.nome) escrito = { ...escrito, nome: o.nome };
  const retomada = (history.state as { folha?: unknown } | null)?.folha === 'presenca', codigo = escrito.codigo ?? lerMinhas()[0]?.codigo;
  const noAr = buscarCasamento().then((c) => { casamento = c; return c; });
  if (codigo) {
    fluxo.abrir(telaQueBusca(fluxo, 'Procurando o seu lugar', async () => {
      const [c, p] = await Promise.all([casamento ?? noAr.catch(() => buscarCasamento()), verPresenca(codigo).catch((x) => { if (x instanceof Falha && x.status === 404) { esquecerMinha(codigo); comecarOutra(); return null; } throw x; })]);
      casamento = c;
      if (p) return daqui(p);
      return c.recebe && c.aberta ? telaNome() : telaFechada(c);
    }), retomada);
    return;
  }
  // a primeira pergunta não espera a internet; se a confirmação estiver fechada, a tela diz antes de a pessoa escrever
  fluxo.abrir(casamento && !(casamento.recebe && casamento.aberta) ? telaFechada(casamento) : telaNome(), retomada);
  noAr.then((c) => { if (!(c.recebe && c.aberta) && fluxo!.aberto && !presenca && fluxo!.atual !== 'fechada') fluxo!.trocar(telaFechada(c)); }, () => { /* sem resposta agora: quem decide é o servidor, na hora de guardar */ });
}
