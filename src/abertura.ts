// A primeira cena: a parede em branco, os dois com o pincel e o balde, e a pessoa pintando com eles.
import { boneco, quieto, trazer } from './boneco.ts';
import { montarLetreiro } from './letras.ts';

/** Onde fica a ponta do pincel dele quando estica o braço, dentro do quadro. */
const PONTA = [0.935, 0.05] as const;
const lembrar = (v?: string) => { try { if (v) sessionStorage.setItem('pintou', v); return sessionStorage.getItem('pintou') === 'sim'; } catch { return false; } };
const esperar = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms); });

/** `aoAparecer`: a primeira tela está pronta e o resto da página pode disputar a internet. */
export async function abertura(aoAparecer: () => void) {
  const secao = document.querySelector<HTMLElement>('#abertura')!, tela = secao.querySelector('canvas')!, foto = secao.querySelector<HTMLImageElement>('.abertura-foto')!;
  const dica = secao.querySelector<HTMLElement>('.dica')!, pular = secao.querySelector<HTMLButtonElement>('.pular-pintura')!;
  const letreiro = montarLetreiro(secao.querySelector('.letreiro')!), dois = boneco(secao.querySelector('.pintores .cena-boneco')!, 'pintar');
  const jaPintou = quieto() || lembrar() || location.hash.length > 1 || new URLSearchParams(location.search).has('confirmar');

  /** Sem gráficos, a mesma cena já pintada, como imagem. */
  const parada = () => { foto.src = `/arte/abertura-${innerWidth > innerHeight * 1.05 ? 'paisagem' : 'retrato'}.webp`; tela.hidden = true; secao.classList.add('sem-tinta', 'visivel'); };
  const acabou = () => {
    lembrar('sim');
    secao.classList.add('pintada'); dica.hidden = true; pular.hidden = true;
  };
  /** Pintura pronta: ele apoia o pincel e os dois mostram a parede. */
  const mostram = () => void dois.roteiro([[5, 5200], [4, 1500]]);
  const jaPronta = () => { acabou(); letreiro.pronto(); secao.classList.add('chama'); mostram(); };

  if (jaPintou) { acabou(); letreiro.pronto(); mostram(); }
  if (quieto()) { parada(); secao.classList.add('chama'); aoAparecer(); addEventListener('resize', parada); return; }

  const [{ montarPintura }] = await Promise.all([import('./cena/pintura.ts'), trazer('pintar'), document.fonts.load('500 60px "Bodoni Moda Variable"').catch(() => {})]).catch(() => [{ montarPintura: null }] as const);
  let terminou = jaPintou;
  const pintura = await montarPintura?.(tela, { pintada: jaPintou, aoPerder: () => { parada(); if (!terminou) { terminou = true; jaPronta(); } } }).catch(() => null) ?? null;
  if (!pintura) { parada(); if (!terminou) jaPronta(); secao.classList.add('chama'); aoAparecer(); return; }
  secao.classList.add('visivel');
  pintura.ligarFilme();
  if (jaPintou) { aoAparecer(); secao.classList.add('chama'); return; }

  // ---------- a mão de quem visita ----------
  let mao: ReturnType<typeof pintura.pegar> | null = null, qual = -1, ultima = performance.now(), comemora = false;
  const onde = (e: PointerEvent) => { const r = tela.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  const fim = new AbortController(), ouvir = { signal: fim.signal } as const;
  tela.addEventListener('pointerdown', (e) => {
    if (terminou || mao || e.button > 0) return;
    qual = e.pointerId; mao = pintura.pegar(); mao.ate(...onde(e));
    try { tela.setPointerCapture(qual); } catch { /* o dedo já saiu */ }
    secao.classList.add('pintando');
  }, ouvir);
  tela.addEventListener('pointermove', (e) => {
    // no computador a tinta sai só de passar o mouse: é o que a dica pede
    if (!mao && e.pointerType === 'mouse' && !terminou && comecou) { qual = e.pointerId; mao = pintura.pegar(); secao.classList.add('pintando'); }
    if (!mao || e.pointerId !== qual) return;
    for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) mao.ate(...onde(p));
    ultima = performance.now();
    // enquanto a pessoa pinta, ele pinta junto
    if (!comemora) { comemora = true; void dois.roteiro([[3, 80], [2, 0], [3, 80], [4, 900]], 1, 30).then(() => { comemora = false; }); }
    // conta só o que a pessoa pintou do que faltava
    if ((pintura.parte - inicial) / (1 - inicial) > 0.42) void terminar();
  }, ouvir);
  const largar = (e: PointerEvent) => { if (mao && e.pointerId === qual) { mao.soltar(); mao = null; ultima = performance.now(); } };
  for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) tela.addEventListener(t, largar, ouvir);

  // ---------- as saídas: nada prende ninguém aqui ----------
  const embora = () => { if (!terminou && scrollY > innerHeight * 0.12) void terminar(true); };
  addEventListener('scroll', embora, { ...ouvir, passive: true });
  addEventListener('wheel', () => { if (!terminou) void terminar(true); }, { ...ouvir, passive: true });
  addEventListener('keydown', (e) => { if (['ArrowDown', 'PageDown', 'End', ' '].includes(e.key) && !(e.target as Element).closest?.('button, a, input')) void terminar(true); }, ouvir);
  pular.addEventListener('click', () => void terminar(true), ouvir);
  let comecou = false, vigia = 0, inicial = 0;

  async function terminar(rapido = false) {
    if (terminou) return;
    terminou = true; clearInterval(vigia);
    mao?.soltar(); mao = null;
    acabou();
    const fora = new IntersectionObserver(([e]) => { if (!e.isIntersecting) { fora.disconnect(); pintura!.jaPronta(); jaPronta(); } });
    fora.observe(secao);
    void dois.roteiro(rapido ? [[3, 100], [4, 0]] : [[3, 60], [1, 0], [3, 60], [1, 0], [3, 60], [4, 0]], 1, 30);
    await pintura!.terminar(rapido);
    aoAparecer();
    await esperar(rapido ? 0 : 180);
    void letreiro.escrever().then(() => { fora.disconnect(); secao.classList.add('chama'); });
    await esperar(1500);
    mostram();
    fim.abort();
  }

  // ---------- a primeira pincelada é dele ----------
  dois.quadro(0);
  await esperar(650);
  if (terminou) return;
  await dois.ir(3, 26); if (terminou) return;
  const r = dois.el.getBoundingClientRect(), s = secao.getBoundingClientRect();
  await pintura.primeira([(r.left - s.left + r.width * PONTA[0]) / s.width, (r.top - s.top + r.height * PONTA[1]) / s.height]);
  comecou = true; inicial = pintura.parte; ultima = performance.now();
  if (terminou) return;
  void dois.ir(4);
  dica.classList.add('visto'); pular.classList.add('visto');
  vigia = window.setInterval(() => { if (!mao && !document.hidden && performance.now() - ultima > 6000) void terminar(); }, 300);
}
