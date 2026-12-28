// A folha de outubro de 2027, em linhas finas, com o sábado 9 esperando o coração. Serve à cena da data, ao gesto e ao postal.
import { no } from './letras.ts';

/** Colunas de 100, linhas de 92: o dia 1 cai numa sexta e o 9 é o segundo sábado. */
export const COL = 100, LIN = 92, TOPO = 176, LARGA = 700, ALTA = TOPO + LIN * 6;
export const lugarDoDia = (d: number) => { const c = d + 4; return [(c % 7 + 0.5) * COL, TOPO + (Math.floor(c / 7) + 0.5) * LIN] as const; };
export const NOVE = lugarDoDia(9);
/** Coração de uma mão só, que cruza um pouco a linha no fim. Cabe em 100 por 100, com o meio no zero. */
export const CORACAO_A_MAO = 'M1 47C-20 27 -51 9 -49 -18C-47 -43 -15 -47 1 -19C13 -48 48 -45 50 -17C52 9 21 28 -5 52';

export function folhinha(classe = '') {
  const svg = no('svg', { viewBox: `0 0 ${LARGA} ${ALTA}`, class: `folhinha ${classe}`, 'aria-hidden': 'true' }) as SVGSVGElement;
  const linhas = no('g', { class: 'f-linhas' }), dias = no('g', { class: 'f-dias' });
  svg.append(no('text', { class: 'f-mes', x: 350, y: 62, 'text-anchor': 'middle', 'letter-spacing': 3 }, 'outubro'), no('text', { class: 'f-ano', x: 350, y: 104, 'text-anchor': 'middle', 'letter-spacing': 9 }, '2027'));
  'DSTQQSS'.split('').forEach((d, i) => svg.append(no('text', { class: 'f-semana', x: (i + 0.5) * COL, y: TOPO - 17, 'text-anchor': 'middle' }, d)));
  for (let i = 0; i <= 6; i++) linhas.append(no('path', { d: `M6 ${TOPO + i * LIN + Math.sin(i * 7) * 1.2}L${LARGA - 6} ${TOPO + i * LIN + Math.cos(i * 5) * 1.2}` }));
  for (let d = 1; d <= 31; d++) { const [x, y] = lugarDoDia(d); dias.append(no('text', { x, y: y + 13, 'text-anchor': 'middle', ...(d === 9 ? { class: 'f-nove' } : {}) }, String(d))); }
  const sobre = no('g', { class: 'f-sobre', transform: `translate(${NOVE[0]} ${NOVE[1]})` });
  svg.append(linhas, dias, sobre);
  return { svg, sobre };
}
