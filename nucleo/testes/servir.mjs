// @ts-nocheck
// Serve a pasta dist como a Vercel serve: mesmos cabeçalhos do vercel.json, endereços sem .html, texto comprimido, vídeo em partes e as funções de api/.
// Uso: node nucleo/testes/servir.mjs [pasta do site montado]      PORTA troca a porta (0 escolhe uma livre) e MODO o que está ligado (ver api-local.mjs)
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { apiLocal } from './api-local.mjs';
const raiz = path.resolve(import.meta.dirname, '../..'), dist = path.resolve(process.argv[2] ?? path.join(raiz, 'dist')), porta = Number(process.env.PORTA ?? 5310);
const regras = JSON.parse(readFileSync(path.join(raiz, 'vercel.json'), 'utf8')).headers.map((r) => ({ onde: new RegExp(`^${r.source}$`), headers: r.headers }));
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' };
const arquivo = (p) => { try { return statSync(p).isFile() ? p : null; } catch { return null; } };
const api = await apiLocal();
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), rota = decodeURIComponent(url.pathname);
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  for (const r of regras) if (r.onde.test(rota)) for (const h of r.headers) res.setHeader(h.key, h.value);
  if (await api.atender(req, res)) return;
  if (rota.endsWith('.html')) { res.writeHead(308, { Location: rota.replace(/(index)?\.html$/, '') || '/' }); return res.end(); }
  const alvo = path.join(dist, rota), achado = alvo.startsWith(dist) && (arquivo(alvo) ?? arquivo(`${alvo}.html`) ?? arquivo(path.join(alvo, 'index.html')));
  if (!achado) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
  const ext = path.extname(achado), tam = statSync(achado).size;
  res.setHeader('Content-Type', TIPO[ext] ?? 'application/octet-stream');
  if (['.html', '.js', '.css', '.svg'].includes(ext)) { const c = gzipSync(readFileSync(achado)); res.writeHead(200, { 'Content-Encoding': 'gzip', 'Content-Length': c.length }); return res.end(c); }
  res.setHeader('Accept-Ranges', 'bytes');
  const parte = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (parte) {
    const de = parte[1] ? Number(parte[1]) : tam - Number(parte[2]), ate = parte[1] && parte[2] ? Math.min(Number(parte[2]), tam - 1) : tam - 1;
    res.writeHead(206, { 'Content-Range': `bytes ${de}-${ate}/${tam}`, 'Content-Length': ate - de + 1 });
    return createReadStream(achado, { start: de, end: ate }).pipe(res);
  }
  res.writeHead(200, { 'Content-Length': tam });
  createReadStream(achado).pipe(res);
}).listen(porta, '127.0.0.1', function () { console.log(`site final em http://127.0.0.1:${this.address().port}`); });
