type Filho = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | null | undefined | ((e: any) => void)>;

/** Cria um elemento. Texto sempre entra como texto, nunca como HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...filhos: Filho[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (typeof v === 'function') e.addEventListener(k, v);
    else if (k === 'classe') e.className = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...filhos.filter((f): f is Node | string => f !== null && f !== undefined && f !== false));
  return e;
}

const NS = 'http://www.w3.org/2000/svg';
/** Desenho vetorial simples a partir de caminhos escritos no código. */
export function desenho(caixa: string, caminhos: string[], classe: string, cheio = false): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', caixa);
  s.setAttribute('class', classe);
  s.setAttribute('aria-hidden', 'true');
  for (const d of caminhos) {
    const c = document.createElementNS(NS, 'path');
    c.setAttribute('d', d);
    c.setAttribute(cheio ? 'fill' : 'stroke', 'currentColor');
    if (!cheio) { c.setAttribute('fill', 'none'); c.setAttribute('stroke-width', '1.9'); c.setAttribute('stroke-linecap', 'round'); c.setAttribute('stroke-linejoin', 'round'); }
    s.append(c);
  }
  return s;
}

export const ICONE = {
  pix: () => desenho('0 0 24 24', ['M5.283 18.36a3.505 3.505 0 0 0 2.493-1.032l3.6-3.6a.684.684 0 0 1 .946 0l3.613 3.613a3.504 3.504 0 0 0 2.493 1.032h.71l-4.56 4.56a3.647 3.647 0 0 1-5.156 0L4.85 18.36ZM18.428 5.627a3.505 3.505 0 0 0-2.493 1.032l-3.613 3.614a.67.67 0 0 1-.946 0l-3.6-3.6A3.505 3.505 0 0 0 5.283 5.64h-.434l4.573-4.572a3.646 3.646 0 0 1 5.156 0l4.559 4.559ZM1.068 9.422 3.79 6.699h1.492a2.483 2.483 0 0 1 1.744.722l3.6 3.6a1.73 1.73 0 0 0 2.443 0l3.614-3.613a2.482 2.482 0 0 1 1.744-.723h1.767l2.737 2.737a3.646 3.646 0 0 1 0 5.156l-2.736 2.736h-1.768a2.482 2.482 0 0 1-1.744-.722l-3.613-3.613a1.77 1.77 0 0 0-2.444 0l-3.6 3.6a2.483 2.483 0 0 1-1.744.722H3.791l-2.723-2.723a3.646 3.646 0 0 1 0-5.156'], 'icone', true),
  cartao: () => desenho('0 0 24 24', ['M4.6 5h14.8A2.6 2.6 0 0 1 22 7.600v8.800a2.6 2.6 0 0 1-2.6 2.600H4.600A2.600 2.600 0 0 1 2 16.400V7.600A2.600 2.600 0 0 1 4.600 5Z', 'M2.300 9.600h19.400', 'M6 15h3.600'], 'icone'),
  ir: () => desenho('0 0 24 24', ['M9 5l7 7-7 7'], 'seta'),
  fechar: () => desenho('0 0 24 24', ['M5.500 5.500l13 13', 'M18.500 5.500l-13 13'], 'icone'),
  voltar: () => desenho('0 0 24 24', ['M15 5l-7 7 7 7'], 'seta'),
  mais: () => desenho('0 0 24 24', ['M12 5.500v13', 'M5.500 12h13'], 'icone'),
  calendario: () => desenho('0 0 24 24', ['M5.500 5.500h13A1.500 1.500 0 0 1 20 7v11.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18.500V7a1.500 1.500 0 0 1 1.500-1.500Z', 'M4 10h16', 'M8.500 3.500v4', 'M15.500 3.500v4'], 'icone'),
  /** Prato com os talheres: o acerto é direto no restaurante. */
  prato: () => desenho('0 0 24 24', ['M13 7.200a4.800 4.800 0 1 0 0 9.600a4.800 4.800 0 1 0 0-9.600Z', 'M4 4v4.200a1.700 1.700 0 0 0 3.400 0V4', 'M5.700 4v16', 'M20.500 20V4c-1.400 1-2 3-2 5.500V13h2'], 'icone'),
  elo: () => desenho('0 0 24 24', ['M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1', 'M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1'], 'icone'),
};
