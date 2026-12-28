// @ts-nocheck
// Abre o Chromium do Playwright sem janela, com a placa de vídeo ligada: as cenas do site são desenhadas nela.
// Com MOTOR=webkit abre o motor do Safari, o mesmo de todo iPhone.
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { chromium, webkit } from 'playwright-core';

export const SAFARI = process.env.MOTOR === 'webkit';

export function abrirNavegador(...mais) {
  if (SAFARI) {
    // neste motor a foto espera a página terminar de carregar, e há testes que seguram a página de propósito
    process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1';
    return webkit.launch();
  }
  const pasta = path.join(homedir(), 'AppData/Local/ms-playwright');
  const exe = existsSync(pasta) ? readdirSync(pasta).filter((p) => /^chromium-\d+$/.test(p)).map((p) => path.join(pasta, p, 'chrome-win64/chrome.exe')).filter(existsSync).pop() : undefined;
  return chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', ...mais] });
}
