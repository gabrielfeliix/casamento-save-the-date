// O núcleo é o mesmo nos dois sites. Aqui se diz o que é dele, onde está o vizinho e o que ficou diferente entre um e outro.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const RAIZ = path.resolve(import.meta.dirname, '../..');
export const PASTAS = ['nucleo', 'api'], SOLTOS = ['meu.html', 'painel.html'];
/** @param {string} raiz @returns {string} */
export const nomeDe = (raiz) => { try { return JSON.parse(readFileSync(path.join(raiz, 'package.json'), 'utf8')).name ?? ''; } catch { return ''; } };
/** A pasta do outro site, ao lado desta. A variável VIZINHO troca. */
export const VIZINHO = path.resolve(process.env.VIZINHO || path.join(RAIZ, '..', nomeDe(RAIZ) === 'casamento-convite' ? 'casamento-save-the-date' : 'casamento-convite'));

/** Os arquivos do núcleo que existem numa pasta, sempre com barra normal. @param {string} raiz */
export const doNucleo = (raiz) => [
  ...PASTAS.flatMap((p) => (existsSync(path.join(raiz, p)) ? readdirSync(path.join(raiz, p), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(raiz, path.join(f.parentPath, f.name)).replaceAll('\\', '/')) : [])),
  ...SOLTOS.filter((f) => existsSync(path.join(raiz, f))),
].sort();

/** O Git do Windows troca o fim de linha dos textos: isso não é diferença. @param {string} arquivo */
const conteudo = (arquivo) => { const b = readFileSync(arquivo); return b.includes(0) ? b.toString('base64') : b.toString('utf8').replaceAll('\r\n', '\n'); };

/** O que falta, o que mudou e o que sobra em `la`, comparado com `aqui`. @param {string} aqui @param {string} la */
export function comparar(aqui, la) {
  const meus = doNucleo(aqui), deles = new Set(doNucleo(la));
  return {
    faltam: meus.filter((f) => !deles.has(f)),
    mudaram: meus.filter((f) => deles.has(f) && conteudo(path.join(aqui, f)) !== conteudo(path.join(la, f))),
    sobram: [...deles].filter((f) => !meus.includes(f)),
  };
}
