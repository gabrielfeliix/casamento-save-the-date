// A abertura: uma parede de tinta marfim em pasta e, por cima, o beijo dos dois, que só existe onde o pincel passou.
import { abrirGL, grade, imagem, limitar, programas, soltarGL, textura, usar } from './gl.ts';
import { criarPincel, percorrer, type Beirada, type Pincelada } from './pincel.ts';

const VS = /* glsl */ `
in vec2 aUv; out vec2 vUv;
void main(){ vUv = aUv; gl_Position = vec4(aUv.x * 2. - 1., 1. - aUv.y * 2., 0., 1.); }`;
const FS = /* glsl */ `
in vec2 vUv; out vec4 cor;
uniform sampler2D uAltura, uRumo, uFoto, uTinta, uInicio;
uniform vec2 uTela, uPasso, uLuz, uSol;
uniform vec4 uQuadro; // onde a foto fica: canto e tamanho, em pontos
uniform float uTempo, uCeu, uVolta, uLargo;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float lum(vec3 c){ return dot(c, vec3(.30, .59, .11)); }
vec3 parede(vec2 p, float lod){ return texture(uTinta, vec2((p.x - uTela.x * .5) / 1040. + .5, p.y / 1040.), lod).rgb; }
// sempre o nível cheio da textura: os menores guardariam um quadro velho do filme
vec3 ponto(vec2 q){ q = clamp(q, .002, .998); vec3 c = textureLod(uFoto, q, 0.).rgb; return uVolta > 0. ? mix(c, textureLod(uInicio, q, 0.).rgb, uVolta) : c; }
const vec3 CEU = vec3(.988, .955, .905);
vec3 foto(vec2 p){
  vec2 q = (p - uQuadro.xy) / uQuadro.zw;
  if (uLargo > .5) {
    // no computador o filme nasce da tinta clara: a esquerda e o alto se dissolvem em pinceladas, e as letras moram ali
    float fio = ruido(vec2(p.x * .0035, p.y * .055)) * .6 + ruido(vec2(p.x * .009, p.y * .21 + 7.)) * .4;
    float ha = smoothstep(-.03, .17, q.x + (fio - .5) * .13) * smoothstep(-.10, .06, q.y);
    vec3 luz = mix(CEU, vec3(.955, .885, .800), smoothstep(.55, 1.1, q.y) * .75);
    return mix(luz, ponto(vec2(q.x > 1. ? 2. - q.x : q.x, q.y)), ha);
  }
  if (uQuadro.z < uTela.x * .98) {
    // tela mais larga que a foto (tablet em pé): os lados se dissolvem na luz, em vez de repetir alguém
    float fio = (ruido(vec2(p.x * .0035, p.y * .055)) * .6 + ruido(vec2(p.x * .009, p.y * .21 + 7.)) * .4 - .5) * .12;
    float ha = smoothstep(-.02, .20, q.x + fio) * smoothstep(-.02, .13, 1. - q.x + fio);
    return mix(mix(CEU, vec3(.965, .895, .800), smoothstep(.45, 1., q.y) * .8), ponto(vec2(q.x, q.y < 0. ? -q.y * uCeu : q.y)), ha);
  }
  // o céu e a luz continuam para fora da foto, espelhados e esticados: a emenda não aparece
  if (q.y < 0.) q.y = -q.y * uCeu;
  if (q.x < 0.) q.x = -q.x * .46;
  if (q.x > 1.) q.x = 2. - q.x;
  return ponto(q);
}
void main(){
  vec2 p = vUv * uTela, uvP = vec2(vUv.x, vUv.y);
  vec4 A = texture(uAltura, uvP), B = texture(uRumo, uvP);
  float idade = A.a > .01 ? uTempo - A.g / A.a : 99.;
  // a tinta sai das cerdas umas antes das outras: a ponta da pincelada em movimento nunca é uma linha
  float fiapo = A.a > .01 ? B.b / B.a * .65 + A.b / A.a * .35 : 0.;
  float tem = smoothstep(.16, .62, A.a) * smoothstep(0., .035, idade - .075 * (1. - fiapo));
  float molhada = exp(-max(idade, 0.) / 1.15), fresca = 1. - smoothstep(0., 1.7, idade);

  // relevo da tinta posta e da parede por baixo
  vec2 e = uPasso * 1.15;
  float x0 = texture(uAltura, uvP - vec2(e.x, 0.)).r, x1 = texture(uAltura, uvP + vec2(e.x, 0.)).r;
  float y0 = texture(uAltura, uvP - vec2(0., e.y)).r, y1 = texture(uAltura, uvP + vec2(0., e.y)).r;
  vec2 g = vec2(x0 - x1, y0 - y1);
  vec3 base = parede(p, 0.);
  float l0 = lum(parede(p, 1.2));
  vec2 gp = vec2(l0 - lum(parede(p + vec2(2.2, 0.), 1.2)), l0 - lum(parede(p + vec2(0., 2.2), 1.2)));
  vec3 L = normalize(vec3(uLuz, .62)), M = normalize(L + vec3(0., 0., 1.));

  // a parede: a luz rasante corre por cima da pasta. Perto do chão ela se acalma, para emendar com a página
  float calma = 1. - smoothstep(.80, .99, vUv.y);
  vec3 np = normalize(vec3(clamp(gp * 2.7, -.7, .7), 1.));
  float claro = dot(np, L) - L.z;
  float facho = exp(-pow(length((vUv - vec2(.5 + uLuz.x * .55, .36 + uLuz.y * .3)) * vec2(1., .8)), 2.) * 3.2);
  vec3 marfim = base * (1. + (claro * .85 + (facho - .45) * .085) * calma) + vec3(1., .93, .82) * pow(max(dot(np, M), 0.), 30.) * .05 * calma * facho;
  // a sombra que a camada de tinta faz na parede
  vec4 V = texture(uAltura, uvP + vec2(uLuz.x, uLuz.y) * uPasso * 5.);
  float sombra = smoothstep(.1, .7, V.a) * (1. - tem) * smoothstep(.08, .3, V.a > .01 ? uTempo - V.g / V.a : 0.) * (A.a > .1 ? smoothstep(.08, .3, idade) : 1.);
  marfim *= 1. - sombra * .17;

  // o beijo: enquanto a tinta está fresca, as cerdas arrastam a cor; depois ela assenta e a imagem fica nítida
  vec2 rumo = B.a > .01 ? B.rg / B.a * 2. - 1. : vec2(0.);
  float tufo = B.a > .01 ? B.b / B.a : .5, alto = A.a > .01 ? A.r / A.a : .5, fio = A.a > .01 ? A.b / A.a : .5;
  vec2 arrasto = rumo * (fresca * fresca * (24. + 110. * tufo) + (tufo - .5) * 3.4 + (fio - .5) * 1.4);
  vec3 c = foto(p - arrasto);
  c = mix(c, foto(p - arrasto * .4), .35 * fresca);
  float lc = lum(c);
  // a mesma temperatura do site: claros em creme, escuros em vinho
  c = mix(c, c * vec3(1.02, .965, .905) + vec3(.012, .002, 0.), .85);
  c += vec3(.055, .012, .014) * (1. - smoothstep(0., .34, lc));
  // o céu das letras fica limpo, sem nuvem cinza por trás delas
  c = mix(c, vec3(.985, .952, .905), smoothstep(.52, .84, lc) * (1. - smoothstep(.26, uLargo > .5 ? .72 : .44, vUv.y)) * .62);
  // o sol respira por trás deles
  vec2 ds = (p - (uQuadro.xy + uSol * uQuadro.zw)) / uQuadro.w;
  float sopro = .5 + .5 * sin(uTempo * .62);
  c += vec3(1., .82, .56) * exp(-dot(ds, ds) * 9.) * (.05 + .10 * sopro) * (1. - c);
  // tinta nova é rosa e carregada: é o que está no balde deles
  vec3 rosa = vec3(.60, .335, .305);
  c = mix(c, mix(c * vec3(.90, .66, .60), rosa * (.72 + .56 * alto), .30 + .26 * tufo), fresca * .78);

  vec3 n = normalize(vec3(clamp(g * mix(1.55, 6.2, fresca) + gp * 1.1, -1.6, 1.6), 1.));
  float d = dot(n, L) - L.z;
  c *= 1. + d * mix(.29, .74, fresca);
  float br = max(dot(n, M), 0.);
  c += vec3(1., .95, .88) * (pow(br, 64.) * molhada * .62 + pow(br, 18.) * (.035 + .10 * molhada)) * smoothstep(.1, .5, A.a);
  // trama da tela por baixo da tinta
  c *= 1. + (ruido(p * vec2(.55, .9)) - .5) * .035;

  vec3 r = mix(marfim, c, tem);
  cor = vec4(clamp(r, 0., 1.), 1.);
}`;

/** Um lado da pintura já feita: pinceladas largas que cobrem tudo, da esquerda para a direita e de volta. */
type Caminho = readonly number[];
export interface OpcoesPintura {
  /** Já começa pintada. */
  pintada?: boolean;
  /** Outro enquadramento, para quem usa a pintura fora da abertura (o postal). */
  enquadrar?(W: number, H: number): { quadro: { x: number; y: number; w: number; h: number }; beirada: Beirada };
  aoPerder?(): void;
  /** Quanto da tela a pessoa já pintou, de 0 a 1. */
  aoPintar?(parte: number): void;
}

export async function montarPintura(tela: HTMLCanvasElement, op: OpcoesPintura = {}) {
  const contexto = abrirGL(tela, false);
  if (!contexto) return null;
  const gl = contexto;
  let viva = true, pedido = 0;
  const fim = new AbortController(), ouvir = { signal: fim.signal, passive: true } as const, vigias: { disconnect(): void }[] = [];
  const encerrar = () => { if (!viva) return false; viva = false; fim.abort(); for (const v of vigias) v.disconnect(); cancelAnimationFrame(pedido); video?.pause(); return true; };
  tela.addEventListener('webglcontextlost', () => { if (encerrar()) op.aoPerder?.(); });

  let W = 1, H = 1, largo = false, video: HTMLVideoElement | null = null;
  const forma = () => { const r = tela.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); largo = W > H * 1.05; };
  forma();
  const retratos = new Map<boolean, HTMLImageElement>();
  const buscar = async (deitada: boolean) => { if (!retratos.has(deitada)) retratos.set(deitada, await imagem(`/arte/beijo-${deitada ? 'largo' : 'alto'}.webp`, true) as HTMLImageElement); return retratos.get(deitada)!; };
  const [im, tinta, pincel, { mostra }] = await Promise.all([buscar(largo), imagem('/arte/tinta.webp', true), criarPincel(gl), programas(gl, { mostra: [VS, FS] })]);
  if (!viva) return null;
  const malha = grade(gl, 1, 1), texTinta = textura(gl, tinta as HTMLImageElement, { repetir: true });
  let texFoto = textura(gl, im), daFoto = largo, texInicio: WebGLTexture | null = null, volta = 0;

  // ---------- onde cada coisa fica ----------
  const quadro = { x: 0, y: 0, w: 1, h: 1 };
  let beirada: Beirada = [0, 0, 0.5, 1], raio = 60, grao = 1;
  function medir() {
    forma();
    const dpr = Math.min(1.5, devicePixelRatio || 1) * grao, lw = Math.round(W * dpr), lh = Math.round(H * dpr);
    if (tela.width !== lw || tela.height !== lh) { tela.width = lw; tela.height = lh; }
    if (largo) {
      // o casal à direita, o céu todo para as letras
      const alto = Math.min(H * 0.76, W * 0.47), comprido = alto * 16 / 9;
      quadro.w = comprido; quadro.h = alto;
      quadro.x = W - comprido * 0.86; quadro.y = H * 0.955 - alto;
      beirada = [H * 0.80, H * 0.915, 0.36, H * 0.05];
      raio = limitar(H * 0.085, 52, 96);
    } else {
      const alto = Math.min(H * 0.735, W * 1.62), comprido = alto * 0.75;
      quadro.w = comprido; quadro.h = alto;
      quadro.x = W * 0.5 - comprido * 0.53; quadro.y = H * 0.79 - alto * 0.725;
      beirada = [H * 0.765, H * 0.80, 0.5, H * 0.034];
      raio = limitar(W * 0.155, 46, 92);
    }
    const outro = op.enquadrar?.(W, H);
    if (outro) { Object.assign(quadro, outro.quadro); beirada = outro.beirada; }
    pincel.medir(W, H, Math.min(1.5, Math.max(1, dpr)), beirada);
  }

  // ---------- pinceladas ----------
  /** O caminho dele: sai do pincel, sobe pela direita e volta por cima dos dois rostos. */
  const PRIMEIRA = (): Caminho => largo ? [0.30, 0.80, 0.46, 0.68, 0.68, 0.62, 0.90, 0.61, 1.03, 0.53, 0.97, 0.43, 0.80, 0.42, 0.62, 0.46, 0.46, 0.42] : [0.42, 0.80, 0.70, 0.735, 1.02, 0.69, 1.10, 0.625, 0.92, 0.585, 0.60, 0.615, 0.28, 0.655, 0.02, 0.62, 0.02, 0.535, 0.30, 0.50, 0.62, 0.505, 0.90, 0.47];
  /** As últimas, largas, que cobrem o que faltou. */
  const ULTIMAS = (): { caminho: Caminho; largura: number }[] => {
    const alto = Math.max(beirada[0], beirada[1]) / H + 0.02, n = largo ? 6 : 7, faixa = alto / (n - 0.35);
    return Array.from({ length: n }, (_, i) => {
      const y = faixa * (n - 0.75 - i), v = i % 2 ? -1 : 1, fora = largo ? 0.14 : 0.44, x0 = v > 0 ? -fora : 1 + fora, onda = faixa * 0.30;
      const px = (t: number) => x0 + (1 - 2 * x0) * t;
      return { largura: faixa * H * 1.62, caminho: [px(0), y + onda * 0.3, px(0.3), y - onda * 0.3, px(0.62), y + onda * 0.35, px(1), y - onda * 0.7] };
    });
  };
  let tempo = 1;
  const feitas: { caminho: number[]; largura: number }[] = [];
  const lembrar = (caminho: number[], largura: number) => { feitas.push({ caminho, largura }); };

  // quanto da pintura já foi coberto, numa grade grossa
  const COL = 18, LIN = 30;
  let pintadas = new Uint8Array(COL * LIN), valem = 1;
  const zerar = () => { pintadas = new Uint8Array(COL * LIN); valem = Math.max(1, Math.round(LIN * Math.min(1, beirada[0] / H)) * COL); };
  function cobrir(x: number, y: number, r: number) {
    const q = r * 0.86, cw = W / COL, ch = H / LIN;
    for (let j = Math.max(0, Math.floor((y - q) / ch)); j <= Math.min(LIN - 1, (y + q) / ch); j++) for (let i = Math.max(0, Math.floor((x - q) / cw)); i <= Math.min(COL - 1, (x + q) / cw); i++)
      if (Math.hypot((i + 0.5) * cw - x, (j + 0.5) * ch - y) < q) pintadas[j * COL + i] = 1;
  }
  const parte = () => { let s = 0; const ate = Math.round(LIN * Math.min(1, beirada[0] / H)) * COL; for (let i = 0; i < ate; i++) s += pintadas[i]; return s / valem; };

  /** Refaz de uma vez, já seca, a pintura que estava na tela. */
  function refazer() {
    const secas = pronta ? ULTIMAS() : feitas;
    for (const { caminho, largura } of secas) percorrer(pincel.pincelada({ largura: pronta ? largura : raio * 2, hora: -60 }), caminho, W, H).ate(1);
    pincel.descarregar();
  }

  // ---------- luz e quadros ----------
  let pronta = !!op.pintada, terminando = pronta, visivel = true, anterior = 0, parado = false, novo = false;
  const luz = { x: -0.62, y: -0.52, ax: -0.62, ay: -0.52 };
  const animadas: { passo(dt: number): boolean }[] = [];
  function desenhar() {
    pincel.descarregar();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, tela.width, tela.height);
    if (video && novo && video.readyState >= 2 && largo) {
      novo = false;
      gl.bindTexture(gl.TEXTURE_2D, texFoto);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      // o filme recomeça sem corte: o fim se mistura com o primeiro quadro
      if (!texInicio) { texInicio = textura(gl, video as unknown as HTMLImageElement); }
      volta = limitar((video.currentTime - (video.duration - 1)) / 0.94);
    }
    gl.disable(gl.BLEND);
    usar(gl, mostra, {
      uAltura: pincel.altura, uRumo: pincel.rumo, uFoto: texFoto, uTinta: texTinta, uTela: [W, H], uPasso: pincel.passo, uLuz: [luz.x, luz.y], uSol: largo ? [0.02, 0.62] : [0.435, 0.415],
      uQuadro: [quadro.x, quadro.y, quadro.w, quadro.h], uTempo: tempo, uCeu: 0.52, uLargo: largo ? 1 : 0, uVolta: volta, uInicio: texInicio ?? texFoto,
    });
    malha.desenhar();
    gl.enable(gl.BLEND);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let medias = 0, contagem = 0;
  function rodar(agora: number) {
    pedido = 0;
    const bruto = agora - anterior, dt = Math.min(0.05, bruto / 1000 || 0.016);
    // depois de pronta, se o aparelho não acompanha, a cena perde um pouco de nitidez em vez de travar a rolagem
    if (anterior && pronta && !animadas.length && bruto < 200) { medias += bruto; if (++contagem === 40) { const m = medias / contagem; medias = contagem = 0; if (m > 40 && grao > 0.6) { grao *= 0.8; medir(); refazer(); } } }
    anterior = agora; tempo += dt;
    const k = 1 - Math.exp(-dt * 2.6);
    if (!mexeu) { luz.ax = -0.62 + Math.sin(tempo * 0.34) * 0.30; luz.ay = -0.52 + Math.cos(tempo * 0.27) * 0.18; }
    luz.x += (luz.ax - luz.x) * k; luz.y += (luz.ay - luz.y) * k;
    for (let i = animadas.length - 1; i >= 0; i--) if (animadas[i].passo(dt)) animadas.splice(i, 1);
    desenhar();
    if (visivel && !parado) agendar();
  }
  const agendar = () => { if (!pedido && viva) pedido = requestAnimationFrame(rodar); };
  let mexeu = false;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; mexeu = true; luz.ax = (e.clientX / innerWidth - 0.5) * 1.5; luz.ay = (e.clientY / innerHeight - 0.5) * 1.3 - 0.12; }, ouvir);

  /** Anima uma pincelada pelo caminho, em `dura` segundos. `seguir` recebe onde o pincel está. */
  function animar(caminho: Caminho, largura: number, dura: number, espera = 0, seguir?: (x: number, y: number) => void) {
    return new Promise<void>((ok) => {
      let t = -espera, c: ReturnType<typeof percorrer> | null = null;
      animadas.push({ passo(dt) {
        t += dt;
        if (t < 0) return false;
        c ??= percorrer(pincel.pincelada({ largura, hora: () => tempo }), caminho, W, H);
        const k = limitar(t / dura), [x, y] = c.ate(k * k * (3 - 2 * k) * 0.55 + k * 0.45);
        cobrir(x, y, largura / 2); seguir?.(x, y);
        if (k < 1) return false;
        ok();
        return true;
      } });
      agendar();
    });
  }

  // ---------- filme (computador) ----------
  function ligarFilme() {
    if (video || !largo) return;
    const v = video = document.createElement('video');
    Object.assign(v, { muted: true, defaultMuted: true, loop: true, playsInline: true, preload: 'auto', src: '/video/beijo.mp4' });
    v.setAttribute('playsinline', '');
    const quadroNovo = () => { novo = true; if (viva && 'requestVideoFrameCallback' in v) v.requestVideoFrameCallback(quadroNovo); };
    if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(quadroNovo); else { const el: HTMLVideoElement = v; vigias.push({ disconnect: ((i) => () => clearInterval(i))(setInterval(() => { novo = !el.paused; }, 40)) }); }
    tocarFilme();
  }
  const tocarFilme = () => { if (!video) return; if (visivel && largo && !document.hidden) void video.play().catch(() => { /* fica a foto */ }); else video.pause(); };

  medir(); zerar();
  if (pronta) refazer();
  desenhar();
  const tamanho = new ResizeObserver(async () => {
    const antes = [W, H].join(); forma();
    if (antes === [W, H].join()) return;
    medir(); zerar(); refazer(); desenhar();
    if (daFoto !== largo) { const nova = await buscar(largo).catch(() => null); if (!nova || !viva) return; gl.deleteTexture(texFoto); texFoto = textura(gl, nova); daFoto = largo; if (largo) ligarFilme(); tocarFilme(); desenhar(); }
  });
  tamanho.observe(tela);
  const olho = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; anterior = 0; if (visivel) agendar(); tocarFilme(); });
  olho.observe(tela);
  vigias.push(tamanho, olho);
  document.addEventListener('visibilitychange', () => { anterior = 0; if (!document.hidden) agendar(); tocarFilme(); }, ouvir);
  agendar();

  return {
    get larga() { return largo; }, get parte() { return parte(); }, get beirada() { return beirada; },
    ligarFilme,
    /** A pincelada dele, que sai do pincel desenhado. `de` é a ponta do pincel, em frações da tela. */
    primeira(de?: readonly [number, number], seguir?: (x: number, y: number) => void) {
      const c = [...PRIMEIRA()];
      if (de) { c[0] = de[0]; c[1] = de[1]; }
      lembrar(c, raio * 2);
      return animar(c, raio * 2, largo ? 1.5 : 1.75, 0, seguir);
    },
    /** A mão de quem visita. */
    pegar() {
      const p: Pincelada = pincel.pincelada({ largura: raio * 2, hora: () => tempo }), rastro: number[] = [];
      let ax = -1, ay = -1;
      return {
        ate(x: number, y: number) {
          p.ate(x, y);
          if (ax < 0) { ax = x; ay = y; }
          const n = Math.max(1, Math.ceil(Math.hypot(x - ax, y - ay) / (raio * 0.5)));
          for (let i = 1; i <= n; i++) cobrir(ax + (x - ax) * i / n, ay + (y - ay) * i / n, raio);
          ax = x; ay = y; rastro.push(x / W, y / H);
          op.aoPintar?.(parte());
          agendar();
        },
        soltar() { p.soltar(); if (rastro.length > 3) lembrar(rastro, raio * 2); },
      };
    },
    /** Eles terminam sozinhos. `rapido`: a pessoa já está indo embora. */
    async terminar(rapido = false, aCada?: (i: number) => void) {
      if (pronta || terminando) return;
      terminando = true;
      const todas = ULTIMAS(), dura = rapido ? 0.3 : largo ? 0.74 : 0.62, passo = rapido ? 0.05 : 0.30;
      await Promise.all(todas.map(({ caminho, largura }, i) => { let foi = false; return animar(caminho, largura, dura, i * passo, () => { if (!foi) { foi = true; aCada?.(i); } }); }));
      pronta = true;
    },
    /** Quem saiu da tela no meio encontra tudo pronto quando volta. */
    jaPronta() { if (pronta) return; pronta = terminando = true; animadas.length = 0; pincel.limpar(); refazer(); desenhar(); },
    /** A cena pronta, vista de frente, para servir de imagem parada. */
    foto(): Promise<Blob | null> { if (!viva || gl.isContextLost()) return Promise.resolve(null); desenhar(); return new Promise((ok) => tela.toBlob(ok, 'image/webp', 0.86)); },
    destruir() { if (encerrar()) soltarGL(gl); },
    /** Só para teste. */
    get tempo() { return tempo; },
  };
}
export type Pintura = NonNullable<Awaited<ReturnType<typeof montarPintura>>>;
