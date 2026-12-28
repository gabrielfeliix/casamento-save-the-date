export async function copiar(texto: string) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* alguns navegadores de aplicativo não deixam */ }
  const t = document.createElement('textarea');
  t.readOnly = true; t.className = 'so-leitor'; t.value = texto;
  // com uma folha aberta, só o que está dentro dela pode ser selecionado
  (document.querySelector('dialog[open]') ?? document.body).append(t); t.select(); t.setSelectionRange(0, texto.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* sem permissão */ }
  t.remove();
  return ok;
}

/** Botão que responde nele mesmo e depois volta ao que era. */
export function responder(b: HTMLButtonElement, texto: string, tempo = 3200) {
  const antes = b.dataset.texto ??= b.textContent ?? '';
  b.textContent = texto;
  clearTimeout(Number(b.dataset.relogio));
  b.dataset.relogio = String(setTimeout(() => { b.textContent = antes; }, tempo));
}
