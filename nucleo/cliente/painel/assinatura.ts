// A assinatura que as primeiras pessoas fizeram com o dedo, quando o convite pedia uma. Hoje ninguém mais assina: onde existir, ela é desenhada de novo a partir do traço guardado.
import { assinaturaVale } from '../../compartilhado/casamento.js';
import { el } from '../comum/dom.ts';

const NS = 'http://www.w3.org/2000/svg';
/** Nula quando não veio assinatura ou quando o traço não é um desenho de verdade. */
export function assinatura(traco: string, de: string) {
  if (!traco || !assinaturaVale(traco)) return null;
  const n = (traco.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2);
  if (ys.length < 2) return null;
  const x = Math.min(...xs), y = Math.min(...ys), l = Math.max(1, Math.max(...xs) - x), a = Math.max(1, Math.max(...ys) - y), folga = Math.max(l, a) * .04;
  const svg = document.createElementNS(NS, 'svg'), c = document.createElementNS(NS, 'path');
  for (const [k, v] of Object.entries({ viewBox: `${x - folga} ${y - folga} ${l + folga * 2} ${a + folga * 2}`, role: 'img', 'aria-label': `Assinatura de ${de}` })) svg.setAttribute(k, v);
  c.setAttribute('d', traco);
  svg.append(c);
  return el('figure', { classe: 'assinatura' }, svg);
}
