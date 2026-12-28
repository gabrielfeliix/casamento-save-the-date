// A rolagem conta a história: cada cena pergunta onde está na janela, e só as que aparecem recebem resposta.
export const limitar = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const macio = (t: number) => t * t * (3 - 2 * t);

type Olhar = (caixa: DOMRect, altura: number) => void;
const ativas = new Map<Element, Olhar>();
let pedido = 0;
const passar = () => { pedido = 0; const a = innerHeight; for (const [e, f] of ativas) f(e.getBoundingClientRect(), a); };
const pedir = () => { pedido ||= requestAnimationFrame(passar); };
addEventListener('scroll', pedir, { passive: true });
addEventListener('resize', pedir);
const perto = new IntersectionObserver((l) => { for (const e of l) { const f = olhares.get(e.target)!; if (e.isIntersecting) ativas.set(e.target, f); else if (ativas.delete(e.target)) f(e.boundingClientRect, innerHeight); } pedir(); }, { rootMargin: '30% 0px' });
const olhares = new WeakMap<Element, Olhar>();
/** Chama `f` com a posição do elemento sempre que a página rola perto dele, e uma última vez quando ele sai. */
export function acompanhar(el: Element, f: Olhar) { olhares.set(el, f); perto.observe(el); }

/** Avisa quando a cena entra e quando sai de vista. */
export function emCena(el: Element, entrou: () => void, saiu: () => void = () => {}, limiar = 0.35) {
  let dentro = false;
  new IntersectionObserver((l) => {
    const e = l[l.length - 1], agora = dentro ? e.isIntersecting : e.isIntersecting && (e.intersectionRatio >= limiar || e.intersectionRect.height > innerHeight * limiar);
    if (agora !== dentro) { dentro = agora; (agora ? entrou : saiu)(); }
  }, { threshold: [0, 0.1, limiar, 0.6] }).observe(el);
}

/** Repete `passo` a cada quadro até ele devolver falso. Chamar de novo enquanto anda não acumula. */
export function movimento(passo: (dt: number) => boolean) {
  let id = 0, antes = 0;
  const rodar = (t: number) => { const dt = antes ? Math.min(0.05, (t - antes) / 1000) : 0.016; antes = t; if (passo(dt)) id = requestAnimationFrame(rodar); else id = antes = 0; };
  return () => { id ||= requestAnimationFrame(rodar); };
}

/** O que entra devagar quando aparece e volta a esperar quando a página sobe de volta. */
export function levantar(els: Iterable<Element>) {
  // a janela de vigia sobe sem fim: vale o que já passou, mesmo quando a pessoa pula do fim para o topo
  const olho = new IntersectionObserver((l) => { for (const e of l) e.target.classList.toggle('veio', e.isIntersecting); }, { rootMargin: '100000px 0px -9% 0px' });
  for (const e of els) olho.observe(e);
}
/** O título se escreve letra por letra. Quem usa leitor de tela ouve a frase inteira. */
export function escrevivel(h: HTMLElement) {
  const texto = h.textContent!.trim(), dito = document.createElement('span'), letras = document.createElement('span');
  dito.className = 'so-leitor'; dito.textContent = texto; letras.setAttribute('aria-hidden', 'true');
  let i = 0;
  letras.append(...texto.split(' ').flatMap((p, n) => {
    const palavra = document.createElement('span'); palavra.className = 'cena-palavra';
    palavra.append(...[...p].map((c) => { const s = document.createElement('span'); s.textContent = c; s.style.transitionDelay = `${i++ * 0.034}s`; return s; }));
    return n ? [' ', palavra] : [palavra];
  }));
  h.replaceChildren(dito, letras);
}
