// O coração do dia 9 se enche de tinta: o mesmo pincel da abertura, só que a tinta fica dentro da costura e incha nas beiras.
import { CORACAO_A_MAO } from '../folhinha.ts';
import { abrirGL, grade, limitar, programas, soltarGL, usar } from './gl.ts';
import { criarPincel, percorrer } from './pincel.ts';

/** A tela mede 160 por 160 na escala do desenho: o coração, 100 por 100, e folga para o respingo. */
export const CAIXA = 160;
const VS = /* glsl */ `in vec2 aUv; out vec2 vUv; void main(){ vUv = aUv; gl_Position = vec4(aUv.x * 2. - 1., 1. - aUv.y * 2., 0., 1.); }`;
const FS = /* glsl */ `
in vec2 vUv; out vec4 cor;
uniform sampler2D uAltura, uRumo, uForma; uniform vec2 uPasso, uLuz; uniform float uTempo;
void main(){
  vec4 A = texture(uAltura, vUv), B = texture(uRumo, vUv); vec2 F = texture(uForma, vUv).rg;
  float idade = A.a > .01 ? uTempo - A.g / A.a : 99., fiapo = A.a > .01 ? B.b / B.a * .65 + A.b / A.a * .35 : 0.;
  float posta = smoothstep(.10, .5, A.a) * smoothstep(0., .035, idade - .07 * (1. - fiapo));
  // a beira segue a costura, com as cerdas passando um fio aqui e ali
  float dentro = smoothstep(.40, .56, F.r + (fiapo - .5) * .20), tem = posta * dentro;
  float molhada = exp(-max(idade, 0.) / 1.5), fresca = 1. - smoothstep(0., 1.8, idade);
  vec2 e = uPasso * 1.2;
  vec2 g = vec2(texture(uAltura, vUv - vec2(e.x, 0.)).r - texture(uAltura, vUv + vec2(e.x, 0.)).r, texture(uAltura, vUv - vec2(0., e.y)).r - texture(uAltura, vUv + vec2(0., e.y)).r);
  // corpo de tinta farta: alto no meio, redondo na beira
  vec2 q = uPasso * 5.;
  vec2 bojo = vec2(texture(uForma, vUv - vec2(q.x, 0.)).g - texture(uForma, vUv + vec2(q.x, 0.)).g, texture(uForma, vUv - vec2(0., q.y)).g - texture(uForma, vUv + vec2(0., q.y)).g);
  vec3 L = normalize(vec3(uLuz, .62)), M = normalize(L + vec3(0., 0., 1.)), n = normalize(vec3(clamp(g * mix(3.2, 6.4, fresca), -1.5, 1.5) + bojo * 3.6, 1.));
  float tufo = B.a > .01 ? B.b / B.a : .5, alto = A.a > .01 ? A.r / A.a : .5, d = dot(n, L) - L.z, br = max(dot(n, M), 0.);
  vec3 c = mix(vec3(.385, .105, .115), vec3(.60, .20, .195), tufo * .55 + alto * .30);
  c = mix(c, vec3(.74, .40, .36), fresca * .40);
  c *= 1. + d * 1.05;
  c += vec3(1., .93, .86) * (pow(br, 70.) * (.20 + .60 * molhada) + pow(br, 16.) * (.07 + .10 * molhada));
  // sombra pousada no papel
  float s = texture(uForma, vUv + uLuz * uPasso * 9.).g * posta * (1. - tem) * .42;
  cor = vec4(clamp(c, 0., 1.) * tem, tem) + vec4(vec3(.26, .10, .09) * s, s) * (1. - tem);
}`;

/** A forma do coração: nítida no vermelho, e macia no verde, para o corpo da tinta. */
function forma(lado: number) {
  const k = lado / CAIXA, uma = (macia: number) => {
    const c = document.createElement('canvas'); c.width = c.height = lado;
    const g = c.getContext('2d')!;
    // a sombra faz o desfoque: funciona em todo navegador, ao contrário de filter
    g.shadowColor = '#fff'; g.shadowBlur = macia * k; g.shadowOffsetX = lado * 2;
    g.translate(lado / 2 - lado * 2, lado / 2 + 2 * k); g.scale(k * 0.99, k * 0.99);
    const p = new Path2D(`${CORACAO_A_MAO}Z`); g.fillStyle = '#fff'; g.fill(p);
    return g.getImageData(0, 0, lado, lado).data;
  }, a = uma(2.4), b = uma(17), junto = new Uint8Array(lado * lado * 4);
  for (let i = 0; i < junto.length; i += 4) { junto[i] = a[i + 3]; junto[i + 1] = b[i + 3]; junto[i + 3] = 255; }
  return junto;
}

export async function montarCoracao(tela: HTMLCanvasElement, lado: number) {
  const gl = abrirGL(tela, true);
  if (!gl) return null;
  const nitidez = Math.min(1.5, devicePixelRatio || 1), px = Math.round(lado * nitidez);
  tela.width = tela.height = px;
  const [pincel, { pinta }] = await Promise.all([criarPincel(gl), programas(gl, { pinta: [VS, FS] })]);
  if (gl.isContextLost()) return null;
  const malha = grade(gl, 1, 1), tex = gl.createTexture()!, F = 256;
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, F, F, 0, gl.RGBA, gl.UNSIGNED_BYTE, forma(F));
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  pincel.medir(lado, lado, nitidez);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let tempo = 1, vivo = true;
  const desenhar = () => {
    gl.enable(gl.BLEND); pincel.descarregar();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
    usar(gl, pinta, { uAltura: pincel.altura, uRumo: pincel.rumo, uForma: tex, uPasso: pincel.passo, uLuz: [-0.62 + Math.sin(tempo * 1.1) * 0.22, -0.58], uTempo: tempo });
    malha.desenhar();
  };
  desenhar();
  return {
    /** Pinceladas de um lado para o outro, de cima para baixo, em `dura` segundos. Depois a tinta assenta sozinha. */
    encher(dura = 0.95) {
      const n = 5, tracos = Array.from({ length: n }, (_, i) => { const y = 0.20 + i * 0.145, v = i % 2, c = [0.02, y + 0.07, 0.34, y - 0.01, 0.66, y + 0.03, 0.98, y - 0.07]; return v ? [c[6], c[7], c[4], c[5], c[2], c[3], c[0], c[1]] : c; });
      const cada = dura / (n * 0.62 + 0.38), pinceis: ReturnType<typeof percorrer>[] = [];
      let antes = 0, t = 0;
      return new Promise<void>((ok) => {
        const passo = (agora: number) => {
          if (!vivo) return ok();
          const dt = antes ? Math.min(0.05, (agora - antes) / 1000) : 0.016; antes = agora; t += dt; tempo += dt;
          tracos.forEach((c, i) => { const k = limitar((t - i * cada * 0.62) / cada); if (k > 0) (pinceis[i] ??= percorrer(pincel.pincelada({ largura: lado * 0.27, seco: 0.02, hora: () => tempo }), c, lado, lado)).ate(k * k * (3 - 2 * k)); });
          desenhar();
          if (t > dura) ok();
          if (t < dura + 3) requestAnimationFrame(passo);
        };
        requestAnimationFrame(passo);
      });
    },
    destruir() { vivo = false; soltarGL(gl); },
  };
}
