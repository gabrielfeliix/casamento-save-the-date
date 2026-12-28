// Uma folha por cima da página. Fecha no X, tocando fora, no Esc e no botão voltar do celular.
// Quando tem mais de uma tela, cada avanço ganha um lugar no histórico, e o voltar do celular volta uma tela em vez de fechar tudo.
import { cedoDemais } from './toque.ts';

interface Mais {
  /** Chamado quando a folha começa a fechar. */
  aoFechar?: () => void;
  /** O voltar foi tocado com mais de uma tela no histórico. Devolve falso quando não há para onde voltar: aí a folha fecha. */
  aoVoltar?: () => boolean;
  /** Tocar fora da caixa fecha. Numa tela inteira não existe fora. */
  fora?: boolean;
}

export function janela(folha: HTMLDialogElement, mais: Mais | (() => void) = {}) {
  const { aoFechar, aoVoltar, fora = true }: Mais = typeof mais === 'function' ? { aoFechar: mais } : mais;
  /** Quantos lugares do histórico são desta folha. */
  let fundo = 0, lugar = 0, abriu = 0, qual: unknown, saindo = false;

  function fechar() {
    if (!folha.open || folha.classList.contains('fechando')) return;
    folha.classList.add('fechando');
    aoFechar?.();
    const fim = () => { folha.classList.remove('fechando'); folha.close(); folha.replaceChildren(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) fim(); else setTimeout(fim, 260);
    if (fundo) { const n = fundo; fundo = 0; saindo = true; history.go(-n); }
  }
  /** Com uma âncora no endereço, o navegador rolaria a página de trás ao mexer no histórico. */
  function ficarOnde() {
    const ficar = () => scrollTo({ top: lugar, behavior: 'instant' });
    ficar(); requestAnimationFrame(ficar);
    history.scrollRestoration = 'auto';
  }
  /** Quem abre põe o conteúdo antes. `retomada`: a página foi recarregada com a folha aberta e o histórico já tem o lugar dela. */
  function abrir(estado: Record<string, unknown>, retomada = false) {
    if (folha.open) return;
    folha.showModal();
    abriu = performance.now(); qual = estado.folha; saindo = false;
    lugar = scrollY;
    history.scrollRestoration = 'manual';
    fundo = retomada ? Math.max(1, Number((history.state as { fundo?: number } | null)?.fundo) || 1) : 1;
    if (!retomada) history.pushState({ ...estado, fundo }, '');
  }
  /** Mais uma tela para dentro. */
  function avancar() { if (folha.open) history.pushState({ ...history.state, fundo: ++fundo }, ''); }
  /** O mesmo que o voltar do celular. */
  function voltar() { if (fundo) history.back(); else fechar(); }

  // rolagem não sobe pelos elementos: só dá para ouvir na descida
  folha.addEventListener('scroll', (e) => { const c = e.target as HTMLElement; if (c.classList.contains('folha-corpo')) c.classList.toggle('rolou', c.scrollTop > 10); }, { capture: true, passive: true });
  folha.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); });
  // na descida, para o segundo toque de um toque duplo não chegar ao que a folha acabou de mostrar
  folha.addEventListener('click', (e) => { if (cedoDemais(e, abriu)) { e.preventDefault(); e.stopPropagation(); } else if (fora && e.target === folha) fechar(); }, true);
  addEventListener('popstate', (e) => {
    if (saindo) { saindo = false; return ficarOnde(); }
    if (!folha.open || !fundo) return;
    const s = e.state as { folha?: unknown; fundo?: number } | null, agora = s?.folha !== undefined && s.folha === qual ? Number(s.fundo) || 1 : 0;
    // o Safari do iOS 15 também avisa quando a página acaba de carregar, já com esta folha aberta
    if (agora === fundo) return;
    // o avançar do navegador não refaz uma tela que a pessoa ainda não preencheu
    if (agora > fundo) return void history.go(fundo - agora);
    fundo = agora;
    if (agora && aoVoltar?.()) return;
    if (!agora) ficarOnde();
    fechar();
  });
  return { abrir, fechar, avancar, voltar };
}
