// Fotografa a abertura pronta e grava a imagem que aparece no link do WhatsApp (public/arte/og.jpg).
// Uso: npm run build, node testes/servir.mjs 5320 e depois node testes/visual/og.mjs
import sharp from 'sharp';
import { abrirNavegador } from './navegador.mjs';
const nav = await abrirNavegador();
const pag = await nav.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
await pag.goto(process.env.BASE ?? 'http://127.0.0.1:5320');
await pag.waitForTimeout(1500);
await pag.waitForTimeout(2500);
await pag.evaluate(() => { for (const e of document.querySelectorAll('.pular-pintura,.dica,.role,.atalho,.barra')) e.style.visibility = 'hidden'; });
await sharp(await pag.screenshot()).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true }).toFile('public/arte/og.jpg');
await nav.close();
