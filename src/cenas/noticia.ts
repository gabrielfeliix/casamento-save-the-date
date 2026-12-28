// A notícia: os dois atravessam a página no passo da rolagem e deixam um pesponto que leva até o quadro do pedido.
import { boneco, quieto, trazer } from '../boneco.ts';
import { costurar, type Costura } from '../comum/costura.ts';
import { acompanhar, limitar, movimento } from '../comum/rolagem.ts';

/** Quanto do quadro eles andam numa volta inteira dos desenhos, para os pés não escorregarem. */
const VOLTA = 0.84;
export function noticia() {
  const historia = document.querySelector<HTMLElement>('.historia')!, caminho = historia.querySelector<HTMLElement>('.caminhada')!, dupla = caminho.querySelector<HTMLElement>('.andantes')!, quadro = historia.querySelector<HTMLElement>('.quadro')!;
  const svg = historia.querySelector<SVGSVGElement>('.fio')!, fio = svg.querySelector('g')!;
  const andar = boneco(dupla.querySelector('.anda')!, 'andar'), parados = boneco(dupla.querySelector('.para')!, 'parados');
  let costura: Costura, larga = 1, W = 1, chaoY = 0, ate1 = 0, alvo = 0, x = 0, alvo2 = 0, x2 = 0, andado = 0, paradoHa = 1, medido = '';
  const onda = (px: number) => Math.sin(px / W * 5.2 + 0.4) * Math.min(16, W * 0.016);
  function medir() {
    W = historia.clientWidth; const c = historia.getBoundingClientRect(), a = caminho.getBoundingClientRect(), q = quadro.getBoundingClientRect();
    larga = dupla.offsetWidth; chaoY = a.bottom - c.top;
    const chave = [W, chaoY, q.top - c.top].map(Math.round).join(); if (chave === medido) return; medido = chave;
    const topo = q.top - c.top + q.height * 0.035, meio = q.left - c.left + q.width / 2, d = topo - chaoY, borda = W + 40;
    let l = `M-30 ${chaoY + onda(-30)}`;
    for (let px = -10; px <= borda; px += 20) l += `L${px} ${(chaoY + onda(px)).toFixed(1)}`;
    const reta = costurar(fio, l).total;
    // sai pela direita, volta por baixo, dá um laço e desce até o quadro
    const r = Math.min(W * 0.10, d * 0.15), cy = chaoY + d * 0.44, k = r * 0.5523, y1 = cy + r;
    l += `C${borda + W * 0.22} ${chaoY + d * 0.03} ${borda + W * 0.1} ${y1 + r * 0.5} ${meio + W * 0.26} ${y1 + r * 0.1}C${meio + W * 0.15} ${y1 - r * 0.1} ${meio + r} ${y1} ${meio} ${y1}C${meio - k} ${y1} ${meio - r} ${cy + k} ${meio - r} ${cy}S${meio - k} ${cy - r} ${meio} ${cy - r}S${meio + r} ${cy - k} ${meio + r} ${cy}C${meio + r} ${cy + r * 1.7} ${meio} ${topo - (topo - cy) * 0.5} ${meio} ${topo}`;
    costura = costurar(fio, l); ate1 = reta;
    svg.setAttribute('viewBox', `0 0 ${W} ${historia.clientHeight}`);
  }
  const mostrar = (anda: boolean) => { andar.el.hidden = !anda; parados.el.hidden = anda; };
  function por() {
    dupla.style.transform = `translate3d(${x.toFixed(1)}px,${onda(x + larga * 0.4).toFixed(1)}px,0)`;
    costura.ate(Math.min(ate1, x + larga * 0.14 + 30) + x2 * (costura.total - ate1));
  }
  const ir = movimento((dt) => {
    const k = 1 - Math.exp(-dt * 7), dx = (alvo - x) * k; x += dx; x2 += (alvo2 - x2) * k;
    andado += dx;
    if (Math.abs(alvo - x) > 1.5) { paradoHa = 0; mostrar(true); andar.quadro(andado / (larga * VOLTA) * andar.n); }
    // parou de rolar: eles param numa pose boa, de mãos dadas, olhando para quem visita
    else if ((paradoHa += dt) > 0.12 && !andar.el.hidden) { mostrar(false); void parados.roteiro([[5, 1100], [0, 1200], [2, 500], [1, 1200], [0, 700], [5, 800], [4, 1300]]); }
    por();
    return Math.abs(alvo - x) > 0.4 || Math.abs(alvo2 - x2) > 0.002 || paradoHa <= 0.12;
  });
  acompanhar(historia, (c, h) => {
    if (medido === '' || W !== historia.clientWidth) medir();
    const y = c.top + chaoY, p = limitar((h * 0.99 - y) / (h * 0.80));
    alvo = -larga * 0.72 + p * (W + larga * 0.9); alvo2 = limitar((h * 0.34 - y) / (h * 0.34));
    if (quieto()) { x = W / 2 - larga / 2; x2 = 1; mostrar(false); dupla.style.transform = `translate3d(${x}px,0,0)`; costura.ate(costura.total); return; }
    ir();
  });
  new ResizeObserver(() => { medir(); ir(); }).observe(historia);
  medir(); x = alvo = -larga; por(); mostrar(true); void trazer('andar');
}
