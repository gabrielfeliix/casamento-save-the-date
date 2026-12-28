// O gesto deste site: segurar o dia 9 até o coração se fechar em volta dele, ponto a ponto, e a tinta tomar conta.
import './gesto.css';
import { boneco, quieto, trazer } from './boneco.ts';
import { CAIXA, montarCoracao } from './cena/coracao.ts';
import { costurar } from './comum/costura.ts';
import { el } from './comum/dom.ts';
import { limitar, macio, movimento } from './comum/rolagem.ts';
import { CORACAO_A_MAO, folhinha, NOVE } from './folhinha.ts';
import { no } from './letras.ts';
import type { Pessoa } from './lembranca.ts';

/** Segundos até fechar, e até desmanchar tudo quando solta. */
const FECHA = 2.6, DESFAZ = 1.9;
const VINHOS = ['#7a2a2b', '#9c4a48', '#c08377', '#e3c0b0', '#f3e2d4'];

export function gesto(palco: HTMLElement, quem: { nome: string; pessoas: Pessoa[] }, fim: AbortSignal): Promise<{ assinatura?: string }> {
  const { svg, sobre } = folhinha(), mundo = el('div', { classe: 'gesto-mundo' }), pontos = no('g', { class: 'gesto-pontos' }) as SVGGElement;
  const linha = no('path', { class: 'gesto-linha' }), guia = no('path', { d: CORACAO_A_MAO, class: 'gesto-guia' });
  // agulha de costura, com o fundo por onde a linha passa
  const agulha = no('g', { visibility: 'hidden' }, no('path', { d: 'M27 0C16 -2.3 -12 -2.5 -17 -1.7C-20.500 -1.200 -20.500 1.200 -17 1.700C-12 2.500 16 2.300 27 0Z', fill: '#b9a690', stroke: '#6d5344', 'stroke-width': 0.7 }), no('path', { d: 'M22 -.7C10 -1.700 -4 -1.700 -10 -1.300', fill: 'none', stroke: '#fff7ec', 'stroke-width': 0.9, 'stroke-linecap': 'round' }), no('ellipse', { cx: -15.500, cy: 0, rx: 2.7, ry: 0.85, fill: '#4a2f27' }));
  sobre.append(guia, pontos, linha, agulha);
  const [X, Y] = NOVE, tela = el('canvas', { 'aria-hidden': 'true' }), nove = no('svg', { viewBox: '0 0 700 728', class: 'gesto-nove', 'aria-hidden': 'true' }, no('text', { x: X, y: Y + 13, 'text-anchor': 'middle' }, '9'));
  Object.assign(tela.style, { left: `${X - CAIXA / 2}px`, top: `${Y - CAIXA / 2}px`, width: `${CAIXA}px`, height: `${CAIXA}px` });
  mundo.append(svg, tela, nove);
  const dia = el('button', { type: 'button', classe: 'gesto-dia', 'aria-label': 'Segure o dia 9 até o coração fechar. No teclado, segure Espaço ou Enter' }), fala = el('p', { classe: 'gesto-fala', role: 'status' });
  const torce = el('div', { classe: 'cena-boneco torce' }), pula = el('div', { classe: 'cena-boneco pula' }), petalas = el('canvas', { classe: 'gesto-petalas', 'aria-hidden': 'true' });
  const cena = el('div', { classe: 'gesto' }, el('div', { classe: 'gesto-folha' }, mundo), petalas, el('div', { classe: 'gesto-dois', 'aria-hidden': 'true' }, el('div', {}, el('span', { classe: 'chao' }), torce, pula)), dia, fala);
  palco.append(cena);
  const dois = boneco(torce, 'torcer'), saltam = boneco(pula, 'pular'), costura = costurar(pontos, CORACAO_A_MAO, { passo: 8.4, ponto: 5.4, solto: 0.5 });
  void trazer('pular');

  // ---------- a câmera: a folha inteira perto do dia 9, e chega mais perto enquanto a linha corre ----------
  let W = 1, H = 1, perto = 1, longe = 1, cx = 0, cy = 0;
  function medir() {
    W = cena.clientWidth; H = cena.clientHeight;
    const alto = limitar(H * 0.40, 120, 300);
    cena.style.setProperty('--alto', `${alto}px`);
    const livre = H - alto * 0.94;
    cx = W * 0.5; cy = Math.max(livre * 0.52, 70);
    perto = limitar(Math.min(W * 0.62, livre * 0.80) / 100, 1.15, 3.3); longe = perto * 0.62;
    cena.style.setProperty('--cy', `${cy}px`); cena.style.setProperty('--ry', `${Math.max(livre - cy + alto * 0.10, perto * 88)}px`);
    const lado = Math.max(84, longe * 128);
    Object.assign(dia.style, { width: `${lado}px`, height: `${lado}px`, left: `${cx - lado / 2}px`, top: `${cy - lado / 2}px` });
    // a fala fica entre o coração e os dois, sem encostar no rosto de ninguém
    fala.style.top = `${Math.max(livre - 50, 0)}px`;
    olhar();
  }
  let p = 0, segura = false, zoom = 0, treme = 0, acabou = false, pose = -1;
  function olhar() {
    const e = longe + (perto - longe) * macio(zoom), b = 1 + treme;
    mundo.style.transform = `translate(${(cx - X * e * b).toFixed(2)}px,${(cy - Y * e * b).toFixed(2)}px) scale(${(e * b).toFixed(4)})`;
  }
  const posar = (i: number) => { if (i !== pose) { pose = i; void dois.ir(i); } };
  function costurarAte() {
    const l = p * costura.total;
    costura.ate(l);
    const ha = p > 0.002 && p < 1;
    agulha.setAttribute('visibility', ha ? 'visible' : 'hidden'); linha.setAttribute('visibility', ha ? 'visible' : 'hidden');
    if (!ha) return;
    // a agulha mergulha e volta a cada ponto
    const fase = (l / 8.4) % 1, onda = Math.sin(fase * Math.PI), a = costura.ponta(l), ang = a.ang + 16 * Math.cos(fase * Math.PI * 2), r = ang * Math.PI / 180, dist = 15 + 13 * onda;
    const x = a.x + Math.cos(r) * dist + Math.sin(r) * onda * 3, y = a.y + Math.sin(r) * dist - Math.cos(r) * onda * 3;
    agulha.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${ang.toFixed(1)})`);
    const fx = x - Math.cos(r) * 15.5, fy = y - Math.sin(r) * 15.5;
    linha.setAttribute('d', `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${((a.x + fx) / 2 - Math.sin(r) * 3).toFixed(1)} ${((a.y + fy) / 2 + Math.cos(r) * 3 * (1 - onda)).toFixed(1)} ${fx.toFixed(1)} ${fy.toFixed(1)}`);
  }

  return new Promise((pronto, desistir) => {
    let pintura: Awaited<ReturnType<typeof montarCoracao>> = null, tempoFala = 0, relogio = 0;
    const dizer = (t: string) => { clearTimeout(tempoFala); fala.textContent = t; fala.classList.toggle('visto', !!t); if (t) tempoFala = window.setTimeout(() => fala.classList.remove('visto'), 2600); };
    const andar = movimento((dt) => {
      if (fim.aborted) return false;
      if (!acabou) {
        const antes = p;
        // o coração fecha pelo relógio: num celular lento, com poucos quadros por segundo, o gesto não fica mais comprido
        const agora = performance.now(), foi = Math.min(0.4, (agora - relogio) / 1000); relogio = agora;
        p = limitar(p + (segura ? foi / FECHA : -foi / DESFAZ));
        costurarAte();
        if (segura) posar(p < 0.10 ? 1 : p < 0.42 ? 2 : p < 0.74 ? 3 : 4); else posar(p > 0.25 ? 3 : 0);
        if (p === 1 && antes < 1) void fechar();
      }
      const alvo = acabou || (segura && !quieto()) ? 1 : p * 0.6;
      zoom += (alvo - zoom) * (1 - Math.exp(-dt * (segura ? 1.7 : 3.2))); treme *= Math.exp(-dt * 7);
      olhar();
      return segura || acabou || p > 0 || zoom > 0.002;
    });
    const comecar = () => { if (acabou || segura) return; segura = true; if (!p) relogio = performance.now(); dizer(''); cena.classList.add('segurando'); andar(); };
    /** Quem solta com o coração praticamente fechado não perde nada: a linha termina sozinha. */
    const soltar = () => { if (!segura || acabou || p > 0.88) return; segura = false; cena.classList.remove('segurando'); if (p > 0.03) dizer('Quase! Segure mais um pouquinho'); andar(); };
    async function fechar() {
      acabou = true; segura = false; dia.disabled = true; dizer('');
      guia.style.opacity = '0';
      try { navigator.vibrate?.([18, 50, 34]); } catch { /* sem vibração */ }
      cena.classList.remove('segurando');
      await new Promise((ok) => setTimeout(ok, 130));
      const encher = pintura?.encher(0.9) ?? no0();
      setTimeout(() => { cena.classList.add('gesto-cheio'); void saltam.roteiro([[1, 60], [2, 0], [3, 70], [4, 40], [3, 70], [4, 40], [3, 70], [4, 60], [5, 3000]], 1, 30); treme = quieto() ? 0 : 0.07; chover(); }, 520);
      await encher;
      await new Promise((ok) => setTimeout(ok, quieto() ? 900 : 2100));
      if (!fim.aborted) { largar(); pronto({}); }
    }
    /** Sem WebGL, o coração se enche de uma vez, em cor lisa. */
    async function no0() { const c = no('path', { d: `${CORACAO_A_MAO}Z`, fill: '#7a2427' }); sobre.insertBefore(c, guia); await c.animate([{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'scale(1)' }], { duration: quieto() ? 1 : 520, easing: 'ease-out' }).finished; }

    function chover() {
      if (quieto()) return;
      const d = Math.min(2, devicePixelRatio || 1), g = petalas.getContext('2d')!; petalas.width = W * d; petalas.height = H * d;
      const n = W < 700 ? 30 : 44, s = Math.min(W, H) / 400 + 0.35;
      const todas = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + Math.random() * 0.5, v = 170 + Math.random() * 330; return { x: cx + Math.cos(a) * 34 * perto, y: cy + Math.sin(a) * 30 * perto, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 210, r: Math.random() * 7, vr: (Math.random() - 0.5) * 7, f: Math.random() * 6, t: (6 + Math.random() * 7) * s, c: VINHOS[i % VINHOS.length] }; });
      let t = 0;
      movimento((dt) => {
        t += dt; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.globalAlpha = 1 - limitar((t - 2.2) / 0.9);
        for (const q of todas) {
          const ar = Math.exp(-dt * 1.9); q.vx *= ar; q.vy = q.vy * ar + 330 * dt; q.f += dt * 3; q.x += (q.vx + Math.sin(q.f) * 34) * dt; q.y += q.vy * dt; q.r += q.vr * dt;
          g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(q.f)));
          g.beginPath(); g.moveTo(0, q.t); g.bezierCurveTo(-q.t * 1.1, q.t * 0.3, -q.t * 0.9, -q.t, 0, -q.t * 0.72); g.bezierCurveTo(q.t * 0.9, -q.t, q.t * 1.1, q.t * 0.3, 0, q.t); g.fillStyle = q.c; g.fill(); g.restore();
        }
        return t < 3.1 && !fim.aborted;
      })();
    }

    // ---------- dedo, mouse e teclado ----------
    const ouvir = { signal: fim } as const;
    dia.addEventListener('pointerdown', (e) => { if (e.button > 0) return; try { dia.setPointerCapture(e.pointerId); } catch { /* o dedo já saiu */ } comecar(); }, ouvir);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'] as const) dia.addEventListener(t, soltar, ouvir);
    dia.addEventListener('contextmenu', (e) => e.preventDefault(), ouvir);
    dia.addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) comecar(); }, ouvir);
    dia.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') soltar(); }, ouvir);
    // o leitor de tela só sabe clicar: um clique que não veio do dedo nem do teclado vale o gesto inteiro
    dia.addEventListener('click', (e) => { if (e.detail === 0 && !segura && !acabou && p === 0) { comecar(); const espera = setInterval(() => { if (acabou || fim.aborted) clearInterval(espera); else if (!segura) comecar(); }, 100); } }, ouvir);
    document.addEventListener('visibilitychange', () => { if (document.hidden) soltar(); }, ouvir);

    const tamanho = new ResizeObserver(medir);
    const largar = () => { tamanho.disconnect(); dois.fim(); };
    tamanho.observe(cena); medir(); costurarAte(); posar(0);
    fim.addEventListener('abort', () => { largar(); saltam.fim(); pintura?.destruir(); desistir(new DOMException('a pessoa saiu', 'AbortError')); }, { once: true });
    void montarCoracao(tela, Math.round(perto * CAIXA)).then((c) => { if (fim.aborted) c?.destruir(); else pintura = c; }).catch(() => {});
    void quem;
  });
}
