// Os trechos do vídeo do pedido que o Save the Date usa, já na paleta do casamento (a mesma conta de cor da
// lista de presentes): o mar vira rosa queimado, o céu vira creme, o mato vira taupe, a pele fica como é.
// Uso: node arte/videos.mjs [beijo] [praia] [pedido] [filme] [foto]      (VIDEO=<arquivo> FOTO=<arquivo> trocam a origem)
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const raiz = import.meta.dirname, publico = path.resolve(raiz, '..', 'public'), oficina = path.join(raiz, 'bruto', 'video');
const VIDEO = process.env.VIDEO ?? path.join(homedir(), 'Downloads', 'Pedido de Casamento Felix.mp4');
const FOTO = process.env.FOTO ?? path.resolve(raiz, '..', '..', 'casamento-presentes', 'arte', 'bruto', 'fotos', 'beijo.jpg');
mkdirSync(oficina, { recursive: true });

const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, suave = (a, b, v) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
function passar(r, g, b, f) {
  r = lin(r); g = lin(g); b = lin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), t = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const [L, A, B] = f(0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * t, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * t, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * t);
  const l2 = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m2 = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, t2 = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
  return [4.0767416621 * l2 - 3.3077115913 * m2 + 0.2309699292 * t2, -1.2684380046 * l2 + 2.6097574011 * m2 - 0.3413193965 * t2, -0.0041960863 * l2 - 0.7034186147 * m2 + 1.7076147010 * t2].map((c) => lim(srgb(lim(c))));
}
function paleta({ escuro = 0.10, contraste = 0, mar = [0.034, 0.020], ceu = [0.013, 0.033], claro = 0 } = {}) {
  return (L, a, b) => {
    const roxo = suave(0.012, 0.045, a) * suave(0.012, -0.012, b), frio = suave(0.004, -0.012, b) * (1 - roxo);
    const agua = suave(-0.009, -0.028, a) * suave(0.035, 0, b), verde = suave(-0.004, -0.030, a) * suave(0, 0.035, b), n = Math.max(frio, agua);
    a = a * (1 - 0.94 * n) * (1 - 0.86 * verde) + mar[0] * agua + ceu[0] * frio * (1 - agua) + 0.020 * verde;
    b = b * (1 - 0.94 * n) * (1 - 0.60 * verde) + mar[1] * agua + ceu[1] * frio * (1 - agua);
    b = mix(b, a * 0.22, roxo);
    L = lim(L + contraste * (L - 0.55) * (1 - (2 * L - 1) ** 2) + claro * 4 * L * (1 - L));
    const e = (1 - L) ** 3;
    return [escuro + (1 - escuro) * L, a + e * 0.050, b + e * 0.018];
  };
}
function tabela(nome, f, n = 33) {
  const s = [`LUT_3D_SIZE ${n}`];
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) s.push(passar(r / (n - 1), g / (n - 1), b / (n - 1), f).map((v) => v.toFixed(5)).join(' '));
  writeFileSync(path.join(oficina, `${nome}.cube`), s.join('\n') + '\n');
}
const ff = (...a) => new Promise((ok, erro) => spawn('ffmpeg', ['-v', 'error', '-y', ...a], { cwd: oficina, stdio: ['ignore', 'inherit', 'inherit'] }).on('close', (c) => (c ? erro(new Error('ffmpeg ' + c)) : ok())));
const cor = (nome) => `format=gbrp,lut3d=file=${nome}.cube:interp=tetrahedral`;
const x264 = (crf) => ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', String(crf), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart'];
const v = (n) => path.join(publico, 'video', n), arte = (n) => path.join(publico, 'arte', n);
/** Trecho em volta: o fim se dissolve no começo, então a repetição não tem corte. */
const volta = (ini, dur, junta, corte, lut, larg, alt, saida, crf) => ff('-ss', String(ini), '-t', String(dur), '-i', VIDEO, '-an', '-filter_complex',
  `[0:v]fps=30,${corte},scale=${larg}:${alt}:flags=lanczos,${cor(lut)},format=yuv420p,split[a][b];[a]trim=${junta}:${dur},setpts=PTS-STARTPTS[c];[b]trim=0:${junta},setpts=PTS-STARTPTS[d];[c][d]xfade=transition=fade:duration=${junta}:offset=${(dur - 2 * junta).toFixed(3)}`, ...x264(crf), v(saida));

const partes = {
  async beijo() { tabela('beijo', paleta({ escuro: 0.07, contraste: 0.30, ceu: [0.007, 0.016] })); await Promise.all([volta(19.6, 6.2, 0.9, 'null', 'beijo', 1600, 900, 'beijo.mp4', 26)]); await ff('-ss', '20.5', '-i', VIDEO, '-frames:v', '1', '-vf', `scale=1600:900:flags=lanczos,${cor('beijo')}`, '-quality', '80', arte('beijo-largo.webp')); },
  async foto() { tabela('foto', paleta({ escuro: 0.09, contraste: 0.10, ceu: [0.007, 0.016] })); await ff('-i', FOTO, '-frames:v', '1', '-vf', `scale=1200:-2:flags=lanczos,${cor('foto')}`, '-quality', '80', arte('beijo-alto.webp')); },
  async praia() { tabela('praia', paleta({ escuro: 0.08, contraste: 0.16, claro: 0.04 })); await Promise.all([volta(129.2, 5.6, 0.9, 'null', 'praia', 1600, 900, 'praia.mp4', 27), volta(129.2, 4.7, 0.8, `crop=1080:1440:'985+pow(t/4.7\\,2)*190':0`, 'praia', 810, 1080, 'praia-r.mp4', 27)]); for (const [n, c, s] of [['praia-largo', 'null', '1600:900'], ['praia-alto', 'crop=1080:1440:993:0', '810:1080']]) await ff('-ss', '130.1', '-i', VIDEO, '-frames:v', '1', '-vf', `${c},scale=${s}:flags=lanczos,${cor('praia')}`, '-quality', '78', arte(n + '.webp')); },
  async pedido() { tabela('pedido', paleta({ escuro: 0.07, contraste: 0.10, claro: 0.05 })); mkdirSync(arte('pedido'), { recursive: true }); await ff('-ss', '93.0', '-t', '8.4', '-i', VIDEO, '-an', '-vf', `fps=24/8.4,crop=1080:1080:820:300,scale=720:720:flags=lanczos,${cor('pedido')}`, '-frames:v', '24', '-f', 'image2', '-c:v', 'libwebp', '-quality', '74', arte('pedido/%02d.webp')); },
  async filme() {
    tabela('filme', paleta({ escuro: 0.06, contraste: 0.14, claro: 0.04 }));
    const t = [[1.5, 6.6], [35.6, 39.6], [92.9, 101.4], [129.0, 141.6]], total = t.reduce((s, [a, b]) => s + b - a, 0) - 0.6 * (t.length - 1), entradas = t.flatMap(([a, b]) => ['-ss', String(a), '-t', String(b - a), '-i', VIDEO]);
    let g = t.map((_, i) => `[${i}:v]fps=30,scale=1280:720:flags=lanczos,${cor('filme')},format=yuv420p,setpts=PTS-STARTPTS[v${i}]`).join(';'), antes = 'v0', dur = t[0][1] - t[0][0];
    t.slice(1).forEach(([a, b], i) => { g += `;[${antes}][v${i + 1}]xfade=transition=fade:duration=0.6:offset=${(dur - 0.6).toFixed(3)}[x${i}]`; antes = `x${i}`; dur += b - a - 0.6; });
    // a trilha é um pedaço corrido do próprio vídeo, que termina junto com a última cena: a música não pula nos cortes
    g += `;[${t.length}:a]afade=t=in:d=1.2,afade=t=out:st=${(total - 1.6).toFixed(2)}:d=1.6[som];[${antes}]split[g1][g2];[g2]scale=854:480:flags=lanczos[m]`;
    await ff(...entradas, '-ss', String(141.6 - total), '-t', String(total), '-i', VIDEO, '-filter_complex', g, '-map', '[g1]', '-map', '[som]', ...x264(27), '-c:a', 'aac', '-b:a', '112k', '-ac', '2', v('filme.mp4'), '-map', '[m]', '-map', `${t.length}:a`, '-af', `afade=t=in:d=1.2,afade=t=out:st=${(total - 1.6).toFixed(2)}:d=1.6`, ...x264(28), '-c:a', 'aac', '-b:a', '80k', '-ac', '2', v('filme-m.mp4'));
    await ff('-ss', '95', '-i', VIDEO, '-frames:v', '1', '-vf', `scale=1280:720:flags=lanczos,${cor('filme')}`, '-quality', '76', arte('filme-capa.webp')); console.log('filme', total.toFixed(1), 's');
  },
};
const pedir = process.argv.slice(2); await Promise.all((pedir.length ? pedir : Object.keys(partes)).map((n) => partes[n]()));
for (const n of readdirSync(path.join(publico, 'video'))) console.log(n, Math.round(statSync(v(n)).size / 1024), 'KB');
