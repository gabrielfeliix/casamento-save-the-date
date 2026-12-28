// Os dois desenhados à mão, em movimento contínuo: de uma pose a outra passam todos os quadros do meio, e parados eles continuam vivos.
import { caminho, casa, embalo, medidas, type Cena } from './comum/caminho.ts';

export type { Cena };
/** Uma pose e quanto tempo ela fica, em milissegundos. Com zero, o movimento passa por ela sem parar. */
export type Roteiro = readonly (readonly [pose: number, ms: number])[];
export interface Boneco {
  readonly el: HTMLElement;
  /** Quantos quadros tem a animação inteira. */
  readonly n: number;
  /** Mostra um quadro exato (dá a volta): para quem anda conforme a distância ou a rolagem. */
  quadro(i: number): void;
  /** Vai até a pose pelos quadros do meio e fica nela. Resolve quando chega, ou quando outra ordem toma o lugar. */
  ir(pose: number, fps?: number): Promise<void>;
  /** Segue o roteiro, uma vez ou sem fim, e fica na última pose. */
  roteiro(partes: Roteiro, vezes?: number, fps?: number): Promise<void>;
  /** Repete a volta inteira, a tantas voltas por segundo. */
  girar(voltas: number): void;
  /** Desenha de novo o quadro de agora. */
  repintar(): void;
  parar(): void;
  fim(): void;
}

const PASTA = '/arte/casal/', GUARDADAS = 4;
interface Folha { imagem: ImageBitmap | HTMLImageElement | null; uso: number; pronta: Promise<Folha> }
const folhas = new Map<Cena, Folha>();
async function abrir(cena: Cena) {
  // as animações novas vêm em AVIF, com a mesma folha em WebP para aparelho antigo
  for (const tipo of medidas[cena].pares.length ? ['avif', 'webp'] : ['webp']) {
    const ir = `${PASTA}${cena}.${tipo}`;
    try {
      const r = await fetch(ir);
      if (r.ok) return await createImageBitmap(await r.blob());
    } catch { /* tenta o outro formato */ }
  }
  const i = new Image(); i.src = `${PASTA}${cena}.webp`;
  return i.decode().then(() => i, () => null);
}
/** Baixa e abre a folha antes da hora. Só as últimas usadas ficam abertas, para não pesar na memória do celular. */
export function trazer(cena: Cena): Promise<unknown> {
  const ha = folhas.get(cena);
  if (ha) return ha.pronta;
  const f: Folha = { imagem: null, uso: performance.now(), pronta: Promise.resolve(null as unknown as Folha) };
  f.pronta = abrir(cena).then((i) => {
    f.imagem = i; f.uso = performance.now();
    if (!i) folhas.delete(cena);
    const abertas = [...folhas].filter(([, x]) => x.imagem).sort((a, b) => a[1].uso - b[1].uso);
    for (const [c, x] of abertas.slice(0, Math.max(0, abertas.length - GUARDADAS))) { if (f.uso - x.uso < 1500) break; folhas.delete(c); if (x.imagem instanceof ImageBitmap) x.imagem.close(); }
    return f;
  });
  folhas.set(cena, f);
  return f.pronta;
}
/** Um quadro solto, para desenhar em outro lugar. */
export async function quadroSolto(cena: Cena, pose: number) {
  const m = medidas[cena]; await trazer(cena);
  const [c, l] = casa(m, m.pose[pose]), imagem = folhas.get(cena)?.imagem;
  return { ...m, pintar(g: CanvasRenderingContext2D, x: number, y: number, largo: number, alto: number) { if (imagem) g.drawImage(imagem, c * m.l, l * m.a, m.l, m.a, x, y, largo, alto); } };
}

export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Veste o elemento com a animação. A largura vem do CSS; a altura e o ponto do chão (--chao) saem das medidas da folha. `depois` pinta por cima de cada quadro. */
export function boneco(el: HTMLElement, cena: Cena, depois?: (g: CanvasRenderingContext2D, tela: HTMLCanvasElement) => void): Boneco {
  const m = medidas[cena], { l, a, n, x, y } = m, tela = document.createElement('canvas'), g = tela.getContext('2d')!;
  tela.width = l; tela.height = a; tela.setAttribute('aria-hidden', 'true');
  Object.assign(tela.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
  el.classList.add('boneco'); el.style.aspectRatio = `${l} / ${a}`; el.prepend(tela);
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.style.setProperty('--ancora', `${(x / l * 100).toFixed(2)}%`); el.style.setProperty('--chao', `${(y / a * 100).toFixed(2)}%`);

  let atual = 0, seguinte = 0, mistura = 0, pintado = '', visivel = false, perto = false, solto = false, vez = 0, pedido = 0, antes = 0;
  function pintar(de_novo = false) {
    if (solto || !perto) return;
    const f = folhas.get(cena);
    if (!f?.imagem) { void trazer(cena).then(() => { if (folhas.get(cena)?.imagem) pintar(true); }); return; }
    const chave = `${atual} ${seguinte} ${mistura.toFixed(2)}`;
    f.uso = performance.now();
    if (chave === pintado && !de_novo) return;
    pintado = chave;
    const um = (i: number) => { const [c, li] = casa(m, i); g.drawImage(f.imagem!, c * l, li * a, l, a, 0, 0, l, a); };
    g.clearRect(0, 0, l, a); um(atual);
    if (mistura > 0.03) { g.globalAlpha = mistura; um(seguinte); g.globalAlpha = 1; }
    depois?.(g, tela);
  }
  const por = (i: number, j = i, f = 0) => { atual = i; seguinte = j; mistura = f; pintar(); };

  // ---------- o relógio: só anda com o desenho na tela ----------
  let tarefa: ((dt: number) => boolean) | null = null, acabou: () => void = () => {};
  const agendar = () => { if (!pedido && tarefa && visivel && !document.hidden) pedido = requestAnimationFrame(bater); };
  function bater(t: number) {
    pedido = 0;
    const dt = antes ? Math.min(60, t - antes) : 16; antes = t;
    if (tarefa && !tarefa(dt)) { tarefa = null; acabou(); }
    if (tarefa) agendar(); else antes = 0;
  }
  const fazer = (f: (dt: number) => boolean) => new Promise<void>((ok) => { tarefa = f; acabou = ok; agendar(); });
  const soltar = () => { vez++; tarefa = null; acabou(); acabou = () => {}; };

  const andar = (quadros: number[], fps: number) => {
    const dura = (quadros.length - 1) / fps * 1000; let t = 0;
    if (dura <= 0) { por(quadros[0]); return Promise.resolve(); }
    return fazer((dt) => { t += dt; por(quadros[Math.round(embalo(Math.min(1, t / dura)) * (quadros.length - 1))]); return t < dura; });
  };
  /** Parado sem congelar: vai e volta um tantinho na direção do próximo movimento. */
  const ficar = (pose: number, ms: number) => {
    const sai = m.pares.findIndex(([p]) => p === pose), chega = m.pares.findIndex(([, p]) => p === pose), base = m.pose[pose];
    const vizinho = sai >= 0 ? sai * m.passos + 1 : chega >= 0 ? (chega + 1) * m.passos - 1 : base;
    let t = 0;
    return fazer((dt) => { t += dt; por(base, vizinho, (1 - Math.cos(t / 1500 * Math.PI)) / 2 * 0.9); return t < ms; });
  };
  async function seguir(partes: Roteiro, vezes: number, fps: number) {
    soltar();
    const minha = vez;
    if (quieto()) { por(m.pose[partes[vezes === Infinity ? 0 : partes.length - 1][0]]); return; }
    let ultima = 0;
    for (let v = 0; v < vezes; v++) for (let i = 0; i < partes.length;) {
      let quadros = [atual];
      // o que não para emenda com o que vem depois
      for (; ;) { const [p] = partes[i]; quadros = quadros.concat(caminho(m, quadros[quadros.length - 1], p).slice(1)); ultima = p; if (partes[i++][1] > 0 || i >= partes.length) break; }
      await andar(quadros.length > 1 ? quadros : [m.pose[ultima]], fps); if (minha !== vez) return;
      if (partes[i - 1][1] > 0) { await ficar(ultima, partes[i - 1][1]); if (minha !== vez) return; }
    }
    void ficar(ultima, Infinity);
  }

  const olhoPerto = new IntersectionObserver(([e]) => { perto = e.isIntersecting; if (perto) pintar(true); }, { rootMargin: '900px 0px' });
  const naTela = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; agendar(); });
  olhoPerto.observe(el); naTela.observe(el);
  document.addEventListener('visibilitychange', agendar);
  return {
    el, n,
    quadro(i) { if (tarefa) soltar(); i = ((Math.floor(i) % n) + n) % n; por(i); },
    ir: (pose, fps = 24) => seguir([[pose, 0]], 1, fps),
    roteiro: (partes, vezes = Infinity, fps = 24) => seguir(partes, vezes, fps),
    girar(voltas) { soltar(); if (quieto()) return; let t = 0; void fazer((dt) => { t += dt; por(Math.floor(t / 1000 * voltas * n) % n); return true; }); },
    repintar: () => pintar(true),
    parar: soltar,
    fim() { solto = true; soltar(); cancelAnimationFrame(pedido); olhoPerto.disconnect(); naTela.disconnect(); document.removeEventListener('visibilitychange', agendar); tela.remove(); },
  };
}
