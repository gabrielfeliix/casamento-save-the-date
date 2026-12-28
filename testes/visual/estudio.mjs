// Deixa o Vite e um Chromium sem janela ligados para fotografar rápido (foto.mjs conecta neles).
import path from 'node:path';
import { createServer } from 'vite';
import { abrirNavegador } from './navegador.mjs';
const raiz = path.resolve(import.meta.dirname, '../..');
const servidor = await createServer({ root: raiz, logLevel: 'error', server: { port: 5321, strictPort: true, host: '127.0.0.1', hmr: false } });
await servidor.listen();
const nav = await abrirNavegador('--remote-debugging-port=9344', '--autoplay-policy=no-user-gesture-required');
console.log('estudio pronto', process.pid);
const fechar = async () => { await nav.close().catch(() => {}); await servidor.close().catch(() => {}); process.exit(0); };
process.on('SIGINT', fechar); process.on('SIGTERM', fechar);
nav.on('disconnected', () => process.exit(0));
