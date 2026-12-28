// A tela inteira onde tudo acontece um passo por vez: a mesa de um lado, a pergunta do outro. Cuida das passagens, do foco, do voltar e do teclado do celular.
import { CASAMENTO } from '../compartilhado/casamento.js';
import { comoFalha } from './api.ts';
import { desenho, el, ICONE } from './comum/dom.ts';
import { janela } from './comum/janela.ts';
import { cedoDemais } from './comum/toque.ts';
import { criarMesa, type Mesa } from './mesa.ts';

export type Passo = 'quem' | 'gesto' | 'acerto' | 'pronto';
const PASSOS: Passo[] = ['quem', 'gesto', 'acerto', 'pronto'];

export interface Tela {
  id: string;
  /** Em que ponto da costura lá de cima ela está. Sem passo, a costura some. */
  passo?: Passo;
  /** Desenha a tela de novo cada vez que ela aparece. O que a pessoa escreveu fica no rascunho, não aqui. */
  montar(fim: AbortSignal): { corpo: (Node | false | null)[]; pe?: (Node | false | null)[]; foco?: HTMLElement | null };
  /** Já acabou: o voltar fecha em vez de refazer. */
  final?: boolean;
}
export interface Fluxo {
  mesa: Mesa;
  folha: HTMLDialogElement;
  abrir(tela: Tela, retomada?: boolean): void;
  /** Mais uma tela para dentro. */
  ir(tela: Tela): void;
  /** Põe outra tela no lugar desta: o voltar não passa mais por ela. */
  trocar(tela: Tela): void;
  voltar(): void;
  fechar(): void;
  readonly aberto: boolean;
  readonly atual: string;
}

const DATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${CASAMENTO.dia}T12:00:00Z`));
export const DIA_E_HORA = `${DATA}, às ${CASAMENTO.hora.replace(':', 'h')}`;

export const botao = (texto: string, fazer: (e: MouseEvent) => void, classe = 'botao') => el('button', { classe, type: 'button', click: fazer }, texto);

/** Enquanto busca, um sinal calmo. Se a internet falhar, um botão para tentar de novo. Nada de volta: quem buscou já mudou a tela. */
export const telaQueBusca = (fluxo: Fluxo, texto: string, buscar: () => Promise<Tela | null>): Tela => ({ id: 'buscando', montar(fim) {
  const lugar = el('div', { classe: 'buscando', role: 'status' });
  const tentar = async () => {
    lugar.replaceChildren(el('span', { classe: 'agulha', 'aria-hidden': 'true' }), el('p', {}, texto));
    try { const tela = await buscar(); if (tela && !fim.aborted) fluxo.trocar(tela); } catch (x) {
      if (fim.aborted) return;
      const f = comoFalha(x);
      lugar.replaceChildren(el('h2', { classe: 'tela-titulo' }, f.status ? 'Não deu certo agora' : 'Sem conexão agora'), el('p', { classe: 'tela-nota' }, f.status ? f.message : 'Confira a internet e tente de novo'), botao('Tentar de novo', () => void tentar()));
    }
  };
  void tentar();
  return { corpo: [lugar] };
} });

/** `costurada`: mostra o caminho de quatro passos. Fora da confirmação cada tela se basta. */
export function criarFluxo({ rotulo, costurada = true, aoPasso, aoFechar }: { rotulo: string; costurada?: boolean; aoPasso?: (passo: Passo, cena: HTMLElement) => void; aoFechar?: () => void }): Fluxo {
  const mesa = criarMesa(DIA_E_HORA), palco = el('div', { classe: 'fluxo-palco' });
  const folha = el('dialog', { classe: 'fluxo', 'aria-label': rotulo });
  const costura = el('ol', { classe: 'fluxo-costura', 'aria-hidden': 'true' }, ...PASSOS.map(() => el('li', {})));
  const contagem = el('p', { classe: 'so-leitor' });
  const { abrir: abrirFolha, fechar, avancar, voltar } = janela(folha, { fora: false, aoVoltar, aoFechar: () => { fim.abort(); pilha.length = 0; soltar(); aoFechar?.(); } });
  const botaoVoltar = el('button', { classe: 'voltar', type: 'button', click: voltar }, desenho('0 0 24 24', ['M15 5l-7 7 7 7'], 'seta'), el('span', {}, 'Voltar'));
  const pilha: Tela[] = [];
  let fim = new AbortController(), passo: Passo | '' = '', mudou = 0;

  function mostrar(tela: Tela, paraTras: boolean) {
    fim.abort(); fim = new AbortController();
    const antes = palco.querySelector<HTMLElement>('.tela:not(.tela-saindo)'), { corpo, pe, foco } = tela.montar(fim.signal);
    const presentes = (l: (Node | false | null)[] = []) => l.filter((n): n is Node => !!n), embaixo = presentes(pe);
    const nova = el('section', { classe: 'tela', 'data-tela': tela.id }, el('div', { classe: 'tela-corpo' }, el('div', { classe: 'tela-meio' }, ...presentes(corpo))), embaixo.length > 0 && el('div', { classe: 'tela-pe' }, ...embaixo));
    for (const velha of palco.querySelectorAll('.tela-saindo')) velha.remove();
    palco.classList.toggle('para-tras', paraTras);
    palco.append(nova);
    if (antes) {
      // a de antes só se despede: não recebe toque, foco nem leitura
      antes.inert = true; antes.classList.add('tela-saindo'); antes.setAttribute('aria-hidden', 'true');
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) antes.remove(); else setTimeout(() => antes.remove(), 240);
    }
    folha.dataset.tela = tela.id; folha.dataset.passo = tela.passo ?? '';
    medir();
    const n = costurada && tela.passo ? PASSOS.indexOf(tela.passo) + 1 : 0;
    costura.hidden = !n; contagem.textContent = n ? `Passo ${n} de ${PASSOS.length}` : '';
    [...costura.children].forEach((li, i) => { li.classList.toggle('feito', i < n - 1 || tela.id === 'pronto'); li.classList.toggle('neste', i === n - 1 && tela.id !== 'pronto'); });
    botaoVoltar.hidden = pilha.length < 2 || !!tela.final;
    mudou = performance.now();
    if (tela.passo && tela.passo !== passo) { passo = tela.passo; aoPasso?.(passo, mesa.cena); }
    const titulo = nova.querySelector<HTMLElement>('h2');
    if (titulo) titulo.tabIndex = -1;
    // na mesma hora do toque: depois dela o iPhone não abre mais o teclado
    (foco ?? titulo)?.focus({ preventScroll: true });
  }
  function aoVoltar() {
    if (pilha.at(-1)?.final || pilha.length < 2) return false;
    pilha.pop(); mostrar(pilha.at(-1)!, true);
    return true;
  }
  // a tela acabou de mudar: o segundo toque de um toque duplo era para o que estava ali antes
  palco.addEventListener('click', (e) => { if (cedoDemais(e, mudou) && e.detail > 1) { e.preventDefault(); e.stopPropagation(); } }, true);

  /** O teclado do celular cobre a página sem avisar o CSS: a altura que sobra vem daqui. */
  const vista = window.visualViewport;
  function medir() {
    if (!vista || vista.scale > 1.05) return;
    folha.style.setProperty('--alto', `${Math.round(vista.height)}px`);
    folha.style.setProperty('--desce', `${Math.round(vista.offsetTop)}px`);
    // no Pix a mesa vira barra antes: o desenho do código precisa caber
    folha.classList.toggle('baixa', vista.height < (folha.dataset.tela === 'pix' ? 720 : 600));
    const apertada = vista.height < 400, mudouOLugar = apertada !== folha.classList.contains('apertada');
    folha.classList.toggle('apertada', apertada);
    // o teclado acabou de subir: quem está escrevendo precisa ver o que escreve
    const campo = document.activeElement;
    if (mudouOLugar && campo?.matches('input, textarea') && palco.contains(campo)) campo.scrollIntoView({ block: 'nearest' });
  }
  function soltar() { vista?.removeEventListener('resize', medir); vista?.removeEventListener('scroll', medir); }

  return {
    mesa, folha,
    abrir(tela, retomada = false) {
      folha.replaceChildren(el('div', { classe: 'fluxo-caixa' }, el('div', { classe: 'fluxo-mesa' }, mesa.raiz, el('div', { classe: 'fluxo-topo' }, botaoVoltar, costura, el('button', { classe: 'fluxo-fechar', type: 'button', 'aria-label': 'Fechar', click: fechar }, ICONE.fechar()))), contagem, palco));
      palco.replaceChildren(); pilha.splice(0, pilha.length, tela); passo = '';
      document.body.append(folha);
      medir(); vista?.addEventListener('resize', medir); vista?.addEventListener('scroll', medir);
      abrirFolha({ folha: 'presenca' }, retomada);
      mostrar(tela, false);
    },
    ir(tela) { if (!folha.open) return; pilha.push(tela); avancar(); mostrar(tela, false); },
    trocar(tela) { if (!folha.open) return; pilha.splice(-1, 1, tela); mostrar(tela, false); },
    voltar, fechar,
    get aberto() { return folha.open && !folha.classList.contains('fechando'); },
    get atual() { return pilha.at(-1)?.id ?? ''; },
  };
}
