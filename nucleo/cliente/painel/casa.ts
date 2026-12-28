// O chão comum das telas do painel: os dados de agora, a folha que sobe e o aviso que passa.
import { el, ICONE } from '../comum/dom.ts';
import { janela } from '../comum/janela.ts';
import { pedir, type Painel, type Resposta } from './dados.ts';
import { acompanhar, guardarRascunho, type Rascunho } from './rascunho.ts';

/** Uma aba do painel. `mudar` recebe os dados toda vez que eles chegam. */
export interface Vista { raiz: HTMLElement; mudar(p: Painel): void }

let painel: Painel | null = null;
export const agora = () => painel!;
export const temDados = () => !!painel;
export const guardar = (p: Painel | null) => { painel = p; };

const folha = document.querySelector<HTMLDialogElement>('#folha')!;
let largando = false, retomando = false;
// fechar é desistir: o que estava escrito não volta
const subir = janela(folha, () => { if (!largando) { guardarRascunho('folha', null); } });
export const fecharFolha = subir.fechar;
/** Fecha sem desistir: a senha venceu no meio, e depois de entrar a folha volta. */
export function largarFolha() { largando = true; fecharFolha(); largando = false; }
/** Abre de novo a folha que estava aberta quando o aparelho descartou a página. */
export function retomarFolha(abrir: () => void) { guardarRascunho('folha', null); retomando = true; try { abrir(); } finally { retomando = false; } }
const aberta = () => folha.open && !folha.classList.contains('fechando');
let vez = 0;
/** Abre a folha com este conteúdo, ou troca o conteúdo da que já está aberta. */
export function abrirFolha(titulo: string, ...corpo: (Node | string | false | null)[]) {
  vez++;
  guardarRascunho('folha', null);
  const h2 = el('h2', { id: 'folha-nome', tabindex: -1 }, titulo);
  folha.replaceChildren(el('div', { classe: 'folha-caixa' },
    el('button', { classe: 'folha-fechar', type: 'button', 'aria-label': 'Fechar', click: fecharFolha }, ICONE.fechar()),
    el('div', { classe: 'folha-corpo' }, el('div', { classe: 'folha-forro' }, h2, ...corpo))));
  subir.abrir({ folha: titulo }, retomando && (history.state as { folha?: unknown } | null)?.folha === titulo);
  h2.focus({ preventScroll: true });
}

/** A folha que acabou de abrir volta como está, se a página for descartada. */
export function lembrarFolha(base: Omit<Rascunho, 'campos'>, antes: Rascunho | null = null) {
  const c = acompanhar(folha.querySelector<HTMLElement>('.folha-corpo')!, 'folha', base, antes);
  c.guardar();
  return c;
}

const passa = document.querySelector<HTMLElement>('.aviso-passa')!, fala = document.querySelector<HTMLElement>('#fala')!;
let relogio = 0;
/** Um aviso curto no pé da tela. Pode levar um link junto. */
export function avisar(texto: string, { link, erro = false }: { link?: HTMLElement; erro?: boolean } = {}) {
  clearTimeout(relogio);
  if (aberta()) link = undefined;
  passa.replaceChildren(el('span', {}, texto), ...(link ? [link] : []));
  passa.classList.toggle('ruim', erro);
  fala.textContent = texto;
  // na camada de cima, para aparecer mesmo com a folha aberta
  try { if (passa.matches(':popover-open')) passa.hidePopover(); passa.showPopover(); } catch { passa.classList.add('sem-camada'); }
  relogio = window.setTimeout(() => { try { passa.hidePopover(); } catch { passa.classList.remove('sem-camada'); } }, link ? 10_000 : erro ? 7000 : 4500);
}

/** Sobe quando uma ação sai e quando ela volta. */
export let acoes = 0;
let receber: (r: Resposta) => void = () => {};
export const aoResponder = (f: (r: Resposta) => void) => { receber = f; };
/**
 * Faz uma ação no servidor. Volta com o texto do erro, ou vazio quando deu certo.
 * `aqui` diz se a folha de onde a ação saiu ainda é a que está aberta: resposta que chega atrasada não fecha nem troca a folha de outra pessoa.
 */
export async function agir(acao: string, dados: Record<string, unknown> = {}, feito = ''): Promise<{ erro: string; extra: Record<string, unknown> | null; aqui: () => boolean }> {
  const desta = vez, aqui = () => aberta() && vez === desta;
  acoes++;
  const r = await pedir(acao, dados), destaAcao = ++acoes;
  if (r.tipo === 'erro') {
    // a recusa costuma ser porque algo mudou: a tela de trás já fica em dia
    void pedir().then((x) => { if (x.tipo === 'dentro' && acoes === destaAcao) receber(x); });
    return { erro: r.erro, extra: null, aqui };
  }
  receber(r);
  if (r.tipo !== 'dentro') return { erro: 'Entre de novo', extra: null, aqui };
  if (feito) avisar(feito);
  return { erro: '', extra: r.extra, aqui };
}
