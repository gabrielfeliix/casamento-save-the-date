/** O botão responde nele mesmo enquanto o servidor não responde, e não aceita outro toque. */
export async function esperar(b: HTMLButtonElement, fazer: () => Promise<void>, enquanto = 'Só um instante') {
  if (b.getAttribute('aria-disabled') === 'true') return;
  const alvo = b.querySelector<HTMLElement>('[data-rotulo]') ?? b, antes = alvo.textContent;
  b.setAttribute('aria-disabled', 'true'); alvo.textContent = enquanto;
  try { await fazer(); } finally { b.removeAttribute('aria-disabled'); if (alvo.textContent === enquanto) alvo.textContent = antes; }
}
