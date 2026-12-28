// @ts-nocheck
// O site em desenvolvimento para olhar e fotografar. A API é a de mentira; com REAL=1 são as funções de api/ de verdade, com o banco leve de api-local.mjs.
import path from 'node:path';
import { createServer } from 'vite';
import { apiDeMentira } from './api-de-mentira.mjs';

export async function abrirEstudio(porta = Number(process.env.PORTA ?? 5313)) {
  // cada roteiro tem a sua casa (cabeçalho x-casa), para rodarem ao mesmo tempo sem se misturar
  const casas = new Map(), casa = (nome) => { if (!casas.has(nome)) casas.set(nome, apiDeMentira()); return casas.get(nome); };
  // a de verdade tem um banco só por processo: quem usa roda um roteiro por vez
  const real = process.env.REAL ? await (await import('../api-local.mjs')).apiLocal() : null;
  const atender = real ? async (req, res, seguir) => { if (!(await real.atender(req, res))) seguir(); } : (req, res, seguir) => void casa(req.headers['x-casa'] ?? '')(req, res, seguir);
  const servidor = await createServer({
    root: path.resolve(import.meta.dirname, '../../..'), logLevel: 'error', server: { port: porta, strictPort: true, host: '127.0.0.1', hmr: false },
    plugins: [{ name: 'api-local', configureServer(s) { s.middlewares.use(atender); } }],
  });
  await servidor.listen();
  return { base: `http://127.0.0.1:${porta}`, fechar: () => servidor.close() };
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const { base } = await abrirEstudio();
  console.log('estúdio em', base, 'processo', process.pid);
}
