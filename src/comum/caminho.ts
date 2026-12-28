// O mapa de cada animação: as poses, e os quadros desenhados que levam de uma à outra.
import dados from '../quadros.json';

export type Cena = keyof typeof dados;
export interface Medida {
  /** Tamanho do quadro, quantos são e quantos cabem por linha na folha. */
  l: number; a: number; n: number; col: number;
  /** O eixo do corpo e a linha do chão dentro do quadro. */
  x: number; y: number;
  /** Quadros por passagem, em que quadro está cada pose e que poses cada passagem liga. */
  passos: number; pose: number[]; pares: number[][];
}
export const medidas = dados as unknown as Record<Cena, Medida>;

/** Onde o quadro está na folha: coluna e linha. */
export const casa = ({ col }: Medida, i: number) => [i % col, Math.floor(i / col)] as const;

/** Os quadros de onde o desenho está até a pose pedida, pelas passagens desenhadas. Voltar por uma passagem vale, mas custa um pouco mais. */
export function caminho({ passos, pose, pares }: Medida, de: number, ate: number): number[] {
  if (de === pose[ate] || !pares.length) return [pose[ate] ?? 0];
  const trecho = (i: number, volta: boolean) => { const q = Array.from({ length: passos }, (_, k) => i * passos + k); q.push(pose[pares[i][1]]); return volta ? q.reverse() : q; };
  // cada lugar alcançado guarda o preço e os quadros até ele
  const visto = new Map<number, { preco: number; quadros: number[]; certo?: boolean }>(), i = Math.floor(de / passos), t = de - i * passos;
  const oferecer = (p: number, preco: number, quadros: number[]) => { const v = visto.get(p); if (!v || preco < v.preco) visto.set(p, { preco, quadros }); };
  const parado = pose.indexOf(de);
  if (parado >= 0) oferecer(parado, 0, [de]);
  else if (pares[i]) { oferecer(pares[i][1], passos - t, trecho(i, false).slice(t)); oferecer(pares[i][0], t * 1.15, trecho(i, true).slice(passos - t)); }
  for (;;) {
    let p = -1;
    for (const [k, v] of visto) if (!v.certo && (p < 0 || v.preco < visto.get(p)!.preco)) p = k;
    if (p < 0) return [pose[ate]];
    const aqui = visto.get(p)!;
    if (p === ate) return aqui.quadros;
    aqui.certo = true;
    pares.forEach(([a, b], k) => {
      if (a === p && !visto.get(b)?.certo) oferecer(b, aqui.preco + passos, [...aqui.quadros, ...trecho(k, false).slice(1)]);
      if (b === p && !visto.get(a)?.certo) oferecer(a, aqui.preco + passos * 1.15, [...aqui.quadros, ...trecho(k, true).slice(1)]);
    });
  }
}
/** Sai devagar e chega devagar, sem perder o embalo do meio. */
export const embalo = (u: number) => 0.45 * u + 0.55 * u * u * (3 - 2 * u);
