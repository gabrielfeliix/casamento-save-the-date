// O letreiro da abertura, na composição que o noivo escolheu: SAVE THE em Bodoni, "Date" escrita à mão, os nomes, a data e o lugar.
// Tudo num desenho só, para a composição crescer e diminuir inteira. Quem usa leitor de tela ouve o h1 da página.
import { DATE } from './letreiro.ts';

const NS = 'http://www.w3.org/2000/svg';
export const no = (tag: string, props: Record<string, string | number>, ...filhos: (Node | string)[]) => { const e = document.createElementNS(NS, tag); for (const k in props) e.setAttribute(k, String(props[k])); e.append(...filhos); return e; };
export const CORACAO = 'M0 -7C-4 -15 -17 -15 -17 -4C-17 5 -6 11 0 18C6 11 17 5 17 -4C17 -15 4 -15 0 -7Z';

const macio = (t: number) => t * t * (3 - 2 * t);
type Passo = readonly [comeca: number, dura: number, mostrar: (t: number) => void];

export function montarLetreiro(lugar: HTMLElement) {
  const passos: Passo[] = [], mascaras = no('defs', {});
  mascaras.append(no('linearGradient', { id: 'molhado' }, no('stop', { offset: 0, 'stop-color': '#fff' }), no('stop', { offset: 0.84, 'stop-color': '#fff' }), no('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 })));
  /** A tinta corre da esquerda para a direita, com a ponta macia. */
  function correr(alvo: Element, nome: string, y: number, alto: number, de: number, ate: number, comeca: number, dura: number) {
    const barra = no('rect', { x: de, y: y - alto, height: alto * 1.45, width: 0, fill: 'url(#molhado)' });
    mascaras.append(no('mask', { id: nome, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 740, height: 850 }, barra));
    alvo.setAttribute('mask', `url(#${nome})`);
    passos.push([comeca, dura, (t) => { barra.setAttribute('width', String((ate - de) * 1.22 * t)); if (t === 1) alvo.removeAttribute('mask'); }]);
    return alvo;
  }
  const palavra = (texto: string, y: number, classe: string, passo: number, x = 370) => no('text', { class: classe, x: x + passo / 2, y, 'text-anchor': 'middle', 'letter-spacing': passo }, texto);
  /** A caneta escreve o traço no ritmo dado. */
  function escrever(d: string, comeca: number, dura: number) {
    const p = no('path', { d, pathLength: 1, 'stroke-dasharray': '1 1.2', 'stroke-dashoffset': 1, class: 'traco' });
    passos.push([comeca, dura, (t) => { p.setAttribute('stroke-dashoffset', String(1 - t)); p.setAttribute('visibility', t > 0 ? 'visible' : 'hidden'); if (t === 1) p.removeAttribute('stroke-dasharray'); }]);
    return p;
  }
  function bater(alvo: Element, x: number, y: number, tamanho: number, comeca: number) {
    passos.push([comeca, 0.7, (t) => { const s = t === 0 ? 0 : tamanho * (1 - Math.exp(-6 * t) * Math.cos(9 * t)); alvo.setAttribute('transform', `translate(${x} ${y}) scale(${t === 1 ? tamanho : s})`); }]);
    return alvo;
  }
  const regua = (d: string, comeca: number) => { const p = no('path', { d, pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }); passos.push([comeca, 0.7, (t) => p.setAttribute('stroke-dashoffset', String(1 - macio(t)))]); return p; };

  const svg = no('svg', { viewBox: '0 0 740 800', class: 'letras', 'aria-hidden': 'true' }, mascaras,
    correr(palavra('SAVE', 118, 'l-save', 30), 'm-save', 118, 130, 130, 610, 0, 1.15),
    correr(palavra('THE', 180, 'l-the', 10), 'm-the', 180, 50, 290, 450, 0.75, 0.6),
    no('g', { transform: 'translate(134 176) scale(.342) skewX(-9)' }, escrever(DATE.tracos[0], 1.15, 1.25), escrever(DATE.tracos[1], 2.32, 1.1), escrever(DATE.tracos[2], 3.42, 0.28)),
    bater(no('path', { d: CORACAO }), 370, 436, 1.05, 3.7),
    correr(no('text', { class: 'l-nomes', x: 372, y: 546, 'text-anchor': 'middle', 'letter-spacing': 4.5 }, 'GABRIEL', no('tspan', { class: 'l-e', dx: 14 }, 'e'), no('tspan', { dx: 14 }, 'DAYSEANNE')), 'm-nomes', 546, 60, 30, 715, 3.9, 1.1),
    no('g', { class: 'l-regua' }, regua('M346 600H196', 4.7), regua('M394 600H544', 4.7)), bater(no('path', { d: CORACAO }), 370, 600, 0.6, 4.6),
    correr(palavra('09 de outubro de 2027', 674, 'l-data', 2.5), 'm-data', 674, 52, 96, 640, 4.95, 0.9),
    correr(palavra('Natal, RN', 732, 'l-lugar', 3), 'm-lugar', 732, 46, 230, 500, 5.45, 0.6));
  lugar.append(svg);
  const total = Math.max(...passos.map(([c, d]) => c + d)), em = (t: number) => { for (const [c, d, mostrar] of passos) mostrar(Math.min(1, Math.max(0, (t - c) / d))); };
  em(0);
  let relogio = 0;
  return {
    /** Tudo escrito, de uma vez. */
    pronto() { cancelAnimationFrame(relogio); em(total); },
    /** Escreve na tela, no tempo da mão. */
    escrever() {
      return new Promise<void>((ok) => {
        let antes = 0, t = 0;
        const passo = (agora: number) => {
          // em segundo plano o tempo não corre: ninguém perde a escrita
          t += antes ? Math.min(0.05, (agora - antes) / 1000) : 0; antes = agora;
          em(t);
          if (t < total) relogio = requestAnimationFrame(passo); else ok();
        };
        relogio = requestAnimationFrame(passo);
      });
    },
  };
}
