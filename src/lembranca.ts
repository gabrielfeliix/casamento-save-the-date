// A lembrança: um postal pintado com o beijo, a folha de outubro com o coração costurado no dia 9 e o nome de quem vai.
import './gesto.css';
import { el } from './comum/dom.ts';
import { ALTA, COL, CORACAO_A_MAO, LARGA, LIN, lugarDoDia, NOVE, TOPO } from './folhinha.ts';

export interface Pessoa { nome: string; crianca: boolean }
export interface PresencaFeita { nome: string; pessoas: Pessoa[] }

const L = 1080, A = 1350, ESCURO = '#4b1617';
const arte = (src: string) => new Promise<HTMLImageElement>((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });
/** "Ana vai", "Ana e João vão", "Ana e mais 2 vão". */
export function quemVai(p: PresencaFeita) {
  const nomes = p.pessoas.length ? p.pessoas.map((x) => x.nome) : [p.nome], curto = (n: string) => n.trim().split(/\s+/)[0], n = nomes.length;
  return n === 1 ? `${curto(nomes[0])} vai` : n === 2 ? `${curto(nomes[0])} e ${curto(nomes[1])} vão` : `${curto(nomes[0])} e mais ${n - 1} vão`;
}

export async function pintarPostal(p: PresencaFeita): Promise<HTMLCanvasElement> {
  const tela = el('canvas', { width: L, height: A, role: 'img', 'aria-label': `Postal com o beijo dos dois pintado, a folha de outubro com um coração no dia 9 e a frase: ${quemVai(p)}` }), g = tela.getContext('2d')!;
  const [fundo] = await Promise.all([arte('/arte/postal.webp'), ...['500 20px "Bodoni Moda Variable"', '700 20px "Bodoni Moda Variable"', '600 20px "Quicksand Variable"'].map((f) => document.fonts.load(f))]);
  g.drawImage(fundo, 0, 0, L, A);
  // a Bodoni afina os traços conforme o corpo: escrita pequena e ampliada, os fios finos não somem no postal
  const BASE = 20, corpo = '"Quicksand Variable", sans-serif';
  const escrever = (t: string, x: number, y: number, px: number, { peso = 500, letra = '"Bodoni Moda Variable", Didot, Georgia, serif', meio = 'center' as CanvasTextAlign, solto = 0, cor = ESCURO } = {}) => {
    const k = px / BASE; g.save(); g.translate(x + solto / 2, y); g.scale(k, k); g.font = `${peso} ${BASE}px ${letra}`; g.fillStyle = cor; g.textAlign = meio; if ('letterSpacing' in g) g.letterSpacing = `${solto / k}px`; g.fillText(t, 0, 0); g.restore();
  };
  const largura = (t: string, px: number) => { g.font = `500 ${BASE}px "Bodoni Moda Variable", Didot, Georgia, serif`; return g.measureText(t).width * px / BASE; };
  escrever('GABRIEL e DAYSEANNE'.replace(' e ', '  e  '), L / 2, 104, 33, { solto: 7 });
  // o nome cresce até onde cabe
  const frase = quemVai(p); const px = Math.max(64, Math.min(176, 176 * (L - 150) / largura(frase, 176)));
  escrever(frase, L / 2, 224 + px * 0.34, px);

  // a folhinha, no marfim de baixo
  const k = 0.55;
  g.save(); g.translate(84, A - ALTA * k - 22); g.scale(k, k);
  escrever('outubro', LARGA / 2, 96, 66, { solto: 3 });
  g.strokeStyle = 'rgb(119 72 64 / .42)'; g.lineWidth = 1.8;
  for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(6, TOPO + i * LIN); g.lineTo(LARGA - 6, TOPO + i * LIN); g.stroke(); }
  'DSTQQSS'.split('').forEach((d, i) => escrever(d, (i + 0.5) * COL, TOPO - 18, 24, { peso: 600, letra: corpo, cor: '#774840' }));
  for (let d = 1; d <= 31; d++) if (d !== 9) { const [x, y] = lugarDoDia(d); escrever(String(d), x, y + 14, 39); }
  g.translate(NOVE[0], NOVE[1]);
  const c = new Path2D(`${CORACAO_A_MAO}Z`), luz = g.createLinearGradient(-40, -46, 40, 50);
  luz.addColorStop(0, '#a04a49'); luz.addColorStop(0.5, '#7a2629'); luz.addColorStop(1, '#5a1a1d');
  g.save(); g.scale(0.9, 0.9); g.shadowColor = 'rgb(66 26 22 / .5)'; g.shadowBlur = 9; g.shadowOffsetY = 5; g.fillStyle = luz; g.fill(c); g.shadowColor = 'transparent';
  // as cerdas dentro da tinta
  g.clip(c); for (let i = 0; i < 26; i++) { g.strokeStyle = i % 3 ? 'rgb(40 8 10 / .15)' : 'rgb(255 226 212 / .20)'; g.lineWidth = 1 + (i % 4) * 0.7; g.beginPath(); g.moveTo(-60, -48 + i * 4.1); g.bezierCurveTo(-20, -56 + i * 4.1, 20, -42 + i * 4.1, 60, -54 + i * 4.1); g.stroke(); }
  g.restore();
  g.strokeStyle = '#7a2423'; g.lineWidth = 3; g.lineCap = 'round'; g.setLineDash([6, 6]); g.save(); g.scale(1.1, 1.1); g.stroke(new Path2D(CORACAO_A_MAO)); g.restore(); g.setLineDash([]);
  escrever('9', 0, 14, 46, { peso: 700, cor: '#FBF5EE' });
  g.restore();

  // a data e o lugar, ao lado
  const x = 810;
  escrever('09 . 10 . 2027', x, 1040, 62);
  escrever('sábado, às 15h20', x, 1100, 32, { peso: 600, letra: corpo });
  g.fillStyle = '#7a2629'; g.save(); g.translate(x, 1152); g.scale(0.26, 0.26); g.fill(c); g.restore();
  escrever('Restaurante', x, 1220, 38); escrever('Tábua de Carne', x, 1264, 38);
  escrever('Natal, RN', x, 1306, 26, { peso: 600, letra: corpo, solto: 1, cor: '#774840' });
  return tela;
}

export async function lembranca(palco: HTMLElement, presenca: PresencaFeita) {
  const tela = await pintarPostal(presenca), imagem = new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', 0.92)), nome = 'save-the-date-gabriel-e-dayseanne.jpg';
  const botao = el('button', { type: 'button', classe: 'botao botao-claro', click: async () => {
    const b = await imagem; if (!b) return;
    const arquivo = new File([b], nome, { type: 'image/jpeg' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] })) { try { await navigator.share({ files: [arquivo] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    const url = URL.createObjectURL(b), a = el('a', { href: url, download: nome });
    palco.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } }, 'Guardar a lembrança');
  palco.replaceChildren(el('div', { classe: 'postal' }, tela, botao));
}
