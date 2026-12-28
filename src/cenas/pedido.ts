// O pedido como livrinho de folhear: a rolagem passa os quadros do filme, um a um, dentro de um quadro pintado.
import { quieto } from '../boneco.ts';
import { acompanhar, limitar, movimento } from '../comum/rolagem.ts';

/** Os dois últimos quadros têm uma mancha na imagem: a história acaba no 22, o abraço em que ela sorri. */
const N = 22;
const falas = (i: number) => i < 13 ? 0 : i < 17 ? 1 : 2;
export function pedido() {
  const secao = document.querySelector<HTMLElement>('.pedido')!, quadro = secao.querySelector<HTMLElement>('.quadro')!, tela = quadro.querySelector('canvas')!, lados = [...secao.querySelectorAll<HTMLCanvasElement>('.vizinho')], legendas = [...secao.querySelectorAll<HTMLElement>('.pedido-falas span')];
  const fotos: (HTMLImageElement | null)[] = Array(N).fill(null);
  /** A quantos quadros do certo está o que se vê na tela; sem nenhum, infinito. */
  let longe = Infinity;
  let pediu = false, alvo = 0, atual = 0, posto = -1;
  function pintar(c: HTMLCanvasElement, i: number, torto = true) {
    const g = c.getContext('2d')!;
    if (i < 0 || i >= N) return g.clearRect(0, 0, c.width, c.height);
    // enquanto um quadro não chega, vale o mais perto que já chegou
    let f = fotos[i]; for (let k = 1; !f && k < N; k++) f = fotos[i - k] ?? fotos[i + k] ?? null;
    if (!f) return;
    const s = Math.sin(i * 91.7) * 4375.5, a = torto && !quieto() ? (s - Math.floor(s) - 0.5) : 0, L = c.width;
    g.setTransform(1, 0, 0, 1, 0, 0); g.translate(L / 2, L / 2); g.rotate(a * 0.007); g.scale(1.016, 1.016); g.drawImage(f, -L / 2, -L / 2 + a * L * 0.004, L, L);
  }
  function mostrar(i: number, forcar = false) {
    if (i === posto && !forcar) return;
    posto = i; pintar(tela, i);
    longe = Infinity; fotos.forEach((f, k) => { if (f) longe = Math.min(longe, Math.abs(k - i)); });
    for (const c of lados) if (c.offsetWidth) pintar(c, i + Number(c.dataset.d), false);
    legendas.forEach((l, k) => l.classList.toggle('vez', k === falas(i)));
    secao.classList.toggle('abraco', i >= 18 && longe < 5);
  }
  /** Redesenha sempre que chega um quadro mais perto do atual do que o que está pintado (inclusive quando ainda não há nenhum). */
  function chegou(i: number, im: HTMLImageElement) {
    fotos[i] = im;
    const p = Math.max(0, posto);
    if (Math.abs(i - p) < longe || Math.abs(i - p) < 4) mostrar(p, true);
  }
  function trazer(i: number, vez: number) {
    const im = new Image(); im.decoding = 'async';
    // decode() pode recusar com a memória apertada mesmo com a foto inteira: aí o próprio desenho a abre
    im.onload = () => im.decode().catch(() => {}).then(() => chegou(i, im));
    im.onerror = () => { if (vez < 3) setTimeout(trazer, 800 * 2 ** vez, i, vez + 1); };
    im.src = `/arte/pedido/${String(i + 1).padStart(2, '0')}.webp`;
  }
  const buscar = () => {
    if (pediu) return; pediu = true;
    quadro.querySelector<HTMLImageElement>('.relevo')!.src = '/arte/quadro-relevo.webp';
    // primeiro um sim, um não: a história inteira já funciona com a metade
    const ordem = [...Array(N).keys()].sort((a, b) => (a % 3 ? 1 : 0) - (b % 3 ? 1 : 0) || a - b);
    for (const i of ordem) trazer(i, 0);
  };
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); buscar(); } }, { rootMargin: '900px 0px' }).observe(secao);
  const ir = movimento((dt) => { atual += (alvo - atual) * (1 - Math.exp(-dt * 10)); if (Math.abs(alvo - atual) < 0.02) atual = alvo; mostrar(Math.round(atual)); return atual !== alvo; });
  acompanhar(quadro, (c, h) => {
    if (quieto()) { mostrar(21); return; }
    // o abraço (quadro 17) cai quando o meio do quadro passa pelo meio da tela
    const p = (c.top + c.height / 2) / h;
    alvo = limitar((1.02 - p) / 0.52 * 16.5, 0, N - 1);
    ir();
  });
}
