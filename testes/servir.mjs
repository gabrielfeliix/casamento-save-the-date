// Serve o site montado (dist/) com os mesmos cabeçalhos do vercel.json, sem API: node testes/servir.mjs [porta]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url))), DIST = path.join(RAIZ, process.env.DIST ?? 'dist'), porta = +(process.argv[2] ?? 5320);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ics': 'text/calendar; charset=utf-8' };
const regras = JSON.parse(readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8')).headers.map((r) => ({ re: new RegExp(`^${r.source}$`), headers: r.headers }));
createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  for (const { re, headers } of regras) if (re.test(p)) for (const h of headers) r.setHeader(h.key, h.value);
  let f = path.join(DIST, p === '/' ? 'index.html' : p); if (!path.extname(f)) f += '.html';
  if (!f.startsWith(DIST) || p.startsWith('/api/') || !existsSync(f)) { r.statusCode = 404; return r.end('{"erro":"não existe"}'); }
  const t = statSync(f).size, e = path.extname(f); r.setHeader('Content-Type', TIPOS[e] ?? 'application/octet-stream'); r.setHeader('Accept-Ranges', 'bytes');
  const m = /bytes=(\d*)-(\d*)/.exec(q.headers.range ?? '');
  if (m) { const de = +m[1] || 0, ate = m[2] ? +m[2] : t - 1; r.writeHead(206, { 'Content-Range': `bytes ${de}-${ate}/${t}`, 'Content-Length': ate - de + 1 }); return createReadStream(f, { start: de, end: ate }).pipe(r); }
  if (/html|js|css/.test(e) && /gzip/.test(q.headers['accept-encoding'] ?? '')) { r.setHeader('Content-Encoding', 'gzip'); return r.end(gzipSync(readFileSync(f))); }
  r.setHeader('Content-Length', t); createReadStream(f).pipe(r);
}).listen(porta, '127.0.0.1', () => console.log('montado', process.pid, `http://127.0.0.1:${porta}`));
