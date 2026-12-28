/**
 * O segundo toque de um toque duplo cai no que o primeiro acabou de mostrar. Num celular lento ele espera na fila, então vale a hora do toque,
 * a não ser que o navegador conte essa hora de outro jeito.
 */
export function cedoDemais(e: Event, desde: number) {
  const agora = performance.now(), toque = e.timeStamp > agora - 3000 && e.timeStamp < agora ? e.timeStamp : agora;
  return toque - desde < 500;
}
