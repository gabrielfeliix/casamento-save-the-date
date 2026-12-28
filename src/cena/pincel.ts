// O pincel: cada pincelada é uma fita de cerdas desenhada numa tela escondida, que guarda a altura da tinta, a hora em que ela foi posta
// e para que lado o pincel ia. Quem mostra a tinta (pintura.ts, coracao.ts) lê essas três coisas para dar relevo, brilho molhado e arrasto.
import { limitar, programas, usar } from './gl.ts';

/** Uma pincelada em andamento. */
export interface Pincelada { ate(x: number, y: number, forca?: number): void; soltar(): void }
export interface OpcoesPincelada {
  largura: number;
  /** 0 tinta farta, 1 pincel quase seco. */
  seco?: number;
  /** Hora em que a tinta foi posta; no passado, ela já nasce seca. Numa pincelada comprida ela anda, e o começo seca antes do fim. */
  hora?: number | (() => number);
}

/** Onde a pintura acaba embaixo: altura na esquerda, altura na direita, onde vira de uma para a outra e o tamanho do desfiado, em pontos. */
export type Beirada = readonly [number, number, number, number];
export const SEM_BEIRADA: Beirada = [1e6, 1e6, 0.5, 1];

const RUIDO = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
`;
const FITA_VS = /* glsl */ `
uniform vec2 uTela;
in vec2 aPos; in vec4 aFita; in vec4 aMais;
out vec2 vP; out vec4 vFita; out vec4 vMais;
void main(){ vP = aPos; vFita = aFita; vMais = aMais; gl_Position = vec4(aPos / uTela * 2. - 1., 0., 1.); }`;
const FITA_FS = /* glsl */ `
${RUIDO}
uniform vec4 uBeirada; uniform vec2 uTela;
in vec2 vP; in vec4 vFita; in vec4 vMais;
layout(location = 0) out vec4 altura; layout(location = 1) out vec4 rumo;
void main(){
  float u = vFita.x, v = vFita.y, forca = vFita.z, hora = vFita.w, meia = vMais.x, semente = vMais.y, seco = vMais.z, ang = vMais.w;
  v += (ruido(vec2(u * .011, semente)) - .5) * .05;
  float px = v * meia;
  // cerdas finas, tufos e o corpo da tinta, compridos no sentido do pincel
  float fina = ruido(vec2(px / 1.7 + semente * 17.3, u * .0045 + semente));
  float tufo = ruido(vec2(px / 6.5 + semente * 7.1, u * .007 - semente));
  float corpo = ruido(vec2(px / 24. + semente * 3.7, u * .012 + semente * 2.));
  float cerda = fina * .40 + tufo * .38 + corpo * .22;
  float beira = 1. - abs(v);
  // a tinta acaba em farpas na beira, no começo e no fim, nunca numa linha
  float falha = seco + (1. - smoothstep(0., .30, beira)) * .55 + (1. - forca) * 1.15;
  float a = smoothstep(falha - .16, falha + .10, cerda * .86 + .16);
  a *= smoothstep(0., .05, beira - .10 * (1. - tufo));
  a *= smoothstep(0., 20., u - 52. * (1. - tufo) * (.4 + .6 * abs(v)) + 6.);
  // a beirada de baixo da pintura: pinceladas deitadas que se desfiam sobre a parede
  float lado = smoothstep(uBeirada.z - .22, uBeirada.z + .22, vP.x / uTela.x);
  float chao = mix(uBeirada.x, uBeirada.y, lado) + (ruido(vec2(vP.x * .006, 3.)) - .5) * uBeirada.w * .9;
  float deitada = ruido(vec2(vP.x * .010 + vP.y * .004, vP.y * .34)) * .62 + ruido(vec2(vP.x * .022, vP.y * .85 + 9.)) * .38;
  a *= smoothstep(-.10, .13, (chao - vP.y) / uBeirada.w + (deitada - .5) * 1.5);
  if (a < .003) discard;
  // a tinta empurrada pelo pincel sobe nas beiras
  float h = .26 + .60 * cerda + .30 * smoothstep(.70, .93, abs(v)) * tufo + .10 * corpo;
  altura = vec4(h, hora, fina, 1.) * a;
  rumo = vec4(cos(ang) * .5 + .5, sin(ang) * .5 + .5, tufo, 1.) * a;
}`;

const LADO = 14;
type Borda = [number, number, number, number];

export async function criarPincel(gl: WebGL2RenderingContext) {
  // sem textura de meia precisão a tinta ainda aparece, só com o relevo menos macio
  const meia = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  const { fita } = await programas(gl, { fita: [FITA_VS, FITA_FS] });
  const vao = gl.createVertexArray()!, buf = gl.createBuffer()!;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  for (const [nome, n, de] of [['aPos', 2, 0], ['aFita', 4, 2], ['aMais', 4, 6]] as const) {
    const l = gl.getAttribLocation(fita, nome);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, de * 4);
  }
  gl.bindVertexArray(null);

  let W = 1, H = 1, w = 1, h = 1, quadro: WebGLFramebuffer | null = null, tex: WebGLTexture[] = [], beirada: Beirada = SEM_BEIRADA;
  let fila: number[] = [];

  function medir(largura: number, altura: number, nitidez: number, onde: Beirada = SEM_BEIRADA) {
    W = largura; H = altura; beirada = onde; fila = [];
    const nw = Math.max(1, Math.round(W * nitidez)), nh = Math.max(1, Math.round(H * nitidez));
    if (quadro && nw === w && nh === h) return limpar();
    w = nw; h = nh;
    for (const t of tex) gl.deleteTexture(t);
    quadro ??= gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadro);
    tex = [0, 1].map((i) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, meia ? gl.RGBA16F : gl.RGBA8, w, h);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
      return t;
    });
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    limpar();
  }
  function limpar() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadro);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  let vez = 0;
  function pincelada({ largura, seco = 0.06, hora = 0 }: OpcoesPincelada): Pincelada {
    const raio = largura / 2, semente = (++vez * 0.6180339) % 1 * 9 + 1;
    let ax = 0, ay = 0, mx = 0, my = 0, n = 0, u = 0, tx = 0, ty = 0, ultima: Borda | null = null, forcaAntes = 0.2, solta = false;
    const por = (x: number, y: number, dx: number, dy: number, forca: number) => {
      const d = Math.hypot(dx, dy) || 1;
      // o pincel vira com peso: a direção segue o dedo com um pequeno atraso
      const k = tx || ty ? 0.34 : 1;
      tx += (dx / d - tx) * k; ty += (dy / d - ty) * k;
      const m = Math.hypot(tx, ty) || 1, nx = -ty / m, ny = tx / m;
      const h = typeof hora === 'function' ? hora() : hora, agora: Borda = [x + nx * raio, y + ny * raio, x - nx * raio, y - ny * raio], ang = Math.atan2(ty, tx);
      if (ultima) {
        const c = Math.hypot(x - (ultima[0] + ultima[2]) / 2, y - (ultima[1] + ultima[3]) / 2), u2 = u + c;
        const v = (b: Borda, i: 0 | 2, comp: number, f: number) => [b[i], b[i + 1], comp, i ? 1 : -1, f, h, raio, semente, seco, ang];
        const a0 = v(ultima, 0, u, forcaAntes), a1 = v(ultima, 2, u, forcaAntes), b0 = v(agora, 0, u2, forca), b1 = v(agora, 2, u2, forca);
        fila.push(...a0, ...a1, ...b0, ...b0, ...a1, ...b1);
        u = u2;
      }
      ultima = agora; forcaAntes = forca;
    };
    /** Curva macia entre os meios dos pontos: o dedo manda poucos pontos por segundo. */
    const curva = (x: number, y: number, forca: number) => {
      const nx = (ax + x) / 2, ny = (ay + y) / 2, comp = Math.hypot(nx - mx, ny - my), passos = Math.max(1, Math.ceil(comp / LADO)), f0 = forcaAntes;
      for (let i = 1; i <= passos; i++) {
        const t = i / passos, q = 1 - t, px = q * q * mx + 2 * q * t * ax + t * t * nx, py = q * q * my + 2 * q * t * ay + t * t * ny;
        por(px, py, 2 * q * (ax - mx) + 2 * t * (nx - ax), 2 * q * (ay - my) + 2 * t * (ny - ay), f0 + (forca - f0) * t);
      }
      mx = nx; my = ny; ax = x; ay = y;
    };
    return {
      ate(x, y, forca = 1) {
        if (solta) return;
        if (!n++) { ax = mx = x; ay = my = y; return; }
        if (Math.hypot(x - ax, y - ay) < 3) return;
        curva(x, y, limitar(forca));
      },
      soltar() {
        if (solta || n < 2) { solta = true; return; }
        solta = true;
        // o fim da pincelada: as cerdas vão saindo da tela uma a uma
        const m = Math.hypot(tx, ty) || 1, dx = tx / m, dy = ty / m, cauda = largura * 0.62;
        for (let i = 1; i <= 6; i++) por(ax + dx * cauda * i / 6, ay + dy * cauda * i / 6, dx, dy, Math.max(0, 1 - i / 5.5));
      },
    };
  }

  /** Põe na tela escondida tudo o que foi pintado desde a última vez. */
  function descarregar() {
    if (!fila.length || !quadro) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadro);
    gl.viewport(0, 0, w, h);
    usar(gl, fita, { uTela: [W, H], uBeirada: beirada });
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fila), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, fila.length / 10);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    fila = [];
    return true;
  }
  return { medir, limpar, pincelada, descarregar, get altura() { return tex[0]; }, get rumo() { return tex[1]; }, get passo() { return [1 / w, 1 / h] as const; } };
}
export type Pincel = Awaited<ReturnType<typeof criarPincel>>;

/** Um caminho em frações da tela (x, y, x, y...) vira uma pincelada animada: devolve quanto falta quando avança. */
export function percorrer(p: Pincelada, caminho: readonly number[], W: number, H: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < caminho.length; i += 2) pts.push([caminho[i] * W, caminho[i + 1] * H]);
  const amostras: [number, number][] = [];
  // Catmull-Rom, para os pontos escolhidos caírem de verdade no caminho
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 14; j++) {
    const t = j / 14, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    amostras.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) as [number, number]);
  }
  amostras.push(pts[pts.length - 1]);
  let feito = 0;
  return {
    total: amostras.length,
    /** Leva o pincel até a fração `t` do caminho e devolve onde ele está. */
    ate(t: number) {
      const alvo = Math.min(amostras.length, Math.ceil(limitar(t) * amostras.length));
      for (; feito < alvo; feito++) p.ate(...amostras[feito]);
      if (feito === amostras.length) p.soltar();
      return amostras[Math.max(0, feito - 1)];
    },
  };
}
