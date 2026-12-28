/** Desiste de um pedido que demora demais. O iPhone que parou no iOS 15 ainda não tem AbortSignal.timeout. */
export function prazo(ms: number): AbortSignal {
  if ('timeout' in AbortSignal) return AbortSignal.timeout(ms);
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}
