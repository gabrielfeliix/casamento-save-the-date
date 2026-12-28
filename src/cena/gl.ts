// Camada fina sobre o WebGL2: programa, textura e malha. Sem biblioteca para a página abrir rápido no 4G.

export type Uniformes = Record<string, number | readonly number[] | WebGLTexture | Float32Array>;

const unidadePorPrograma = new WeakMap<WebGLProgram, Map<string, { loc: WebGLUniformLocation; tipo: number }>>();

export function abrirGL(tela: HTMLCanvasElement, alfa = true): WebGL2RenderingContext | null {
  return tela.getContext('webgl2', {
    alpha: alfa,
    premultipliedAlpha: true,
    antialias: true,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  });
}

/** Pede a compilação sem esperar por ela. */
function iniciar(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const criar = (tipo: number, fonte: string) => {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${fonte}`);
    gl.compileShader(s);
    return s;
  };
  const p = gl.createProgram()!, pecas = [criar(gl.VERTEX_SHADER, vs), criar(gl.FRAGMENT_SHADER, fs)];
  for (const s of pecas) gl.attachShader(p, s);
  gl.bindAttribLocation(p, 0, 'aUv');
  gl.linkProgram(p);
  return { p, pecas };
}

function concluir(gl: WebGL2RenderingContext, { p, pecas }: ReturnType<typeof iniciar>): WebGLProgram {
  if (gl.isContextLost()) throw new Error('contexto perdido');
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error([gl.getProgramInfoLog(p), ...pecas.map((s) => gl.getShaderInfoLog(s))].filter(Boolean).join('\n') || 'programa');
  }
  for (const s of pecas) gl.deleteShader(s);
  const mapa = new Map<string, { loc: WebGLUniformLocation; tipo: number }>();
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i)!;
    mapa.set(info.name.replace('[0]', ''), { loc: gl.getUniformLocation(p, info.name)!, tipo: info.type });
  }
  unidadePorPrograma.set(p, mapa);
  return p;
}

/** Compila todos de uma vez. Onde o navegador permite, espera sem travar a página. */
export async function programas<K extends string>(gl: WebGL2RenderingContext, fontes: Record<K, readonly [string, string]>): Promise<Record<K, WebGLProgram>> {
  const paralelo = gl.getExtension('KHR_parallel_shader_compile');
  const pedidos = (Object.entries(fontes) as [K, readonly [string, string]][]).map(([nome, [vs, fs]]) => [nome, iniciar(gl, vs, fs)] as const);
  if (paralelo) {
    const falta = () => pedidos.some(([, { p }]) => gl.getProgramParameter(p, paralelo.COMPLETION_STATUS_KHR) === false);
    while (!gl.isContextLost() && falta()) await new Promise((r) => setTimeout(r, 8));
  }
  return Object.fromEntries(pedidos.map(([nome, pedido]) => [nome, concluir(gl, pedido)])) as Record<K, WebGLProgram>;
}

export function usar(gl: WebGL2RenderingContext, p: WebGLProgram, u: Uniformes) {
  gl.useProgram(p);
  const mapa = unidadePorPrograma.get(p)!;
  let unidade = 0;
  for (const nome in u) {
    const alvo = mapa.get(nome);
    if (!alvo) continue;
    const v = u[nome] as any;
    switch (alvo.tipo) {
      case gl.SAMPLER_2D:
        gl.activeTexture(gl.TEXTURE0 + unidade);
        gl.bindTexture(gl.TEXTURE_2D, v);
        gl.uniform1i(alvo.loc, unidade++);
        break;
      case gl.FLOAT: gl.uniform1f(alvo.loc, v); break;
      case gl.INT: case gl.BOOL: gl.uniform1i(alvo.loc, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(alvo.loc, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(alvo.loc, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(alvo.loc, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(alvo.loc, false, v); break;
    }
  }
}

/** Grade de quadrados em UV (0..1). Todas as peças são grades dobradas no vertex shader. */
export function grade(gl: WebGL2RenderingContext, colunas: number, linhas: number) {
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  const uv = new Float32Array((colunas + 1) * (linhas + 1) * 2);
  let k = 0;
  for (let y = 0; y <= linhas; y++) for (let x = 0; x <= colunas; x++) {
    uv[k++] = x / colunas;
    uv[k++] = y / linhas;
  }
  const idx = new Uint32Array(colunas * linhas * 6);
  k = 0;
  for (let y = 0; y < linhas; y++) for (let x = 0; x < colunas; x++) {
    const a = y * (colunas + 1) + x, b = a + 1, c = a + colunas + 1, d = c + 1;
    idx.set([a, c, b, b, c, d], k);
    k += 6;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const total = idx.length;
  return {
    desenhar(instancias = 0) {
      gl.bindVertexArray(vao);
      if (instancias) gl.drawElementsInstanced(gl.TRIANGLES, total, gl.UNSIGNED_INT, 0, instancias);
      else gl.drawElements(gl.TRIANGLES, total, gl.UNSIGNED_INT, 0);
    },
  };
}
export type Malha = ReturnType<typeof grade>;

export async function imagem(url: string, urgente = false): Promise<ImageBitmap | HTMLImageElement> {
  const img = new Image();
  if (urgente) img.fetchPriority = 'high';
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  return img;
}

export function textura(
  gl: WebGL2RenderingContext,
  fonte: TexImageSource,
  { repetir = false }: { repetir?: boolean } = {},
): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const borda = repetir ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, borda);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, borda);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return t;
}

/** Textura de um número por ponto, com precisão de sobra para um instante de 0 a 1. */
export function texturaDeNumeros(gl: WebGL2RenderingContext, w: number, h: number, dados: Float32Array): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, dados);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  return t;
}

/** Devolve a memória de vídeo na hora, sem esperar a limpeza do navegador. */
export const soltarGL = (gl: WebGL2RenderingContext) => { gl.getExtension('WEBGL_lose_context')?.loseContext(); };

export const limitar = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const suave = (a: number, b: number, v: number) => {
  const t = limitar((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const misturar = (a: number, b: number, t: number) => a + (b - a) * t;
