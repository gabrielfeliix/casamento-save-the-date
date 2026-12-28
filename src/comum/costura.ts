// O pesponto vinho que atravessa o site: cada ponto é um pedacinho de linha, e a costura aparece ponto a ponto.
import { no } from '../letras.ts';

export interface Costura { readonly total: number; ate(comprimento: number): void; ponta(comprimento: number): { x: number; y: number; ang: number } }
export function costurar(grupo: SVGGElement, d: string, { passo = 15, ponto = 9.5, solto = 0.7 } = {}): Costura {
  const guia = no('path', { d }) as SVGPathElement, total = guia.getTotalLength(), n = Math.max(2, Math.round(total / passo)), vao = total / n, pontos: Element[] = [];
  const em = (l: number) => guia.getPointAtLength(Math.min(total, Math.max(0, l)));
  for (let i = 0; i < n; i++) {
    const a = em(i * vao + (vao - ponto) / 2), b = em(i * vao + (vao + ponto) / 2), s = Math.sin(i * 12.9898) * 43758.5453, torto = (s - Math.floor(s) - 0.5) * solto;
    pontos.push(no('path', { d: `M${a.x.toFixed(1)} ${(a.y + torto).toFixed(1)}L${b.x.toFixed(1)} ${(b.y - torto).toFixed(1)}`, visibility: 'hidden' }));
  }
  grupo.replaceChildren(...pontos);
  let feitos = 0;
  return {
    total,
    ate(l) { const alvo = Math.min(n, Math.max(0, Math.round(l / vao))); while (feitos < alvo) pontos[feitos++].removeAttribute('visibility'); while (feitos > alvo) pontos[--feitos].setAttribute('visibility', 'hidden'); },
    ponta(l) { const a = em(l - 2), b = em(l + 2); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, ang: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI }; },
  };
}
