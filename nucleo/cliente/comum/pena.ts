// A assinatura desenhada da lembrança: o nome na letra de mão, com um traço de pena embaixo, grosso e fino como tinta de verdade.
const TINTA = '#3c1016', LETRA = '"Great Vibes", cursive';
type Ponto = [x: number, y: number];

/** A letra precisa chegar antes do desenho. */
export const trazerPena = (nome: string) => document.fonts.load('120px "Great Vibes"', nome);

/** O nome inteiro quando cabe grande; senão o primeiro e o último; senão só o primeiro. */
function caber(x: CanvasRenderingContext2D, nome: string, largura: number, maior: number, menor: number) {
  const partes = nome.trim().split(/\s+/), jeitos = [partes.join(' '), ...(partes.length > 2 ? [`${partes[0]} ${partes.at(-1)}`] : []), partes[0]];
  x.font = `100px ${LETRA}`;
  const corpoDe = (t: string) => Math.min(maior, largura / x.measureText(t).width * 100), texto = jeitos.find((t) => corpoDe(t) >= menor) ?? jeitos.at(-1)!;
  return { texto, corpo: corpoDe(texto) };
}
const curva = ([a, b, c, d]: Ponto[], t: number): Ponto => { const r = 1 - t, k = [r * r * r, 3 * r * r * t, 3 * r * t * t, t * t * t]; return [0, 1].map((i) => a[i] * k[0] + b[i] * k[1] + c[i] * k[2] + d[i] * k[3]) as Ponto; };
/** A pena vai até o fim do nome, faz a volta e some no caminho de volta. As medidas são partes da largura; `cheio` é onde ela aperta mais. */
const FLOREIO: { por: Ponto[]; cheio: number }[] = [
  { por: [[0, 0.030], [0.22, -0.045], [0.60, 0.030], [0.965, -0.030]], cheio: 1 },
  { por: [[0.965, -0.030], [1.045, -0.043], [1.040, 0.022], [0.930, 0.034]], cheio: 0.45 },
  { por: [[0.930, 0.034], [0.74, 0.055], [0.56, 0.028], [0.36, 0.070]], cheio: 0.62 },
];
function florear(x: CanvasRenderingContext2D, esquerda: number, y: number, largura: number, grossa: number) {
  x.lineCap = 'round';
  for (const { por, cheio } of FLOREIO) {
    let [px, py] = por[0];
    for (let i = 1; i <= 90; i++) {
      const t = i / 90, [nx, ny] = curva(por, t);
      x.lineWidth = Math.max(1.4, grossa * cheio * Math.sin(Math.PI * t) ** 1.3);
      x.beginPath(); x.moveTo(esquerda + px * largura, y + py * largura); x.lineTo(esquerda + nx * largura, y + ny * largura); x.stroke();
      px = nx; py = ny;
    }
  }
}
/** `x` é o meio e `y`, a linha onde o nome se apoia. `largura` é até onde ele pode ir. */
export function assinar(g: CanvasRenderingContext2D, nome: string, { x, y, largura, maior = 150, menor = 58, cor = TINTA }: { x: number; y: number; largura: number; maior?: number; menor?: number; cor?: string }) {
  g.save();
  const { texto, corpo } = caber(g, nome, largura, maior, menor);
  g.font = `${corpo}px ${LETRA}`; g.textAlign = 'center'; g.fillStyle = g.strokeStyle = cor;
  g.fillText(texto, x, y);
  const traco = Math.min(largura, Math.max(g.measureText(texto).width * 0.96, largura * 0.5));
  florear(g, x - traco / 2, y + corpo * 0.36, traco, corpo * 0.062);
  g.restore();
}
