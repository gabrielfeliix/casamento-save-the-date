// @ts-nocheck
// O painel neste computador, com a API de verdade, um banco leve e as confirmações de mentira de semear.mjs.
// Uso: npm run build && node nucleo/testes/visual/painel-local.mjs [pasta do site montado]      PORTA=0 escolhe uma livre
import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { apiLocal, SENHA } from '../api-local.mjs';

export { SENHA };
/** Como o casal costuma deixar: as três formas de acertar e criança com valor próprio. */
export const GERAL = { formas: { agora: true, depois: true, dia: true }, crianca: { ate: 7, valor: 5900 } };
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' };
const arquivo = (p) => { try { return statSync(p).isFile() ? p : null; } catch { return null; } };

/** `casa.encher(modo)` começa do zero e põe todo mundo; `casa.api.teste` tem os botões de api-local.mjs. */
export async function abrirPainel(dist = 'dist', porta = 0) {
  const pasta = path.resolve(dist), api = await apiLocal('completo');
  const regras = JSON.parse(readFileSync(path.join(import.meta.dirname, '../../../vercel.json'), 'utf8')).headers.map((r) => ({ onde: new RegExp(`^${r.source}$`), headers: r.headers }));
  const servidor = createServer(async (req, res) => {
    const rota = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    for (const r of regras) if (r.onde.test(rota)) for (const h of r.headers) res.setHeader(h.key, h.value);
    if (await api.atender(req, res)) return;
    const alvo = path.join(pasta, rota), achado = alvo.startsWith(pasta) && (arquivo(alvo) ?? arquivo(`${alvo}.html`));
    if (!achado) { res.writeHead(404); return res.end('Não encontrado'); }
    res.writeHead(200, { 'Content-Type': TIPO[path.extname(achado)] ?? 'application/octet-stream' }); res.end(readFileSync(achado));
  });
  await new Promise((ok) => { servidor.listen(porta, '127.0.0.1', ok); });
  return {
    api, base: `http://127.0.0.1:${servidor.address().port}`,
    async encher(modo = 'completo') { await api.teste.limpar({ modo, geral: GERAL }); return api.teste.semear(); },
    fechar() { servidor.closeAllConnections(); servidor.close(); },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const casa = await abrirPainel(process.argv[2], Number(process.env.PORTA ?? 0));
  await casa.encher();
  console.log(`painel em ${casa.base}/painel, senha ${SENHA}, processo ${process.pid}`);
}
