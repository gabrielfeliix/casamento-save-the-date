import { renderSVG } from 'uqr';
import { el } from './dom.ts';

export function qr(texto: string, rotulo = 'QR Code do Pix') {
  const svg = new DOMParser().parseFromString(renderSVG(texto, { border: 0, ecc: 'M' }), 'image/svg+xml').documentElement;
  return el('div', { classe: 'pix-qr', role: 'img', 'aria-label': rotulo }, document.importNode(svg, true));
}
