// As cópias do núcleo nos dois sites têm que ser iguais. Se este teste falhar: npm run nucleo, na pasta do convite.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { comparar, doNucleo, RAIZ, VIZINHO } from '../copias.mjs';

const falta = existsSync(path.join(VIZINHO, 'nucleo')) ? false : `o outro site ainda não tem o núcleo em ${VIZINHO}`;
test('o núcleo do outro site é igual a este', { skip: falta }, () => assert.deepEqual(comparar(RAIZ, VIZINHO), { faltam: [], mudaram: [], sobram: [] }, 'Rode npm run nucleo na pasta do convite'));

test('a comparação vê o que falta, o que mudou e o que sobra, e não liga para o fim de linha', (t) => {
  const casa = mkdtempSync(path.join(tmpdir(), 'nucleo-')), [a, b] = ['a', 'b'].map((n) => path.join(casa, n));
  t.after(() => rmSync(casa, { recursive: true, force: true }));
  const por = (raiz: string, arquivo: string, texto: string | Buffer) => { mkdirSync(path.dirname(path.join(raiz, arquivo)), { recursive: true }); writeFileSync(path.join(raiz, arquivo), texto); };
  for (const [arquivo, texto] of [['nucleo/servidor/um.js', 'um\ndois\n'], ['nucleo/dois.css', 'a'], ['api/tres.js', 'b'], ['meu.html', 'c'], ['painel.html', 'd'], ['index.html', 'de cada um']]) por(a, arquivo, texto);
  assert.deepEqual(doNucleo(a), ['api/tres.js', 'meu.html', 'nucleo/dois.css', 'nucleo/servidor/um.js', 'painel.html']);
  cpSync(a, b, { recursive: true });
  por(b, 'nucleo/servidor/um.js', 'um\r\ndois\r\n'); por(b, 'index.html', 'outro');
  assert.deepEqual(comparar(a, b), { faltam: [], mudaram: [], sobram: [] });
  por(b, 'nucleo/dois.css', 'mudou'); por(b, 'api/quatro.js', 'x'); rmSync(path.join(b, 'meu.html'));
  assert.deepEqual(comparar(a, b), { faltam: ['meu.html'], mudaram: ['nucleo/dois.css'], sobram: ['api/quatro.js'] });
});
