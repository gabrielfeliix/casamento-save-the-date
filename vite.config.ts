import { existsSync } from 'node:fs';
import { defineConfig } from 'vite';

// Na Vercel o endereço do site já vem pronto; fora dela dá para informar VITE_URL_SITE.
const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL;
process.env.VITE_URL_SITE ??= dominio ? `https://${dominio}` : '';

// meu.html e painel.html chegam por cópia do convite: enquanto não existem, o site monta sem eles
const paginas = Object.fromEntries(['index', 'meu', 'painel'].map((n) => [n, `${n}.html`]).filter(([, f]) => existsSync(new URL(f, import.meta.url))));

export default defineConfig({
  build: {
    target: 'es2022',
    assetsInlineLimit: 2048,
    rollupOptions: { input: paginas },
  },
  // em desenvolvimento as funções de api/ vêm do servidor de testes (node nucleo/testes/servir.mjs)
  server: { proxy: { '/api': 'http://127.0.0.1:5320', '^/teste/': 'http://127.0.0.1:5320' } },
});
