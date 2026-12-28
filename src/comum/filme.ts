// Filme de fundo: só baixa quando a cena chega perto, só toca na tela e nunca pede nada a quem visita.
export function filmeNaVista(v: HTMLVideoElement, endereco: () => string, { margem = '600px 0px', podeTocar = () => true }: { margem?: string; podeTocar?: () => boolean } = {}) {
  let dentro = false;
  v.muted = true; v.playsInline = true;
  const decidir = () => { if (dentro && !document.hidden && podeTocar()) void v.play().catch(() => { /* economia de bateria: fica a capa */ }); else v.pause(); };
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); v.src = endereco(); v.preload = 'auto'; decidir(); } }, { rootMargin: margem }).observe(v);
  new IntersectionObserver(([e]) => { dentro = e.isIntersecting; decidir(); }, { threshold: 0.12 }).observe(v);
  document.addEventListener('visibilitychange', decidir);
  return decidir;
}
