// Sente aqui com a gente: a sala no escuro, o filme do pedido e a luz da tela batendo nos dois.
import { boneco, quieto } from '../boneco.ts';
import { filmeNaVista } from '../comum/filme.ts';
import { emCena } from '../comum/rolagem.ts';

/** O que os dois fazem em cada trecho do filme: ela deita no ombro dele, aponta a hora do pedido, e no fim os dois se olham. */
const REACAO = [[0, 0], [4, 1], [7.6, 2], [11.4, 0], [15, 1], [21.6, 3], [25.6, 1]] as const;
/** A sala no escuro por cima dos dois, e a luz da tela desenhando a beira de cima deles. */
function naPenumbra(luz: number[]) {
  const beira = document.createElement('canvas'), b = beira.getContext('2d')!;
  return (g: CanvasRenderingContext2D, tela: HTMLCanvasElement) => {
    const { width: l, height: a } = tela, cor = luz.slice(0, 3).map(Math.round).join(' ');
    beira.width = l; beira.height = a;
    b.drawImage(tela, 0, 0); b.globalCompositeOperation = 'source-in';
    let f = b.createLinearGradient(0, 0, 0, a); f.addColorStop(0, `rgb(${cor})`); f.addColorStop(0.45, `rgb(${cor} / .75)`); f.addColorStop(0.85, `rgb(${cor} / .15)`); b.fillStyle = f; b.fillRect(0, 0, l, a);
    b.globalCompositeOperation = 'destination-out'; b.drawImage(tela, 0, 6);
    g.save(); g.globalCompositeOperation = 'source-atop';
    f = g.createLinearGradient(0, 0, 0, a); f.addColorStop(0, 'rgb(40 10 12 / .30)'); f.addColorStop(1, 'rgb(22 4 6 / .66)'); g.fillStyle = f; g.fillRect(0, 0, l, a);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, 0.25 + (0.25 + luz[3] * 0.95) * 0.75); g.drawImage(beira, 0, 0); g.restore();
  };
}
export function sessao() {
  const secao = document.querySelector<HTMLElement>('.sessao')!, filme = secao.querySelector('video')!, tela = secao.querySelector<HTMLButtonElement>('.telao')!, som = secao.querySelector<HTMLButtonElement>('.som')!;
  const plateia = secao.querySelector<HTMLElement>('.plateia .cena-boneco')!, luz = [150, 110, 90, 0.5], dois = boneco(plateia, 'filme', naPenumbra(luz));
  filme.poster = '/arte/filme-capa.webp';
  let pose = -1;
  const posar = (i: number) => { if (i === pose) return; pose = i; void dois.ir(i, 16); };
  posar(0);
  const pequena = () => innerWidth < 800;
  const decidir = filmeNaVista(filme, () => pequena() ? '/video/filme-m.mp4' : '/video/filme.mp4', { margem: '300px 0px', podeTocar: () => !quieto() || pediu });
  let pediu = false;

  // a luz da sala é a cor média do quadro que está passando
  const conta = document.createElement('canvas'); conta.width = conta.height = 8;
  const g = conta.getContext('2d', { willReadFrequently: true })!;
  let relogio = 0;
  function iluminar() {
    if (filme.readyState >= 2) {
      g.drawImage(filme, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data, m = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += d[i + k] / 64;
      const claro = (m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11) / 255, forte = 1 / Math.max(0.35, Math.max(...m) / 255);
      for (let k = 0; k < 3; k++) luz[k] += (m[k] * forte - luz[k]) * 0.3;
      luz[3] += (claro - luz[3]) * 0.3;
      secao.style.setProperty('--luz', luz.slice(0, 3).map(Math.round).join(' ')); secao.style.setProperty('--forca', (0.25 + luz[3] * 0.95).toFixed(3));
    }
    let p = 0; for (const [t, q] of REACAO) if (filme.currentTime >= t) p = q;
    posar(p); dois.repintar();
  }
  emCena(secao, () => { clearInterval(relogio); relogio = window.setInterval(iluminar, 110); secao.classList.add('acesa'); }, () => { clearInterval(relogio); secao.classList.remove('acesa'); calar(); }, 0.2);

  const calar = () => { filme.muted = true; som.textContent = 'Ligar o som'; som.setAttribute('aria-pressed', 'false'); };
  const falar = () => { pediu = true; filme.muted = false; som.textContent = 'Desligar o som'; som.setAttribute('aria-pressed', 'true'); decidir(); void filme.play().catch(calar); };
  som.addEventListener('click', () => { if (filme.muted) falar(); else calar(); });
  tela.addEventListener('click', () => {
    falar();
    const f = filme as HTMLVideoElement & { webkitEnterFullscreen?(): void };
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (tela.requestFullscreen) tela.requestFullscreen().catch(() => secao.classList.toggle('de-perto'));
    else if (f.webkitEnterFullscreen) try { f.webkitEnterFullscreen(); } catch { secao.classList.toggle('de-perto'); }
    else secao.classList.toggle('de-perto');
  });
}
