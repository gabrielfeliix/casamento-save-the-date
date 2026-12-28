// Gera as peças de arte pelo Codex, várias ao mesmo tempo.
// uso: node arte/gerar.mjs <lote.json> [nomes...]   (CONC=5 por padrão)
import { spawn } from 'node:child_process';
import { readFile, mkdir, copyFile, readdir, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const aqui = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const [loteArg, ...filtro] = process.argv.slice(2);
const lote = JSON.parse(await readFile(path.resolve(loteArg), 'utf8'));
const CONC = Number(process.env.CONC || 5);
const LIMITE_MS = Number(process.env.LIMITE_MS || 300000);
const saida = path.join(aqui, 'bruto');
const area = path.join(aqui, '.codex-area');
await mkdir(saida, { recursive: true });
await mkdir(area, { recursive: true });

const geradas = path.join(homedir(), '.codex', 'generated_images');

function rodar(peca) {
  return new Promise((ok) => {
    const inicio = Date.now();
    const pedido = [
      'Use the built-in image_gen tool exactly once to create ONE image, then stop.',
      'Do not write code, do not read files, do not run shell commands, do not create variants.',
      `Canvas: ${peca.tamanho}. Highest quality and highest resolution available.`,
      peca.transparente ? 'Background: genuinely transparent (real alpha channel), no checkerboard, no floor, no backdrop.' : '',
      peca.refs?.length ? 'The attached images are references, used only as described in the prompt.' : '',
      'Prompt:',
      ...(peca.estilo ? [lote.estilos[peca.estilo]] : []),
      lote.paleta,
      peca.prompt,
    ].filter(Boolean).join('\n');
    const args = ['exec', '--json', '--skip-git-repo-check', '-s', 'workspace-write', '-c', 'model_reasoning_effort="low"', '-C', area];
    for (const r of peca.refs || []) args.push('-i', path.resolve(aqui, r));
    args.push('-');
    const p = spawn('codex', args, { shell: true, windowsHide: true });
    let texto = '';
    p.stdout.on('data', (d) => (texto += d));
    p.stderr.on('data', (d) => (texto += d));
    p.stdin.end(pedido);
    const relogio = setTimeout(() => p.kill(), LIMITE_MS);
    p.on('close', async (codigo) => {
      clearTimeout(relogio);
      const seg = Math.round((Date.now() - inicio) / 1000);
      const id = /"thread_id"\s*:\s*"([^"]+)"/.exec(texto)?.[1];
      let achou = null;
      if (id && existsSync(path.join(geradas, id))) {
        const nomes = (await readdir(path.join(geradas, id))).filter((n) => /\.(png|webp|jpg)$/i.test(n));
        const comData = await Promise.all(nomes.map(async (n) => [n, (await stat(path.join(geradas, id, n))).mtimeMs]));
        achou = comData.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
        if (achou) await copyFile(path.join(geradas, id, achou), path.join(saida, `${peca.nome}${path.extname(achou)}`));
      }
      if (!achou) await writeFile(path.join(saida, `${peca.nome}.erro.log`), texto.slice(-6000));
      console.log(`${achou ? 'ok  ' : 'FALHOU'} ${peca.nome} ${seg}s codigo=${codigo}`);
      ok(Boolean(achou));
    });
  });
}

const fila = lote.pecas.filter((p) => !filtro.length || filtro.includes(p.nome));
let feitas = 0;
await Promise.all(Array.from({ length: Math.min(CONC, fila.length) }, async () => {
  while (fila.length) if (await rodar(fila.shift())) feitas++;
}));
console.log(`fim: ${feitas} peças`);
