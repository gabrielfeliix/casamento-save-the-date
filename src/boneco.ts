// Os dois desenhados à mão: uma tira de quadros por animação, tocada em poucos quadros por segundo, como desenho animado de papel.
import medidas from './quadros.json';

export type Cena = keyof typeof medidas;
export interface Boneco {
  readonly el: HTMLElement;
  /** Quadros da animação e altura do quadro por largura, para quem calcula o passo. */
  readonly n: number;
  /** Mostra um quadro (aceita qualquer inteiro: dá a volta). */
  quadro(i: number): void;
  /** Segue a ordem dada (ou a natural), a tantos quadros por segundo. Só anda com o desenho na tela. */
  tocar(fps?: number, ordem?: readonly number[], vezes?: number): Promise<void>;
  parar(): void;
  fim(): void;
}

const PASTA = '/arte/casal/';
const prontas = new Map<string, Promise<unknown>>();
/** Baixa e abre a tira antes da hora, para o primeiro quadro não piscar. */
export function trazer(cena: Cena) {
  const ir = PASTA + cena + '.webp';
  if (!prontas.has(ir)) { const i = new Image(); i.decoding = 'async'; i.src = ir; prontas.set(ir, i.decode().catch(() => prontas.delete(ir))); }
  return prontas.get(ir)!;
}

export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Veste o elemento com a animação. A largura vem do CSS; a altura e o ponto do chão (--chao) saem das medidas da tira. */
export function boneco(el: HTMLElement, cena: Cena): Boneco {
  const { l, a, n, x, y } = medidas[cena];
  el.classList.add('boneco');
  Object.assign(el.style, { aspectRatio: `${l} / ${a}`, backgroundSize: `${n * 100}% 100%`, backgroundRepeat: 'no-repeat' });
  el.style.setProperty('--ancora', `${(x / l * 100).toFixed(2)}%`); el.style.setProperty('--chao', `${(y / a * 100).toFixed(2)}%`);
  let atual = -1, relogio = 0, visivel = false, solto = false, vez = 0;
  const perto = new IntersectionObserver(([e]) => { if (e.isIntersecting) { perto.disconnect(); void trazer(cena).then(() => { if (!solto) el.style.backgroundImage = `url("${PASTA}${cena}.webp")`; }); } }, { rootMargin: '900px 0px' });
  const naTela = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; });
  perto.observe(el); naTela.observe(el);
  const quadro = (i: number) => { i = ((i % n) + n) % n; if (i !== atual) { atual = i; el.style.backgroundPosition = `${n > 1 ? i / (n - 1) * 100 : 0}% 0`; } };
  const parar = () => { cancelAnimationFrame(relogio); relogio = 0; vez++; };
  quadro(0);
  return {
    el, n, quadro, parar,
    tocar(fps = 8, ordem, vezes = Infinity) {
      parar();
      const seq = ordem ?? Array.from({ length: n }, (_, i) => i), minha = vez;
      if (quieto()) { quadro(seq[vezes === Infinity ? 0 : seq.length - 1]); return Promise.resolve(); }
      return new Promise((ok) => {
        let i = 0, antes = 0;
        const passo = (t: number) => {
          if (minha !== vez) return ok();
          if (visivel && !document.hidden && t - antes >= 1000 / fps - 4) { antes = t; quadro(seq[i % seq.length]); if (++i >= seq.length * vezes) { relogio = 0; return ok(); } }
          relogio = requestAnimationFrame(passo);
        };
        relogio = requestAnimationFrame(passo);
      });
    },
    fim() { solto = true; parar(); perto.disconnect(); naTela.disconnect(); },
  };
}
